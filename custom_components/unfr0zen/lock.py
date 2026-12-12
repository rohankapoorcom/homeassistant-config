"""The thermostat's temperature lock, as a lock: a code given with locking is
the PIN it sets. Unlocking takes none: the unit keeps only its PIN's hash,
which no transport reports, so there is nothing to check one against."""

from typing import Any

from homeassistant.components.lock import LockEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_platform, entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
import voluptuous as vol

from . import ScheduleConfigEntry
from .device import thermostat_device
from .link import entity_prefix, link, per_link
from .templock import TemperatureLock


async def _setup_connection(
    hass: HomeAssistant, entry: ScheduleConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    lock = entry.runtime_data.temperature_lock
    # The card's way to lock with a PIN and a range in one go.
    entity_platform.async_get_current_platform().async_register_entity_service(
        "lock_temperature",
        {
            vol.Optional("code"): cv.string,
            vol.Required("low"): vol.Coerce(float),
            vol.Optional("high"): vol.Coerce(float),
        },
        "async_lock_temperature",
    )
    added = False

    @callback
    def discover() -> None:
        # Once the unit has reported its lock: older firmware has none.
        nonlocal added
        if not added and "locked" in lock.data:
            added = True
            async_add_entities([TemperatureLockEntity(entry)])

    entry.async_on_unload(lock.async_add_listener(discover))
    discover()


class TemperatureLockEntity(CoordinatorEntity[TemperatureLock], LockEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "temperature_lock"

    def __init__(self, entry: ScheduleConfigEntry) -> None:
        super().__init__(entry.runtime_data.temperature_lock)
        self._attr_unique_id = f"{entity_prefix(entry)}-temperature_lock"
        self.device_entry = entry.runtime_data.device

    @property
    def available(self) -> bool:
        return self.coordinator.online and "locked" in self.coordinator.data

    @property
    def is_locked(self) -> bool | None:
        return self.coordinator.data.get("locked")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        data = self.coordinator.data
        least, most, step = self.coordinator.limits
        return {
            "temperature_low": data.get("low"),
            "temperature_high": data.get("high"),
            "min_temp": least,
            "max_temp": most,
            "temperature_step": step,
            "pin_set": data.get("pin_set"),
            "pin_settable": self.coordinator.pin_settable,
            # The thermostat, for the card's current temperature.
            "climate": self._climate(),
        }

    def _climate(self) -> str | None:
        device = thermostat_device(self.hass, link(self.coordinator.entry))
        if device is None:
            return None
        entries = er.async_entries_for_device(er.async_get(self.hass), device.id)
        return next((e.entity_id for e in entries if e.domain == "climate"), None)

    async def async_lock(self, **kwargs: Any) -> None:
        await self.coordinator.async_lock(kwargs.get("code") or None)

    async def async_unlock(self, **kwargs: Any) -> None:
        await self.coordinator.async_unlock()

    async def async_lock_temperature(self, low: float, high: float | None = None, code: str | None = None) -> None:
        await self.coordinator.async_lock(code or None, low, low if high is None else high)


async_setup_entry = per_link(_setup_connection)
