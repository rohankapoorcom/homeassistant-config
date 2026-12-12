"""The sidebar panel: every thermostat, with each connection it is reached over."""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.config_entries import SOURCE_IGNORE, ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
import voluptuous as vol

from .const import CONF_TRANSPORT, DOMAIN, FRONTEND_URL, MATTER, NESTLOCAL, Z2M, ZHA
from .device import default_name, thermostat_device, unit_name
from .link import entity_prefix, make_links, stored
from .merge import rank, source_climate

PANEL_PATH = DOMAIN
PANEL_URL = f"{FRONTEND_URL}/unfr0zen-panel.js"
PANEL_ELEMENT = "unfr0zen-panel"
SIDEBAR_ICON = "unfr0zen:snowflake"

PROTOCOL = {NESTLOCAL: "mqtt", MATTER: "matter", Z2M: "zigbee", ZHA: "zigbee"}

# Each entry's own entities, by the suffix of their unique ids.
SUFFIXES = {
    "heating": ("calendar", ""),
    "hot_water": ("calendar", "-hot_water"),
    "themes": ("select", "-theme"),
    "lock": ("lock", "-temperature_lock"),
    "update": ("update", "-firmware_update"),
}


@callback
def async_register_panel(hass: HomeAssistant, version: str) -> None:
    """Adds the panel to the sidebar, for every user."""
    from homeassistant.components import frontend

    frontend.async_register_built_in_panel(
        hass,
        component_name="custom",
        sidebar_title="unfr0zen",
        sidebar_icon=SIDEBAR_ICON,
        frontend_url_path=PANEL_PATH,
        config={
            "_panel_custom": {
                "name": PANEL_ELEMENT,
                "module_url": f"{PANEL_URL}?v={version}",
                "embed_iframe": False,
                "trust_external": False,
            }
        },
        require_admin=False,
        update=True,
    )


@callback
def _unit(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    entities = er.async_get(hass)
    devices = dr.async_get(hass)
    routes = []
    own = []
    # Every connection it has, running or waiting for its transport.
    for item in sorted(make_links(entry), key=lambda item: rank(item.data)):
        found = {
            key: entities.async_get_entity_id(domain, DOMAIN, entity_prefix(item) + suffix)
            for key, (domain, suffix) in SUFFIXES.items()
        }
        found["climate"] = source_climate(hass, item.data)
        source = thermostat_device(hass, item.data)
        device = devices.async_get_device_by_identifier((DOMAIN, item.entry_id), entry.entry_id)
        if device:
            own.append(device)
        routes.append(
            {
                "transport": item.data[CONF_TRANSPORT],
                "protocol": PROTOCOL[item.data[CONF_TRANSPORT]],
                # The device page of the integration the unit is reached through.
                "device_id": source.id if source else device.id if device else None,
                "entities": {key: value for key, value in found.items() if value},
            }
        )
    area_id = next((device.area_id for device in own if device.area_id), None)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return {
        "key": entry.unique_id or entry.entry_id,
        "entry_id": entry.entry_id,
        "name": unit_name(hass, entry),
        "area": area.name if area else None,
        "serial": next((device.serial_number for device in own if device.serial_number), None),
        "firmware": next((device.sw_version for device in own if device.sw_version), None),
        "connections": routes,
    }


@callback
def thermostats(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Every unit: an entry each, with its connections best first."""
    units = [
        _unit(hass, entry)
        for entry in hass.config_entries.async_entries(DOMAIN)
        if not entry.disabled_by and entry.source != SOURCE_IGNORE and stored(entry)
    ]
    return sorted(units, key=lambda unit: (unit["name"].casefold(), unit["key"]))


@callback
def register_panel_api(hass: HomeAssistant) -> None:
    @websocket_api.websocket_command({vol.Required("type"): "unfr0zen/thermostats"})
    @callback
    def handle(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        connection.send_result(msg["id"], {"thermostats": thermostats(hass)})

    websocket_api.async_register_command(hass, handle)

    @websocket_api.websocket_command(
        {vol.Required("type"): "unfr0zen/rename", vol.Required("entry_id"): str, vol.Required("name"): str}
    )
    @websocket_api.require_admin
    @callback
    def rename(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        """Names the unit: an empty name brings back its transport's."""
        entry = hass.config_entries.async_get_entry(msg["entry_id"])
        if entry is None or entry.domain != DOMAIN:
            connection.send_error(msg["id"], "not_found", "No such thermostat")
            return
        # The entry's title is the unit's name; its devices follow on reload.
        hass.config_entries.async_update_entry(entry, title=msg["name"].strip() or default_name(hass, entry))
        connection.send_result(msg["id"], {"name": unit_name(hass, entry)})

    websocket_api.async_register_command(hass, rename)
