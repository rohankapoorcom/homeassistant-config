"""OpenTherm sensor entities for a Matter thermostat."""

from homeassistant.components.sensor import SensorEntity
from homeassistant.const import Platform

from .boiler import BoilerEntity, setup_boiler
from .link import per_link


async def _setup_connection(hass, entry, async_add_entities):
    await setup_boiler(hass, entry, async_add_entities, BoilerSensor, Platform.SENSOR)


class BoilerSensor(BoilerEntity, SensorEntity):
    @property
    def native_value(self):
        return self.reading


async_setup_entry = per_link(_setup_connection)
