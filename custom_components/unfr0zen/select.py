"""The thermostat's installed home screen themes."""

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import ScheduleConfigEntry
from .const import CONF_TRANSPORT, NESTLOCAL
from .display import DisplayEntity, add_display_entities
from .errors import error
from .link import link, per_link


async def _setup_connection(
    hass: HomeAssistant, entry: ScheduleConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    add_display_entities(entry, async_add_entities, "select", ThemeSelect)


class ThemeSelect(DisplayEntity, SelectEntity):
    # Progress changes with every chunk; history needs none of it.
    _unrecorded_attributes = frozenset(
        {"theme_inventory", "theme_progress", "theme_busy", "theme_pending", "theme_can_cancel"}
    )

    @property
    def extra_state_attributes(self):
        manager = self.coordinator.entry.runtime_data.themes
        if manager is None or not manager.inventory:
            result = {"theme_selector": True}
            if manager is not None and manager.error:
                result["theme_progress"] = {
                    "state": "error",
                    "error": str(error(manager.error)),
                    "error_key": manager.error,
                    "error_placeholders": {},
                }
            return result
        return {
            "theme_selector": True,
            "theme_inventory": manager.inventory,
            "theme_progress": manager.progress,
            "theme_busy": manager.busy,
            "theme_pending": manager.pending is not None,
            "theme_can_cancel": manager.pending is not None and not manager.pending.get("op"),
        }

    @property
    def available(self) -> bool:
        manager = self.coordinator.entry.runtime_data.themes
        return super().available and (manager is None or not manager.inventory or manager.online)

    @property
    def options(self) -> list[str]:
        return self.coordinator.data.get("themes", [])

    @property
    def current_option(self) -> str | None:
        return self.coordinator.data.get(self.key)

    async def async_select_option(self, option: str) -> None:
        entry = self.coordinator.entry
        manager = entry.runtime_data.themes
        if manager is not None and manager.inventory and link(entry)[CONF_TRANSPORT] != NESTLOCAL:
            theme = next((item for item in manager.inventory["themes"] if item["label"] == option), None)
            if theme is None:
                raise error("theme_not_installed")
            await manager.action("activate", theme["id"])
            return
        await self.coordinator.async_write(self.key, option, self._context)


async_setup_entry = per_link(_setup_connection)
