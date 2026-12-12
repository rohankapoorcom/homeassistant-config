"""Read-only status of the thermostat's unfr0zen firmware update, and an
update for each catalogue theme installed on it."""

from collections.abc import Callable, Mapping
import json
from typing import Any

from homeassistant.components import mqtt
from homeassistant.components.update import UpdateDeviceClass, UpdateEntity, UpdateEntityFeature
from homeassistant.const import STATE_UNAVAILABLE, EntityCategory
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_interval

from . import ScheduleConfigEntry
from .const import CONF_BASE, CONF_NAME, CONF_TRANSPORT, NESTLOCAL, Z2M
from .device import thermostat_device
from .link import entity_prefix, link, per_link
from .themes import CATALOG_DELAY, CATALOG_REFRESH, ThemeCatalog, manifest_for, theme_catalog

THEMES_URL = "https://github.com/unfr0zen/themes/tree/main/themes/"


async def _setup_connection(
    hass: HomeAssistant, entry: ScheduleConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    async_add_entities([ThermostatUpdate(entry)])
    if entry.runtime_data.themes is not None:
        _follow_themes(hass, entry, async_add_entities)


def _theme_unique_id(entry: ScheduleConfigEntry, theme_id: str) -> str:
    return f"{entity_prefix(entry)}-theme_update-{theme_id}"


@callback
def _follow_themes(
    hass: HomeAssistant, entry: ScheduleConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """An update entity for each catalogue theme the thermostat has, added
    and removed as its inventory changes. The catalogue is fetched
    CATALOG_DELAY after setup, out of Home Assistant's start, then every
    CATALOG_REFRESH for new releases."""
    manager = entry.runtime_data.themes
    catalog = theme_catalog(hass)
    registry = er.async_get(hass)
    prefix = _theme_unique_id(entry, "")
    shown: set[str] = set()

    @callback
    def follow() -> None:
        # No inventory says nothing about the themes: they stay, unavailable.
        if not manager.inventory:
            return
        managed = {theme["id"] for theme in manager.inventory["themes"] if theme["source"] == "managed"}
        for entity in er.async_entries_for_config_entry(registry, entry.config_entry.entry_id):
            if (
                entity.domain == "update"
                and entity.unique_id.startswith(prefix)
                and entity.unique_id.removeprefix(prefix) not in managed
            ):
                registry.async_remove(entity.entity_id)
        shown.intersection_update(managed)
        new = sorted(managed - shown)
        shown.update(new)
        if new:
            async_add_entities([ThemeUpdate(entry, theme_id, catalog) for theme_id in new])

    async def load(_now: Any) -> None:
        if manager.inventory:
            await catalog.get()

    async def refresh(_now: Any) -> None:
        if manager.inventory:
            await catalog.get(refresh=True)

    entry.async_on_unload(entry.runtime_data.display.async_add_listener(follow))
    entry.async_on_unload(async_call_later(hass, CATALOG_DELAY, load))
    entry.async_on_unload(async_track_time_interval(hass, refresh, CATALOG_REFRESH))
    follow()


class ThermostatUpdate(UpdateEntity):
    _attr_has_entity_name = True
    _attr_name = "unfr0zen"
    _attr_device_class = UpdateDeviceClass.FIRMWARE
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_supported_features = UpdateEntityFeature.PROGRESS
    _attr_should_poll = False
    _attr_available = False

    def __init__(self, entry: ScheduleConfigEntry) -> None:
        self.entry = entry
        self.device_entry = entry.runtime_data.device
        self._attr_unique_id = f"{entity_prefix(entry)}-firmware_update"

    @callback
    def _show(self, values: Mapping[str, Any] | None) -> None:
        self._attr_available = values is not None
        values = values or {}
        installed = values.get("installed_version")
        latest = values.get("latest_version")
        self._attr_installed_version = str(installed) if isinstance(installed, (str, int)) else None
        self._attr_latest_version = str(latest) if isinstance(latest, (str, int)) else None
        self._attr_release_url = values.get("release_url")
        self._attr_in_progress = values.get("in_progress", False)
        self._attr_update_percentage = values.get("update_percentage")
        self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        data = link(self.entry)
        if data[CONF_TRANSPORT] in (NESTLOCAL, Z2M):
            direct = data[CONF_TRANSPORT] == NESTLOCAL
            topic = f"{data[CONF_BASE]}/update" if direct else f"{data[CONF_BASE]}/{data[CONF_NAME]}"

            @callback
            def received(msg: mqtt.ReceiveMessage) -> None:
                if not msg.payload:
                    self._show(None)
                    return
                try:
                    payload = json.loads(msg.payload)
                except ValueError, TypeError:
                    return
                if not isinstance(payload, dict):
                    return
                if direct:
                    self._show(payload if "installed_version" in payload else None)
                elif "update" in payload:
                    ota = payload["update"]
                    self._show(
                        ota
                        | {
                            "in_progress": ota.get("state") == "updating",
                            "update_percentage": ota.get("progress"),
                        }
                        if isinstance(ota, dict)
                        else None
                    )

            self.async_on_remove(await mqtt.async_subscribe(self.hass, topic, received))
            return

        # ZHA and Matter expose their firmware update on the source device.
        source_id: str | None = None
        unsubscribe: Callable[[], None] | None = None

        @callback
        def refresh(event: Event | None = None) -> None:
            state = self.hass.states.get(source_id) if source_id else None
            self._show(state.attributes if state and state.state != STATE_UNAVAILABLE else None)

        @callback
        def bind(event: Event | None = None) -> None:
            nonlocal source_id, unsubscribe
            if (
                event
                and event.event_type == er.EVENT_ENTITY_REGISTRY_UPDATED
                and not event.data["entity_id"].startswith("update.")
            ):
                return
            source = thermostat_device(self.hass, link(self.entry))
            entities = er.async_entries_for_device(er.async_get(self.hass), source.id) if source else ()
            entity_id = next(
                (
                    e.entity_id
                    for e in entities
                    if e.domain == "update" and e.original_device_class == UpdateDeviceClass.FIRMWARE and not e.disabled
                ),
                None,
            )
            if entity_id == source_id:
                return
            if unsubscribe:
                unsubscribe()
            source_id = entity_id
            unsubscribe = async_track_state_change_event(self.hass, entity_id, refresh) if entity_id else None
            refresh()

        self.async_on_remove(lambda: unsubscribe() if unsubscribe else None)
        self.async_on_remove(self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, bind))
        self.async_on_remove(self.hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, bind))
        bind()


class ThemeUpdate(UpdateEntity):
    """A catalogue theme installed on the thermostat. The catalogue's signed
    package is its release: installing it sends that package, as the themes
    card does."""

    _attr_has_entity_name = True
    _attr_translation_key = "theme"
    _attr_supported_features = UpdateEntityFeature.INSTALL | UpdateEntityFeature.PROGRESS
    _attr_should_poll = False

    def __init__(self, entry: ScheduleConfigEntry, theme_id: str, catalog: ThemeCatalog) -> None:
        self.entry = entry
        self.theme_id = theme_id
        self.catalog = catalog
        self.manager = entry.runtime_data.themes
        self.device_entry = entry.runtime_data.device
        self._attr_unique_id = _theme_unique_id(entry, theme_id)
        self._attr_release_url = THEMES_URL + theme_id
        installed = self._installed
        self._attr_translation_placeholders = {"theme": installed["label"] if installed else theme_id}

    @property
    def _installed(self) -> dict | None:
        themes = self.manager.inventory.get("themes", ())
        return next((t for t in themes if t["id"] == self.theme_id and t["source"] == "managed"), None)

    @property
    def available(self) -> bool:
        return self._installed is not None and self.manager.online

    @property
    def installed_version(self) -> str | None:
        installed = self._installed
        return installed.get("version") if installed else None

    @property
    def latest_version(self) -> str | None:
        release = self.catalog.item(self.theme_id)
        return release["version"] if release else self.installed_version

    @property
    def title(self) -> str | None:
        release = self.catalog.item(self.theme_id)
        return release["name"] if release else None

    @property
    def release_summary(self) -> str | None:
        release = self.catalog.item(self.theme_id)
        return release["description"][:255] if release else None

    @property
    def entity_picture(self) -> str | None:
        release = self.catalog.item(self.theme_id)
        return release["preview"] if release else super().entity_picture

    @property
    def in_progress(self) -> bool:
        progress = self.manager.progress
        return (
            self.manager.busy
            and progress.get("id") == self.theme_id
            and progress.get("state") in ("downloading", "receiving")
        )

    @property
    def update_percentage(self) -> int | None:
        progress = self.manager.progress
        if not self.in_progress or progress.get("state") != "receiving" or not progress.get("size"):
            return None
        return int(progress["offset"] * 100 / progress["size"])

    def version_is_newer(self, latest_version: str, installed_version: str) -> bool:
        """Out of date when the installed revision is not the catalogue's
        package; by version where the thermostat reports no digest."""
        release, installed = self.catalog.item(self.theme_id), self._installed
        if release is None or installed is None:
            return False
        if installed.get("sha256"):
            return manifest_for(release)["sha256"] != installed["sha256"]
        return super().version_is_newer(latest_version, installed_version)

    async def async_install(self, version: str | None, backup: bool, **kwargs: Any) -> None:
        await self.manager.install(self.theme_id, self.catalog)

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self.entry.runtime_data.display.async_add_listener(self.async_write_ha_state))
        self.async_on_remove(self.catalog.async_add_listener(self.async_write_ha_state))


async_setup_entry = per_link(_setup_connection)
