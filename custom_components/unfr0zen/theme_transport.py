"""Carry the theme deployment protocol over the thermostat's selected transport."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import contextlib
import datetime as dt
import json
from typing import Protocol
from uuid import uuid4

from homeassistant.components import mqtt
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_track_time_interval

from .const import CONF_BASE, CONF_IEEE, CONF_NAME, CONF_TRANSPORT, NESTLOCAL
from .errors import error
from .link import link

ZIGBEE_THEME_CLUSTER = "64516"
INVENTORY_KEY = "theme_install_inventory"
STATUS_KEY = "theme_install_status"
PROTOCOL_KEY = "theme_install_protocol"


class ThemeTransport(Protocol):
    timeout: float | None
    chunk_limit: int
    online: bool
    error: str | None

    async def start(self, inventory: Callable, status: Callable, changed: Callable, busy: Callable) -> None: ...
    async def send(self, request: dict) -> None: ...
    def refresh(self) -> None: ...


class MqttThemeTransport:
    """Direct nestlocal MQTT, or Zigbee2MQTT's converter and device state."""

    def __init__(self, hass: HomeAssistant, entry) -> None:
        self.hass = hass
        self.entry = entry
        self.direct = link(entry)[CONF_TRANSPORT] == NESTLOCAL
        self.base = link(entry)[CONF_BASE]
        self.topic = self.base if self.direct else f"{self.base}/{link(entry)[CONF_NAME]}"
        self.timeout = None if self.direct else 60
        self.chunk_limit = 16384 if self.direct else 512
        self.online = True
        self.error = None
        self.supported: bool | None = None
        self.query: asyncio.Task | None = None
        self.request_id: str | None = None

    async def start(self, inventory: Callable, status: Callable, changed: Callable, busy: Callable) -> None:
        self.inventory, self.status, self.changed, self.busy = inventory, status, changed, busy
        if self.direct:
            subscriptions = (
                (f"{self.topic}/theme_install/status", self._direct_status),
                (f"{self.topic}/theme_install/inventory", self._direct_inventory),
            )
        else:
            subscriptions = (
                (self.topic, self._state),
                (f"{self.base}/bridge/devices", self._devices),
            )
        for topic, handler in (*subscriptions, (f"{self.topic}/availability", self._availability)):
            self.entry.async_on_unload(await mqtt.async_subscribe(self.hass, topic, handler, qos=1))
        if not self.direct:
            self.entry.async_on_unload(async_track_time_interval(self.hass, self.refresh, dt.timedelta(minutes=5)))

    async def send(self, request: dict) -> None:
        if not self.online:
            raise error("theme_offline")
        if self.direct:
            topic = f"{self.topic}/set/theme_install"
            payload = request
        else:
            topic = f"{self.topic}/set"
            # Z2M merges cached state into unrelated reports. A job UUID is
            # not sufficient to distinguish a retry from its previous error.
            request_id = str(uuid4())
            if request.get("op") != "inventory":
                self.request_id = request_id
            payload = {"theme_install": request | {"request_id": request_id}}
        await mqtt.async_publish(self.hass, topic, json.dumps(payload), qos=1, retain=False)

    @callback
    def _direct_inventory(self, message) -> None:
        with contextlib.suppress(ValueError, TypeError):
            self.inventory(json.loads(message.payload) if message.payload else {})

    @callback
    def _direct_status(self, message) -> None:
        if not message.retain:
            with contextlib.suppress(ValueError, TypeError):
                self.status(json.loads(message.payload))

    @callback
    def _state(self, message) -> None:
        try:
            payload = json.loads(message.payload) if message.payload else {}
        except ValueError, TypeError:
            return
        if not isinstance(payload, dict) or self.supported is False:
            # A bridge interview without the cluster is authoritative over
            # Z2M's merged (possibly stale) device state.
            return
        if payload.get(PROTOCOL_KEY) == 1:
            self._capability(True)
        if INVENTORY_KEY in payload:
            if isinstance(payload[INVENTORY_KEY], dict) and payload[INVENTORY_KEY].get("protocol") == 1:
                # As the bridge's device list does, whichever comes first: the
                # unit is asked for its inventory once it is known to have one.
                self._capability(True)
            self.inventory(payload[INVENTORY_KEY])
        status = payload.get(STATUS_KEY)
        if (
            not message.retain
            and isinstance(status, dict)
            and self.request_id is not None
            and status.get("request_id") == self.request_id
        ):
            self.status(status)

    @callback
    def _devices(self, message) -> None:
        try:
            devices = json.loads(message.payload)
        except ValueError, TypeError:
            return
        if not isinstance(devices, list):
            return
        for device in devices:
            if not isinstance(device, dict) or device.get("ieee_address") != link(self.entry)[CONF_IEEE]:
                continue
            endpoint = (device.get("endpoints") or {}).get("1") or {}
            clusters = (endpoint.get("clusters") or {}).get("input") or []
            exposes = (device.get("definition") or {}).get("exposes") or []
            self._capability(
                ZIGBEE_THEME_CLUSTER in (str(cluster) for cluster in clusters)
                or any(isinstance(expose, dict) and expose.get("property") == PROTOCOL_KEY for expose in exposes)
            )
            return
        self._capability(False)

    @callback
    def _capability(self, supported: bool) -> None:
        if self.supported == supported:
            return
        self.supported = supported
        if supported:
            self._query_inventory()
        else:
            self.inventory({})

    @callback
    def _availability(self, message) -> None:
        value = message.payload
        if not self.direct:
            try:
                decoded = json.loads(value)
                if isinstance(decoded, dict):
                    value = decoded.get("state")
            except ValueError, TypeError:
                pass
        online = value == "online"
        if self.online == online:
            return
        self.online = online
        self.changed()
        if online and not self.direct and self.supported:
            self._query_inventory()

    @callback
    def refresh(self, _now=None) -> None:
        if not self.direct and self.supported:
            self._query_inventory()

    @callback
    def _query_inventory(self) -> None:
        if not self.online or self.busy() or (self.query and not self.query.done()):
            return
        self.query = self.entry.async_create_background_task(self.hass, self._inventory_query(), "Theme inventory")

    async def _inventory_query(self) -> None:
        # Availability or the next inventory poll will try again.
        with contextlib.suppress(HomeAssistantError):
            await self.send({"op": "inventory"})
