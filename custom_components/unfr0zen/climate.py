"""Temperature control for domestic hot water on an OpenTherm boiler."""

from typing import ClassVar

from homeassistant.components.climate import ClimateEntity, ClimateEntityFeature, HVACAction, HVACMode
from homeassistant.const import ATTR_TEMPERATURE, Platform, UnitOfTemperature

from .boiler import PREFIX, BoilerSetpoint, setup_boiler
from .link import per_link


async def _setup_connection(hass, entry, async_add_entities):
    await setup_boiler(hass, entry, async_add_entities, DomesticHotWater, Platform.CLIMATE)


class DomesticHotWater(BoilerSetpoint, ClimateEntity):
    _attr_icon = "mdi:faucet"
    _attr_native_temperature_unit = UnitOfTemperature.CELSIUS
    _attr_hvac_modes: ClassVar[list[HVACMode]] = [HVACMode.HEAT]
    _attr_hvac_mode = HVACMode.HEAT
    _attr_supported_features = ClimateEntityFeature.TARGET_TEMPERATURE
    _attr_target_temperature_step = 1
    _enable_turn_on_off_backwards_compatibility = False

    @property
    def native_target_temperature(self):
        return self.reading

    @property
    def native_current_temperature(self):
        return (self.coordinator.data or {}).get(PREFIX + "17")

    # Home Assistant 2026.10 still reads the legacy temperature members.
    if not hasattr(ClimateEntity, "native_temperature_unit"):
        _attr_temperature_unit = _attr_native_temperature_unit
        target_temperature = native_target_temperature
        current_temperature = native_current_temperature

    @property
    def hvac_action(self):
        active = (self.coordinator.data or {}).get(PREFIX + "2")
        if active is None:
            return None
        return HVACAction.HEATING if active else HVACAction.IDLE

    @property
    def min_temp(self):
        return min(self.modes, default=super().min_temp)

    @property
    def max_temp(self):
        return max(self.modes, default=super().max_temp)

    async def async_set_temperature(self, **kwargs):
        await self.async_write_target(kwargs[ATTR_TEMPERATURE])


async_setup_entry = per_link(_setup_connection)
