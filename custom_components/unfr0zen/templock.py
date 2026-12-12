"""The thermostat's temperature lock: whether it is locked, its range and,
where the transport says, whether a PIN is set; locked and unlocked through
the unit's transport.

nestlocal checks what it is sent (a lock takes a PIN set first, the low at
or below the high); this orders the writes so that a valid request passes:
the PIN, then the range bound that keeps low at or below high, then the lock.

- nestlocal's MQTT: its state's temperature_lock, temperature_lock_low,
  temperature_lock_high and temperature_lock_pin_set; set/<command> topics.
- Zigbee2MQTT: the converter's same keys, minus whether a PIN is set.
- ZHA: Thermostat User Interface Configuration's keypad lockout, the range's
  Analog Outputs (endpoints 54 and 55) and the PIN attribute of the
  manufacturer-specific lock cluster (0xFC02).
- Matter: the keypad lockout and the range's Mode Select endpoints (56 and
  57, whole °C from 5). Matter can't carry the PIN: a unit locks over it once
  a PIN is set on the unit or another transport.
"""

from __future__ import annotations

import asyncio
import contextlib
import datetime as dt
import json
import logging
import re
from typing import Any

from homeassistant.components import mqtt
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later, async_track_time_interval
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .const import CONF_BASE, CONF_DEVICE, CONF_IEEE, CONF_NAME, CONF_TRANSPORT, MATTER, NESTLOCAL, Z2M, ZHA
from .errors import error, invalid
from .link import link

PIN_FORMAT = r"^[0-9]{4}$"
# The range each transport takes, °C, and its step.
LIMITS = {MATTER: (5.0, 35.0, 1.0)}
DEFAULT_LIMITS = (4.5, 35.0, 0.5)

# ZHA: the keypad lockout, the range's Analog Outputs and the PIN's cluster.
ZHA_THERMOSTAT_UI = 0x0204
ZHA_ANALOG_OUTPUT = 0x000D
ZHA_RANGE = {"low": 54, "high": 55}
ZHA_LOCK = 0xFC02
NEST_LABS = 0x10D6
CHAR_STRING = 0x42
ZHA_POLL = dt.timedelta(minutes=5)

# Matter: the keypad lockout's path, and the range's Mode Select endpoints.
MATTER_KEYPAD = "1/516/1"
MATTER_RANGE = {"low": 56, "high": 57}
MATTER_CURRENT_MODE = 3
MATTER_FIRST = 5
MATTER_POLL = dt.timedelta(seconds=30)
MATTER_SETTLE = dt.timedelta(seconds=3)


def _number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return float(value)


def _on(value: Any) -> bool | None:
    if isinstance(value, bool):
        return value
    return {"on": True, "off": False}.get(str(value).lower())


def ordered(low: float, high: float, current_high: float | None) -> list[tuple[str, float]]:
    """The range's writes in an order the unit takes: a low above the high
    it has would be refused, so the high goes first then, and for a low at
    the high reported too, which Matter rounds to the nearest degree."""
    if current_high is not None and low >= current_high:
        return [("high", high), ("low", low)]
    return [("low", low), ("high", high)]


class TemperatureLock(DataUpdateCoordinator[dict[str, Any]]):
    """One unit's lock: data has `locked`, `low`, `high` and `pin_set` (None
    where the transport doesn't tell), once the unit has reported its lock."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        super().__init__(hass, logging.getLogger(__name__), name="Temperature lock", config_entry=entry)
        self.data = {}
        self.entry = entry
        self.transport = link(entry)[CONF_TRANSPORT]
        self.online = True
        # One request at a time: interleaved, one's PIN could go with
        # another's range.
        self._writing = asyncio.Lock()
        self.limits = LIMITS.get(self.transport, DEFAULT_LIMITS)
        # Matter can't carry a PIN.
        self.pin_settable = self.transport != MATTER

    # ----- Reading -----

    async def async_start(self) -> None:
        if self.transport in (NESTLOCAL, Z2M):
            base = link(self.entry)[CONF_BASE]
            direct = self.transport == NESTLOCAL
            self.topic = base if direct else f"{base}/{link(self.entry)[CONF_NAME]}"
            state = f"{base}/state" if direct else self.topic
            self.entry.async_on_unload(await mqtt.async_subscribe(self.hass, state, self._received))
            self.entry.async_on_unload(
                await mqtt.async_subscribe(self.hass, f"{self.topic}/availability", self._availability)
            )
        elif self.transport == ZHA:
            self._watch_zha()
        elif self.transport == MATTER:
            self._watch_matter()

    @callback
    def _received(self, msg: mqtt.ReceiveMessage) -> None:
        try:
            payload = json.loads(msg.payload)
        except ValueError, TypeError:
            return
        if not isinstance(payload, dict) or "temperature_lock" not in payload:
            return
        values = {
            "locked": _on(payload.get("temperature_lock")),
            "low": _number(payload.get("temperature_lock_low")),
            "high": _number(payload.get("temperature_lock_high")),
            "pin_set": payload.get("temperature_lock_pin_set") if self.transport == NESTLOCAL else None,
        }
        if values != self.data:
            self.async_set_updated_data(values)

    @callback
    def _availability(self, msg: mqtt.ReceiveMessage) -> None:
        state = msg.payload
        if self.transport == Z2M:
            try:
                payload = json.loads(state)
            except TypeError, ValueError:
                payload = None
            if isinstance(payload, dict):
                state = payload.get("state")
        self.online = state == "online"
        self.async_update_listeners()

    def _zha_cluster(self, endpoint: int, cluster_id: int) -> Any:
        try:
            from homeassistant.components.zha.helpers import get_zha_gateway
            from zigpy.types import EUI64

            device = get_zha_gateway(self.hass).devices[EUI64.convert(link(self.entry)[CONF_IEEE])]
            return device.device.endpoints[endpoint].in_clusters[cluster_id]
        except (ImportError, KeyError, AttributeError, ValueError) as err:
            raise error(
                "zha_no_cluster", cluster=f"0x{cluster_id:04X}", ieee=link(self.entry)[CONF_IEEE], error=repr(err)
            ) from err

    async def _read_zha(self) -> dict[str, Any]:
        ui = self._zha_cluster(1, ZHA_THERMOSTAT_UI)
        values: dict[str, Any] = {"pin_set": None}
        success, _ = await ui.read_attributes(["keypad_lockout"])
        if "keypad_lockout" not in success:
            raise error("lock_unavailable")
        values["locked"] = int(success["keypad_lockout"]) != 0
        for key, endpoint in ZHA_RANGE.items():
            success, _ = await self._zha_cluster(endpoint, ZHA_ANALOG_OUTPUT).read_attributes(["present_value"])
            values[key] = _number(success.get("present_value"))
        return values

    def _watch_zha(self) -> None:
        async def poll(_now: Any = None) -> None:
            from zigpy.exceptions import ZigbeeException

            try:
                values = await self._read_zha()
            except (HomeAssistantError, ZigbeeException, TimeoutError) as err:
                self.logger.debug("%s: temperature lock: %s", self.entry.title, err)
                self.online = False
                self.async_update_listeners()
                return
            self.online = True
            self.async_set_updated_data(values)

        self.entry.async_create_background_task(self.hass, poll(), "unfr0zen temperature lock")
        self.entry.async_on_unload(async_track_time_interval(self.hass, poll, ZHA_POLL))
        self._refresh = poll

    def _matter_node(self) -> tuple[Any, Any]:
        from .matter_backend import unit_node

        return unit_node(self.hass, link(self.entry)[CONF_DEVICE])

    def _read_matter(self, node: Any) -> dict[str, Any] | None:
        # The client keeps reports on the node's endpoints; its node_data is
        # what the interview read.
        def value(path: str) -> Any:
            endpoint, cluster, attribute = (int(part) for part in path.split("/"))
            try:
                return node.get_attribute_value(endpoint, cluster, attribute)
            except KeyError:
                return None

        # Keypad lockout alone is no lock: firmware before it reported 0 too.
        keypad = value(MATTER_KEYPAD)
        modes = {key: value(f"{endpoint}/80/{MATTER_CURRENT_MODE}") for key, endpoint in MATTER_RANGE.items()}
        if keypad is None or not all(isinstance(mode, int) for mode in modes.values()):
            return None
        values: dict[str, Any] = {"locked": int(keypad) != 0, "pin_set": None}
        for key, mode in modes.items():
            values[key] = float(MATTER_FIRST + mode)
        return values

    def _watch_matter(self) -> None:
        try:
            from matter_server.common.models import EventType

            client, node = self._matter_node()
        except (ImportError, HomeAssistantError) as err:
            # Matter may load after this, or the node join later: look again.
            self.logger.debug("%s: temperature lock: %s", self.entry.title, err)

            @callback
            def again(_now: Any) -> None:
                self._watch_matter()

            if not hasattr(self, "_retry"):
                self.entry.async_on_unload(lambda: self._retry())
            self._retry = async_call_later(self.hass, MATTER_POLL, again)
            return

        @callback
        def updated(event: Any = None, data: Any = None) -> None:
            # The node as the client has it now: an interview replaces it.
            try:
                _, current = self._matter_node()
            except HomeAssistantError:
                return
            values = self._read_matter(current)
            self.online = getattr(current, "available", True)
            if values is not None and values != self.data:
                self.async_set_updated_data(values)
            else:
                self.async_update_listeners()

        paths = [MATTER_KEYPAD] + [f"{ep}/80/{MATTER_CURRENT_MODE}" for ep in MATTER_RANGE.values()]
        for path in paths:
            self.entry.async_on_unload(
                client.subscribe_events(
                    updated, event_filter=EventType.ATTRIBUTE_UPDATED, node_filter=node.node_id, attr_path_filter=path
                )
            )
        self.entry.async_on_unload(
            client.subscribe_events(updated, event_filter=EventType.NODE_UPDATED, node_filter=node.node_id)
        )
        # The server's cache read again, in case its events stop reaching here.
        self.entry.async_on_unload(async_track_time_interval(self.hass, updated, MATTER_POLL))
        self._refresh = updated
        updated()

    # ----- Writing -----

    def _check(self, pin: str | None, low: float | None, high: float | None) -> None:
        if not self.online or "locked" not in self.data:
            raise error("lock_unavailable")
        if pin is not None:
            if not self.pin_settable:
                raise invalid("lock_pin_not_settable")
            if not re.fullmatch(PIN_FORMAT, pin):
                raise invalid("lock_pin_format")
        least, most, step = self.limits
        for value in (low, high):
            if value is not None and not (least <= value <= most and (value - least) % step == 0):
                raise invalid("lock_range_value", value=value, low=least, high=most, step=step)
        if low is not None and high is not None and low > high:
            raise invalid("lock_range_order", low=low, high=high)

    async def async_lock(self, pin: str | None, low: float | None = None, high: float | None = None) -> None:
        """Sets the PIN and the range given, then locks."""
        async with self._writing:
            await self._lock(pin, low, high)

    async def _lock(self, pin: str | None, low: float | None, high: float | None) -> None:
        self._check(pin, low, high)
        if pin is None and self.data.get("pin_set") is False:
            # nestlocal would drop the lock unanswered.
            raise error("lock_needs_pin")
        if pin is not None:
            await self._write_pin(pin)
        if low is not None or high is not None:
            low = self.data.get("low") if low is None else low
            high = self.data.get("high") if high is None else high
            if low is None or high is None:
                raise error("lock_unavailable")
            # The unit's own bound may be off the step (a range set on it in
            # °F): only the order is checked.
            if low > high:
                raise invalid("lock_range_order", low=low, high=high)
            for key, value in ordered(low, high, self.data.get("high")):
                await self._write_bound(key, value)
        await self._write_locked(True)
        await self._refresh_after_write()

    async def async_unlock(self) -> None:
        async with self._writing:
            self._check(None, None, None)
            await self._write_locked(False)
            await self._refresh_after_write()

    async def _publish(self, command: str, value: Any) -> None:
        if self.transport == NESTLOCAL:
            await mqtt.async_publish(self.hass, f"{self.topic}/set/{command}", str(value), qos=1, retain=False)
        else:
            await mqtt.async_publish(self.hass, f"{self.topic}/set", json.dumps({command: value}), retain=False)

    async def _write_pin(self, pin: str) -> None:
        if self.transport in (NESTLOCAL, Z2M):
            await self._publish("temperature_lock_pin", pin)
        elif self.transport == ZHA:
            from zigpy import types as t
            from zigpy.zcl import foundation

            value = foundation.TypeValue(type=CHAR_STRING, value=t.CharacterString(pin))
            rsp = await self._zha_cluster(1, ZHA_LOCK).write_attributes_raw(
                [foundation.Attribute(0, value)], manufacturer_code=NEST_LABS
            )
            _zha_checked(rsp, "temperature_lock_pin")

    async def _write_bound(self, key: str, value: float) -> None:
        if self.transport in (NESTLOCAL, Z2M):
            await self._publish(f"temperature_lock_{key}", value)
        elif self.transport == ZHA:
            cluster = self._zha_cluster(ZHA_RANGE[key], ZHA_ANALOG_OUTPUT)
            _zha_checked(await cluster.write_attributes({"present_value": value}), f"temperature_lock_{key}")
        elif self.transport == MATTER:
            from chip.clusters.Objects import ModeSelect

            from .matter_backend import _call

            client, node = self._matter_node()
            mode = ModeSelect.Commands.ChangeToMode(newMode=int(value) - MATTER_FIRST)
            await _call(client.send_device_command(node.node_id, MATTER_RANGE[key], mode))

    async def _write_locked(self, locked: bool) -> None:
        if self.transport in (NESTLOCAL, Z2M):
            await self._publish("temperature_lock", "ON" if locked else "OFF")
        elif self.transport == ZHA:
            cluster = self._zha_cluster(1, ZHA_THERMOSTAT_UI)
            _zha_checked(await cluster.write_attributes({"keypad_lockout": int(locked)}), "temperature_lock")
        elif self.transport == MATTER:
            from .matter_backend import _call

            client, node = self._matter_node()
            status = _matter_status(await _call(client.write_attribute(node.node_id, MATTER_KEYPAD, int(locked))))
            if status and locked:
                # The unit locks only with a PIN set, which Matter can't carry.
                raise error("lock_needs_pin")
            if status:
                raise error("lock_refused", setting="temperature_lock", status=status)

    async def _refresh_after_write(self) -> None:
        # MQTT transports push their state; ZHA's is read again, and Matter's
        # cache once the unit has reported what it took.
        if self.transport == ZHA:
            with contextlib.suppress(HomeAssistantError):
                await self._refresh()
        elif self.transport == MATTER and hasattr(self, "_refresh"):
            async_call_later(self.hass, MATTER_SETTLE, self._refresh)


def _matter_status(result: Any) -> int:
    """A write's first status other than success, 0 if none: the server
    answers a refused write with its status rather than an error."""
    for item in result if isinstance(result, list) else [result]:
        status = item.get("Status", item.get("status", 0)) if isinstance(item, dict) else 0
        if isinstance(status, int) and status:
            return status
    return 0


def _zha_checked(rsp: Any, what: str) -> None:
    """A write's response: anything but success is the unit refusing it."""
    from zigpy.zcl import foundation

    records = rsp[0] if isinstance(rsp, list | tuple) and rsp else getattr(rsp, "status_records", None)
    records = records if isinstance(records, list | tuple) else [records]
    for record in records:
        status = getattr(record, "status", record)
        if status not in (foundation.Status.SUCCESS, None):
            raise error("lock_refused", setting=what, status=status)
