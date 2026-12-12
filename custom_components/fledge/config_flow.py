"""Setting Fledge up: which thermostat, and which devices it shows."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er, selector
from homeassistant.helpers.service_info.mqtt import MqttServiceInfo

from . import cards, faces
from .const import (CONF_ROOMS, wants_rooms, DOCS, CONF_CAMERAS, CONF_ALERT_SOUND, CONF_SETTINGS_PIN, CONF_SHOW_SETTINGS, SOUNDS, CONF_FACES, CONF_FOCUS, FOCUS_DOMAIN, CONF_LIMITS, CONF_GLANCE_SETTINGS, CONF_ALARMS, CONF_CARD_IDLE, CONF_DIM_OFF, CONF_SHOW_THERMOSTAT, CONF_OUTDOOR, CONF_ROOM_SENSOR, CONF_ENTITIES, CONF_FAR, CONF_GLANCE, CONF_NAMES, CONF_NEAR, CONF_SERIAL, CONF_THERMOSTAT,
                    CONF_WEATHER, CONF_WAKE, CONF_WAKE_DEVICE, DOMAIN, DOMAINS, FAR_DARK, FAR_GLANCE, FAR_WAKE, NEAR_GLANCE,
                    NEAR_NONE, NEAR_WAKE, TOPIC_PREFIX, WAKE_AUTO, WAKE_CHOOSER, WAKE_THERMOSTAT, presence)


def thermostats(hass: HomeAssistant) -> dict[str, dr.DeviceEntry]:
    """Nests running Fledge that Home Assistant knows, by serial: the devices
    nestlocal announces over MQTT discovery."""
    found = {}
    devices = dr.async_get(hass)
    for mqtt_entry in hass.config_entries.async_entries("mqtt"):
        for device in dr.async_entries_for_config_entry(devices, mqtt_entry.entry_id):
            # An identifier is (domain, id), or longer for some integrations.
            for identifier in device.identifiers:
                if len(identifier) >= 2 and identifier[0] == "mqtt" and str(identifier[1]).startswith("nestlocal_"):
                    serial = device.serial_number or str(identifier[1]).removeprefix("nestlocal_").upper()
                    found[serial] = device
    return found


def _own_entities(hass: HomeAssistant, serial: str) -> list[str]:
    """The thermostat's own entities: not offered as other thermostats."""
    device = thermostats(hass).get(serial)
    if device is None:
        return []
    return [e.entity_id for e in er.async_entries_for_device(er.async_get(hass), device.id)]


def _cards_schema(hass: HomeAssistant, serial: str, current: dict[str, Any]) -> vol.Schema:
    """The devices, a card each in the order given, and what it wakes to."""
    devices = selector.EntitySelector(selector.EntitySelectorConfig(
        domain=DOMAINS, multiple=True, reorder=True, exclude_entities=_own_entities(hass, serial)))
    wake = selector.SelectSelector(selector.SelectSelectorConfig(
        options=[WAKE_CHOOSER, WAKE_AUTO, WAKE_THERMOSTAT], translation_key="wake", mode=selector.SelectSelectorMode.LIST))
    device = selector.EntitySelector(selector.EntitySelectorConfig(domain=DOMAINS))
    far, near, idle = presence(current)
    thermometer = selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="temperature"))
    choose = lambda key, options: selector.SelectSelector(selector.SelectSelectorConfig(  # noqa: E731
        options=options, translation_key=key, mode=selector.SelectSelectorMode.LIST))
    # Glance faces and the Focus card aren't entities to pick: the panel's
    # (kept by the options flow).
    picked = [e for e in current.get(CONF_ENTITIES, []) if not faces.is_ours(e)]
    return vol.Schema({
        vol.Optional(CONF_ENTITIES, description={"suggested_value": picked}): devices,
        vol.Required(CONF_WAKE, default=current.get(CONF_WAKE, WAKE_CHOOSER)): wake,
        vol.Optional(CONF_WAKE_DEVICE, description={"suggested_value": current.get(CONF_WAKE_DEVICE)}): device,
        vol.Required(CONF_FAR, default=far): choose(CONF_FAR, [FAR_GLANCE, FAR_WAKE, FAR_DARK]),
        vol.Required(CONF_NEAR, default=near): choose(CONF_NEAR, [NEAR_WAKE, NEAR_GLANCE, NEAR_NONE]),
        vol.Required(CONF_CARD_IDLE, default=idle): selector.NumberSelector(selector.NumberSelectorConfig(
            min=5, max=600, step=1, unit_of_measurement="s", mode=selector.NumberSelectorMode.BOX)),
        vol.Required(CONF_DIM_OFF, default=current.get(CONF_DIM_OFF, True)): selector.BooleanSelector(),
        vol.Required(CONF_SHOW_THERMOSTAT, default=current.get(CONF_SHOW_THERMOSTAT, True)): selector.BooleanSelector(),
        vol.Optional(CONF_WEATHER, description={"suggested_value": current.get(CONF_WEATHER)}):
            selector.EntitySelector(selector.EntitySelectorConfig(domain="weather")),
        vol.Optional(CONF_OUTDOOR, description={"suggested_value": current.get(CONF_OUTDOOR)}): thermometer,
        vol.Optional(CONF_ROOM_SENSOR, description={"suggested_value": current.get(CONF_ROOM_SENSOR)}): thermometer,
    })


def options_from(user_input: dict[str, Any], names: dict[str, str] | None = None,
                 alarms: dict[str, Any] | None = None, limits: dict[str, Any] | None = None) -> dict[str, Any]:
    """The entry's options from the form's (or the panel's) answers, and
    the cards' names on the Nest, alarms' settings and rings' limits: only
    for cards still shown. The thermostat's place is kept within the cards."""
    options = {CONF_ENTITIES: list(user_input.get(CONF_ENTITIES) or []),
               CONF_WAKE: user_input.get(CONF_WAKE, WAKE_CHOOSER)}
    if user_input.get(CONF_WAKE_DEVICE):
        options[CONF_WAKE_DEVICE] = user_input[CONF_WAKE_DEVICE]
    far, near, idle = presence(user_input)
    options[CONF_FAR], options[CONF_NEAR] = far, near
    if far == FAR_GLANCE:
        options[CONF_GLANCE] = True
    if user_input.get(CONF_CARD_IDLE):
        options[CONF_CARD_IDLE] = max(5, min(600, int(idle)))
    if user_input.get(CONF_DIM_OFF) is False:
        options[CONF_DIM_OFF] = False
    if user_input.get(CONF_SHOW_THERMOSTAT) is False:
        options[CONF_SHOW_THERMOSTAT] = False
    for key in (CONF_WEATHER, CONF_OUTDOOR, CONF_ROOM_SENSOR, CONF_GLANCE_SETTINGS):
        if user_input.get(key):
            options[key] = user_input[key]
    place = user_input.get(CONF_THERMOSTAT)
    if isinstance(place, int) and place > 0:
        options[CONF_THERMOSTAT] = min(place, len(options[CONF_ENTITIES]))
    names = {k: v for k, v in (names or {}).items() if k in options[CONF_ENTITIES] and v}
    if names:
        options[CONF_NAMES] = names
    alarms = {k: v for k, v in (alarms or {}).items() if k in options[CONF_ENTITIES] and v}
    if alarms:
        options[CONF_ALARMS] = alarms
    kept = {k: v for k, v in (user_input.get(CONF_FACES) or {}).items() if k in options[CONF_ENTITIES]}
    if kept:
        options[CONF_FACES] = kept
    # The Focus card's settings, while it's among the cards.
    if user_input.get(CONF_FOCUS) and any(str(e).startswith(f"{FOCUS_DOMAIN}.") for e in options[CONF_ENTITIES]):
        options[CONF_FOCUS] = user_input[CONF_FOCUS]
    limits = cards.limit_settings(limits, options[CONF_ENTITIES])
    if limits:
        options[CONF_LIMITS] = limits
    # Protocol 17's: cameras' names left off, the notifications' sound, the
    # Settings PIN (only ever as its salted hash) and Settings hidden.
    cameras = cards.camera_settings(user_input.get(CONF_CAMERAS), options[CONF_ENTITIES])
    if cameras:
        options[CONF_CAMERAS] = cameras
    if user_input.get(CONF_ALERT_SOUND) in SOUNDS and user_input[CONF_ALERT_SOUND] != "chime":
        options[CONF_ALERT_SOUND] = user_input[CONF_ALERT_SOUND]
    if pin := cards.settings_lock(user_input.get(CONF_SETTINGS_PIN)):
        options[CONF_SETTINGS_PIN] = pin
    if user_input.get(CONF_SHOW_SETTINGS) is False:
        options[CONF_SHOW_SETTINGS] = False
    # Rooms on the dials (#26), for climates still among the cards and the
    # Nest's own card.
    if rooms := cards.room_settings(user_input.get(CONF_ROOMS), options[CONF_ENTITIES]):
        options[CONF_ROOMS] = rooms
    return options


def with_faces(picked: list[str], before: list[str]) -> list[str]:
    """The devices picked in the options flow, with the glance faces (and
    the Focus card) that were among the cards back where they were."""
    out = [e for e in picked if not faces.is_ours(e)]
    for place, entity in enumerate(before):
        if faces.is_ours(entity):
            out.insert(min(place, len(out)), entity)
    return out


def _title(hass: HomeAssistant, serial: str) -> str:
    device = thermostats(hass).get(serial)
    name = device and (device.name_by_user or device.name)
    return f"{name or 'Nest Thermostat'} ({serial})"


class FledgeConfigFlow(ConfigFlow, domain=DOMAIN):
    """A Nest found over MQTT or chosen from the list, then its devices."""

    VERSION = 1

    def __init__(self) -> None:
        self._serial: str | None = None

    async def async_step_mqtt(self, discovery_info: MqttServiceInfo) -> ConfigFlowResult:
        """A Nest running Fledge came online: nestlocal/<serial>/availability."""
        parts = discovery_info.topic.split("/")
        if len(parts) != 3 or parts[0] != TOPIC_PREFIX or not parts[1]:
            return self.async_abort(reason="not_fledge")
        self._serial = parts[1]
        await self.async_set_unique_id(self._serial)
        self._abort_if_unique_id_configured()
        self.context["title_placeholders"] = {"serial": self._serial}
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return await self.async_step_cards()
        return self.async_show_form(step_id="confirm", description_placeholders={"serial": self._serial or ""})

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        configured = {entry.unique_id for entry in self._async_current_entries()}
        choices = {serial: _title(self.hass, serial)
                   for serial in thermostats(self.hass) if serial not in configured}
        if not choices:
            return self.async_abort(reason="no_thermostats")
        if user_input is not None:
            self._serial = user_input[CONF_SERIAL]
            # Chosen by hand while its discovery waits: this one goes ahead.
            await self.async_set_unique_id(self._serial, raise_on_progress=False)
            self._abort_if_unique_id_configured()
            return await self.async_step_cards()
        return self.async_show_form(step_id="user", data_schema=vol.Schema({
            vol.Required(CONF_SERIAL): vol.In(choices),
        }), description_placeholders={"docs": DOCS})

    async def async_step_cards(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        assert self._serial is not None
        if user_input is not None:
            return self.async_create_entry(title=_title(self.hass, self._serial),
                                           data={CONF_SERIAL: self._serial}, options=options_from(user_input))
        return self.async_show_form(step_id="cards", data_schema=_cards_schema(self.hass, self._serial, {}),
                                    description_placeholders={"docs": DOCS})

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return FledgeOptionsFlow()


# The panel's own settings, which the options flow keeps as they are.
KEPT = (CONF_CAMERAS, CONF_ALERT_SOUND, CONF_SETTINGS_PIN, CONF_SHOW_SETTINGS, CONF_ROOMS)


class FledgeOptionsFlow(OptionsFlow):
    """Changing which devices the thermostat shows, and what it wakes to."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            # Names, the thermostat's place and rings' limits are the panel's: kept.
            names = self.config_entry.options.get(CONF_NAMES)
            place = self.config_entry.options.get(CONF_THERMOSTAT)
            alarms = self.config_entry.options.get(CONF_ALARMS)
            # The glance's settings are the panel's too, and its faces.
            glance = self.config_entry.options.get(CONF_GLANCE_SETTINGS)
            before = list(self.config_entry.options.get(CONF_ENTITIES, []))
            entities = with_faces(list(user_input.get(CONF_ENTITIES) or []), before)
            return self.async_create_entry(data=options_from({**user_input, CONF_ENTITIES: entities, CONF_THERMOSTAT: place,
                                                              CONF_GLANCE_SETTINGS: glance,
                                                              CONF_FACES: self.config_entry.options.get(CONF_FACES),
                                                              CONF_FOCUS: self.config_entry.options.get(CONF_FOCUS),
                                                              **{k: self.config_entry.options.get(k) for k in KEPT}}, names, alarms,
                                                             self.config_entry.options.get(CONF_LIMITS)))
        serial = self.config_entry.data[CONF_SERIAL]
        return self.async_show_form(step_id="init",
                                    data_schema=_cards_schema(self.hass, serial, dict(self.config_entry.options)),
                                    description_placeholders={"docs": DOCS})
