"""The thermostat's cards, and what its commands do: no Home Assistant
imports, so it can be tested on its own.

The cards are what nestlocal reads on <base>/set/ui (crates/nestlocal/src/ui/
model.rs); a command is what it sends on <base>/ui/command:

    {"id": "light.x", "action": "on" | "off" | "brightness" | "color_temp" | "hue"
                                | "temperature" | "volume" | "play_pause" | "percentage", "value": <number>}
    {"id": "climate.x", "action": "preset" | "hvac_mode" | "fan_mode" | "swing_mode"
                                | "swing_horizontal_mode", "option": "cool"}
    {"id": "fan.x", "action": "direction", "option": "reverse"}
    {"id": "fan.x", "action": "oscillate", "option": "on"}
    {"id": "fan.x", "action": "preset", "option": "auto"}
    {"id": "media_player.x", "action": "source", "option": "HDMI 1"}
    {"id": "alarm_control_panel.x", "action": "arm", "mode": "away", "code": "1234", "force": false}
    {"id": "alarm_control_panel.x", "action": "disarm", "code": "1234"}
"""

from __future__ import annotations

import hashlib
import secrets
from dataclasses import dataclass
from typing import Any, Callable, Mapping, Protocol, Sequence

from .const import CHOICES, OWN_LIMITS, RUN, SWITCHED

# Colour modes with colours to choose, beyond a white's warmth.
COLOUR_MODES = ("hs", "rgb", "rgbw", "rgbww", "xy")

# What a card's ring sets that limits can narrow, by domain, and the widest
# each can be: the ring's two ends become the limits, and the Nest's
# commands are kept within them (a limit outside this means nothing).
LIMITS: dict[str, dict[str, tuple[float, float]]] = {
    "climate": {"temperature": (-50.0, 100.0)},
    "media_player": {"volume": (0.0, 100.0)},
    "cover": {"position": (0.0, 100.0)},
    "light": {"brightness": (1.0, 100.0), "kelvin": (1000.0, 12000.0)},
    "fan": {"percentage": (1.0, 100.0)},
}


def _number(value: Any) -> float | None:
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def limit_settings(limits: Mapping[str, Any] | None, entities: Sequence[str] | None = None) -> dict[str, dict[str, list]]:
    """Cards' limits as kept: by entity (of `entities`, if given), each of
    what its ring sets (LIMITS) as [lowest, highest], either None for no
    limit that end. Ends outside what it can be, and a lowest not under
    the highest, are dropped. Beside one, `<what>_push`: whether its lowest
    and its highest give way to being turned on past, kept where either does."""
    kept: dict[str, dict[str, list]] = {}
    for entity, settings in (limits or {}).items():
        allowed = LIMITS.get(_domain(str(entity)))
        shown = entities is None or entity in entities or entity == OWN_LIMITS
        if not shown or not allowed or not isinstance(settings, Mapping):
            continue
        one = {}
        for what, pair in settings.items():
            if what not in allowed or not isinstance(pair, (list, tuple)) or len(pair) != 2:
                continue
            floor, ceiling = allowed[what]
            low, high = (n if (n := _number(v)) is not None and floor <= n <= ceiling else None for v in pair)
            if (low is None and high is None) or (low is not None and high is not None and low >= high):
                continue
            one[what] = [low, high]
            push = settings.get(f"{what}_push")
            if isinstance(push, (list, tuple)) and len(push) == 2:
                push = [bool(push[0]) and low is not None, bool(push[1]) and high is not None]
                if any(push):
                    one[f"{what}_push"] = push
        if one:
            kept[entity] = one
    return kept


def with_members(limits: Mapping[str, Any] | None, get: Callable[[str], Any]) -> dict[str, Any]:
    """Limits by entity, a light group's also its own lights' where they
    have none of their own: the Nest dims a group's lights through it."""
    out = dict(limits or {})
    for entity, settings in (limits or {}).items():
        for member in members(get(entity)):
            out.setdefault(member, settings)
    return out


def narrowed(low: float, high: float, limits: Mapping[str, Any] | None, what: str) -> tuple[float, float]:
    """A ring's range, `low` to `high`, within its limits (`limits`: one
    entity's); its own if they'd leave nothing of it."""
    pair = (limits or {}).get(what)
    lowest, highest = (pair if isinstance(pair, (list, tuple)) and len(pair) == 2 else (None, None))
    a = max(low, lowest) if _number(lowest) is not None else low
    b = min(high, highest) if _number(highest) is not None else high
    return (a, b) if a < b else (low, high)


def pushes(limits: Mapping[str, Any] | None, what: str) -> tuple[bool, bool]:
    """Whether a ring's lowest and highest limits give way to being turned
    on past (`limits`: one entity's)."""
    push = (limits or {}).get(f"{what}_push")
    return (bool(push[0]), bool(push[1])) if isinstance(push, (list, tuple)) and len(push) == 2 else (False, False)


def limits_level(limits: Mapping[str, Any] | None) -> int:
    """What the cards' limits ask of the Nest's build (const.needs): 0 none,
    1 limits, 2 a limit that gives way, 3 limits on the Nest's own card
    (`limits`: by entity)."""
    if not limits:
        return 0
    if OWN_LIMITS in limits:
        return 3
    push = any(key.endswith("_push") for settings in limits.values() if isinstance(settings, Mapping) for key in settings)
    return 2 if push else 1


def held(low: float, high: float, limits: Mapping[str, Any] | None, what: str) -> tuple[float, float]:
    """The range the Nest's commands are kept in: its limits, but as far
    as `low` or `high` at an end that gives way."""
    a, b = narrowed(low, high, limits, what)
    under, over = pushes(limits, what)
    return (low if under else a, high if over else b)


def _within(value: float, low: float, high: float, limits: Mapping[str, Any] | None, what: str) -> float:
    a, b = held(low, high, limits, what)
    return min(max(value, a), b)


def _push(limits: Mapping[str, Any] | None, what: str) -> dict[str, Any]:
    """A card's `<what>_push`, where a limit of its gives way."""
    push = pushes(limits, what)
    return {f"{what}_push": list(push)} if any(push) else {}


def _ring_limits(low: float, high: float, limits: Mapping[str, Any] | None, what: str) -> dict[str, Any]:
    """A card's `<what>_limits`, [lowest, highest], where it has any."""
    if what not in (limits or {}):
        return {}
    a, b = narrowed(low, high, limits, what)
    return {f"{what}_limits": [round(a), round(b)], **_push(limits, what)}


class State(Protocol):
    """What cards need of a Home Assistant state."""

    entity_id: str
    state: str
    attributes: Mapping[str, Any]


def _name(state: State) -> str:
    return state.attributes.get("friendly_name") or state.entity_id


def light(state: State, limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """One light as the thermostat lists it: dimmable if it supports any
    colour mode beyond on/off; brightness in percent, at least 1 while on;
    its colour Home Assistant's rgb_color, which colour-temperature lights
    have too. `limits`, its own: brightness's as brightness_limits, its
    warmth's range narrowed to them."""
    on = state.state == "on"
    modes = state.attributes.get("supported_color_modes") or []
    level = state.attributes.get("brightness")
    rgb = state.attributes.get("rgb_color")
    return {
        "id": state.entity_id,
        "name": _name(state),
        "icon": state.attributes.get("icon") or "",
        "on": on,
        "dimmable": state.entity_id.startswith("light.")
        and any(mode not in ("onoff", "unknown") for mode in modes),
        "brightness": max(round(level * 100 / 255), 1) if on and isinstance(level, (int, float)) else None,
        "rgb": list(rgb) if rgb else None,
        **_ring_limits(1, 100, limits, "brightness"),
        **_shades(state, modes, limits),
    }


def _shades(state: State, modes: Sequence[str], limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """A light's white warmth (kelvin, and the range it takes) and colour
    (hue), where it has them, for their dials on the thermostat."""
    out: dict[str, Any] = {}
    attributes = state.attributes
    if "color_temp" in modes:
        low, high = attributes.get("min_color_temp_kelvin"), attributes.get("max_color_temp_kelvin")
        if isinstance(low, (int, float)) and isinstance(high, (int, float)) and low < high:
            whole = [round(low), round(high)]
            low, high = narrowed(low, high, limits, "kelvin")
            out["kelvins"] = [round(low), round(high)]
            if out["kelvins"] != whole:
                # Its limits, and how far it goes at all (protocol 14).
                out.update(kelvin_whole=whole, **_push(limits, "kelvin"))
            kelvin = attributes.get("color_temp_kelvin")
            out["kelvin"] = round(kelvin) if isinstance(kelvin, (int, float)) else None
    if any(mode in COLOUR_MODES for mode in modes):
        out["hues"] = True
        hs = attributes.get("hs_color")
        coloured = attributes.get("color_mode") != "color_temp"
        out["hue"] = round(hs[0]) % 360 if coloured and hs and isinstance(hs[0], (int, float)) else None
    return out


def _seconds(value: Any) -> float | None:
    """A time Home Assistant gives as a datetime (or its ISO text), in Unix
    seconds."""
    if hasattr(value, "timestamp"):
        return value.timestamp()
    if isinstance(value, str):
        from datetime import datetime
        try:
            return datetime.fromisoformat(value).timestamp()
        except ValueError:
            return None
    return None


def _range_end(state: State) -> str | None:
    """Which end of a heat_cool range the ring sets: "low" while it heats,
    "high" while it cools, else the end nearer the temperature now (low if
    it doesn't know). None when it has no range."""
    attributes = state.attributes
    low, high = attributes.get("target_temp_low"), attributes.get("target_temp_high")
    if attributes.get("temperature") is not None or low is None or high is None:
        return None
    action = attributes.get("hvac_action")
    if action == "heating":
        return "low"
    if action == "cooling":
        return "high"
    now = attributes.get("current_temperature")
    if isinstance(now, (int, float)) and abs(now - high) < abs(now - low):
        return "high"
    return "low"


def climate(state: State, limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """A thermostat's card; its ring's ends (min, max) narrowed to its
    temperature limits (`limits`, its own)."""
    attributes = state.attributes
    end = _range_end(state)
    whole = (_number(attributes.get("min_temp")) or 7, _number(attributes.get("max_temp")) or 30)
    low, high = narrowed(*whole, limits, "temperature")
    # Its limits, and how far it goes at all (protocol 14).
    limited = {"temperature_whole": list(whole), **_push(limits, "temperature")} if (low, high) != whole else {}
    target = attributes.get(f"target_temp_{end}") if end else attributes.get("temperature")
    return {
        "kind": "climate",
        "id": state.entity_id,
        "name": _name(state),
        "icon": attributes.get("icon") or "",
        "mode": state.state,
        "action": attributes.get("hvac_action") or "",
        "target": target,
        "current": attributes.get("current_temperature"),
        "min": low,
        "max": high,
        "step": attributes.get("target_temp_step") or 0.5,
        **limited,
        "presets": [p for p in attributes.get("preset_modes") or [] if p != "none"][:4],
        "preset": attributes.get("preset_mode"),
        # Its modes (heat, cool, dry, fan_only, off, ...), fan speeds, presets
        # (none among them) and swings, each a list off its menu (older
        # Nest builds read only modes, fan speeds and `presets`).
        "modes": list(attributes.get("hvac_modes") or []),
        "fan_modes": list(attributes.get("fan_modes") or []),
        "fan_mode": attributes.get("fan_mode"),
        "preset_modes": list(attributes.get("preset_modes") or []),
        "swing_modes": list(attributes.get("swing_modes") or []),
        "swing_mode": attributes.get("swing_mode"),
        "swing_horizontal_modes": list(attributes.get("swing_horizontal_modes") or []),
        "swing_horizontal_mode": attributes.get("swing_horizontal_mode"),
    }


def _settable(state: State | None) -> tuple[float, float]:
    """The targets a climate takes from the ring, in its own unit (°F where
    Home Assistant is in °F): its min_temp to max_temp, or 5–35 (°C) if it
    doesn't say."""
    attributes = state.attributes if state is not None else {}
    low, high = _number(attributes.get("min_temp")), _number(attributes.get("max_temp"))
    return (low, high) if low is not None and high is not None and low < high else (5.0, 35.0)


def _temperature(state: State | None, value: float, limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """set_temperature's data for `value` from the ring, within its limits:
    its target, or in a heat_cool range the end its card shows, the other
    end kept clear of it (and within them too, where there's room)."""
    lowest, highest = held(-50.0, 100.0, limits, "temperature")
    value = min(max(value, lowest), highest)
    end = _range_end(state) if state is not None else None
    if end is None:
        return {"temperature": value}
    attributes = state.attributes
    low, high = float(attributes["target_temp_low"]), float(attributes["target_temp_high"])
    gap = float(attributes.get("target_temp_step") or 0.5)
    if end == "low":
        low, high = value, max(high, value + gap)
        high = max(min(high, highest), value + gap) if limits else high
    else:
        low, high = min(low, value - gap), value
        low = min(max(low, lowest), value - gap) if limits else low
    return {"target_temp_low": low, "target_temp_high": high}


# MediaPlayerEntityFeature.SELECT_SOURCE.
SELECT_SOURCE = 2048
# The most sources a card lists: a list on the Nest's screen.
MOST_SOURCES = 20


def sources(state: State | None) -> list[str]:
    """The sources a media player can be switched to, if it can."""
    if state is None or not int(state.attributes.get("supported_features") or 0) & SELECT_SOURCE:
        return []
    found = state.attributes.get("source_list")
    return [s for s in found if isinstance(s, str) and s][:MOST_SOURCES] if isinstance(found, (list, tuple)) else []


def media(state: State, limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    volume = state.attributes.get("volume_level")
    source = state.attributes.get("source")
    return {
        "kind": "media",
        "id": state.entity_id,
        "name": _name(state),
        "icon": state.attributes.get("icon") or "",
        "state": state.state,
        "title": state.attributes.get("media_title") or "",
        "artist": state.attributes.get("media_artist") or "",
        "volume": round(volume * 100) if isinstance(volume, (int, float)) else None,
        "position": state.attributes.get("media_position"),
        "position_at": _seconds(state.attributes.get("media_position_updated_at")),
        "duration": state.attributes.get("media_duration"),
        "sources": sources(state),
        "source": source if isinstance(source, str) else None,
        **_ring_limits(0, 100, limits, "volume"),
    }


def _domain(entity_id: str) -> str:
    return entity_id.partition(".")[0]


def members(state: State | None) -> list[str]:
    """A light group's own lights (its entity_id attribute), if it is one."""
    if state is None or _domain(state.entity_id) != "light":
        return []
    found = state.attributes.get("entity_id")
    return [e for e in found if isinstance(e, str) and e != state.entity_id] if isinstance(found, (list, tuple)) else []


# An alarm's modes in the ring's order, each by its supported_features bit
# (AlarmControlPanelEntityFeature).
ALARM_MODES = (("home", 1), ("away", 2), ("night", 4), ("vacation", 32), ("custom_bypass", 16))
# The longest name a mode takes on the Nest, and the code lengths it takes.
MODE_NAME = 24
CODE_LENGTHS = range(4, 13)


def alarmo(state: State) -> bool:
    """Whether an alarm is Alarmo's, by the attributes only it gives."""
    return "arm_mode" in state.attributes and "open_sensors" in state.attributes


def alarm(state: State, get: Any = lambda _: None, settings: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """An alarm panel's card, from what any alarm in Home Assistant gives:
    its state, the modes it has (less those `settings` hide, named as they
    say), and the code it wants for what would come next (code_format, but
    none to arm where code_arm_required says so). Alarmo's add
    its delay's end (its `delay` from when the state began), the sensors
    that set it off, and arming anyway with one open."""
    attributes = state.attributes
    settings = settings or {}
    features = attributes.get("supported_features") or 0
    hidden = set(settings.get("hidden") or [])
    names = settings.get("names") or {}
    modes = [{"mode": mode, "name": str(names.get(mode) or "").strip()[:MODE_NAME]}
             for mode, bit in ALARM_MODES if features & bit and mode not in hidden]
    code = attributes.get("code_format")
    if state.state == "disarmed" and attributes.get("code_arm_required") is False:
        # Most panels give their code's format whatever the state: arming
        # wants it only if it says so.
        code = None
    length = settings.get("code_length")
    out: dict[str, Any] = {
        "kind": "alarm", "id": state.entity_id, "name": _name(state), "icon": attributes.get("icon") or "",
        "state": state.state, "modes": modes, "code": code if code in ("number", "text") else None,
        "code_length": length if isinstance(length, int) and length in CODE_LENGTHS else None,
        "delay": None, "sensors": [], "can_force": alarmo(state), "takeover": settings.get("takeover", True) is not False,
    }
    if not alarmo(state):
        return out
    seconds = attributes.get("delay")
    began = _seconds(getattr(state, "last_changed", None))
    if state.state in ("arming", "pending") and isinstance(seconds, (int, float)) and seconds > 0 and began:
        out["delay"] = {"ends": round(began + seconds, 1), "seconds": seconds}
    if state.state in ("pending", "triggered"):
        out["sensors"] = sensor_names(attributes.get("open_sensors"), get)
    return out


def sensor_names(sensors: Any, get: Any) -> list[str]:
    """Sensors (Alarmo's open_sensors, a mapping or a list of entities) by
    their names in Home Assistant."""
    ids = list(sensors) if isinstance(sensors, (dict, list, tuple)) else []
    found = [get(e) for e in ids if isinstance(e, str)]
    return [_name(s) if s is not None else e for s, e in zip(found, ids)][:4]


# FanEntityFeature. One on-speed is only on/off; more than ten on-speeds is
# a continuous percentage (Home Assistant's fan speed count, which includes
# off, stops naming speeds past 11).
SET_SPEED, OSCILLATE, DIRECTION, PRESET_MODE = 1, 2, 4, 8
FAN_NAMED = {2: ("low", "high"), 3: ("low", "medium", "high")}
FAN_MOST = 10
# As many presets as an options card lists.
FAN_PRESETS = 12
FAN_WAYS = ("forward", "reverse")


def _step(state: State) -> float:
    """A fan's percentage_step; 1, a percent at a time, where it names none."""
    step = _number(state.attributes.get("percentage_step"))
    return step if step is not None and step > 0 else 1.0


def _on_speeds(step: float) -> int:
    """How many speeds a fan has, not counting off."""
    return max(round(100 / step), 1)


def _features(state: State | None) -> int:
    """A fan's supported_features, or 0 when it isn't one we can read."""
    found = 0 if state is None else state.attributes.get("supported_features") or 0
    return int(found) if isinstance(found, int) and not isinstance(found, bool) else 0


def _speedable(state: State | None) -> bool:
    """Whether the ring sets a fan's speed: it can, and it has more than one."""
    return bool(_features(state) & SET_SPEED) and _on_speeds(_step(state)) > 1


def _presets(state: State) -> list[str]:
    """A fan's preset modes, the ones its menu can choose."""
    found = state.attributes.get("preset_modes") or []
    if not isinstance(found, (list, tuple)):
        return []
    return [p for p in found if isinstance(p, str) and p and p != "none"][:FAN_PRESETS]


def fan_speeds(step: float) -> list[dict[str, Any]] | None:
    """The stops a stepped fan jumps, each its percentage and its word
    (low, medium, high, or 1, 2, 3…), or None when the ring is a percentage
    or the fan only switches. Home Assistant's names, by how many speeds
    it has besides off."""
    count = _on_speeds(step)
    if count <= 1 or count > FAN_MOST:
        return None
    names = FAN_NAMED.get(count) or tuple(str(i) for i in range(1, count + 1))
    return [{"value": (i * 100) // count, "label": name} for i, name in enumerate(names, start=1)]


def _stop(percentage: float, speeds: Sequence[Mapping[str, Any]]) -> int:
    """The stop `percentage` falls in: the first it doesn't pass."""
    for stop in speeds:
        if percentage <= stop["value"]:
            return int(stop["value"])
    return int(speeds[-1]["value"])


def _offered(speeds: Sequence[Mapping[str, Any]], limits: Mapping[str, Any] | None) -> tuple[list[dict[str, Any]], bool]:
    """The stops the ring offers, those within its limits, and whether the
    limits apply: ones no stop is within would leave the ring nothing."""
    whole = [dict(stop) for stop in speeds]
    if "percentage" not in (limits or {}):
        return whole, True
    low, high = held(1, 100, limits, "percentage")
    kept = [stop for stop in whole if low <= stop["value"] <= high]
    return (kept, True) if kept else (whole, False)


def fan(state: State, limits: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """A fan's card: on or off, and where it has speeds, the percentage
    (null while off) and the stops it jumps. A continuous fan has the
    percentage and no stops. Direction, oscillation and presets are on its
    menu, where it has them. `limits`, its own: where the ring stops."""
    on = state.state == "on"
    features = _features(state)
    speedable = _speedable(state)
    speeds = fan_speeds(_step(state)) if speedable else None
    shown, apply = _offered(speeds, limits) if speeds else (None, True)
    percentage = None
    raw = _number(state.attributes.get("percentage"))
    # Off, and a fan that is on at 0, have no percentage: 0 is off.
    if on and speedable and raw is not None and raw > 0:
        percentage = _stop(raw, speeds) if speeds else min(max(round(raw), 1), 100)
    out: dict[str, Any] = {
        "kind": "fan", "id": state.entity_id, "name": _name(state), "icon": state.attributes.get("icon") or "",
        "on": on, "speedable": speedable,
    }
    if speedable:
        out["percentage"] = percentage
        if shown:
            out["speeds"] = shown
        out.update(_ring_limits(1, 100, limits if apply else None, "percentage"))
    attributes = state.attributes
    if features & DIRECTION:
        way = attributes.get("direction")
        out["direction"] = way if way in FAN_WAYS else None
    if features & OSCILLATE:
        spinning = attributes.get("oscillating")
        out["oscillating"] = spinning if isinstance(spinning, bool) else False
    if features & PRESET_MODE:
        presets = _presets(state)
        if presets:
            current = attributes.get("preset_mode")
            out["presets"] = presets
            out["preset"] = current if current in presets else None
    return out


def card(state: State, get: Any = lambda _: None, alarms: Mapping[str, Any] | None = None,
         limits: Mapping[str, Any] | None = None, cameras: Mapping[str, Any] | None = None,
         fans: bool = True) -> dict[str, Any]:
    """One device's card: a thermostat's, a media player's, a scene's, a
    camera's (with its settings from `cameras`), a select's, a cover's, a
    fan's, an alarm's (with its settings from `alarms`), or one light's (or
    switch's), which the thermostat dims or switches straight away; a light
    group's with its own lights, from `get`, to switch each. `limits`, by
    entity: where its ring stops. `fans` False, for a Nest whose build has
    no fan card (before protocol 19): a fan is a switch's card, as it was."""
    domain = _domain(state.entity_id)
    own = (limits or {}).get(state.entity_id)
    if domain == "fan" and fans:
        return fan(state, own)
    if domain == "alarm_control_panel":
        return alarm(state, get, (alarms or {}).get(state.entity_id))
    if domain in CHOICES:
        return {"kind": "options", "id": state.entity_id, "name": _name(state),
                "icon": state.attributes.get("icon") or "",
                "options": [str(o) for o in state.attributes.get("options") or []][:12], "current": state.state}
    if domain == "cover":
        position = state.attributes.get("current_position")
        return {"kind": "cover", "id": state.entity_id, "name": _name(state), "icon": state.attributes.get("icon") or "",
                "state": state.state, "position": round(position) if isinstance(position, (int, float)) else None,
                "positionable": bool((state.attributes.get("supported_features") or 0) & 4),
                **_ring_limits(0, 100, own, "position")}
    if domain == "climate":
        return climate(state, own)
    if domain == "media_player":
        return media(state, own)
    if domain in RUN or domain == "camera":
        out = {"kind": "action" if domain in RUN else "camera", "id": state.entity_id, "name": _name(state),
               "icon": state.attributes.get("icon") or ""}
        # Its name over its picture, opened, unless left off (protocol 17).
        if domain == "camera" and ((cameras or {}).get(state.entity_id) or {}).get("show_name") is False:
            out["show_name"] = False
        return out
    one = light(state, own)
    group = [light(s) for s in map(get, members(state)) if s is not None][:MEMBERS]
    return {"kind": "lights", "name": one["name"], "icon": one["icon"], "lights": [one], "members": group}


# A group's own lights the thermostat lists, at most.
MEMBERS = 8


def glance(weather: State | None, offset: float) -> dict[str, Any]:
    """The glance's: Home Assistant's time zone (seconds east of UTC) and,
    from a weather entity, the condition and temperature."""
    out: dict[str, Any] = {"offset": round(offset)}
    if weather is not None and weather.state not in ("unavailable", "unknown"):
        temperature = weather.attributes.get("temperature")
        out["weather"] = {"condition": weather.state,
                          "temperature": temperature if isinstance(temperature, (int, float)) else None,
                          "unit": weather.attributes.get("temperature_unit") or ""}
    return out


def named(card: dict[str, Any], name: str | None) -> dict[str, Any]:
    """A card called something else on the Nest: a light's card and its
    one light both (a group's own light: its card shows that light's name;
    its members keep theirs)."""
    if not name:
        return card
    card = {**card, "name": name}
    if card.get("kind") == "lights" and len(card.get("lights") or []) == 1:
        card["lights"] = [{**card["lights"][0], "name": name}, *card["lights"][1:]]
    return card


def cards(entities: Sequence[str], get: Any, wake: str = "chooser", device: str | None = None,
          night: bool = False, names: Mapping[str, str] | None = None, thermostat: int = 0,
          alarms: Mapping[str, Any] | None = None, faces: Mapping[str, dict[str, Any]] | None = None,
          limits: Mapping[str, Any] | None = None, unit: str | None = None,
          cameras: Mapping[str, Any] | None = None, rooms_of: Mapping[str, Any] | None = None,
          fans: bool = True) -> dict[str, Any]:
    """The cards, a device each in the order chosen, each entity's state
    from `get` (None: unknown to Home Assistant, left out), and what the
    thermostat wakes to: `device`'s place among the cards, else "chooser"
    or "thermostat" as `wake` says; "auto" picks: the first media player
    playing, else at `night` the first light that's on, else the chooser.
    `names` renames cards, and `limits` stops their rings, by entity. `thermostat`: the Nest's own card's
    place, before entities[thermostat]; sent where it isn't first. `faces`:
    the glance faces' cards as built (faces.card), by their ids in the order."""
    faces = faces or {}
    def known(entity: str) -> bool:
        return entity in faces or get(entity) is not None
    ids = [e for e in entities if known(e)]
    shown = {e: get(e) for e in ids if e not in faces}
    woken: Any = "thermostat" if wake == "thermostat" else "chooser"
    if wake == "auto":
        states = [shown.get(e) for e in ids]
        playing = [i for i, s in enumerate(states) if s is not None and _domain(s.entity_id) == "media_player" and s.state == "playing"]
        lit = [i for i, s in enumerate(states) if s is not None and night and _domain(s.entity_id) == "light" and s.state == "on"]
        woken = (playing or lit or ["chooser"])[0]
    if device in ids:
        woken = ids.index(device)
    names = names or {}
    rooms_of = rooms_of or {}
    out: dict[str, Any] = {"cards": [faces[e] if e in faces else
                                     with_rooms(named(card(shown[e], get, alarms, limits, cameras, fans), names.get(e)), rooms_of.get(e), get, unit)
                                     for e in ids],
                           "wake": woken}
    # Among the cards shown: those Home Assistant doesn't know are left out.
    place = sum(1 for e in entities[:max(thermostat, 0)] if known(e))
    if place:
        out["thermostat"] = place
    # The Nest's own ring's limits, in Home Assistant's scale (`unit`): the
    # Nest turns them to its own.
    own = (limits or {}).get(OWN_LIMITS) or {}
    if isinstance(own.get("temperature"), (list, tuple)):
        out["thermostat_limits"] = {"temperature": list(own["temperature"]), "push": list(pushes(own, "temperature")),
                                    "unit": unit or "°C"}
    # The Nest's own card's rooms (#26), in Home Assistant's scale as its
    # limits are, each saying so: the Nest turns them to its own.
    if own_rooms := rooms(rooms_of.get(OWN_LIMITS), get, unit):
        out["thermostat_rooms"] = [{**room, "unit": unit or "°C"} for room in own_rooms]
    return out


@dataclass
class Call:
    """A Home Assistant action to carry out."""

    domain: str
    service: str
    entity_id: str
    data: dict[str, Any]


def _fan_command(entity: str, what: Any, value: float, option: Any, state: State | None,
                 limits: Mapping[str, Any] | None) -> Call | None:
    """A fan's command: on, off, its percentage, or a menu row it has. One
    for what Home Assistant already says goes through all the same: the
    fan's report of the command before it may not be in yet."""
    if what == "off":
        return Call("fan", "turn_off", entity, {})
    if what == "on":
        return Call("fan", "turn_on", entity, {})
    features = _features(state)
    if what == "direction" and features & DIRECTION and state is not None:
        current = state.attributes.get("direction")
        if option is None:
            option = {"forward": "reverse", "reverse": "forward"}.get(current)
        if option not in FAN_WAYS:
            return None
        return Call("fan", "set_direction", entity, {"direction": option})
    if what == "oscillate" and features & OSCILLATE and state is not None:
        spinning = state.attributes.get("oscillating")
        if option in (True, "on", "true"):
            wanted = True
        elif option in (False, "off", "false"):
            wanted = False
        elif option is None and isinstance(spinning, bool):
            wanted = not spinning
        else:
            return None
        return Call("fan", "oscillate", entity, {"oscillating": wanted})
    if what == "preset" and features & PRESET_MODE and state is not None and isinstance(option, str):
        if option not in _presets(state):
            return None
        return Call("fan", "set_preset_mode", entity, {"preset_mode": option})
    if what != "percentage" or not 1 <= value <= 100 or not _speedable(state):
        return None
    speeds = fan_speeds(_step(state))
    if speeds:
        offered, apply = _offered(speeds, limits)
        value = _stop(_within(value, 1, 100, limits if apply else None, "percentage"), offered)
    else:
        value = round(_within(value, 1, 100, limits, "percentage"))
    return Call("fan", "set_percentage", entity, {"percentage": value})


def command(payload: Mapping[str, Any], entities: Sequence[str],
            get: Callable[[str], State | None] = lambda _: None, limits: Mapping[str, Any] | None = None) -> Call | None:
    """What a command from the thermostat does, or None if it isn't one it
    may give: only the chosen entities (a chosen group's own lights among
    them), only the ways each kind allows. `get`: an entity's state, for
    what it allows of itself (a climate's modes, its heat_cool range).
    `limits`, by entity (with_members): a value from the ring is kept within
    them, whatever the Nest's build sent."""
    entity = payload.get("id")
    what = payload.get("action")
    # A notification's answer: its tag, not an entity, for an event.
    if what in ("alert_pressed", "alert_dismissed") and isinstance(entity, str) and entity:
        return Call("fledge", "notification", entity, {"action": what.removeprefix("alert_")})
    try:
        value = float(payload.get("value", 0))
    except (TypeError, ValueError):
        return None
    if not isinstance(entity, str) or entity not in entities:
        return None
    own = (limits or {}).get(entity)
    domain = _domain(entity)
    if domain == "fan":
        return _fan_command(entity, what, value, payload.get("option"), get(entity), own)
    if domain in SWITCHED:
        # A light goes through the light domain so integrations that act on
        # light.turn_on (Adaptive Lighting, for one) see the call.
        service_domain = "light" if domain == "light" else "homeassistant"
        if what == "off":
            return Call(service_domain, "turn_off", entity, {})
        if what == "on":
            return Call(service_domain, "turn_on", entity, {})
        if what == "brightness" and domain == "light" and 1 <= value <= 100:
            return Call("light", "turn_on", entity, {"brightness_pct": round(_within(value, 1, 100, own, "brightness"))})
        if what == "color_temp" and domain == "light" and 1000 <= value <= 12000:
            return Call("light", "turn_on", entity, {"color_temp_kelvin": round(_within(value, 1000, 12000, own, "kelvin"))})
        if what == "hue" and domain == "light" and 0 <= value <= 360:
            return Call("light", "turn_on", entity, {"hs_color": [value % 360, 100]})
    if domain in RUN and what == "run":
        return Call(domain, RUN[domain], entity, {})
    if domain == "camera" and what == "snapshot":
        return Call("fledge", "snapshot", entity, {})
    if domain == "climate" and what == "temperature":
        state = get(entity)
        low, high = _settable(state)
        if low <= value <= high:
            return Call("climate", "set_temperature", entity, _temperature(state, value, own))
        return None
    if domain == "media_player":
        if what == "volume" and 0 <= value <= 100:
            return Call("media_player", "volume_set", entity, {"volume_level": round(_within(value, 0, 100, own, "volume")) / 100})
        if what == "play_pause":
            return Call("media_player", "media_play_pause", entity, {})
        if what in ("next", "previous"):
            return Call("media_player", f"media_{what}_track", entity, {})
    option = payload.get("option")
    named = isinstance(option, str) and 0 < len(option) <= 64
    if domain == "climate" and what == "preset" and named:
        return Call("climate", "set_preset_mode", entity, {"preset_mode": option})
    if domain == "climate" and what in ("hvac_mode", "fan_mode", "swing_mode", "swing_horizontal_mode") and named:
        state = get(entity)
        listed = (state.attributes.get(f"{what}s") or []) if state is not None else []
        if option in listed:
            return Call("climate", f"set_{what}", entity, {what: option})
        return None
    if domain == "media_player" and what == "source" and named:
        return Call("media_player", "select_source", entity, {"source": option}) if option in sources(get(entity)) else None
    if domain in CHOICES and what == "select" and named:
        return Call(domain, "select_option", entity, {"option": option})
    if domain == "alarm_control_panel" and what in ("arm", "disarm"):
        code = payload.get("code")
        if code is not None and not (isinstance(code, str) and 0 < len(code) <= 32):
            return None
        data: dict[str, Any] = {"code": code} if code else {}
        if what == "disarm":
            return Call(domain, "alarm_disarm", entity, data)
        mode = payload.get("mode")
        if mode not in [m for m, _ in ALARM_MODES]:
            return None
        if payload.get("force") is True:
            data["force"] = True
        return Call(domain, f"alarm_arm_{mode}", entity, data)
    if domain == "cover":
        if what == "position" and 0 <= value <= 100:
            return Call("cover", "set_cover_position", entity, {"position": round(_within(value, 0, 100, own, "position"))})
        if what in ("open", "close"):
            return Call("cover", f"{what}_cover", entity, {})
    return None


def redacted(payload: Any) -> Any:
    """A command as the log may show it: an alarm code hidden."""
    if isinstance(payload, dict) and "code" in payload:
        return {**payload, "code": "…"}
    return payload


class Tries:
    """Wrong alarm codes from one thermostat, for one alarm: three, then
    the code is locked out for 30 s, twice as long each time after (to 15
    minutes); a code taken starts it again. Times are monotonic seconds."""

    FIRST = 30
    LONGEST = 900

    def __init__(self) -> None:
        self.wrong = 0
        self.until = 0.0
        self.lock = self.FIRST

    def locked(self, now: float) -> float:
        """Seconds the code is still locked out for."""
        return max(0.0, self.until - now)

    def failed(self, now: float) -> tuple[int, int]:
        """A wrong code: the tries left, and the seconds now locked out for."""
        self.wrong += 1
        if self.wrong < 3:
            return 3 - self.wrong, 0
        self.wrong = 0
        self.until = now + self.lock
        locked, self.lock = self.lock, min(self.lock * 2, self.LONGEST)
        return 0, locked

    def passed(self) -> None:
        self.wrong = 0
        self.lock = self.FIRST


# Rooms on a climate card's dial (#26, protocol 18): at most this many,
# each in one of these colours (yellow, pink, blue: apart in lightness as
# well as hue), by its index.
ROOMS_MAX = 3
ROOM_COLOURS = ("#F0E442", "#F49AC8", "#4C9AFF")
ROOM_NAME_LENGTH = 12


def room_settings(rooms: Mapping[str, Any] | None, entities: Sequence[str] | None = None) -> dict[str, list[dict[str, Any]]]:
    """Rooms on the dials as kept, by climate (of `entities` and the Nest's
    own card, OWN_LIMITS; all if None): each at most ROOMS_MAX rows of a
    sensor, a name (blank: the sensor's own) and a colour index, a sensor
    and a colour once each."""
    kept: dict[str, list[dict[str, Any]]] = {}
    for climate, rows in (rooms or {}).items():
        if not str(climate).startswith("climate.") or not isinstance(rows, (list, tuple)):
            continue
        if entities is not None and climate not in entities and climate != OWN_LIMITS:
            continue
        out: list[dict[str, Any]] = []
        for row in rows:
            if not isinstance(row, Mapping) or not str(row.get("entity") or "").startswith("sensor."):
                continue
            if any(r["entity"] == row["entity"] for r in out):
                continue
            used = {r["colour"] for r in out}
            colour = row.get("colour")
            if not isinstance(colour, int) or isinstance(colour, bool) or not 0 <= colour < len(ROOM_COLOURS) or colour in used:
                colour = next(i for i in range(len(ROOM_COLOURS)) if i not in used)
            out.append({"entity": row["entity"], "name": str(row.get("name") or "").strip()[:ROOM_NAME_LENGTH],
                        "colour": colour})
            if len(out) == ROOMS_MAX:
                break
        if out:
            kept[climate] = out
    return kept


def rooms(rows: Sequence[Mapping[str, Any]] | None, get: Any, unit: str | None = None) -> list[dict[str, Any]]:
    """A dial's rooms as the Nest takes them: each sensor that reads a
    number now, in `unit` (the climate's, Home Assistant's), its name and
    colour. Unavailable ones are left out."""
    from homeassistant.const import UnitOfTemperature
    from homeassistant.util.unit_conversion import TemperatureConverter

    out: list[dict[str, Any]] = []
    for row in (rows or [])[:ROOMS_MAX]:
        state = get(row.get("entity")) if isinstance(row, Mapping) and row.get("entity") else None
        if state is None:
            continue
        try:
            value = float(state.state)
        except (TypeError, ValueError):
            continue
        if value != value or value in (float("inf"), float("-inf")):
            continue
        own = state.attributes.get("unit_of_measurement")
        temperatures = (UnitOfTemperature.CELSIUS, UnitOfTemperature.FAHRENHEIT, UnitOfTemperature.KELVIN)
        if unit in temperatures and own in temperatures and own != unit:
            value = TemperatureConverter.convert(value, own, unit)
        colour = row.get("colour")
        out.append({"name": (str(row.get("name") or "").strip() or _name(state))[:ROOM_NAME_LENGTH],
                    "current": round(value, 1),
                    "colour": ROOM_COLOURS[colour if isinstance(colour, int) and 0 <= colour < len(ROOM_COLOURS) else 0]})
    return out


def with_rooms(shown: dict[str, Any], rows: Sequence[Mapping[str, Any]] | None, get: Any, unit: str | None) -> dict[str, Any]:
    """A climate card with its rooms (#26), where it has any that read now."""
    found = rooms(rows, get, unit) if shown.get("kind") == "climate" else []
    return {**shown, "rooms": found} if found else shown


def camera_settings(cameras: Mapping[str, Any] | None, entities: Sequence[str] | None = None) -> dict[str, dict[str, bool]]:
    """Cameras' settings as kept: only a name left off, for cameras among
    `entities` (all, if None)."""
    return {e: {"show_name": False} for e, v in (cameras or {}).items()
            if str(e).startswith("camera.") and isinstance(v, Mapping) and v.get("show_name") is False
            and (entities is None or e in entities)}


# A Settings PIN's digits, at least and at most.
PIN_DIGITS = (4, 8)


def pin_record(pin: str) -> dict[str, Any]:
    """A Settings PIN as kept and sent: salted and hashed, never the PIN.
    The Nest hashes what's entered the same way."""
    if not pin.isdigit() or not PIN_DIGITS[0] <= len(pin) <= PIN_DIGITS[1] or not pin.isascii():
        raise ValueError(f"A PIN is {PIN_DIGITS[0]} to {PIN_DIGITS[1]} digits")
    salt = secrets.token_hex(16)
    return {"salt": salt, "hash": hashlib.sha256((salt + pin).encode()).hexdigest(), "length": len(pin)}


def settings_lock(record: Any) -> dict[str, Any] | None:
    """What the Nest is sent of a kept PIN, or None if it isn't one."""
    if not isinstance(record, Mapping):
        return None
    salt, digest, length = record.get("salt"), record.get("hash"), record.get("length")
    if not (isinstance(salt, str) and isinstance(digest, str) and isinstance(length, int)):
        return None
    return {"salt": salt, "hash": digest, "length": length}
