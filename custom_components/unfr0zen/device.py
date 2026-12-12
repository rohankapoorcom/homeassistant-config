"""Identity of the thermostat behind a schedule entry."""

from collections.abc import Mapping
import json
from typing import Any

from homeassistant.components import mqtt
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import (
    CONF_BASE,
    CONF_DEVICE,
    CONF_IEEE,
    CONF_NAME,
    CONF_TRANSPORT,
    DOMAIN,
    MATTER,
    NESTLOCAL,
    Z2M,
    ZHA,
)
from .link import link

CONNECTION = {NESTLOCAL: "MQTT", Z2M: "Zigbee", ZHA: "Zigbee", MATTER: "Matter"}


def thermostat_device(hass: HomeAssistant, data: Mapping[str, Any]) -> dr.DeviceEntry | None:
    """The unit's device, which the integration it talks through owns."""
    registry = dr.async_get(hass)
    transport = data[CONF_TRANSPORT]
    if transport == MATTER:
        return registry.async_get(data[CONF_DEVICE])
    if transport == NESTLOCAL:
        identifier = ("mqtt", f"nestlocal_{data[CONF_BASE].rsplit('/', 1)[-1].lower()}")
    elif transport == Z2M:
        identifier = ("mqtt", f"zigbee2mqtt_{data[CONF_IEEE]}")
    else:
        identifier = (ZHA, data[CONF_IEEE])
    # Identifiers are unique within the config entry that owns the device.
    for owner in hass.config_entries.async_entries(identifier[0]):
        if device := registry.async_get_device_by_identifier(identifier, owner.entry_id):
            return device
    return None


def thermostat_name(data: Mapping[str, Any], device: dr.DeviceEntry | None) -> str:
    """The device's display name, including any name set in Home Assistant."""
    transport = data[CONF_TRANSPORT]
    name = (device.name_by_user or device.name) if device else None
    if transport == NESTLOCAL and name == data[CONF_BASE]:
        name = None
    if transport == Z2M and (not name or name == data[CONF_NAME]):
        name = data[CONF_NAME].rsplit("/", 1)[-1]
    return name or "Nest Thermostat"


def thermostat_title(data: Mapping[str, Any], device: dr.DeviceEntry | None) -> str:
    return f"{thermostat_name(data, device)} · {CONNECTION[data[CONF_TRANSPORT]]}"


def default_name(hass: HomeAssistant, config_entry: ConfigEntry) -> str:
    """The unit's name as its first connection's source device gives it."""
    from .link import stored

    found = stored(config_entry)
    return thermostat_name(found[0], thermostat_device(hass, found[0])) if found else config_entry.title


def unit_name(hass: HomeAssistant, config_entry: ConfigEntry) -> str:
    """The unit's name: its entry's title, which the user can rename it by."""
    return config_entry.title or default_name(hass, config_entry)


def register_thermostat(hass: HomeAssistant, entry: Any) -> dr.DeviceEntry:
    """Register a connection's unfr0zen device, named after the unit and its
    protocol, and follow its transport's metadata. `entry` is the connection's Link."""
    from .link import protocol

    registry = dr.async_get(hass)
    owner = entry.config_entry.entry_id
    identifier = (DOMAIN, entry.entry_id)
    existing = registry.async_get_device_by_identifier(identifier, owner)

    def sync(source: dr.DeviceEntry | None, existing: dr.DeviceEntry | None) -> dr.DeviceEntry:
        identity = source or existing
        name = f"{unit_name(hass, entry.config_entry)} · {protocol(entry)}"
        # Zigbee devices carry no serial: the one the unit reported stays.
        serial = (identity.serial_number if identity else None) or (existing.serial_number if existing else None)
        if not serial and link(entry)[CONF_TRANSPORT] == NESTLOCAL:
            serial = link(entry)[CONF_BASE].rsplit("/", 1)[-1]
        return registry.async_get_or_create(
            config_entry_id=owner,
            identifiers={identifier},
            name=name,
            serial_number=serial,
            manufacturer=identity.manufacturer if identity else None,
            hw_version=identity.hw_version if identity else None,
            sw_version=(source.sw_version if source else None) or (existing.sw_version if existing else None),
            # HA renders its expandable device row as area, model, entity count.
            model=serial,
            via_device_id=source.id if source else None,
        )

    source = thermostat_device(hass, link(entry))
    device = sync(source, existing)
    if source and source.area_id and not device.area_id:
        registry.async_update_device(device.id, area_id=source.area_id)

    def place_calendars(source: dr.DeviceEntry | None) -> None:
        entities = er.async_get(hass)
        for entity in er.async_entries_for_config_entry(entities, owner):
            if not entity.unique_id.startswith(entry.unique_id):
                continue
            if entity.domain == "calendar" and entity.device_id in (None, device.id):
                target = source.id if source else None
                if target != entity.device_id:
                    entities.async_update_entity(entity.entity_id, device_id=target)

    place_calendars(source)

    @callback
    def changed(event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        current = registry.async_get(device.id)
        if current is None:
            return
        if event.data["device_id"] == current.id:
            return
        source = thermostat_device(hass, link(entry))
        if source is None or source.id != event.data["device_id"]:
            return
        sync(source, current)
        if source.id != current.via_device_id:
            place_calendars(source)
        previous = event.data.get("changes", {})
        follows_area = current.area_id is None or current.area_id == previous.get("area_id")
        if follows_area and current.area_id != source.area_id:
            registry.async_update_device(current.id, area_id=source.area_id)

    entry.async_on_unload(hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, changed))
    return device


@callback
def learn_serial(hass: HomeAssistant, device: dr.DeviceEntry, serial: Any) -> None:
    """The serial a Zigbee unit reports, which tells it apart over every transport."""
    registry = dr.async_get(hass)
    current = registry.async_get(device.id)
    if current and isinstance(serial, str) and serial and current.serial_number != serial:
        registry.async_update_device(device.id, serial_number=serial, model=serial)
        # Another entry may be the same unit over another transport.
        from .merge import async_merge

        hass.async_create_background_task(async_merge(hass), "unfr0zen merge")


async def track_mqtt_firmware(hass: HomeAssistant, entry: ConfigEntry, device: dr.DeviceEntry) -> None:
    """Read firmware from nestlocal state or the Zigbee2MQTT bridge device list,
    and over Zigbee2MQTT the serial from the unit's state."""
    registry = dr.async_get(hass)
    direct = link(entry)[CONF_TRANSPORT] == NESTLOCAL
    topic = f"{link(entry)[CONF_BASE]}/" + ("state" if direct else "bridge/devices")

    @callback
    def received(msg: mqtt.ReceiveMessage) -> None:
        try:
            payload = json.loads(msg.payload)
        except ValueError, TypeError:
            return
        if direct and isinstance(payload, dict):
            version = payload.get("current_version")
        elif not direct and isinstance(payload, list):
            version = next(
                (
                    unit.get("software_build_id")
                    for unit in payload
                    if isinstance(unit, dict) and unit.get("ieee_address") == link(entry)[CONF_IEEE]
                ),
                None,
            )
        else:
            return
        current = registry.async_get(device.id)
        if current and isinstance(version, str) and version and current.sw_version != version:
            registry.async_update_device(device.id, sw_version=version)

    entry.async_on_unload(await mqtt.async_subscribe(hass, topic, received))
    if direct:
        return

    @callback
    def state(msg: mqtt.ReceiveMessage) -> None:
        try:
            payload = json.loads(msg.payload)
        except ValueError, TypeError:
            return
        if isinstance(payload, dict):
            learn_serial(hass, device, payload.get("serial_number"))

    entry.async_on_unload(await mqtt.async_subscribe(hass, f"{link(entry)[CONF_BASE]}/{link(entry)[CONF_NAME]}", state))
