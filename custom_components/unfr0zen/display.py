"""Display settings advertised by the thermostat."""

from collections.abc import Callable
import json
import logging
import re
from typing import Any

from homeassistant.components import mqtt
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, EntityCategory
from homeassistant.core import Context, Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.update_coordinator import CoordinatorEntity, DataUpdateCoordinator

from .const import CONF_BASE, CONF_IEEE, CONF_NAME, CONF_TRANSPORT, MATTER, NESTLOCAL, Z2M, ZHA
from .device import thermostat_device
from .link import entity_prefix, link

# ZHA identifies these standard Analog Output and Binary Output clusters by endpoint.
ZHA_OUTPUTS = {
    "screen_timeout": (40, 13),
    "screen_always_on": (41, 16),
    "screen_brightness": (42, 13),
    "screen_brightness_auto": (43, 16),
}
DOMAINS = {
    "theme": "select",
    "screen_always_on": "switch",
    "screen_brightness": "number",
    "screen_brightness_auto": "switch",
    "screen_timeout": "number",
}
# Matter has no writable number: nestlocal offers these as presets in a
# Mode Select, labelled "30 s", "2 min" or "40%", or "Custom" for any other value.
MATTER_PRESETS = ("screen_timeout", "screen_brightness")
PRESET = re.compile(r"(\d+) ?(s|min|%)")


def preset_value(label: str) -> int | None:
    """A preset's seconds or percentage; None for Custom."""
    match = PRESET.fullmatch(label.strip())
    if not match:
        return None
    return int(match[1]) * (60 if match[2] == "min" else 1)


class DisplaySettings(DataUpdateCoordinator[dict[str, Any]]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        super().__init__(hass, logging.getLogger(__name__), name="Thermostat display", config_entry=entry)
        self.data = {}
        self.entry = entry
        self.transport = link(entry)[CONF_TRANSPORT]
        self.online = True
        self.sources: dict[str, str] = {}
        self._reported: dict[str, Any] = {}
        self._theme_inventory: dict[str, Any] = {}
        self._theme_error: str | None = None

    def _source_domain(self, key: str) -> str:
        return "select" if self.transport == MATTER and key in MATTER_PRESETS else DOMAINS[key]

    async def async_start(self) -> None:
        if self.transport in (NESTLOCAL, Z2M):
            base = link(self.entry)[CONF_BASE]
            direct = self.transport == NESTLOCAL
            self.topic = base if direct else f"{base}/{link(self.entry)[CONF_NAME]}"
            state = f"{base}/state" if direct else self.topic
            self.entry.async_on_unload(await mqtt.async_subscribe(self.hass, state, self._received))
            self.entry.async_on_unload(
                await mqtt.async_subscribe(self.hass, f"{self.topic}/availability", self._availability)
            )
            return
        self._watch_entities()

    @callback
    def _received(self, msg: mqtt.ReceiveMessage) -> None:
        if not msg.payload:
            self._reported = {}
            self._update_display({})
            return
        try:
            payload = json.loads(msg.payload)
        except ValueError, TypeError:
            return
        if not isinstance(payload, dict):
            return
        values = {key: payload[key] for key in DOMAINS if key in payload}
        if "themes" in payload:
            catalog = payload["themes"]
            values["themes"] = (
                [item["label"] for item in catalog if isinstance(item, dict) and isinstance(item.get("label"), str)]
                if isinstance(catalog, list)
                else []
            )
        if self.transport == Z2M:
            values = self._reported | values
        self._reported = values
        self._update_display(values)

    @callback
    def update_theme_inventory(self, inventory: dict, error: str | None = None) -> None:
        """Inventory is authoritative for a capable thermostat, even without state."""
        self._theme_inventory = inventory
        self._theme_error = error
        if not self._update_display(self._reported):
            self.async_update_listeners()

    @callback
    def _update_display(self, values: dict) -> bool:
        if self._theme_inventory:
            themes = self._theme_inventory["themes"]
            active = self._theme_inventory["active"]
            values = values | {
                "theme": next((theme["label"] for theme in themes if theme["id"] == active), active),
                "themes": [theme["label"] for theme in themes],
            }
        elif self._theme_error and "theme" not in values:
            # A discovered deployment capability whose controller cannot
            # write it still needs to expose the actionable error in HA.
            values = values | {"theme": None, "themes": []}
        if values != self.data:
            self.async_set_updated_data(values)
            return True
        return False

    @callback
    def _availability(self, msg: mqtt.ReceiveMessage) -> None:
        state = msg.payload
        if self.transport == Z2M:
            try:
                payload = json.loads(state)
            except TypeError, ValueError:
                payload = None
            if isinstance(payload, dict):
                state = payload.get("state")
        self.online = state == "online"
        self.async_update_listeners()

    def _watch_entities(self) -> None:
        """Follow writable controls on the exact ZHA or Matter device, including renames."""
        unsubscribe: Callable[[], None] | None = None

        @callback
        def read(event: Event | None = None) -> None:
            values = {}
            for key, entity_id in self.sources.items():
                state = self.hass.states.get(entity_id)
                if state is None or state.state == STATE_UNAVAILABLE:
                    continue
                values[key] = state.state
                if self._source_domain(key) != DOMAINS[key]:
                    values[key] = preset_value(state.state)
                if key == "theme":
                    values["themes"] = state.attributes.get("options", [])
            self._reported = values
            self._update_display(values)

        @callback
        def bind(event: Event | None = None) -> None:
            nonlocal unsubscribe
            source = thermostat_device(self.hass, link(self.entry))
            entities = er.async_entries_for_device(er.async_get(self.hass), source.id) if source else ()
            sources = {}
            for entity in entities:
                if entity.disabled or entity.platform != self.transport:
                    continue
                for key in DOMAINS:
                    if entity.domain != self._source_domain(key):
                        continue
                    label = "home screen theme" if key == "theme" else key.replace("_", " ")
                    name = (entity.original_name or "").casefold()
                    matches = name == label or name.endswith(f"({label})")
                    if self.transport == ZHA and key in ZHA_OUTPUTS:
                        ep, cluster = ZHA_OUTPUTS[key]
                        matches = matches or entity.unique_id == f"{link(self.entry)[CONF_IEEE]}-{ep}-{cluster}"
                    if matches:
                        sources[key] = entity.entity_id
            if sources == self.sources:
                return
            if unsubscribe:
                unsubscribe()
            self.sources = sources
            unsubscribe = async_track_state_change_event(self.hass, list(sources.values()), read) if sources else None
            read()

        self.entry.async_on_unload(lambda: unsubscribe() if unsubscribe else None)
        self.entry.async_on_unload(self.hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, bind))
        self.entry.async_on_unload(self.hass.bus.async_listen(er.EVENT_ENTITY_REGISTRY_UPDATED, bind))
        bind()

    async def async_write(self, key: str, value: str | int | bool, context: Context | None) -> None:
        if not self.online or key not in self.data:
            raise HomeAssistantError("Display setting unavailable")
        if self.transport in (NESTLOCAL, Z2M):
            if isinstance(value, bool):
                value = "ON" if value else "OFF"
            if self.transport == NESTLOCAL:
                await mqtt.async_publish(self.hass, f"{self.topic}/set/{key}", str(value), qos=1, retain=False)
            else:
                await mqtt.async_publish(self.hass, f"{self.topic}/set", json.dumps({key: value}), retain=False)
            return
        target = {"entity_id": self.sources[key]}
        domain = self._source_domain(key)
        if domain != DOMAINS[key]:
            # The preset nearest the value asked for.
            state = self.hass.states.get(self.sources[key])
            presets = {
                preset_value(option): option
                for option in (state.attributes.get("options", []) if state else [])
                if preset_value(option) is not None
            }
            if not presets:
                raise HomeAssistantError("Display setting unavailable")
            value = presets[min(presets, key=lambda preset: abs(preset - int(value)))]
        if domain == "switch":
            service = "turn_on" if value else "turn_off"
        elif domain == "number":
            service = "set_value"
            target["value"] = value
        else:
            service = "select_option"
            target["option"] = value
        await self.hass.services.async_call(domain, service, target, blocking=True, context=context)


class DisplayEntity(CoordinatorEntity[DisplaySettings]):
    _attr_has_entity_name = True
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, entry: ConfigEntry, key: str) -> None:
        super().__init__(entry.runtime_data.display)
        self.key = key
        self._attr_translation_key = key
        self._attr_unique_id = f"{entity_prefix(entry)}-{key}"
        self.device_entry = entry.runtime_data.device

    @property
    def available(self) -> bool:
        return self.coordinator.online and self.key in self.coordinator.data


def add_display_entities(
    entry: ConfigEntry, add: AddConfigEntryEntitiesCallback, domain: str, entity: type[DisplayEntity]
) -> None:
    """Create each control once its transport reports support."""
    display = entry.runtime_data.display
    added: set[str] = set()

    @callback
    def discover() -> None:
        keys = [k for k in display.data if DOMAINS.get(k) == domain and k not in added]
        if keys:
            added.update(keys)
            add([entity(entry, key) for key in keys])

    entry.async_on_unload(display.async_add_listener(discover))
    discover()
