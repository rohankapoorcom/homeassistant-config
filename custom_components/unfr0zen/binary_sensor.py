"""OpenTherm binary sensor entities for a Matter thermostat."""

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.const import Platform

from .boiler import BoilerEntity, setup_boiler
from .link import per_link


async def _setup_connection(hass, entry, async_add_entities):
    await setup_boiler(hass, entry, async_add_entities, BoilerBinarySensor, Platform.BINARY_SENSOR)


class BoilerBinarySensor(BoilerEntity, BinarySensorEntity):
    @property
    def is_on(self):
        return self.reading


async_setup_entry = per_link(_setup_connection)
