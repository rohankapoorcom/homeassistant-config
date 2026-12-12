"""Thermostat display brightness and timeout."""

from homeassistant.components.number import NumberEntity
from homeassistant.const import PERCENTAGE, Platform, UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import ScheduleConfigEntry
from .boiler import BoilerSetpoint, setup_boiler
from .display import DisplayEntity, add_display_entities
from .link import per_link


async def _setup_connection(
    hass: HomeAssistant, entry: ScheduleConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    add_display_entities(entry, async_add_entities, "number", DisplayNumber)
    await setup_boiler(hass, entry, async_add_entities, BoilerTarget, Platform.NUMBER)


class DisplayNumber(DisplayEntity, NumberEntity):
    def __init__(self, entry: ScheduleConfigEntry, key: str) -> None:
        super().__init__(entry, key)
        if key == "screen_timeout":
            self._attr_native_min_value, self._attr_native_max_value, self._attr_native_step = 10, 600, 5
            self._attr_native_unit_of_measurement = UnitOfTime.SECONDS
        else:
            self._attr_native_min_value, self._attr_native_max_value, self._attr_native_step = 0, 100, 1
            self._attr_native_unit_of_measurement = PERCENTAGE

    @property
    def native_value(self) -> float | None:
        try:
            return float(self.coordinator.data[self.key])
        except TypeError, ValueError, KeyError:
            return None

    async def async_set_native_value(self, value: float) -> None:
        if not float(value).is_integer():
            raise ServiceValidationError("The thermostat requires a whole number")
        await self.coordinator.async_write(self.key, int(value), self._context)


class BoilerTarget(BoilerSetpoint, NumberEntity):
    _attr_native_step = 1

    @property
    def native_min_value(self):
        return min(self.modes, default=0)

    @property
    def native_max_value(self):
        return max(self.modes, default=0)

    @property
    def native_value(self):
        return self.reading

    async def async_set_native_value(self, value):
        await self.async_write_target(value)


async_setup_entry = per_link(_setup_connection)
