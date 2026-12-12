"""Paged theme RPC over Matter's or ZHA's vendor attributes."""

from __future__ import annotations

import asyncio
import base64
from collections.abc import Callable
import datetime as dt
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_track_time_interval

from .const import CONF_DEVICE, CONF_IEEE
from .errors import error
from .link import link
from .matter_backend import MatterBackend
from .theme_wire import rpc
from .zha_backend import NEST_LABS, ZhaBackend

MATTER_ENDPOINT = 50
MATTER_CLUSTER = 0xFFF1FC01
# CHIP's Unit Testing cluster beside it: the stock Matter server knows its
# writable octet string, so firmware that offers it takes requests there.
MATTER_MAILBOX = 0xFFF1FC05
MAILBOX_OCTETS = 0x0019
ZIGBEE_CLUSTER = 0xFC04
PROTOCOL, REQUEST, RESPONSE = 0, 1, 2
INVENTORY_INTERVAL = dt.timedelta(minutes=1)


class NativeThemeTransport:
    """An attribute transport which polls inventory and reads every RPC reply fresh."""

    timeout: int
    chunk_limit: int
    request_size: int
    response_size: int
    unavailable_error: str
    interval = INVENTORY_INTERVAL

    def __init__(self, hass: HomeAssistant, entry) -> None:
        self.hass = hass
        self.entry = entry
        self.online = False
        self.error: str | None = None
        self.lock = asyncio.Lock()
        self.query: asyncio.Task | None = None
        self.discovered = False

    async def start(self, inventory: Callable, status: Callable, changed: Callable, busy: Callable) -> None:
        self.inventory, self.status, self.changed, self.busy = inventory, status, changed, busy
        self.entry.async_on_unload(async_track_time_interval(self.hass, self.refresh, self.interval))
        self.entry.async_on_unload(self.stop)
        self.refresh()

    @callback
    def stop(self) -> None:
        if self.query:
            self.query.cancel()

    @callback
    def refresh(self, _now=None) -> None:
        if self.busy() or self.lock.locked() or (self.query and not self.query.done()):
            return
        self.query = self.entry.async_create_background_task(self.hass, self._refresh(), "Theme inventory")

    def _connection(self) -> Any:
        raise NotImplementedError

    def _available(self, connection: Any) -> bool:
        raise NotImplementedError

    def _has_cluster(self, connection: Any) -> bool:
        return True

    async def _read(self, connection: Any, attr: int) -> Any:
        raise NotImplementedError

    async def _write(self, connection: Any, frame: bytes) -> None:
        raise NotImplementedError

    async def _rpc(self, connection: Any, request: dict) -> dict:
        async def exchange(frame: bytes) -> bytes:
            await self._write(connection, frame)
            value = await self._read(connection, RESPONSE)
            if not isinstance(value, bytes):
                raise error("theme_reply_invalid")
            return value

        async with self.lock:
            return await rpc(exchange, request, self.request_size, self.response_size)

    async def _refresh(self) -> None:
        try:
            connection = self._connection()
        except HomeAssistantError:
            self.online = False
            self.changed()
            return
        if not self._available(connection):
            self.online = False
            self.changed()
            return
        if not self._has_cluster(connection):
            self.online = False
            self.error = None
            self.discovered = False
            self.inventory({})
            return
        try:
            async with asyncio.timeout(self.timeout):
                if await self._read(connection, PROTOCOL) != 1:
                    self.online = False
                    self.error = None
                    self.discovered = False
                    self.inventory({})
                    return
                self.discovered = True
                # A benign inventory RPC also verifies the controller can
                # really write/read this vendor cluster, not just interview it.
                inventory = await self._rpc(connection, {"op": "inventory"})
        except HomeAssistantError, TimeoutError:
            self.online = False
            self.error = self.unavailable_error if self.discovered else None
            # No inventory has been fabricated for an unsupported server.
            self.changed()
            return
        self.online = True
        self.error = None
        self.inventory(inventory)

    async def send(self, request: dict) -> None:
        if not self.online:
            raise error(self.error or "theme_offline")
        connection = self._connection()
        if not self._available(connection):
            self.online = False
            self.changed()
            raise error("theme_offline")
        result = await self._rpc(connection, request)
        self.status(result)


class MatterThemeTransport(NativeThemeTransport):
    timeout = 60
    chunk_limit = 2048
    request_size = response_size = 768
    unavailable_error = "theme_matter_unavailable"

    def __init__(self, hass: HomeAssistant, entry) -> None:
        super().__init__(hass, entry)
        self.backend = MatterBackend(hass, link(entry)[CONF_DEVICE])
        self.unsubscribe: Callable | None = None
        self.subscribed_node = None

    def _connection(self) -> Any:
        from matter_server.common.models import EventType

        client, node = self.backend._node()
        if self.subscribed_node != (client, node.node_id):
            if callable(self.unsubscribe):
                self.unsubscribe()
            self.subscribed_node = (client, node.node_id)

            @callback
            def updated(event, data):
                if not getattr(data, "available", False):
                    self.online = False
                    self.changed()
                else:
                    self.refresh()

            self.unsubscribe = client.subscribe_events(
                updated, event_filter=EventType.NODE_UPDATED, node_filter=node.node_id
            )
        return client, node

    @callback
    def stop(self) -> None:
        super().stop()
        if callable(self.unsubscribe):
            self.unsubscribe()

    def _available(self, connection: Any) -> bool:
        return connection[1].available

    @staticmethod
    def _path(attr: int) -> str:
        return f"{MATTER_ENDPOINT}/{MATTER_CLUSTER}/{attr}"

    def _has_cluster(self, connection: Any) -> bool:
        attrs = connection[1].node_data.attributes
        servers = attrs.get(f"{MATTER_ENDPOINT}/29/1", [])
        return self._path(PROTOCOL) in attrs or (isinstance(servers, list) and MATTER_CLUSTER in servers)

    async def _read(self, connection: Any, attr: int) -> Any:
        client, node = connection
        path = self._path(attr)
        try:
            value = (await client.read_attribute(node.node_id, path))[path]
            # Matter server's websocket JSON sends octet strings as base64.
            if attr == RESPONSE and isinstance(value, str):
                return base64.b64decode(value, validate=True)
            return value
        except Exception as err:
            raise error("theme_matter_refused") from err

    @staticmethod
    def _request_path(connection: Any) -> str:
        servers = connection[1].node_data.attributes.get(f"{MATTER_ENDPOINT}/29/1", [])
        if isinstance(servers, list) and MATTER_MAILBOX in servers:
            return f"{MATTER_ENDPOINT}/{MATTER_MAILBOX}/{MAILBOX_OCTETS}"
        return MatterThemeTransport._path(REQUEST)

    async def _write(self, connection: Any, frame: bytes) -> None:
        client, node = connection
        try:
            result = await client.write_attribute(node.node_id, self._request_path(connection), frame)
            # The server reports per-path interaction status, not RPC success.
            if isinstance(result, list) and any(
                isinstance(record, dict) and record.get("status", record.get("Status", 0)) != 0 for record in result
            ):
                raise error("theme_matter_refused")
        except HomeAssistantError:
            raise
        except Exception as err:
            raise error(self.unavailable_error) from err


class ZhaThemeTransport(NativeThemeTransport):
    timeout = 90
    chunk_limit = 512
    interval = dt.timedelta(minutes=5)
    # The thermostat takes 73-byte requests, which fill a secured APS frame;
    # 57 leaves room for the source route to a thermostat behind 7 routers.
    request_size = 57
    response_size = 72
    unavailable_error = "theme_zigbee_unavailable"

    def __init__(self, hass: HomeAssistant, entry) -> None:
        super().__init__(hass, entry)
        self.backend = ZhaBackend(hass, link(entry)[CONF_IEEE])

    def _connection(self) -> Any:
        return self.backend._cluster(ZIGBEE_CLUSTER)

    def _available(self, connection: Any) -> bool:
        try:
            return self.backend._device().available
        except ImportError, KeyError, AttributeError, ValueError:
            return False

    def _has_cluster(self, connection: Any) -> bool:
        return getattr(connection, "cluster_id", None) == ZIGBEE_CLUSTER

    async def _read(self, connection: Any, attr: int) -> Any:
        from zigpy.zcl import foundation

        command = foundation.GeneralCommand.Read_Attributes
        try:
            reply = await connection.request(
                True, command, foundation.GENERAL_COMMANDS[command].schema, [attr], manufacturer=NEST_LABS
            )
            records = getattr(reply, "status_records", None)
            if not records or records[0].status != foundation.Status.SUCCESS:
                raise error("theme_zigbee_refused")
            value = records[0].value.value
            return bytes(value) if attr == RESPONSE else int(value)
        except HomeAssistantError:
            raise
        except Exception as err:
            raise error("theme_zigbee_refused") from err

    async def _write(self, connection: Any, frame: bytes) -> None:
        from zigpy import types as t
        from zigpy.zcl import foundation

        value = foundation.TypeValue(type=0x41, value=t.LVBytes(frame))
        try:
            reply = await connection.write_attributes_raw(
                [foundation.Attribute(REQUEST, value)], manufacturer_code=NEST_LABS
            )
            records = getattr(reply, "status_records", None)
            statuses = (
                [record.status for record in records] if records is not None else [getattr(reply, "status", None)]
            )
            if any(status != foundation.Status.SUCCESS for status in statuses):
                raise error("theme_zigbee_refused")
        except HomeAssistantError:
            raise
        except Exception as err:
            raise error("theme_zigbee_refused") from err
