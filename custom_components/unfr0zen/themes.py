"""Catalogue and resumable, per-thermostat MQTT theme deployment."""

import asyncio
import base64
from collections.abc import Callable
import contextlib
from datetime import timedelta
import hashlib
import json
import logging
import re
from typing import Any
from urllib.parse import urlparse
from uuid import uuid4

from aiohttp import ClientError
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.entity_registry import async_get as entity_registry
from homeassistant.helpers.storage import Store
import voluptuous as vol

from .const import CONF_TRANSPORT, DOMAIN, MATTER, NESTLOCAL, Z2M
from .errors import error
from .link import entity_prefix, link, links
from .native_theme_transport import MatterThemeTransport, ZhaThemeTransport
from .theme_transport import MqttThemeTransport, ThemeTransport

_LOGGER = logging.getLogger(__name__)

CATALOG_ROOT = "https://unfr0zen.github.io/themes/"
CATALOG = CATALOG_ROOT + "index.json"
BLOB_ROOT = "https://ghcr.io/v2/unfr0zen/themes/blobs/sha256:"
REGISTRY_TOKEN = "https://ghcr.io/token?service=ghcr.io&scope=repository:unfr0zen/themes:pull"
# GitHub documents this exact host for downloading container packages.
CONTAINER_CDN = "pkg-containers.githubusercontent.com"
PREVIEWS = ("heating", "cooling", "off", "idle")
RELEASE_PUBLIC_KEY = "tafbl84PBQkYj86ryemniYIYidLZC3acTWoh7SwoB7Q="
MAX_CATALOG = 1024 * 1024
MAX_MANIFEST = 4096
MAX_PACKAGE = 16 * 1024 * 1024
MAX_UNPACKED = 32 * 1024 * 1024
MAX_TOKEN = 16 * 1024
TIMEOUT = 15
# How long a request waits out another exchange on the same link, such as an
# inventory query over Zigbee, before reporting the thermostat busy.
BUSY_WAIT = 60
# How often a thermostat with themes has the catalogue fetched again, so its
# themes' update entities learn of new releases.
CATALOG_REFRESH = timedelta(hours=6)
CATALOG_DELAY = timedelta(seconds=30)
CATALOG_DATA = f"{DOMAIN}_theme_catalog"


def preview_url(url: Any, theme_id: str, state: str, digest: str) -> bool:
    path = f"{CATALOG_ROOT}previews/{theme_id}/{state}.png"
    return isinstance(url, str) and url in (path, f"{path}?v={digest[:32]}")


async def _read_limited(response, limit: int) -> bytes:
    """Bound downloaded bytes even without a Content-Length."""
    result = bytearray()
    async for chunk in response.content.iter_chunked(65536):
        result.extend(chunk)
        if len(result) > limit:
            raise error("theme_download_too_large")
    return bytes(result)


async def _registry_token(session) -> str:
    # Never follow redirects from the fixed anonymous token endpoint.
    async with asyncio.timeout(10):
        async with session.get(REGISTRY_TOKEN, allow_redirects=False) as response:
            if response.status != 200:
                raise error("theme_download_http", status=response.status)
            try:
                payload = json.loads(await _read_limited(response, MAX_TOKEN))
                token = payload["token"]
            except ValueError, KeyError, TypeError:
                raise error("theme_download_failed") from None
            if not isinstance(token, str) or len(token) > 8192 or not re.fullmatch(r"[a-zA-Z0-9._~+/-]+={0,2}", token):
                raise error("theme_download_failed")
            return token


async def download(hass: HomeAssistant, url: str, limit: int) -> bytes:
    blob = re.fullmatch(re.escape(BLOB_ROOT) + r"[a-f0-9]{64}", url) is not None
    if url != CATALOG and not blob:
        raise error("theme_download_failed")
    original = url
    session = async_get_clientsession(hass)
    try:
        async with asyncio.timeout(60):
            token = await _registry_token(session) if blob else None
            for _ in range(5):
                # The bearer belongs only to the exact GHCR blob URL, not the
                # CDN or even another endpoint on the registry.
                headers = {"Authorization": f"Bearer {token}"} if blob and url == original else {}
                async with session.get(url, headers=headers, allow_redirects=False) as response:
                    if response.status in (301, 302, 303, 307, 308):
                        try:
                            redirect = response.url.join(response.url.__class__(response.headers["Location"]))
                            url = str(redirect)
                        except KeyError, ValueError:
                            raise error("theme_download_failed") from None
                        if not (
                            (url == original and redirect.raw_authority == urlparse(original).netloc)
                            or (
                                blob
                                and redirect.scheme == "https"
                                and redirect.raw_authority == CONTAINER_CDN
                                and not redirect.fragment
                            )
                        ):
                            raise error("theme_download_failed")
                        continue
                    if response.status != 200:
                        # A CDN URL can contain a signed access query. Do not
                        # expose it (or bearer tokens) in errors shown in HA.
                        raise error("theme_download_http", status=response.status)
                    return await _read_limited(response, limit)
    except ClientError as err:
        _LOGGER.warning("Theme download failed: %s", type(err).__name__)
        raise error("theme_download_failed") from None
    except TimeoutError:
        raise error("theme_download_timeout") from None
    raise error("theme_download_failed")


def _unique_fields(pairs: list[tuple[str, Any]]) -> dict:
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return fields


def manifest_for(item: dict) -> dict:
    if not isinstance(item, dict):
        raise ValueError("Invalid theme catalogue entry")
    encoded = item.get("manifest")
    if not isinstance(encoded, str) or len(encoded) > ((MAX_MANIFEST + 2) // 3) * 4:
        raise ValueError("Invalid theme manifest")
    try:
        raw = base64.b64decode(encoded, validate=True)
        if len(raw) > MAX_MANIFEST:
            raise ValueError("Manifest is too large")
        signed = json.loads(raw.decode("utf-8"), object_pairs_hook=_unique_fields)
    except ValueError, RecursionError:
        raise ValueError("Invalid theme manifest") from None
    if (
        not isinstance(signed, dict)
        or set(signed) != {"schema", "api", "id", "version", "size", "sha256", "unpacked_size"}
        or type(signed["schema"]) is not int
        or signed["schema"] != 1
        or type(signed["api"]) is not int
        or signed["api"] != 1
        or not isinstance(signed["id"], str)
        or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", signed["id"])
        or signed["id"] != item.get("id")
        or not isinstance(signed["version"], str)
        or signed["version"] != item.get("version")
        or not re.fullmatch(r"[a-zA-Z0-9.\-_+]{1,64}", signed["version"])
        or type(signed["size"]) is not int
        or not 0 < signed["size"] <= MAX_PACKAGE
        or not isinstance(signed["sha256"], str)
        or not re.fullmatch(r"[a-f0-9]{64}", signed["sha256"])
        or type(signed["unpacked_size"]) is not int
        or not 0 < signed["unpacked_size"] <= MAX_UNPACKED
        or item.get("url") != BLOB_ROOT + signed["sha256"]
    ):
        raise ValueError("Invalid theme manifest")
    encoded_signature = item.get("signature")
    if not isinstance(encoded_signature, str) or len(encoded_signature) != 88:
        raise ValueError("Invalid theme signature")
    try:
        signature = base64.b64decode(encoded_signature, validate=True)
        Ed25519PublicKey.from_public_bytes(base64.b64decode(RELEASE_PUBLIC_KEY)).verify(signature, raw)
    except ValueError, InvalidSignature:
        raise ValueError("Invalid theme signature") from None
    return signed


def valid_person(value: Any) -> bool:
    """An author or contributor: a name, and optionally an email and an https page."""
    return (
        isinstance(value, dict)
        and set(value) <= {"name", "email", "url"}
        and isinstance(value.get("name"), str)
        and 0 < len(value["name"]) <= 120
        and (
            "email" not in value
            or (
                isinstance(value["email"], str)
                and len(value["email"]) <= 254
                and re.fullmatch(r"[^@\s<>]+@[^@\s<>]+", value["email"]) is not None
            )
        )
        and (
            "url" not in value
            or (
                isinstance(value["url"], str)
                and len(value["url"]) <= 512
                and re.fullmatch(r"https://[^\s]+", value["url"]) is not None
            )
        )
    )


def validate_catalog(data: Any) -> list[dict]:
    if (
        not isinstance(data, dict)
        or type(data.get("schema")) is not int
        or data["schema"] != 1
        or not isinstance(data.get("themes"), list)
    ):
        raise ValueError("Unsupported theme catalogue")
    themes = []
    ids = set()
    for item in data["themes"]:
        signed = manifest_for(item)
        if item["id"] in ids:
            raise ValueError("Duplicate theme in catalogue")
        for key, limit in (("name", 64), ("license", 128), ("description", 512)):
            if not isinstance(item.get(key), str) or not 0 < len(item[key]) <= limit:
                raise ValueError("Invalid theme metadata")
        translations = item.get("translations", {})
        if not isinstance(translations, dict) or not all(
            isinstance(language, str)
            and len(language) <= 16
            and isinstance(texts, dict)
            and texts
            and set(texts) <= {"name", "description"}
            and all(
                isinstance(value, str) and 0 < len(value) <= limit
                for value, limit in ((texts.get("name", "x"), 64), (texts.get("description", "x"), 512))
            )
            for language, texts in translations.items()
        ):
            raise ValueError("Invalid theme metadata")
        contributors = item.get("contributors", [])
        if not (
            (
                (isinstance(item.get("author"), str) and 0 < len(item["author"]) <= 120)
                or valid_person(item.get("author"))
            )
            and isinstance(contributors, list)
            and len(contributors) <= 32
            and all(valid_person(person) for person in contributors)
        ):
            raise ValueError("Invalid theme metadata")
        if not preview_url(item.get("preview"), item["id"], "heating", signed["sha256"]):
            raise ValueError("Invalid theme preview URL")
        previews = item.get("previews")
        if (
            not isinstance(previews, dict)
            or set(previews) != set(PREVIEWS)
            or not all(preview_url(url, item["id"], state, signed["sha256"]) for state, url in previews.items())
            or item["preview"] != previews["heating"]
        ):
            raise ValueError("Invalid theme preview URLs")
        ids.add(item["id"])
        themes.append(item)
    return themes


def validated_inventory(value: Any) -> dict:
    """A protocol-v1 inventory is also the direct MQTT discovery capability."""
    if (
        isinstance(value, dict)
        and type(value.get("protocol")) is int
        and value["protocol"] == 1
        and type(value.get("chunk_size")) is int
        and 0 < value["chunk_size"] <= 16384
        and isinstance(value.get("themes"), list)
        and isinstance(value.get("active"), str)
        and all(
            isinstance(item, dict)
            and isinstance(item.get("id"), str)
            and isinstance(item.get("label"), str)
            and item.get("source") in ("local", "bundled", "managed")
            for item in value["themes"]
        )
    ):
        return value
    return {}


class DeviceError(HomeAssistantError):
    """An explicit refusal from the thermostat, not a missing acknowledgement."""


# The thermostat's and the Zigbee2MQTT converter's refusals, by their English
# messages, as the integration's translated errors. The message itself goes to
# the log.
DEVICE_ERRORS: tuple[tuple[str, str], ...] = (
    (r"busy$", "theme_device_busy"),
    (r"^another job is receiving$", "theme_device_installing"),
    (r"unavailable$", "theme_device_unavailable"),
    (r"^managed theme storage is full", "theme_device_storage_full"),
    (r"^not enough free scratch space$", "theme_device_no_space"),
    (r"^select another theme before removing this one$", "theme_remove_active"),
    (r"^theme ID belongs to a local theme$", "theme_local_conflict"),
    (r"^unknown theme ID$", "theme_not_installed"),
    (r"^theme changed since \w+ request$", "theme_device_changed"),
    (r"^theme activation not confirmed$", "theme_device_activation_unconfirmed"),
    (
        r"(^theme failed runtime validation$|^invalid (Lua|PNG asset)$| frame: |^too many shared theme modules$)",
        "theme_device_cannot_draw",
    ),
    (
        r"(archive|manifest|package|^version identity collision$|^invalid previous revision$)",
        "theme_device_bad_package",
    ),
    (r"timed out$", "theme_no_response"),
    (
        r"(job|chunk|operation|command|frame|token|offset|theme wire|theme request|theme response|theme_install)",
        "theme_device_protocol",
    ),
)


def device_error(message: str) -> DeviceError:
    """The thermostat's refusal, translated."""
    _LOGGER.info("The thermostat refused a theme operation: %s", message)
    key = next((key for pattern, key in DEVICE_ERRORS if re.search(pattern, message)), "theme_device_error")
    base = error(key)
    return DeviceError(str(base), translation_domain=DOMAIN, translation_key=key, translation_placeholders={})


class ThemeCatalog:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store = Store(hass, 1, f"{DOMAIN}.theme_catalog")
        self.lock = asyncio.Lock()
        self.items: list[dict] | None = None
        self.warning: str | None = None
        self.warning_key: str | None = None
        self.listeners: list[Callable[[], None]] = []

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Calls listener whenever the catalogue's themes change."""
        self.listeners.append(listener)
        return lambda: self.listeners.remove(listener)

    def item(self, theme_id: str) -> dict | None:
        """The catalogue's release of a theme, once the catalogue is loaded."""
        return next((item for item in self.items or () if item["id"] == theme_id), None)

    async def get(self, refresh: bool = False) -> dict:
        async with self.lock:
            before = self.items
            result = await self._get(refresh)
        if self.items != before:
            for listener in list(self.listeners):
                listener()
        return result

    async def _get(self, refresh: bool) -> dict:
        if self.items is not None and not refresh:
            return {"themes": self.items, "warning": self.warning, "warning_key": self.warning_key}
        try:
            self.items = validate_catalog(
                json.loads(
                    (await download(self.hass, CATALOG, MAX_CATALOG)).decode("utf-8"),
                    object_pairs_hook=_unique_fields,
                )
            )
            await self.store.async_save(self.items)
            self.warning = self.warning_key = None
            return {"themes": self.items}
        except (
            ClientError,
            TimeoutError,
            ValueError,
            KeyError,
            TypeError,
            RecursionError,
            HomeAssistantError,
        ) as err:
            if self.items is None:
                cached = await self.store.async_load()
                try:
                    self.items = validate_catalog({"schema": 1, "themes": cached})
                except ValueError, KeyError, TypeError:
                    self.items = None
            _LOGGER.warning("Could not refresh the theme catalogue: %s", err)
            self.warning_key = "theme_catalogue_stale" if self.items is not None else "theme_catalogue_missing"
            self.warning = str(error(self.warning_key))
            return {"themes": self.items or [], "warning": self.warning, "warning_key": self.warning_key}


def theme_catalog(hass: HomeAssistant) -> ThemeCatalog:
    """The catalogue every thermostat, card and update entity shares."""
    if CATALOG_DATA not in hass.data:
        hass.data[CATALOG_DATA] = ThemeCatalog(hass)
    return hass.data[CATALOG_DATA]


class ThemeManager:
    def __init__(self, hass: HomeAssistant, entry, changed) -> None:
        self.hass = hass
        self.entry = entry
        transport = link(entry)[CONF_TRANSPORT]
        self.transport: ThemeTransport = (
            MqttThemeTransport(hass, entry)
            if transport in (NESTLOCAL, Z2M)
            else MatterThemeTransport(hass, entry)
            if transport == MATTER
            else ZhaThemeTransport(hass, entry)
        )
        self.changed = changed
        self.inventory: dict = {}
        self.progress: dict = {}
        self.pending: dict | None = None
        self.store = self._store(hass, entry)
        self.task: asyncio.Task | None = None
        self.waiter: asyncio.Future | None = None
        self.job: str | None = None
        self.expected: Callable[[dict], bool] = lambda value: True
        self.resumed = False
        self.install_lock = asyncio.Lock()

    @staticmethod
    def _store(hass: HomeAssistant, entry) -> Store:
        return Store(hass, 1, f"{DOMAIN}.theme_job.{entry.entry_id}", serialize_in_event_loop=False)

    @classmethod
    async def async_remove_job(cls, hass: HomeAssistant, entry) -> None:
        await cls._store(hass, entry).async_remove()

    @property
    def busy(self) -> bool:
        return self.task is not None and not self.task.done()

    @property
    def online(self) -> bool:
        return self.transport.online and self.entry.runtime_data.display.online

    @property
    def error(self) -> str | None:
        return self.transport.error

    async def start(self) -> None:
        self.pending = await self.store.async_load()
        # Only replay a job recovered at startup. An error in an operation
        # started here must remain visible until the user explicitly retries.
        self.resumed = self.pending is None
        await self.transport.start(self._inventory, self._status, self._connection_changed, lambda: self.busy)
        self.entry.async_on_unload(self.stop)

    @callback
    def stop(self) -> None:
        if self.task:
            self.task.cancel()

    @callback
    def _inventory(self, value: object) -> None:
        self.inventory = validated_inventory(value)
        self._connection_changed()

    @callback
    def _connection_changed(self) -> None:
        if self.inventory and self.online and self.pending and not self.resumed and not self.busy:
            self.resumed = True
            self._launch(self._resume())
        self.changed()

    @callback
    def _status(self, status: object) -> None:
        if not isinstance(status, dict) or status.get("job") != self.job:
            return
        if self.waiter is not None and not self.waiter.done() and self.expected(status):
            self.waiter.set_result(status)

    @callback
    def _progress(self, **fields) -> None:
        self.progress = fields
        self.changed()

    async def _request(self, op: str, **fields) -> dict:
        # MQTT QoS 1 may redeliver; retain the same job and offsets for retries.
        expected_states = {
            # A job the thermostat abandoned or cancelled answers its begin with cancelled.
            "begin": ("receiving", "installed", "cancelled"),
            "chunk": ("receiving", "installed"),
            "finish": ("installed",),
            "cancel": ("cancelled", "installed"),
            "activate": ("active",),
            "rollback": ("rolled_back",),
            "remove": ("removed",),
        }[op]
        self.expected = lambda value: (
            value.get("state") == "error"
            or (
                value.get("state") in expected_states
                and (
                    op != "chunk"
                    or value.get("state") != "receiving"
                    or (type(value.get("offset")) is int and value["offset"] > fields["offset"])
                )
            )
        )
        attempts = 0
        busy_until = self.hass.loop.time() + BUSY_WAIT
        while attempts < 3:
            self.waiter = self.hass.loop.create_future()
            try:
                async with asyncio.timeout(self.transport.timeout or TIMEOUT):
                    await self.transport.send({"op": op, "job": self.job, **fields})
                    status = await self.waiter
                if status.get("state") == "error":
                    message = str(status.get("error", ""))
                    # Jobs are idempotent, so a busy link is waited out and the
                    # same request sent again.
                    if message.endswith("busy") and self.hass.loop.time() < busy_until:
                        await asyncio.sleep(1)
                        continue
                    raise device_error(message)
                return status
            except TimeoutError:
                attempts += 1
            finally:
                self.waiter = None
        raise error("theme_no_response")

    @callback
    def _launch(self, work) -> None:
        self.task = self.entry.async_create_background_task(self.hass, self._run(work), "Theme operation")
        self.changed()

    async def _run(self, work) -> None:
        try:
            await work
        except (HomeAssistantError, ValueError, KeyError, TypeError, ClientError, TimeoutError) as err:
            if not isinstance(err, HomeAssistantError) or err.translation_key is None:
                # A malformed manifest or reply, or a dropped connection.
                _LOGGER.warning("Theme operation failed: %r", err)
                err = error(
                    "theme_download_failed" if isinstance(err, ClientError | TimeoutError) else "theme_package_invalid"
                )
            self._progress(
                state="error",
                error=str(err),
                error_key=err.translation_key,
                error_placeholders=err.translation_placeholders or {},
                id=self.progress.get("id"),
            )
        finally:
            self.task = None
            self.changed()
        self.transport.refresh()

    async def action(self, op: str, theme_id: str, catalog: ThemeCatalog | None = None) -> None:
        if not self.inventory:
            raise error(self.error or "theme_unsupported")
        if not self.online:
            raise error("theme_offline")
        if op == "cancel" and self.busy and self.progress.get("state") in ("downloading", "receiving"):
            await self._stop_install()
            return
        if self.busy:
            raise error("theme_busy")
        if op in ("retry", "cancel"):
            if not self.pending:
                raise error("theme_no_pending")
            if op == "cancel" and self.pending.get("op"):
                raise error("theme_retry_pending")
            self._launch(self._resume() if op == "retry" else self._cancel())
            return
        if self.pending:
            raise error("theme_resolve_pending")
        if op == "install":
            if catalog is None:
                raise error("theme_catalogue_unavailable")
            result = await catalog.get()
            item = next((item for item in result["themes"] if item["id"] == theme_id), None)
            if not item:
                raise error("theme_not_in_catalogue")
            if not self.inventory or not self.online:
                raise error("theme_offline")
            existing = next((theme for theme in self.inventory["themes"] if theme["id"] == theme_id), None)
            if existing and existing["source"] != "managed":
                raise error("theme_local_conflict")
            if existing and existing.get("sha256") == manifest_for(item)["sha256"]:
                raise error("theme_already_installed")
            if self.busy or self.pending:
                raise error("theme_busy")
            self._launch(self._install(item))
        else:
            theme = next((item for item in self.inventory["themes"] if item["id"] == theme_id), None)
            if not theme:
                raise error("theme_not_installed")
            if op == "remove" and theme["source"] == "bundled":
                raise error("theme_stock_not_removable")
            if op == "remove" and self.inventory["active"] == theme_id:
                raise error("theme_remove_active")
            self._launch(self._start_command(op, theme_id))

    async def install(self, theme_id: str, catalog: ThemeCatalog) -> None:
        """Installs a catalogue theme and waits until the thermostat commits it.
        Installs through here queue, so updating several themes at once does
        not find the thermostat busy."""
        async with self.install_lock:
            await self.action("install", theme_id, catalog)
            if self.task is not None:
                # Waited for, not awaited: a cancelled caller leaves the transfer running.
                await asyncio.wait({self.task})
            if self.progress.get("state") != "installed" or self.progress.get("id") != theme_id:
                raise error(
                    self.progress.get("error_key") or "theme_install_unconfirmed",
                    **self.progress.get("error_placeholders", {}),
                )

    async def _stop_install(self) -> None:
        """Stops a running download or transfer, then cancels its job on the thermostat."""
        task = self.task
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        if self.pending:
            self._launch(self._cancel())
        else:
            self._progress(state="cancelled")

    async def _install(self, item: dict) -> None:
        signed = manifest_for(item)
        self._progress(state="downloading", id=item["id"])
        package = await download(self.hass, item["url"], signed["size"])
        if len(package) != signed["size"] or hashlib.sha256(package).hexdigest() != signed["sha256"]:
            raise error("theme_package_mismatch")
        self.pending = {"job": str(uuid4()), "item": item, "package": base64.b64encode(package).decode()}
        # Save before begin; a replay of this job can resume at the device's offset.
        await self.store.async_save(self.pending)
        await self._transfer()

    async def _resume(self) -> None:
        if self.pending.get("op"):
            await self._command()
        else:
            await self._transfer()

    async def _transfer(self) -> None:
        pending = self.pending
        item = pending["item"]
        signed = manifest_for(item)
        package = base64.b64decode(pending["package"], validate=True)
        if len(package) != signed["size"] or hashlib.sha256(package).hexdigest() != signed["sha256"]:
            raise error("theme_cached_package_mismatch")
        self.job = pending["job"]
        self._progress(state="receiving", id=item["id"], offset=0, size=len(package))
        status = await self._request("begin", manifest=item["manifest"], signature=item["signature"])
        if status.get("state") == "cancelled":
            await self._clear()
            self._progress(state="cancelled", id=item["id"])
            return
        if status.get("state") != "installed":
            while status.get("state") == "receiving":
                offset = status.get("offset")
                if type(offset) is not int or not 0 <= offset <= len(package):
                    raise error("theme_transfer_stalled")
                self._progress(state="receiving", id=item["id"], offset=offset, size=len(package))
                if offset == len(package):
                    status = await self._request("finish")
                    break
                chunk_size = min(self.inventory["chunk_size"], self.transport.chunk_limit)
                chunk = package[offset : offset + chunk_size]
                status = await self._request("chunk", offset=offset, data=base64.b64encode(chunk).decode())
                if status.get("state") == "receiving" and status.get("offset", -1) <= offset:
                    raise error("theme_transfer_stalled")
        await self._confirm_install(status, signed)

    async def _confirm_install(self, status: dict, signed: dict) -> None:
        if status.get("state") != "installed":
            raise error("theme_install_unconfirmed")
        if status.get("sha256") != signed["sha256"] or status.get("id") != signed["id"]:
            raise error("theme_wrong_package")
        await self._clear()
        self._progress(state="installed", id=signed["id"], offset=signed["size"], size=signed["size"])

    async def _clear(self) -> None:
        await self.store.async_save(None)
        self.pending = None

    async def _cancel(self) -> None:
        self.job = self.pending["job"]
        status = await self._request("cancel")
        if status.get("state") == "installed":
            # The final installation acknowledgement may have been lost; cancel
            # cannot undo a committed package.
            await self._confirm_install(status, manifest_for(self.pending["item"]))
            return
        if status.get("state") != "cancelled":
            raise error("theme_cancel_unconfirmed")
        await self._clear()
        self._progress(state="cancelled")

    async def _start_command(self, op: str, theme_id: str) -> None:
        self.pending = {"job": str(uuid4()), "op": op, "id": theme_id}
        await self.store.async_save(self.pending)
        await self._command()

    async def _command(self) -> None:
        op, theme_id = self.pending["op"], self.pending["id"]
        self.job = self.pending["job"]
        self._progress(state=op, id=theme_id)
        try:
            status = await self._request(op, id=theme_id)
        except DeviceError:
            await self._clear()
            raise
        expected = {"activate": "active", "rollback": "rolled_back", "remove": "removed"}[op]
        if status.get("state") != expected:
            raise error("theme_operation_unconfirmed")
        await self._clear()
        self._progress(state=expected, id=theme_id)


def send_error(connection, msg_id: int, code: str, err: HomeAssistantError) -> None:
    """An error reply the card shows in the user's language, from its key."""
    connection.send_error(
        msg_id,
        code,
        str(err),
        translation_key=err.translation_key,
        translation_domain=err.translation_domain,
        translation_placeholders=err.translation_placeholders,
    )


def register_theme_api(hass: HomeAssistant) -> None:
    catalog = theme_catalog(hass)

    @websocket_api.websocket_command(
        {
            vol.Required("type"): "unfr0zen/themes",
            vol.Required("entity_id"): str,
            vol.Required("op"): vol.In(("browse", "refresh", "install", "activate", "remove", "retry", "cancel")),
            vol.Optional("theme_id", default=""): str,
        }
    )
    @websocket_api.require_admin
    @websocket_api.async_response
    async def handle(hass, connection, msg):
        entity = entity_registry(hass).async_get(msg["entity_id"])
        owner = hass.config_entries.async_get_entry(entity.config_entry_id) if entity else None
        # The connection the select belongs to.
        found = links(owner) if owner and owner.domain == DOMAIN else []
        entry = next((item for item in found if entity.unique_id == f"{entity_prefix(item)}-theme"), None)
        runtime = getattr(entry, "runtime_data", None)
        manager = getattr(runtime, "themes", None)
        if (
            not entity
            or entity.platform != DOMAIN
            or entity.domain != "select"
            or manager is None
            or entity.unique_id != f"{entity_prefix(entry)}-theme"
        ):
            send_error(connection, msg["id"], "not_supported", error("theme_select_required"))
            return
        if not manager.inventory:
            send_error(connection, msg["id"], "not_supported", error(manager.error or "theme_unsupported"))
            return
        try:
            op = msg["op"]
            if op in ("browse", "refresh"):
                result = await catalog.get(refresh=op == "refresh")
                connection.send_result(msg["id"], result)
            else:
                await manager.action(op, msg["theme_id"], catalog)
                connection.send_result(msg["id"])
        except HomeAssistantError as err:
            send_error(connection, msg["id"], "theme_error", err)

    websocket_api.async_register_command(hass, handle)
