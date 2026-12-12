"""The Nest's own weekly schedule as a Home Assistant calendar."""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
from dataclasses import dataclass
import datetime as dt
import hashlib
import logging
from pathlib import Path
from typing import Any

from homeassistant.components import mqtt
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryNotReady, HomeAssistantError, PlatformNotReady
from homeassistant.helpers import config_validation as cv, device_registry as dr
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.typing import ConfigType
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.loader import async_get_integration

from .backend import Backend, HotWaterBackend
from .const import (
    CARDS_URL,
    CONF_BASE,
    CONF_DEVICE,
    CONF_IEEE,
    CONF_NAME,
    CONF_TRANSPORT,
    DOMAIN,
    FRONTEND_URL,
    MATTER,
    NESTLOCAL,
    Z2M,
    ZHA,
)
from .device import learn_serial, register_thermostat, track_mqtt_firmware
from .display import DisplaySettings
from .link import Link, link, make_links
from .matter_backend import MatterBackend, MatterHotWater
from .merge import VERSION as MERGE_VERSION, async_merge, eligible, entry_serial, migrate
from .mqtt_backend import NestlocalBackend, NestlocalHotWater, Z2mBackend, Z2mHotWater
from .panel import async_register_panel, register_panel_api
from .templock import TemperatureLock
from .themes import ThemeManager, register_theme_api
from .zha_backend import ZhaBackend, ZhaHotWater

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [
    Platform.SENSOR,
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.UPDATE,
    Platform.SELECT,
    Platform.SWITCH,
    Platform.NUMBER,
    Platform.CLIMATE,
    Platform.LOCK,
    Platform.CALENDAR,
]

# How long an entry waits for MQTT before setting up its MQTT connections again,
# its other connections running meanwhile.
MQTT_RETRY = dt.timedelta(minutes=1)

# How long an entry whose hot water failed to start waits to try again.
HOT_WATER_RETRY = dt.timedelta(minutes=5)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

# The cards, built beside the integration.
CARDS = Path(__file__).parent / "frontend" / "unfr0zen-cards.js"


class ScheduleCoordinator(DataUpdateCoordinator[Any]):
    """A weekly schedule of the unit, heating or hot water, read through its
    backend; its data has one entry per day in `days`."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, backend: Backend, name: str = DOMAIN) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=name, update_interval=backend.poll)
        self.backend = backend

    async def _async_update_data(self) -> Any:
        try:
            return await self.backend.async_read()
        except HomeAssistantError as err:
            raise UpdateFailed(str(err)) from err

    async def async_write(self, days: dict[int, Any]) -> None:
        """Replaces `days`; pushed backends report the result themselves."""
        days = {d: points for d, points in days.items() if points != self.data.days[d]}
        if not days:
            return
        await self.backend.async_write(self.data, days)
        if self.backend.poll is not None:
            self.async_set_updated_data(await self.backend.async_read())


@dataclass
class Runtime:
    """A connection's schedules and controls: hot water only on a unit that has
    it. Setup fills in all but the connection."""

    link: Mapping[str, Any]
    schedule: ScheduleCoordinator = None  # type: ignore[assignment]
    device: dr.DeviceEntry = None  # type: ignore[assignment]
    display: DisplaySettings = None  # type: ignore[assignment]
    temperature_lock: TemperatureLock = None  # type: ignore[assignment]
    hot_water: ScheduleCoordinator | None = None
    boiler: DataUpdateCoordinator | None = None
    themes: ThemeManager | None = None


# An entry's runtime is its connections' Links; the modules take a
# connection's Link where they took an entry.
type ScheduleConfigEntry = Any


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serves the cards and the sidebar panel and has the frontend load the
    cards, without a resource the user adds."""
    register_theme_api(hass)
    register_panel_api(hass)
    await async_merge(hass)
    if not await hass.async_add_executor_job(CARDS.is_file):
        _LOGGER.debug("No cards at %s", CARDS)
        return True
    if getattr(hass, "http", None) is None:
        return True
    from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL, add_extra_js_url
    from homeassistant.components.http import StaticPathConfig

    # The folder: the cards fetch their locales beside them.
    await hass.http.async_register_static_paths([StaticPathConfig(FRONTEND_URL, str(CARDS.parent), False)])
    # Without the frontend there is nothing to load them into.
    if DATA_EXTRA_MODULE_URL in hass.data:
        # Their content in the URL: a browser holds on to a file whose URL
        # it has seen, and the files change between releases when deployed.
        digest = await hass.async_add_executor_job(_frontend_digest)
        version = f"{(await async_get_integration(hass, DOMAIN)).version}-{digest}"
        add_extra_js_url(hass, f"{CARDS_URL}?v={version}")
        async_register_panel(hass, version)
    return True


def _frontend_digest() -> str:
    """A short digest of the cards, the panel and their locales."""
    digest = hashlib.sha256()
    for path in sorted(CARDS.parent.rglob("*")):
        if path.is_file() and path.suffix in (".js", ".json"):
            digest.update(path.read_bytes())
    return digest.hexdigest()[:10]


def backend_for(hass: HomeAssistant, data: dict) -> Backend:
    """The backend an entry's transport uses."""
    transport = data[CONF_TRANSPORT]
    if transport == NESTLOCAL:
        return NestlocalBackend(hass, data[CONF_BASE])
    if transport == Z2M:
        return Z2mBackend(hass, data[CONF_BASE], data[CONF_NAME])
    if transport == ZHA:
        return ZhaBackend(hass, data[CONF_IEEE])
    if transport == MATTER:
        return MatterBackend(hass, data[CONF_DEVICE])
    raise ValueError(f"unknown transport {transport}")


def hot_water_backend_for(hass: HomeAssistant, data: dict) -> HotWaterBackend | None:
    """The hot water backend an entry's transport uses."""
    transport = data[CONF_TRANSPORT]
    if transport == NESTLOCAL:
        return NestlocalHotWater(hass, data[CONF_BASE])
    if transport == Z2M:
        return Z2mHotWater(hass, data[CONF_BASE], data[CONF_NAME], data[CONF_IEEE])
    if transport == ZHA:
        return ZhaHotWater(hass, data[CONF_IEEE])
    if transport == MATTER:
        return MatterHotWater(hass, data[CONF_DEVICE])
    return None


async def _start(entry: ScheduleConfigEntry, coordinator: ScheduleCoordinator) -> None:
    try:
        stop = await coordinator.backend.async_start(coordinator.async_set_updated_data)
    except HomeAssistantError as err:
        raise PlatformNotReady(str(err)) from err
    coordinator.backend.request_refresh = coordinator.async_request_refresh
    try:
        await coordinator.async_refresh()
        if not coordinator.last_update_success:
            raise PlatformNotReady(str(coordinator.last_exception))
    except BaseException:
        coordinator.backend.request_refresh = None
        stop()
        raise
    entry.async_on_unload(stop)


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Version 1 held one connection; version 3 holds its connections in its data."""
    migrate(hass, entry)
    return entry.version == MERGE_VERSION


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Sets up every connection of the unit, each with its own device named
    after the unit and its protocol, before the entity platforms start."""
    found = make_links(entry)
    over_mqtt = [item for item in found if item.data[CONF_TRANSPORT] in (NESTLOCAL, Z2M)]
    if over_mqtt and not await mqtt.async_wait_for_mqtt_client(hass):
        if len(over_mqtt) == len(found):
            raise ConfigEntryNotReady("Waiting for MQTT")
        # The others go on; the entry is set up again for MQTT's.
        _LOGGER.warning("%s: MQTT is not ready; its connections wait, retrying in %s", entry.title, MQTT_RETRY)
        found = [item for item in found if item not in over_mqtt]
        entry.async_on_unload(
            async_call_later(hass, MQTT_RETRY, lambda _: hass.config_entries.async_schedule_reload(entry.entry_id))
        )
    _adopt_unit_name(hass, entry, found)
    for item in found:
        await _setup_link(hass, item)
    entry.runtime_data = found
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # Renaming the entry renames the unit: its devices are named again.
    title = entry.title

    async def renamed(hass: HomeAssistant, entry: ConfigEntry) -> None:
        if entry.title != title:
            await hass.config_entries.async_reload(entry.entry_id)

    entry.async_on_unload(entry.add_update_listener(renamed))
    # An entry added for a unit another entry already has joins it.
    serial = entry_serial(hass, entry)
    if serial and any(
        other is not entry and eligible(other) and entry_serial(hass, other) == serial
        for other in hass.config_entries.async_entries(DOMAIN)
    ):
        hass.async_create_background_task(async_merge(hass), "unfr0zen merge")
    return True


@callback
def _adopt_unit_name(hass: HomeAssistant, entry: ConfigEntry, found: list[Link]) -> None:
    """A name given to the unit's device before it had a device per
    connection becomes the unit's: its entry's title, which every
    connection's device is named after."""
    if not found:
        return
    registry = dr.async_get(hass)
    device = registry.async_get_device_by_identifier((DOMAIN, found[0].entry_id), entry.entry_id)
    if device and device.name_by_user:
        hass.config_entries.async_update_entry(entry, title=device.name_by_user)
        registry.async_update_device(device.id, name_by_user=None)


async def _setup_link(hass: HomeAssistant, entry: Link) -> None:
    """One connection: its device, schedule backend, display settings, lock and themes."""
    entry.runtime_data = Runtime(entry.data)
    device = register_thermostat(hass, entry)
    if link(entry)[CONF_TRANSPORT] in (NESTLOCAL, Z2M):
        await track_mqtt_firmware(hass, entry, device)
    backend = backend_for(hass, dict(link(entry)))
    if isinstance(backend, ZhaBackend):
        entry.async_create_background_task(hass, _learn_zha_serial(hass, backend, device), "ZHA serial")
    display = DisplaySettings(hass, entry)
    await display.async_start()
    temperature_lock = TemperatureLock(hass, entry)
    runtime = entry.runtime_data
    runtime.schedule = ScheduleCoordinator(hass, entry, backend)
    runtime.device = device
    runtime.display = display
    runtime.temperature_lock = temperature_lock
    if link(entry)[CONF_TRANSPORT] in (NESTLOCAL, Z2M, MATTER, ZHA):
        manager = ThemeManager(hass, entry, lambda: display.update_theme_inventory(manager.inventory, manager.error))
        runtime.themes = manager
        await manager.start()
    await temperature_lock.async_start()


async def _learn_zha_serial(hass: HomeAssistant, backend: ZhaBackend, device: dr.DeviceEntry) -> None:
    learn_serial(hass, device, await backend.async_serial())


async def _has_direct_schedule(hass: HomeAssistant, entry: ScheduleConfigEntry) -> bool:
    """A theme-capable unit need not publish schedules. Watch for one later."""
    runtime = entry.runtime_data
    backend = runtime.schedule.backend
    if not isinstance(backend, NestlocalBackend):
        return True
    deferred = False

    @callback
    def on_update(value: Any) -> None:
        nonlocal deferred
        if deferred:
            deferred = False
            hass.config_entries.async_schedule_reload(entry.config_entry.entry_id)

    stop = await backend.async_start(on_update)
    try:
        present = await backend.async_wait_initial()
    except BaseException:
        stop()
        raise
    if not present and runtime.themes is not None and runtime.themes.inventory:
        deferred = True
        entry.async_on_unload(stop)
        return False
    # _start reuses this subscription and installs its own coordinator callback.
    return True


async def async_start_calendars(hass: HomeAssistant, entry: ScheduleConfigEntry) -> bool:
    """Start the calendars when their transport can supply a schedule."""
    runtime = entry.runtime_data
    if not await _has_direct_schedule(hass, entry):
        return False
    hot_water = hot_water_backend_for(hass, dict(link(entry)))
    presence = None
    if hot_water is not None:
        # Whether the unit has hot water is learned while the heating starts.
        presence = hass.async_create_task(hot_water.async_present())
    try:
        await _start(entry, runtime.schedule)
    except BaseException:
        if presence is not None:
            presence.cancel()
            await asyncio.gather(presence, return_exceptions=True)
        if hot_water is not None:
            hot_water.async_stop()
        raise
    if hot_water is not None and presence is not None:
        entry.async_on_unload(hot_water.async_stop)
        present = await presence
        # The calendar comes and goes with the unit's hot water.
        await hot_water.async_watch(
            present, lambda: hass.config_entries.async_schedule_reload(entry.config_entry.entry_id)
        )
        if present:
            runtime.hot_water = ScheduleCoordinator(hass, entry, hot_water, f"{DOMAIN} hot water")
            try:
                await _start(entry, runtime.hot_water)
            except PlatformNotReady as err:
                # The heating goes on without it; the entry retries later.
                _LOGGER.warning(
                    "%s: hot water schedule unavailable, retrying in %s: %s", entry.title, HOT_WATER_RETRY, err
                )
                runtime.hot_water = None
                entry.async_on_unload(
                    async_call_later(
                        hass,
                        HOT_WATER_RETRY,
                        lambda _: hass.config_entries.async_schedule_reload(entry.config_entry.entry_id),
                    )
                )

    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Deletes its connections' saved theme jobs, which can hold a whole package.
    An entry merged into another has none left: they moved with its connections."""
    # Its connections now, not those it was set up with: merged ones moved away.
    for item in make_links(entry):
        await ThemeManager.async_remove_job(hass, item)


async def async_unload_entry(hass: HomeAssistant, entry: ScheduleConfigEntry) -> bool:
    """Stops the calendar; the backend's listener stops with the entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
