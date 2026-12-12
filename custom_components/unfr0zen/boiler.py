"""Heat Link telemetry from the thermostat's vendor-specific Matter cluster."""

from datetime import datetime, timedelta
import logging

from homeassistant.const import EntityCategory, Platform
from homeassistant.core import callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity, DataUpdateCoordinator, UpdateFailed

from .const import CONF_TRANSPORT, DOMAIN, MATTER
from .link import entity_prefix, link

CLUSTER = 0xFFF1FC00
PREFIX = f"64/{CLUSTER}/"

# Attribute ID, unique ID suffix, name, binary, unit and device class.
METRICS = (
    (0, "fault", "Fault", True, "", "problem", "diagnostic"),
    (1, "heating", "Central heating active", True, "", "running", None),
    (2, "hot_water", "Hot water active", True, "", "running", None),
    (3, "flame", "Burner active", True, "", "running", None),
    (4, "cooling", "Cooling active", True, "", "running", None),
    (5, "heating_2", "Secondary heating active", True, "", "running", None),
    (6, "diagnostic", "Diagnostic or service indication", True, "", "problem", "diagnostic"),
    (7, "service_required", "Service required", True, "", "problem", "diagnostic"),
    (8, "lockout", "Lockout reset required", True, "", "problem", "diagnostic"),
    (9, "low_water_pressure", "Low water pressure fault", True, "", "problem", "diagnostic"),
    (10, "flame_fault", "Gas or flame fault", True, "", "problem", "diagnostic"),
    (11, "air_pressure_fault", "Air pressure fault", True, "", "problem", "diagnostic"),
    (12, "water_over_temperature", "Water overtemperature fault", True, "", "problem", "diagnostic"),
    (13, "oem_fault_code", "OEM fault code", False, "", "", "diagnostic"),
    (14, "modulation", "Relative modulation", False, "%", "", None),
    (15, "pressure", "Water pressure", False, "bar", "pressure", None),
    (16, "flow_temperature", "Flow temperature", False, "°C", "temperature", None),
    (17, "hot_water_temperature", "Hot water temperature", False, "°C", "temperature", None),
    (18, "outdoor_temperature", "Outdoor temperature", False, "°C", "temperature", None),
    (19, "return_temperature", "Return temperature", False, "°C", "temperature", None),
    (20, "diagnostic_code", "Diagnostic code", False, "", "", "diagnostic"),
    (21, "current_sense", "Current sense", False, "", "", "diagnostic"),
    (22, "temperature_difference", "Flow/return temperature difference", False, "°C", "", None),
    (23, "diagnostics_updated", "Diagnostics last measured", False, "", "timestamp", "diagnostic"),
    (24, "opentherm_capable", "OpenTherm capable", True, "", "", "diagnostic"),
    (25, "manual_mode", "Heat Link manual mode", True, "", "", None),
    (26, "modulation_capable", "Modulation capable", True, "", "", "diagnostic"),
    (27, "outdoor_sensor", "Outdoor temperature sensor available", True, "", "", "diagnostic"),
    (28, "min_modulation", "Minimum modulation", False, "%", "", "diagnostic"),
    (29, "max_capacity", "Maximum capacity (raw)", False, "", "", "diagnostic"),
    (30, "opentherm_version", "OpenTherm version (raw)", False, "", "", "diagnostic"),
    (31, "product_type", "OpenTherm product type", False, "", "", "diagnostic"),
    (32, "product_version", "OpenTherm product version", False, "", "", "diagnostic"),
    (33, "pump_control_capable", "Pump control capable", True, "", "", "diagnostic"),
    (34, "remote_filling_capable", "Remote water filling capable", True, "", "", "diagnostic"),
    (35, "heating_2_capable", "Secondary heating capable", True, "", "", "diagnostic"),
    (36, "cooling_capable", "Cooling capable", True, "", "", "diagnostic"),
    (37, "heating_min_setpoint", "Minimum heating setpoint", False, "°C", "temperature", "diagnostic"),
    (38, "heating_max_setpoint", "Maximum heating setpoint", False, "°C", "temperature", "diagnostic"),
    (39, "heat_cool_switch_by_thermostat", "Heat/cool switch by thermostat", True, "", "", "diagnostic"),
    (40, "hot_water_capable", "Hot water capable", True, "", "", "diagnostic"),
    (41, "hot_water_min_setpoint", "Minimum hot water setpoint", False, "°C", "temperature", "diagnostic"),
    (42, "hot_water_max_setpoint", "Maximum hot water setpoint", False, "°C", "temperature", "diagnostic"),
    (43, "tankless", "Tankless hot water", True, "", "", "diagnostic"),
    (44, "info_updated", "Boiler information last reported", False, "", "timestamp", "diagnostic"),
    (45, "low_flame_events", "Low flame events", False, "", "", "diagnostic"),
    (46, "burner_starts", "Successful burner starts", False, "", "", "diagnostic"),
    (47, "failed_burner_starts", "Failed burner starts", False, "", "", "diagnostic"),
    (48, "heating_pump_starts", "Heating pump starts", False, "", "", "diagnostic"),
    (49, "hot_water_pump_starts", "Hot water pump starts", False, "", "", "diagnostic"),
    (50, "hot_water_burner_starts", "Hot water burner starts", False, "", "", "diagnostic"),
    (51, "burner_hours", "Burner operation hours", False, "h", "duration", "diagnostic"),
    (52, "heating_pump_hours", "Heating pump operation hours", False, "h", "duration", "diagnostic"),
    (53, "hot_water_pump_hours", "Hot water pump operation hours", False, "h", "duration", "diagnostic"),
    (54, "hot_water_burner_hours", "Hot water burner operation hours", False, "h", "duration", "diagnostic"),
    (55, "counters_updated", "Boiler counters last reported", False, "", "timestamp", "diagnostic"),
    (56, "requested_flow_temperature", "Requested flow temperature", False, "°C", "temperature", None),
    (57, "controller_boiler_temperature", "Controller boiler temperature", False, "°C", "temperature", None),
    (58, "control_updated", "Requested flow last calculated", False, "", "timestamp", "diagnostic"),
    (59, "max_supply_temperature", "Configured maximum supply temperature", False, "°C", "temperature", "diagnostic"),
)


# Mode Select uses the temperature in whole °C as its mode ID.
TARGETS = (
    (77, "dhw_target", "Domestic hot water", False, "°C", None, None),
    (79, "live_supply_limit", "Maximum supply temperature", False, "°C", "temperature", "config"),
    (78, "supply_limit", "Maximum supply temperature (next start)", False, "°C", "temperature", "config"),
)
MODE_SELECT = 0x50


def mode_path(endpoint, attribute=3):
    return f"{endpoint}/{MODE_SELECT}/{attribute}"


async def setup_boiler(hass, entry, add, entity_class, platform):
    if link(entry)[CONF_TRANSPORT] != MATTER:
        return
    runtime = entry.runtime_data
    if runtime.boiler is None:
        backend = runtime.schedule.backend

        async def read():
            client, node = backend._node()
            if not node.available:
                raise UpdateFailed("Matter node offline")
            if 64 not in node.endpoints:
                return {}
            paths = [
                PREFIX + "*",
                *(mode_path(t[0], attr) for t in TARGETS if t[0] in node.endpoints for attr in (2, 3)),
            ]
            return await client.read_attribute(node.node_id, paths)

        runtime.boiler = DataUpdateCoordinator(
            hass,
            logging.getLogger(__name__),
            config_entry=entry,
            name="OpenTherm",
            update_interval=timedelta(seconds=60),
            update_method=read,
        )
    coordinator = runtime.boiler
    added = set()

    @callback
    def discover():
        entities = []
        target_platform = platform in (Platform.CLIMATE, Platform.NUMBER)
        for metric in TARGETS if target_platform else METRICS:
            attr, _, _, binary, _, _, _ = metric
            if binary != (platform == Platform.BINARY_SENSOR) or attr in added:
                continue
            if target_platform and (attr == 77) != (platform == Platform.CLIMATE):
                continue
            path = mode_path(attr) if target_platform else PREFIX + str(attr)
            if path in (coordinator.data or {}):
                entity = entity_class(coordinator, entry, metric)
                if platform == Platform.CLIMATE:
                    registry = er.async_get(hass)
                    old = registry.async_get_entity_id(Platform.NUMBER, DOMAIN, entity.unique_id)
                    if old:
                        registry.async_remove(old)
                entities.append(entity)
                added.add(attr)
        if entities:
            add(entities)

    entry.async_on_unload(coordinator.async_add_listener(discover))
    await coordinator.async_request_refresh()
    discover()


class BoilerEntity(CoordinatorEntity):
    _attr_has_entity_name = True

    def __init__(self, coordinator, entry, metric):
        super().__init__(coordinator)
        attr, key, name, _, unit, device_class, category = metric
        self.path = PREFIX + str(attr)
        self._attr_unique_id = f"{entity_prefix(entry)}_opentherm_{key}"
        self._attr_name = name
        self._attr_entity_category = EntityCategory(category) if category else None
        self._attr_device_class = device_class or None
        self._attr_native_unit_of_measurement = unit or None
        parent = entry.runtime_data.device
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{parent.id}_opentherm")},
            name=f"{parent.name_by_user or parent.name} OpenTherm Boiler",
            model="Boiler via Heat Link (OpenTherm)",
            via_device=next(iter(parent.identifiers)),
        )

    @property
    def available(self):
        return super().available and self.path in (self.coordinator.data or {})

    @property
    def reading(self):
        value = (self.coordinator.data or {}).get(self.path)
        if value is not None and self._attr_device_class == "timestamp":
            return datetime.fromisoformat(value)
        return value


class BoilerSetpoint(BoilerEntity):
    def __init__(self, coordinator, entry, metric):
        super().__init__(coordinator, entry, metric)
        self.endpoint = metric[0]
        self.path = mode_path(self.endpoint)
        self.backend = entry.runtime_data.schedule.backend

    @property
    def modes(self):
        choices = (self.coordinator.data or {}).get(mode_path(self.endpoint, 2)) or []
        return [choice["1"] for choice in choices if isinstance(choice, dict) and type(choice.get("1")) is int]

    @property
    def available(self):
        return super().available and self.reading is not None and bool(self.modes)

    async def async_write_target(self, value):
        from chip.clusters.Objects import ModeSelect

        from .matter_backend import _call

        if not float(value).is_integer() or value not in self.modes:
            raise ServiceValidationError("Target must be a whole degree within the boiler limits")
        client, node = self.backend._node()
        await _call(
            client.send_device_command(
                node.node_id, self.endpoint, ModeSelect.Commands.ChangeToMode(newMode=int(value))
            )
        )
        await self.coordinator.async_refresh()
