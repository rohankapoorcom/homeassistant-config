"""One connection of an entry: an entry holds every way Home Assistant reaches its
unit, and runs them all, their entities on the unit's one device.

A Link stands in for the entry a connection was before entries held several:
its `data` is the connection, its `entry_id` keys its saved theme job, its
`unique_id` prefixes its entities' unique ids, and its `runtime_data` is what
setup made for it. Anything else is the entry's.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Mapping
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import PlatformNotReady
from homeassistant.helpers.event import async_call_later

from .const import CONF_BASE, CONF_DEVICE, CONF_IEEE, CONF_TRANSPORT, DOMAIN, MATTER, NESTLOCAL

_LOGGER = logging.getLogger(__name__)

# Seconds before a connection whose platform was not ready is tried again.
RETRY = 30

CONF_CONNECTIONS = "connections"
# The entry a migrated connection was, which keys its saved theme job, and
# that entry's unique id, which prefixes its entities' unique ids.
CONF_KEY = "device_key"
CONF_PREFIX = "entity_prefix"


def connection_key(connection: Mapping[str, Any]) -> str:
    """What tells one connection from another, and the prefix of a new
    connection's entities' unique ids: as entries for one connection were keyed."""
    transport = connection[CONF_TRANSPORT]
    if transport == NESTLOCAL:
        return f"{NESTLOCAL}:{connection[CONF_BASE]}"
    if transport == MATTER:
        return f"{MATTER}:{connection[CONF_DEVICE]}"
    return f"{transport}:{connection[CONF_IEEE]}"


def stored(entry: ConfigEntry) -> list[Mapping[str, Any]]:
    """The entry's connections as stored: the first's device is the unit's."""
    if CONF_CONNECTIONS in entry.data:
        return list(entry.data[CONF_CONNECTIONS])
    # An entry for one connection, before it is migrated; an ignored discovery has none.
    return [entry.data] if CONF_TRANSPORT in entry.data else []


class Link:
    """One connection of `config_entry`."""

    def __init__(self, config_entry: ConfigEntry, connection: Mapping[str, Any], unit_key: str) -> None:
        self.config_entry = config_entry
        self.data = connection
        self.entry_id: str = connection.get(CONF_KEY) or connection_key(connection)
        self.unique_id: str = connection.get(CONF_PREFIX) or connection_key(connection)
        # The first connection's, keying the unit's entry.
        self.unit_key = unit_key
        self.runtime_data: Any = None

    @property
    def primary(self) -> bool:
        """Whether this connection's unfr0zen device is the unit's."""
        return self.entry_id == self.unit_key

    def __getattr__(self, name: str) -> Any:
        return getattr(self.config_entry, name)

    def __repr__(self) -> str:
        return f"<Link {self.unique_id} of {self.config_entry.entry_id}>"


def make_links(entry: ConfigEntry) -> list[Link]:
    found = stored(entry)
    unit_key = (found[0].get(CONF_KEY) or connection_key(found[0])) if found else ""
    return [Link(entry, connection, unit_key) for connection in found]


def links(entry: ConfigEntry) -> list[Link]:
    """The entry's connections, as setup made them or new."""
    made = getattr(entry, "runtime_data", None)
    if isinstance(made, list):
        return made
    return make_links(entry)


def loaded_links(hass: HomeAssistant) -> list[Link]:
    """Every set-up connection of every loaded entry."""
    return [item for entry in hass.config_entries.async_loaded_entries(DOMAIN) for item in links(entry)]


def link(entry: Any) -> Mapping[str, Any]:
    """A connection's data."""
    return entry.data


def entity_prefix(entry: Any) -> str:
    """The prefix of a connection's entities' unique ids."""
    return entry.unique_id or entry.entry_id


def per_link(
    setup: Callable[[HomeAssistant, Any, Callable[..., None]], Awaitable[None]],
) -> Callable[[HomeAssistant, ConfigEntry, Callable[..., None]], Awaitable[None]]:
    """A platform's setup run for each connection of the entry. A connection
    not ready, such as one whose transport has not answered yet, is tried
    again on its own, without holding back the others."""

    async def setup_one(hass: HomeAssistant, entry: ConfigEntry, item: Link, add: Callable[..., None]) -> None:
        try:
            await setup(hass, item, add)
        except PlatformNotReady as err:
            _LOGGER.warning("%s: %s not ready, retrying in %s s: %s", entry.title, item.unique_id, RETRY, err)

            @callback
            def retry(_now: Any) -> None:
                entry.async_create_background_task(hass, setup_one(hass, entry, item, add), "unfr0zen platform retry")

            entry.async_on_unload(async_call_later(hass, RETRY, retry))

    async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, add: Callable[..., None]) -> None:
        for item in links(entry):
            await setup_one(hass, entry, item, add)

    return async_setup_entry


def protocol(entry: Any) -> str:
    """A connection's protocol, as its entities' names end in it."""
    from .device import CONNECTION

    return CONNECTION[entry.data[CONF_TRANSPORT]]
