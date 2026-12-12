"""Constants for Fledge, the companion of a Nest thermostat running Fledge."""

from typing import Any

DOMAIN = "fledge"

# Fledge's documentation (GitHub Pages of sysmoon14/fledge): DOCS + "<page>.html".
DOCS = "https://sysmoon14.github.io/fledge/docs/"

# nestlocal, on the thermostat, publishes and listens under nestlocal/<serial>.
TOPIC_PREFIX = "nestlocal"

CONF_SERIAL = "serial"
# The devices the thermostat shows, a card each, in order.
CONF_ENTITIES = "entities"
# What it wakes to: the chooser or itself, unless CONF_WAKE_DEVICE names a card.
CONF_WAKE = "wake"
CONF_WAKE_DEVICE = "wake_device"
# A glance as someone comes near (the time, the weather, what's on), and
# the weather entity it shows.
CONF_GLANCE = "glance"
CONF_WEATHER = "weather"
# The glance's layout, clock, lines and night (glance.SCHEMA).
CONF_GLANCE_SETTINGS = "glance_settings"
# The weather entity also feeds the Nest's own weather screen; an outdoor
# thermometer, if chosen, gives its temperature instead of the forecast's.
CONF_OUTDOOR = "outdoor_temperature"
# A room's thermometer the Nest regulates from (nestlocal's
# -external-temperature: its stand-in Nest Temperature Sensor).
CONF_ROOM_SENSOR = "room_sensor"
# Someone across the room (the Nest's Farsight lights it) and someone close
# (its approach reading), and how long the cards stay untouched: protocol 6.
# Without CONF_FAR, the glance switch says (glance, else wake).
CONF_FAR = "far"
CONF_NEAR = "near"
CONF_CARD_IDLE = "card_idle"
FAR_GLANCE, FAR_WAKE, FAR_DARK = "glance", "wake", "dark"
NEAR_WAKE, NEAR_GLANCE, NEAR_NONE = "wake", "glance", "none"
CARD_IDLE = 20
# Whether turning a light's dimmer down past 1% turns it off, and a
# switch's ring switches it (protocol 8; on unless set False).
CONF_DIM_OFF = "dim_off"
# What a card is called on the Nest, where not its friendly name: by entity.
CONF_NAMES = "names"
# Where a card's ring stops, by entity: each of what it sets (cards.LIMITS)
# as [lowest, highest], either None (protocol 13).
CONF_LIMITS = "limits"
# The Nest's own card among them: it has no entity of its own that stays
# put (its heating entities are made again when its role changes).
OWN_LIMITS = "climate.fledge_own_card"
# An alarm's settings, by entity: its modes' names on the Nest ("names", by
# mode), the modes left off the ring ("hidden"), and how many digits its
# code has ("code_length"; none: a tick sends it).
CONF_ALARMS = "alarms"
# Glance faces as cards (protocol 13), by their id in CONF_ENTITIES
# (FACE_DOMAIN.<key>, never a real entity): each its layout, lines, actions
# and hold (faces.SCHEMA).
CONF_FACES = "faces"
# A camera card's settings, by entity: "show_name" False leaves its name off
# the picture once it's opened (protocol 17).
CONF_CAMERAS = "cameras"
# The sound a notification makes on the Nest (protocol 17): SOUNDS, chime
# unless set; fledge.notify's `sound` picks one for a single notification.
CONF_ALERT_SOUND = "alert_sound"
SOUNDS = ("chime", "click", "none")
# A PIN the Nest asks for before its Settings card or its own dial and menus
# (protocol 17). Never kept as the PIN: {"salt": 16 random bytes in hex,
# "hash": SHA-256 in hex of the salt's hex then the PIN, "length": its digits}.
CONF_SETTINGS_PIN = "settings_pin"
# Whether the Settings card shows at all (protocol 17; shown unless False).
CONF_SHOW_SETTINGS = "show_settings"
# Other rooms' temperatures on a climate card's dial (#26, protocol 18), by
# climate (OWN_LIMITS for the Nest's own card): up to 3 of {"entity": a
# sensor, "name": on the Nest (blank: the sensor's), "colour": 0-2}.
CONF_ROOMS = "rooms"
FACE_DOMAIN = "fledge_face"
# The Focus card (protocol 16): its id in CONF_ENTITIES (FOCUS_DOMAIN.focus,
# never a real entity) and its settings (focus.SCHEMA).
CONF_FOCUS = "focus"
FOCUS_DOMAIN = "fledge_focus"
# Where the thermostat's own card goes among them: before entities[n] (0, first).
CONF_THERMOSTAT = "thermostat"
# Whether the thermostat has its own card at all (protocol 10; shown unless
# set False): hidden, the Nest still heats, set from Home Assistant.
CONF_SHOW_THERMOSTAT = "show_thermostat"
# Before 0.4.4: rooms' lights, less some, then thermostats and media players.
CONF_AREAS = "areas"
CONF_EXCLUDE = "exclude"
CONF_CLIMATES = "climates"
CONF_MEDIA = "media"

WAKE_CHOOSER = "chooser"
WAKE_THERMOSTAT = "thermostat"
# The speaker playing, else after sunset a light that's on, else the chooser.
WAKE_AUTO = "auto"

# What can be a card: switched (and dimmed, a light), a fan (its own card,
# on/off or a speed), set, or turned up.
SWITCHED = ("light", "switch", "fan", "input_boolean")
# Pressed, they run: the service each takes.
RUN = {"scene": "turn_on", "script": "turn_on", "button": "press", "input_button": "press"}
# A choice of options, and covers set part open.
CHOICES = ("select", "input_select")
DOMAINS = [*SWITCHED, "climate", "media_player", *RUN, "camera", *CHOICES, "cover", "alarm_control_panel"]

# The cards the thermostat shows (retained) and what it asks for.
CARDS_TOPIC = "{prefix}/{serial}/set/ui"
COMMAND_TOPIC = "{prefix}/{serial}/ui/command"
# What of the cards the thermostat's build understands (retained).
PROTOCOL_TOPIC = "{prefix}/{serial}/ui/protocol"
# What this integration needs of it: nestlocal's ui::PROTOCOL; with an
# alarm among the cards, the build that has them.
PROTOCOL = 6
PROTOCOL_ALARM = 9
# Its own card hidden, and its Act as a thermostat switch.
PROTOCOL_ROLE = 10
# The glance's layouts, lines, 12-hour clock and night (glance.py).
PROTOCOL_GLANCE = 11
# Glance faces as cards, with actions (faces.py).
PROTOCOL_FACE = 13
# Rings stopped at their limits, and a value already past one shown parked
# at that end.
PROTOCOL_LIMITS = 13
# A limit that gives way to being turned on past, each end apart.
PROTOCOL_PUSH = 14
# Limits on the Nest's own card's ring.
PROTOCOL_OWN_LIMITS = 15
# The Focus card, its timer on the Nest.
PROTOCOL_FOCUS = 16
# A camera's name left off, a notification's sound, and Settings locked
# with a PIN or hidden.
PROTOCOL_LOCK = 17
# Other rooms' temperatures as ticks on a climate card's dial.
PROTOCOL_ROOMS = 18
# A fan's own card: on/off, or its speed along the ring (cards.fan).
PROTOCOL_FAN = 19


def wants_lock(options: Any) -> bool:
    """Whether these options ask for any of protocol 17's: a camera's name
    left off, a notification sound other than the chime, a Settings PIN or
    the Settings card hidden."""
    options = options or {}
    return (any(isinstance(v, dict) and v.get("show_name") is False for v in (options.get(CONF_CAMERAS) or {}).values())
            or options.get(CONF_ALERT_SOUND, "chime") != "chime"
            or bool(options.get(CONF_SETTINGS_PIN))
            or options.get(CONF_SHOW_SETTINGS, True) is False)


def wants_rooms(options: Any) -> bool:
    """Whether these options put rooms on any dial (protocol 18)."""
    return any(isinstance(rows, list) and rows for rows in ((options or {}).get(CONF_ROOMS) or {}).values())


def needs(entities, show_thermostat: bool = True, glance: bool = False, limits: int = 0, lock: bool = False,
          rooms: bool = False) -> int:
    """The protocol a thermostat's build needs for these cards, for its
    own card hidden, for a glance of its own (`glance`), for rings with
    limits (`limits`: cards.limits_level), for protocol 17's settings
    (`lock`: wants_lock), and for rooms on a dial (`rooms`: wants_rooms).
    A fan needs none: an older build gets it as a switch (PROTOCOL_FAN)."""
    if rooms:
        return PROTOCOL_ROOMS
    if lock:
        return PROTOCOL_LOCK
    if any(str(e).startswith(f"{FOCUS_DOMAIN}.") for e in entities or []):
        return PROTOCOL_FOCUS
    if limits >= 3:
        return PROTOCOL_OWN_LIMITS
    if limits >= 2:
        return PROTOCOL_PUSH
    if any(str(e).startswith(f"{FACE_DOMAIN}.") for e in entities or []):
        return PROTOCOL_FACE
    if limits:
        return PROTOCOL_LIMITS
    if glance:
        return PROTOCOL_GLANCE
    if not show_thermostat:
        return PROTOCOL_ROLE
    alarm = any(str(e).startswith("alarm_control_panel.") for e in entities or [])
    return PROTOCOL_ALARM if alarm else PROTOCOL
# Asks the thermostat to look for its own update now (its button's command).
CHECK_TOPIC = "{prefix}/{serial}/set/check_update"
# Keeps the thermostat's display lit (ON/OFF, retained), and wakes it.
SCREEN_ON_TOPIC = "{prefix}/{serial}/set/screen_on"
SCREEN_WAKE_TOPIC = "{prefix}/{serial}/set/screen_wake"


def presence(options) -> tuple[str, str, int]:
    """What someone across the room and someone close bring, and how long
    the cards stay untouched (seconds), from an entry's options."""
    far = options.get(CONF_FAR) or (FAR_GLANCE if options.get(CONF_GLANCE) else FAR_WAKE)
    return far, options.get(CONF_NEAR) or NEAR_WAKE, int(options.get(CONF_CARD_IDLE) or CARD_IDLE)


# The entities on the cards' device.
PLATFORMS = ["select", "switch", "button", "sensor", "binary_sensor", "number", "event"]
# The Focus card's timer as the Nest keeps it (retained), what just happened
# to it, and its commands (not retained): nestlocal's ui/focus.rs.
FOCUS_STATE_TOPIC = "{prefix}/{serial}/focus"
FOCUS_EVENT_TOPIC = "{prefix}/{serial}/focus/event"
FOCUS_SET_TOPIC = "{prefix}/{serial}/set/focus"
# A glance shown for a while (the panel's Try on the Nest; not retained,
# empty ends it): nestlocal's set/glance_try.
GLANCE_TRY_TOPIC = "{prefix}/{serial}/set/glance_try"
# A notification (fledge.notify), and the event its answer fires.
ALERT_TOPIC = "{prefix}/{serial}/set/alert"
EVENT_NOTIFICATION = "fledge_notification"
# The Nest's weather (retained) and a room's reading (not retained: an old
# one must not reach a restarted nestlocal as new): nestlocal's commands.rs.
OUTDOOR_TOPIC = "{prefix}/{serial}/set/outdoor_temperature"
HUMIDITY_TOPIC = "{prefix}/{serial}/set/outdoor_humidity"
WEATHER_TOPIC = "{prefix}/{serial}/set/weather"
ROOM_TOPIC = "{prefix}/{serial}/set/external_temperature"
# Home Assistant's time zone, an IANA name (retained): the zone the Nest shows
# the time in, nestlocal's weather.rs. A new one applies at the Nest's next
# weather update, without a reboot.
TIME_ZONE_TOPIC = "{prefix}/{serial}/set/time_zone"
# What Home Assistant made of an alarm command from the thermostat (not
# retained: an old answer must never reach a restarted nestlocal).
ALARM_RESULT_TOPIC = "{prefix}/{serial}/set/alarm_result"
# A media player's album art (retained; empty for none).
ART_TOPIC = "{prefix}/{serial}/set/art/{entity}"

# Heating control by Home Assistant (nestlocal's demand.rs): the thermostat's
# state says whether it's on; an ask holds for ASK_LEASE seconds and is sent
# again every ASK_EVERY while the Call for heat switch is used.
STATE_TOPIC = "{prefix}/{serial}/state"
CALL_FOR_HEAT_TOPIC = "{prefix}/{serial}/set/call_for_heat"
# Call for hot water (nestlocal's hotwater.rs): the same lease, renewed as often.
CALL_FOR_HOT_WATER_TOPIC = "{prefix}/{serial}/set/call_for_hot_water"
ASK_LEASE = 600
ASK_EVERY = 60
