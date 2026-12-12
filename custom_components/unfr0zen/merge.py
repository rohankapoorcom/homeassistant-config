"""One entry per unit: its connections in its data, each with its own device.

Entries found to be the same unit, by the serial each reports, become the one
with the best connection: the others' connections, devices and entities move
to it, keeping their ids, and only the emptied entries go.
"""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
import logging
import re
from typing import Any

from homeassistant.config_entries import SOURCE_IGNORE, ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import CONF_BASE, CONF_TRANSPORT, DOMAIN, MATTER, NESTLOCAL, Z2M, ZHA
from .device import thermostat_device
from .link import CONF_CONNECTIONS, CONF_KEY, CONF_PREFIX, Link, connection_key, links, stored

_LOGGER = logging.getLogger(__name__)

VERSION = 3

# The connections in the order they are preferred: nestlocal's own MQTT
# carries every setting and the fastest theme transfers, then Matter over
# Wi-Fi, then Zigbee.
PREFERENCE = (NESTLOCAL, MATTER, Z2M, ZHA)


def rank(connection: Mapping[str, Any]) -> int:
    return PREFERENCE.index(connection[CONF_TRANSPORT])


def connections(entry: ConfigEntry) -> list[Mapping[str, Any]]:
    """The entry's connections, best first."""
    found = stored(entry)
    return sorted(found, key=rank)


def connection_serial(hass: HomeAssistant, connection: Mapping[str, Any]) -> str | None:
    """The serial a connection names: nestlocal's topic ends in it, a Matter
    device reports it; Zigbee devices carry none."""
    if connection[CONF_TRANSPORT] == NESTLOCAL:
        return connection[CONF_BASE].rsplit("/", 1)[-1].upper() or None
    source = thermostat_device(hass, connection)
    return source.serial_number.upper() if source and source.serial_number else None


def entry_serial(hass: HomeAssistant, entry: ConfigEntry) -> str | None:
    """The unit's serial: from a connection, or the one a Zigbee unit reported
    and its unfr0zen device keeps."""
    for connection in connections(entry):
        if serial := connection_serial(hass, connection):
            return serial
    for device in dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id):
        if any(domain == DOMAIN for domain, _ in device.identifiers) and device.serial_number:
            return device.serial_number.upper()
    return None


def keyed(connection: Mapping[str, Any], key: str, prefix: str) -> dict[str, Any]:
    """A connection with the entry it was, which keys its theme job, and the
    prefix of its entities' unique ids."""
    return {**connection, CONF_KEY: key, CONF_PREFIX: prefix}


@callback
def _gather(hass: HomeAssistant, source: ConfigEntry, target: ConfigEntry) -> None:
    """Moves `source`'s entities and devices to `target`.

    Entities first: a device leaving an entry takes with it the entities still there."""
    entities = er.async_get(hass)
    for entity in er.async_entries_for_config_entry(entities, source.entry_id):
        entities.async_update_entity(entity.entity_id, config_entry_id=target.entry_id, config_subentry_id=None)
    devices = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(devices, source.entry_id):
        devices.async_update_device(device.id, new_config_entry_id=target.entry_id, new_config_subentry_id=None)


def eligible(entry: ConfigEntry) -> bool:
    """An entry that takes part in migration and merging: not an ignored
    discovery, whose suppression must stay, nor one the user disabled, whose
    connections must stay off."""
    return entry.source != SOURCE_IGNORE and entry.disabled_by is None and bool(stored(entry))


@callback
def migrate(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Version 1 held one connection; version 3 keeps its connections in its data."""
    if entry.version == 1 and entry.source != SOURCE_IGNORE and stored(entry):
        connection = keyed(entry.data, entry.entry_id, entry.unique_id or entry.entry_id)
        # Its title named the unit and its transport, "Hallway · Zigbee": now the unit alone.
        title = re.sub(r" · (MQTT|Matter|Zigbee)$", "", entry.title)
        hass.config_entries.async_update_entry(
            entry, data={CONF_CONNECTIONS: [connection]}, version=VERSION, title=title
        )


async def async_merge(hass: HomeAssistant) -> None:
    """Migrates every entry, and makes entries of the same unit one: the one
    with the best connection takes the others' connections and entities.

    One merge at a time. An entry still being set up is left for the merge its
    own setup starts when it ends."""
    lock = hass.data.setdefault(f"{DOMAIN}_merge", asyncio.Lock())
    async with lock:
        await _merge(hass)


async def _merge(hass: HomeAssistant) -> None:
    for entry in hass.config_entries.async_entries(DOMAIN):
        migrate(hass, entry)
    groups: dict[str, list[ConfigEntry]] = {}
    for entry in hass.config_entries.async_entries(DOMAIN):
        if eligible(entry) and (serial := entry_serial(hass, entry)):
            groups.setdefault(serial, []).append(entry)
    for serial, group in groups.items():
        if any(entry.state is ConfigEntryState.SETUP_IN_PROGRESS for entry in group):
            continue
        group.sort(key=lambda e: (rank(stored(e)[0]), e.created_at))
        keeper, others = group[0], group[1:]
        for other in others:
            _LOGGER.info("%s: %s is the same unit; moving its connections to %s", serial, other.title, keeper.title)
            if other.state is ConfigEntryState.LOADED and not await hass.config_entries.async_unload(other.entry_id):
                continue
            known = {connection_key(c) for c in stored(keeper)}
            joining = [c for c in stored(other) if connection_key(c) not in known]
            hass.config_entries.async_update_entry(
                keeper, data={**keeper.data, CONF_CONNECTIONS: [*stored(keeper), *sorted(joining, key=rank)]}
            )
            _gather(hass, other, keeper)
            # Emptied: nothing of it is left to delete, its theme jobs moved too.
            hass.config_entries.async_update_entry(other, data={CONF_CONNECTIONS: []})
            await hass.config_entries.async_remove(other.entry_id)
        # Keyed by its serial, unless an ignored discovery of it already is.
        taken = any(e.unique_id == serial for e in hass.config_entries.async_entries(DOMAIN) if e is not keeper)
        if keeper.unique_id != serial and not taken:
            hass.config_entries.async_update_entry(keeper, unique_id=serial)
        if others and keeper.state is ConfigEntryState.LOADED:
            hass.config_entries.async_schedule_reload(keeper.entry_id)


def source_climate(hass: HomeAssistant, connection: Mapping[str, Any]) -> str | None:
    """The climate entity of the device a connection reaches the unit through."""
    # The calendar platform imports the integration, which imports this.
    from .calendar import _related

    source = thermostat_device(hass, connection)
    return _related(hass, source)["climate"] if source else None


@callback
def reachable(hass: HomeAssistant, connection: Mapping[str, Any]) -> bool:
    """Whether a connection reaches the unit now: its source climate entity is available."""
    climate = source_climate(hass, connection)
    state = hass.states.get(climate) if climate else None
    return state is not None and state.state not in ("unavailable", "unknown")


@callback
def preferred(hass: HomeAssistant, entry: ConfigEntry) -> Link | None:
    """The best connection that reaches the unit now; the best when none does."""
    found = sorted(links(entry), key=lambda item: rank(item.data))
    return next((item for item in found if reachable(hass, item.data)), found[0] if found else None)
