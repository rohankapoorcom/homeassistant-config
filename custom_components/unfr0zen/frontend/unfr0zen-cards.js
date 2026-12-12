// unfr0zen's Lovelace cards: a Nest's heating and hot water schedules, as
// the unfr0zen integration's calendars hold them, shown as a week of bars
// and edited a day at a time.
//
//   type: custom:unfr0zen-heating-card     entity: calendar.<nest>_heating_schedule
//   type: custom:unfr0zen-hot-water-card   entity: calendar.<nest>_hot_water_schedule
//   type: custom:unfr0zen-lock-card        entity: lock.<nest>_temperature_lock
//
// The calendars' attributes carry the week ("week", by day); a save calls the
// integration's set_schedule / set_hot_water_schedule with the days changed.
//
// The cards' words are in locales/<language>.json beside this file, English
// the base: a language's file need only have the strings it translates.
// Day names and numbers come from the browser, in the same language.

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY = 24 * 60;
const WEEK = 7 * DAY;
const DOCS = "https://github.com/unfr0zen/homeassistant-unfr0zen";
/** A drag's times fall on this grid, and keep slots at least this long, in minutes. */
const SNAP = 15;
/** The boost lengths the unit's screen offers, in minutes: a Matter boost, which takes any up to the longest, offers these. */
const BOOST_MINUTES = ["30", "60", "120"];

// ----- Words -----

/** The languages with a locales file; another falls back to its base language, then English. */
const LANGUAGES = ["cs", "da", "de", "en", "es", "fr", "it", "nb", "nl", "pl", "pt-BR", "sv", "zh-Hans"];
/** Base languages whose file goes by a region or script. */
const LANGUAGE_FILE = { pt: "pt-BR", zh: "zh-Hans", no: "nb" };
const VERSION = new URL(import.meta.url).searchParams.get("v") ?? "";
const STRINGS = {};
let language = "en";

/** A language's words, or null when they couldn't be had: tried again later. */
async function fetchStrings(lang) {
  try {
    const response = await fetch(new URL(`locales/${lang}.json?v=${VERSION}`, import.meta.url));
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** The locales file for a language tag such as "de", "pt-BR" or "en-GB", if there is one. */
function languageFile(tag) {
  if (!tag) return "en";
  if (LANGUAGES.includes(tag)) return tag;
  const base = tag.split("-")[0];
  if (LANGUAGES.includes(base)) return base;
  return LANGUAGE_FILE[base] ?? "en";
}

const loading = new Map();

/** Loads a language's words once; a failed load is tried again on the next call. */
function load(lang) {
  if (!loading.has(lang)) {
    loading.set(
      lang,
      fetchStrings(lang).then((words) => {
        if (words) STRINGS[lang] = words;
        else loading.delete(lang);
      }),
    );
  }
  return loading.get(lang);
}

/** Has the cards speak `tag`'s language; resolves once its words are loaded. */
function useLanguage(tag) {
  const lang = languageFile(tag);
  return Promise.all([load("en"), lang === "en" ? null : load(lang)]).then(() => {
    // Its words, or the language it had until they come.
    if (language !== lang && STRINGS[lang]) {
      language = lang;
      pickerEntries();
    }
  });
}

/** A string in the cards' language, its {placeholders} filled in from `values`. */
/** Whether a calendar's entity can't reach its thermostat: the card shows it so, not an empty week. */
function unavailable(state) {
  return !state || state.state === "unavailable";
}

function t(key, values = {}) {
  const text = STRINGS[language]?.[key] ?? STRINGS.en?.[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all));
}

/** The cards in the card picker, in the cards' language. */
function pickerEntries() {
  window.customCards = window.customCards || [];
  for (const card of [
    { type: "unfr0zen-heating-card", name: t("picker_heating_name"), description: t("picker_heating_description") },
    { type: "unfr0zen-hot-water-card", name: t("picker_hot_water_name"), description: t("picker_hot_water_description") },
    { type: "unfr0zen-themes-card", name: t("picker_themes_name"), description: t("picker_themes_description") },
    { type: "unfr0zen-lock-card", name: t("picker_lock_name"), description: t("picker_lock_description") },
  ]) {
    const entry = window.customCards.find((c) => c.type === card.type);
    if (entry) Object.assign(entry, card);
    else window.customCards.push({ ...card, preview: true, documentationURL: DOCS });
  }
}

/** A day's name (0 Monday) in the cards' language, "short" or "long". */
function dayName(day, style = "short") {
  // 2024-01-01 was a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + day));
  return new Intl.DateTimeFormat(language, { weekday: style, timeZone: "UTC" }).format(date);
}

await useLanguage(document.documentElement.lang || navigator.language);

// ----- Times and the clock -----

/** "HH:MM" as minutes after midnight, or null. */
function toMinutes(text) {
  const m = /^(\d{2}):(\d{2})$/.exec(text ?? "");
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function hhmm(minutes) {
  const m = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// Whether Home Assistant shows times on the 12-hour clock; the schedules
// are on the 24-hour one whatever it shows.
let twelveHour = false;
let clockLocale;

/** Has the cards show times as a Home Assistant locale does: on its 12 or 24
 * hours, else as its language or the browser has them. */
function useClock(locale) {
  if (locale === clockLocale) return;
  clockLocale = locale;
  const format = locale?.time_format;
  const tag = format === "system" ? undefined : locale?.language;
  twelveHour =
    format === "12" || (format !== "24" && new Intl.DateTimeFormat(tag, { hour: "numeric" }).resolvedOptions().hour12 === true);
}

/** The 12-hour clock in the cards' language: an hour and its AM or PM, with its minutes if asked for. */
function twelve(minutes) {
  return new Intl.DateTimeFormat(language, { hour: "numeric", minute: minutes ? "2-digit" : undefined, hour12: true, timeZone: "UTC" });
}

/** Minutes after midnight as a date for the 12-hour clock to format. */
function dateAt(minutes) {
  return new Date(Date.UTC(2024, 0, 1, 0, minutes));
}

/** A time of day as Home Assistant shows them: "06:30", or "6:30 AM". */
function clock(minutes) {
  return twelveHour ? twelve(true).format(dateAt(minutes)) : hhmm(minutes);
}

/** An hour of the axis: "06", or "6 AM". */
function axisHour(hour) {
  return twelveHour ? twelve(false).format(dateAt(hour * 60)) : String(hour).padStart(2, "0");
}

/** "AM" or "PM" as the cards' language writes them. */
function meridiem(pm) {
  const part = twelve(false).formatToParts(dateAt(pm ? DAY / 2 : 0)).find((p) => p.type === "dayPeriod");
  return part?.value ?? (pm ? "PM" : "AM");
}

/** A length of time as the hot water blocks label it: "2h", "1h30", "45m". */
function duration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return t("duration_minutes", { m });
  return m ? t("duration_hours_minutes", { h, mm: String(m).padStart(2, "0") }) : t("duration_hours", { h });
}

/** Now in Home Assistant's time zone: the day (0 Monday) and minutes after midnight. */
function zonedNow(timeZone) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
  } catch {
    parts = new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date());
  }
  const part = (type) => parts.find((p) => p.type === type)?.value;
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(part("weekday"));
  return { day: day < 0 ? 0 : day, minute: Number(part("hour")) * 60 + Number(part("minute")) };
}

/** When a change `ahead` minutes from now, on `day`, at `minute`, happens: "at 22:30", "Wed 06:30". */
function when(now, day, minute, ahead) {
  if (day === now.day && ahead < DAY) return t("when_at", { time: clock(minute) });
  return t("when_day", { day: dayName(day), time: clock(minute) });
}

/** `value` within lo..hi, widened to take in `was`: what already stands is never pushed out. */
function bound(value, lo, hi, was) {
  return Math.min(Math.max(value, Math.min(lo, was)), Math.max(hi, was));
}

/** A drag's minutes on the grid. */
function snap(minutes) {
  return Math.round(minutes / SNAP) * SNAP;
}

/** A position along a day's bar. */
function along(minute) {
  return `${(minute / DAY) * 100}%`;
}

/** Fit the header, slot labels and time axis to the card's available width. */
function fit(root) {
  for (const head of root.querySelectorAll(".head")) {
    const titles = head.querySelector(".titles");
    head.classList.remove("compact");
    if ([...titles.children].some((line) => line.scrollWidth > titles.clientWidth)) head.classList.add("compact");
  }
  for (const el of root.querySelectorAll(".seg, .block")) {
    el.classList.remove("clipped");
    if (el.textContent && el.scrollWidth > el.clientWidth) el.classList.add("clipped");
  }
  for (const axis of root.querySelectorAll(".axis")) {
    for (const level of ["", "sparse", "ends", "first"]) {
      axis.classList.remove("sparse", "ends", "first");
      if (level) axis.classList.add(level);
      const shown = [...axis.children].filter((s) => s.offsetWidth).map((s) => s.getBoundingClientRect());
      if (shown.every((r, i) => !i || r.left >= shown[i - 1].right + 4)) break;
    }
  }
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// Whether Home Assistant shows temperatures in Fahrenheit; the schedules
// are in Celsius whatever it shows.
let fahrenheit = false;

/** A temperature as Home Assistant shows them. */
function shown(temp) {
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(temp)}°`;
}

/** A schedule's Celsius temperature, in the unit Home Assistant shows. */
function degrees(celsius) {
  return shown(fahrenheit ? Math.round((celsius * 9) / 5 + 32) : celsius);
}

// ----- Heating: setpoints holding until the next -----

/** The least a range's high is above its low, °C, as the Nest keeps them. */
const RANGE_GAP = 1.5;

/** The week's setpoints in week order: {day, minute, temp, high}; a range
 * schedule's temp is its low, and high its high (null otherwise). */
function setpoints(week) {
  const out = [];
  DAYS.forEach((name, day) => {
    for (const p of week?.[name] ?? []) {
      const minute = toMinutes(p.time);
      const high = p.high === undefined ? null : Number(p.high);
      if (minute !== null) out.push({ day, minute, temp: Number(p.low ?? p.temp), high });
    }
  });
  return out.sort((a, b) => a.day * DAY + a.minute - (b.day * DAY + b.minute));
}

/** The setpoint carried into `day` at midnight: the last of the nearest earlier day with one. */
function carried(points, day) {
  for (let back = 1; back <= 7; back++) {
    const d = (day - back + 7) % 7;
    const last = points.filter((p) => p.day === d).at(-1);
    if (last) return last;
  }
  return null;
}

/** A setpoint's temperatures as shown: one, or a range's low and high. */
function temps(p) {
  return p.high === null || p.high === undefined ? degrees(p.temp) : `${degrees(p.temp)}–${degrees(p.high)}`;
}

/** Whether two setpoints set the same temperatures. */
function same(a, b) {
  return a.temp === b.temp && (a.high ?? null) === (b.high ?? null);
}

/** A day's segments, {start, end, temp, high}: from midnight, then each setpoint until the next. */
function heatingSegments(points, day) {
  const today = points.filter((p) => p.day === day);
  const segments = [];
  let start = 0;
  let from = carried(points, day) ?? { temp: null, high: null };
  for (const p of today) {
    if (p.minute > start) segments.push({ start, end: p.minute, temp: from.temp, high: from.high });
    start = p.minute;
    from = p;
  }
  segments.push({ start, end: DAY, temp: from.temp, high: from.high });
  return segments.filter((s) => s.end > s.start);
}

/** The setpoint in effect now, and the next one to another temperature. */
function heatingNow(points, now) {
  if (!points.length) return { current: null, next: null };
  const at = now.day * DAY + now.minute;
  const abs = (p) => p.day * DAY + p.minute;
  const current = [...points].reverse().find((p) => abs(p) <= at) ?? points.at(-1);
  for (let i = 1; i <= points.length; i++) {
    const p = points[(points.indexOf(current) + i) % points.length];
    if (!same(p, current)) {
      const ahead = (abs(p) - at + WEEK) % WEEK || WEEK;
      return { current, next: { ...p, ahead } };
    }
  }
  return { current, next: null };
}

// ----- Hot water: on periods -----

/** The week's on periods as spans of the week: {day, on, off, start, end}; off before on runs past midnight. */
function periods(week) {
  const out = [];
  DAYS.forEach((name, day) => {
    for (const p of week?.[name] ?? []) {
      const on = toMinutes(p.on);
      const off = toMinutes(p.off);
      if (on === null || off === null) continue;
      const start = day * DAY + on;
      out.push({ day, on, off, start, end: start + ((off - on + DAY) % DAY || DAY) });
    }
  });
  return out.sort((a, b) => a.start - b.start);
}

/** A day's blocks, {start, end, length}: its periods, and the end of one that ran past the previous midnight. */
function hotWaterBlocks(spans, day) {
  const blocks = [];
  for (const s of spans) {
    const from = day * DAY;
    for (const shift of [0, WEEK]) {
      const start = Math.max(s.start - shift, from);
      const end = Math.min(s.end - shift, from + DAY);
      if (end > start) blocks.push({ start: start - from, end: end - from, length: s.end - s.start, first: s.start - shift >= from });
    }
  }
  return blocks.sort((a, b) => a.start - b.start);
}

/** Whether hot water is on now, until when, and the next period's start. */
function hotWaterNow(spans, now) {
  if (!spans.length) return { on: false, until: null, next: null };
  const at = now.day * DAY + now.minute;
  const active = spans.find((s) => (s.start <= at && at < s.end) || (s.start <= at + WEEK && at + WEEK < s.end));
  const from = active ? active.end % WEEK : at;
  const upcoming = spans
    // From the active period's end, one starting right then follows on.
    .map((s) => ({ ...s, ahead: (s.start - from + WEEK) % WEEK || (active ? 0 : WEEK) }))
    .sort((a, b) => a.ahead - b.ahead)[0];
  const next = upcoming ? { ...upcoming, ahead: (upcoming.start - at + WEEK) % WEEK || WEEK } : null;
  return { on: Boolean(active), until: active ? active.end % DAY : null, next };
}

// ----- Styles -----

const STYLES = `
  :host {
    /* Home Assistant's own state colours: heating, and hot water as its
       water heater shows following the schedule and boosting. */
    --u0-warm: var(--state-climate-heat-color, #ff6f22);
    --u0-cool: color-mix(in srgb, var(--u0-warm) 22%, var(--u0-card));
    --u0-track: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 7%, var(--u0-card));
    --u0-raised: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 6%, var(--u0-card));
    --u0-line: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 14%, transparent);
    --u0-control: color-mix(in srgb, var(--u0-text) 14%, transparent);
    --u0-water: var(--state-water_heater-eco-color, #4caf50);
    --u0-on: var(--state-water_heater-eco-color, #4caf50);
    --u0-boost: var(--state-water_heater-high_demand-color, #ff6f22);
    --u0-card: var(--ha-card-background, var(--card-background-color, #1c1c1e));
    /* An opaque surface, as Home Assistant's dialogs have, for what floats
       over a card: a theme's cards may be see-through. */
    --u0-surface: var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--primary-background-color, #1c1c1e)));
    --u0-text: var(--primary-text-color, #e1e1e1);
    --u0-muted: var(--secondary-text-color, #9b9b9b);
    --u0-radius: 14px;
    display: block;
    /* What the card's own narrow rules, such as its padding, go by. */
    container-type: inline-size;
  }
  /* A cooling schedule in the cooling colour. */
  :host(.cooling) {
    --u0-warm: var(--state-climate-cool-color, #2196f3);
    --u0-cool: color-mix(in srgb, var(--u0-warm) 22%, var(--u0-card));
  }
  /* A range schedule (heat-cool) in Home Assistant's purple, between its
     heating and cooling colours. */
  :host(.ranging) {
    --u0-warm: var(--purple-color, #926bc7);
    --u0-cool: color-mix(in srgb, var(--u0-warm) 22%, var(--u0-card));
  }
  ha-card, .panel {
    background: var(--u0-card);
    color: var(--u0-text);
    border-radius: var(--ha-card-border-radius, 20px);
    container-type: inline-size;
  }
  ha-card { display: block; padding: 20px 20px 18px; }
  .head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 8px; margin-bottom: 18px; }
  .titles { min-width: 0; }
  .title, .subtitle { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .title { font-size: 1.35rem; font-weight: 600; line-height: 1.2; }
  .subtitle { color: var(--u0-muted); margin-top: 4px; font-size: 0.95rem; }
  .pill {
    display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px; white-space: nowrap;
    background: var(--u0-raised); font-weight: 600; font-size: 1.05rem; border: 0; color: inherit; font-family: inherit;
  }
  .pill.on { --u0-fill: var(--u0-on); }
  /* The thermostat's target while it heats or cools, in Home Assistant's colours. */
  .pill.heating { --u0-fill: var(--state-climate-heat-color, #ff6f22); }
  .pill.cooling { --u0-fill: var(--state-climate-cool-color, #2196f3); }
  button.pill { cursor: pointer; background: var(--u0-control); }
  .pill ha-icon { --mdc-icon-size: 20px; }
  .controls { grid-area: 1 / 2; display: flex; align-items: center; gap: 8px; }
  /* Keep the text block beside the controls, reducing button labels when space is tight. */
  .head.compact, .head.compact .controls { column-gap: 4px; }
  .head.compact .pill { padding-inline: 8px; gap: 4px; }
  .head.compact .edit-button { width: 32px; }
  .head.compact .boost { padding: 8px; gap: 0; }
  .head.compact .boost .text { display: none; }
  .head.compact [role="switch"] { font-size: 0.95rem; }
  .boost-wrap { position: relative; }
  .pill.boost { font-size: 0.95rem; padding: 8px 14px; }
  .pill.boost.active { --u0-fill: var(--u0-boost); }
  .menu {
    --u0-raised: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 6%, var(--u0-surface));
    position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; min-width: 140px; padding: 6px;
    background: var(--u0-surface); border: 1px solid var(--u0-line); border-radius: 14px;
    box-shadow: 0 10px 30px rgba(0,0,0,.35); display: flex; flex-direction: column;
  }
  .menu-item {
    border: 0; background: transparent; color: var(--u0-text); font: inherit; font-weight: 600; text-align: left;
    padding: 10px 12px; border-radius: 10px; cursor: pointer;
  }
  .menu-item:hover { background: var(--u0-raised); }
  .heating-now { display: inline-flex; align-items: center; vertical-align: middle; gap: 4px;
    margin-inline-start: 8px; color: var(--u0-warm); font-weight: 600; font-size: 0.88rem; }
  .heating-now ha-icon { --mdc-icon-size: 16px; }
  .week { display: grid; row-gap: 10px; }
  .week-row { display: grid; grid-template-columns: 44px minmax(0, 1fr); align-items: center; background: none;
    border: 0; border-radius: 9px; color: inherit; padding: 0; font: inherit; text-align: start; min-width: 0; }
  button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 3px; }
  .day { font-weight: 600; color: var(--u0-muted); font-size: 0.95rem; }
  .day.today { color: var(--u0-text); }
  .bar {
    position: relative; height: 30px; border-radius: 9px; overflow: hidden; display: flex;
    background: var(--u0-track);
  }
  .bar.today { outline: 1px solid var(--u0-line); outline-offset: 2px; }
  .week [data-action] { cursor: pointer; }
  button.week-row:hover .bar { filter: brightness(1.12); }
  .seg {
    position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center;
    font-weight: 600; font-size: 0.82rem; white-space: nowrap; overflow: hidden; background: var(--u0-fill);
  }
  .seg.warm { color: #fff; }
  .block {
    --u0-fill: var(--u0-water);
    position: absolute; top: 3px; bottom: 3px; border-radius: 7px; background: var(--u0-fill); color: #fff;
    display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 0.8rem; overflow: hidden;
    white-space: nowrap;
  }
  .pill.on, .pill.heating, .pill.cooling, .pill.boost.active, .action.primary, .action.danger {
    background: var(--u0-fill); color: #fff;
  }
  @supports (color: contrast-color(red)) {
    .pill.heating, .pill.cooling, .pill.boost.active, .action.primary, .action.danger,
    .pill.on, .seg, .seg.warm, .block { color: light-dark(contrast-color(var(--u0-fill)), #fff); }
  }
  .now { position: absolute; top: -2px; bottom: -2px; width: 3px; margin-left: -1.5px; background: #fff;
    box-shadow: 0 0 0 1px rgba(0,0,0,.55); border-radius: 2px; z-index: 2; }
  .axis { display: flex; justify-content: space-between; color: var(--u0-muted); font-size: 0.8rem; margin-top: 8px; }
  .axis span { white-space: nowrap; }
  .axis.sparse span:nth-child(even), .axis.ends span:not(:first-child, :last-child),
    .axis.first span:not(:first-child) { display: none; }
  .seg.clipped, .block.clipped { color: transparent; }
  .axis.indent { margin-left: 44px; }
  .empty { color: var(--u0-muted); font-size: 0.85rem; padding-left: 10px; align-self: center; }
  .note { color: var(--u0-muted); font-size: 0.9rem; margin-top: 16px; text-align: center; }
  .warning { color: var(--error-color, #db4437); }
  @container (max-width: 420px) {
    .seg.small, .block.small { color: transparent; }
    .title { font-size: 1.2rem; }
    .week-row { grid-template-columns: 38px minmax(0, 1fr); }
    .axis.indent { margin-left: 38px; }
    ha-card { padding: 16px 14px 14px; }
  }
  @container (max-width: 340px) {
    .title:has(.heating-now) { font-size: 1rem; line-height: 1.44rem; }
    .heating-now { gap: 2px; margin-inline-start: 4px; font-size: 0.75rem; line-height: 1.2; }
    .heating-now ha-icon { --mdc-icon-size: 14px; }
    .head.compact:has(.heating-now) .pill { padding-inline: 4px; }
    .head.compact:has(.heating-now) .controls { gap: 2px; }
  }

  dialog {
    padding: 0; border: 0; background: transparent; color: var(--u0-text); max-width: min(560px, calc(100vw - 16px));
    width: 100%; max-height: calc(100vh - 16px);
  }
  dialog::backdrop { background: rgba(0, 0, 0, 0.55); }
  .panel {
    /* The opaque surface; the colours mixed from the card follow it. */
    --u0-card: var(--u0-surface);
    --u0-cool: color-mix(in srgb, var(--u0-warm) 22%, var(--u0-card));
    --u0-track: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 7%, var(--u0-card));
    --u0-raised: color-mix(in srgb, var(--primary-text-color, #e1e1e1) 6%, var(--u0-card));
    padding: 18px; box-shadow: 0 10px 40px rgba(0,0,0,.4);
  }
  .panel-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
  .panel-title { font-weight: 600; font-size: 1.1rem; }
  .icon-button {
    border: 0; background: var(--u0-control); color: var(--u0-text); width: 40px; height: 40px; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
  }
  .icon-button:hover { background: color-mix(in srgb, var(--u0-text) 24%, transparent); }
  .tabs { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .tab {
    border: 0; border-radius: 12px; padding: 10px 2px 8px; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 600; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px;
  }
  .tab.selected { background: var(--u0-text); color: var(--u0-card); }
  /* A day that can be copied to, and one that is. */
  .tab.pick { background: color-mix(in srgb, var(--u0-warm) 14%, var(--u0-card)); }
  .tab.copy { box-shadow: inset 0 0 0 2px var(--u0-warm); color: var(--u0-text); }
  .tab.changed .label::after { content: "•"; margin-left: 2px; color: var(--u0-warm); }
  .mini { position: relative; width: 70%; height: 5px; border-radius: 3px; overflow: hidden; background: var(--u0-track); }
  .mini .seg, .mini .block { top: 0; bottom: 0; border-radius: 0; }
  .day-head { display: flex; justify-content: space-between; align-items: baseline; margin: 18px 0 8px; gap: 8px; }
  .day-name { font-weight: 600; font-size: 1.05rem; }
  .carry { color: var(--u0-muted); font-size: 0.92rem; }
  .rows { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  /* What doesn't fit goes to a second line rather than out of sight, the remove button at the right. */
  .row {
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px; background: var(--u0-raised); border-radius: var(--u0-radius);
    padding: 10px 12px;
  }
  .row > .icon-button { margin-left: auto; }
  .row.invalid { outline: 1px solid var(--error-color, #db4437); }
  .time {
    display: inline-flex; align-items: center; gap: 8px; border-radius: 12px;
    padding: 7px 11px; background: var(--u0-control);
  }
  .time ha-icon { --mdc-icon-size: 20px; color: var(--u0-muted); }
  .time .part {
    font: inherit; font-size: 1.2rem; font-weight: 700; color: var(--u0-text); background: transparent; border: 0;
    font-variant-numeric: tabular-nums; width: 1.6em; text-align: center; padding: 2px 0; border-radius: 6px;
  }
  .time .part:focus { outline: 2px solid var(--u0-warm); outline-offset: 1px; }
  .colon { font-weight: 700; font-size: 1.2rem; color: var(--u0-muted); margin: 0 1px; }
  .meridiem {
    border: 0; border-radius: 8px; padding: 5px 7px; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 700; font-size: 0.85rem; cursor: pointer; white-space: nowrap;
  }
  .dash { color: var(--u0-muted); }
  .grow { flex: 1; }
  .stepper { display: inline-flex; align-items: center; gap: 6px; }
  .stepper .which { color: var(--u0-muted); font-size: 0.8rem; font-weight: 600; }
  /* A range: the time and remove on one line, the low and high under them. */
  .row.range { flex-wrap: wrap; row-gap: 8px; }
  .row.range .steppers { flex-basis: 100%; display: flex; justify-content: space-between; gap: 8px; }
  .seg.divided { box-shadow: inset 2px 0 0 var(--u0-surface); }
  .handles { position: absolute; inset: 0; z-index: 3; }
  .grab, .edge { position: absolute; top: 0; bottom: 0; touch-action: none; user-select: none; }
  .grab { cursor: grab; }
  .edge { transform: translateX(-50%); cursor: ew-resize; z-index: 1; }
  .edge::after {
    content: ""; position: absolute; left: 50%; margin-left: -1px; top: 5px; bottom: 5px; width: 2px; border-radius: 1px;
    background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.35); opacity: 0; transition: opacity .12s;
  }
  .bar:hover .edge::after { opacity: .55; }
  .edge:hover::after, .edge.active::after { opacity: 1; }
  .grab:hover, .grab.active { background: rgba(255,255,255,.12); }
  .dragging, .dragging * { cursor: grabbing; user-select: none; }
  .dragging .edge.active, .dragging:has(.edge.active) * { cursor: ew-resize; }
  .round {
    width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--u0-control); color: var(--u0-text);
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font: inherit;
  }
  .round:disabled { opacity: .35; cursor: default; }
  .temp { min-width: 3.2em; text-align: center; font-weight: 700; font-size: 1.2rem; font-variant-numeric: tabular-nums; }
  .add {
    border: 1.5px solid transparent; border-radius: var(--u0-radius); background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 600; padding: 14px; cursor: pointer; display: flex; justify-content: center; gap: 8px;
  }
  .add:disabled { opacity: .4; cursor: default; }
  .actions { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; margin-top: 18px; gap: 10px; }
  .ask { font-weight: 600; }
  .answers { display: flex; gap: 10px; margin-left: auto; }
  .action {
    border: 0; border-radius: 12px; padding: 12px 18px; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 600; font-size: 1.02rem; cursor: pointer; display: inline-flex; gap: 8px; align-items: center;
  }
  .action.active { box-shadow: inset 0 0 0 2px var(--u0-warm); }
  .action.danger { --u0-fill: var(--error-color, #db4437); }
  .action.primary { --u0-fill: var(--u0-warm); }
  .action.primary.water { --u0-fill: var(--u0-water); }
  .action:disabled, .action.primary:disabled, .action.primary.water:disabled {
    cursor: default; background: var(--u0-raised); color: var(--u0-muted);
  }
  .errors { color: var(--error-color, #db4437); margin-top: 12px; font-size: 0.92rem; }
  @media (max-width: 420px) {
    .panel { padding: 14px 10px; }
  }
  /* The editor's rows by the room the panel has, a 12-hour clock's AM and PM
     taking the place of the time's icon. */
  @container (max-width: 500px) {
    .tab { padding: 8px 0 6px; font-size: 0.82rem; }
    .row { padding: 8px; gap: 6px; }
    .time .part, .colon { font-size: 1.05rem; }
    .time { gap: 4px; padding: 6px 6px; }
    .time.twelve { gap: 2px; padding: 6px 4px; }
    .time.twelve ha-icon { display: none; }
    .meridiem { padding: 5px 4px; font-size: 0.8rem; }
    .round { width: 34px; height: 34px; }
    .temp { font-size: 1.05rem; min-width: 2.8em; }
  }
  @container (max-width: 400px) {
    .row { gap: 4px; }
    .time ha-icon { display: none; }
    .time.twelve { gap: 1px; padding: 6px 3px; }
    .time.twelve .part { width: 1.4em; }
    .meridiem { padding: 4px 3px; font-size: 0.72rem; }
    .row > .icon-button { width: 32px; height: 32px; }
    .round { width: 30px; height: 30px; }
    .stepper { gap: 4px; }
    .temp { min-width: 2.6em; }
    /* A range's Low and High over their steppers. */
    .row.range .stepper { flex-wrap: wrap; justify-content: center; row-gap: 2px; }
    .row.range .which { flex-basis: 100%; text-align: center; }
  }
`;

// ----- The cards -----

/** What both cards share: the calendar, the week, the clock and the day editor. */
class ScheduleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._editor = null;
  }

  setConfig(config) {
    if (!config?.entity) throw new Error(t("choose_calendar"));
    this._config = config;
    this._rendered = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    // In the language the user has Home Assistant in; each card redrawn
    // once its words arrive, if it was drawn in another.
    useLanguage(hass.locale?.language ?? hass.language).then(() => {
      if (this._language !== language) {
        this._render();
        this._renderEditor();
      }
    });
    fahrenheit = hass.config?.unit_system?.temperature === "°F";
    useClock(hass.locale);
    const state = hass.states[this._config?.entity];
    const key = [state, ...this._relatedEntities().map((id) => hass.states[id])];
    if (!this._rendered || key.some((s, i) => s !== this._rendered[i])) {
      this._rendered = key;
      this._render();
    }
  }

  connectedCallback() {
    // The now marker and "until" text follow the clock.
    this._tick = setInterval(() => this._render(), 60 * 1000);
    // The boost menu closes on a press anywhere outside the card; one inside is _click's.
    this._outside = (e) => {
      if (this._menu && !e.composedPath().includes(this)) {
        this._menu = false;
        this._render();
      }
    };
    document.addEventListener("pointerdown", this._outside, true);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    document.removeEventListener("pointerdown", this._outside, true);
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  get _state() {
    return this._hass?.states[this._config?.entity];
  }

  get _now() {
    return zonedNow(this._hass?.config?.time_zone);
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    if (!this.shadowRoot.querySelector("ha-card")) {
      this.shadowRoot.innerHTML = `<style>${STYLES}</style><ha-card></ha-card><dialog aria-labelledby="editor-title"></dialog>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("change", (e) => this._change(e));
      // A field's change fires as a press elsewhere blurs it: the editor is
      // redrawn once that press is over, so its click lands.
      this.shadowRoot.addEventListener("pointerdown", () => (this._pressing = true));
      this.shadowRoot.addEventListener("pointerup", () =>
        setTimeout(() => {
          this._pressing = false;
          if (this._redraw) this._renderEditor();
        }),
      );
      this.shadowRoot.addEventListener("focusin", (e) => e.target.matches?.("input") && e.target.select());
      const dialog = this.shadowRoot.querySelector("dialog");
      // What fits follows the card's and the editor's widths.
      const resized = new ResizeObserver(() => {
        fit(this.shadowRoot.querySelector("ha-card"));
        fit(dialog);
      });
      resized.observe(this.shadowRoot.querySelector("ha-card"));
      resized.observe(dialog);
      dialog.addEventListener("close", () => {
        if (dialog.open) return;
        this._editor = null;
        this._drag = null;
        // A card refresh can replace the opener while the editor is open.
        if (this._opener && (document.activeElement === document.body || dialog.contains(this.shadowRoot.activeElement)))
          this.shadowRoot.querySelector(this._opener)?.focus({ preventScroll: true });
        this._opener = null;
      });
      // Escape asks before changes are discarded; pressed again, it closes.
      dialog.addEventListener("cancel", (e) => {
        const editor = this._editor;
        if (!editor || editor.saving || editor.discarding || !this._dirty()) return;
        e.preventDefault();
        editor.discarding = true;
        this._renderEditor();
      });
      dialog.addEventListener("pointerdown", (e) => this._dragStart(e));
      dialog.addEventListener("pointermove", (e) => this._dragMove(e));
      dialog.addEventListener("pointerup", (e) => this._dragEnd(e));
      dialog.addEventListener("pointercancel", (e) => this._dragEnd(e));
    }
    const card = this.shadowRoot.querySelector("ha-card");
    const state = this._state;
    if (!this._hass) return;
    if (!state) {
      card.innerHTML = `<div class="warning">${escapeHtml(t("entity_not_found", { entity: this._config.entity }))}</div>`;
      return;
    }
    this.classList.toggle("cooling", state.attributes.mode === "cool");
    this.classList.toggle("ranging", state.attributes.mode === "range");
    this.setAttribute("lang", language);
    this._language = language;
    const focusedDay = this.shadowRoot.activeElement?.closest(".week-row")?.dataset.day;
    card.innerHTML = this._cardHtml(state);
    if (focusedDay !== undefined) card.querySelector(`button[data-day="${focusedDay}"]`)?.focus({ preventScroll: true });
    fit(card);
  }

  _week(state) {
    return state.attributes.week ?? {};
  }

  _axis(indent) {
    return `<div class="axis${indent ? " indent" : ""}">${[0, 6, 12, 18, 24].map((h) => `<span>${axisHour(h)}</span>`).join("")}</div>`;
  }

  _editable(state) {
    return !unavailable(state) && state.attributes.writable !== false;
  }

  /** The header's button that opens the editor on today. */
  _editHtml(state) {
    if (!this._editable(state)) return "";
    return `<button class="icon-button edit-button" data-action="open" aria-label="${t("edit")}" title="${t("edit_hint")}"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>`;
  }

  _dayRow(state, day, now, bar) {
    const today = day === now.day;
    const cls = today ? " today" : "";
    const marker = today ? `<span class="now" style="left:${along(now.minute)}"></span>` : "";
    const content = `<span class="day${cls}">${dayName(day)}</span><span class="bar${cls}">${bar}${marker}</span>`;
    if (!this._editable(state)) return `<div class="week-row">${content}</div>`;
    return `<button class="week-row" data-action="open" data-day="${day}" aria-label="${t("edit")} · ${dayName(day, "long")}">${content}</button>`;
  }

  /** A time field, "06 : 30", for row `i`'s `field`; on the 12-hour clock "6 : 30" and a button between AM and PM. */
  _timeHtml(field, value, i, icon, label) {
    const [h, m] = (value ?? "").split(":");
    const hint = (name) => (name === "h" ? t(twelveHour ? "hour_12" : "hour") : t("minute"));
    const part = (name, v, max) =>
      `<input class="part" inputmode="numeric" maxlength="2" value="${escapeHtml(v ?? "")}" data-field="${field}"
        data-part="${name}" data-max="${max}" data-row="${i}" aria-label="${label}: ${hint(name)}" title="${hint(name)}">`;
    const half = twelveHour && h
      ? `<button class="meridiem" data-action="meridiem" data-field="${field}" data-row="${i}">${meridiem(Number(h) >= 12)}</button>`
      : "";
    const hour = twelveHour && h ? String(Number(h) % 12 || 12) : h;
    return `<label class="time${half ? " twelve" : ""}"><ha-icon icon="${icon}"></ha-icon>${part("h", hour, 23)}<span class="colon">:</span>${part("m", m, 59)}${half}</label>`;
  }

  // --- The editor ---

  /** Opens the editor on `day`, or on today. */
  _open(day) {
    const state = this._state;
    this._opener = day === undefined ? ".edit-button" : `.week-row[data-day="${day}"]`;
    const week = this._week(state);
    const draft = {};
    for (const name of DAYS) draft[name] = this._rowsOf(week[name] ?? []);
    // A mode or handle change selects a different week from the one being edited.
    this._editor = { mode: state.attributes.mode, handle: state.attributes.schedule_handle, day: day ?? this._now.day, draft, original: JSON.parse(JSON.stringify(draft)), copy: new Set(), copying: false, discarding: false, error: null, saving: false };
    this._renderEditor();
    const dialog = this.shadowRoot.querySelector("dialog");
    if (!dialog.open) dialog.showModal();
  }

  _close() {
    const dialog = this.shadowRoot.querySelector("dialog");
    if (dialog.open) dialog.close();
    this._editor = null;
  }

  /** The draft as it would be saved: the Copy to… days given the shown day's rows. */
  _effective() {
    const e = this._editor;
    const shown = e.draft[DAYS[e.day]];
    return Object.fromEntries(DAYS.map((name) => [name, e.copy.has(name) ? shown : e.draft[name]]));
  }

  /** Whether closing the editor would lose changes. */
  _dirty() {
    return Object.keys(this._changes()).length > 0;
  }

  /** The days whose rows differ from the calendar's, as they would be saved. */
  _changes() {
    const e = this._editor;
    const week = this._effective();
    const out = {};
    for (const name of DAYS) {
      const rows = week[name];
      if (JSON.stringify(this._sorted(rows)) !== JSON.stringify(this._sorted(e.original[name]))) {
        out[name] = this._sorted(rows).map((r) => this._payloadOf(r));
      }
    }
    return out;
  }

  _renderEditor() {
    const e = this._editor;
    this._redraw = false;
    if (!e) return;
    const dialog = this.shadowRoot.querySelector("dialog");
    const name = DAYS[e.day];
    const rows = e.draft[name];
    const week = this._effective();
    const problems = this._problems(week);
    const changes = this._changes();
    const max = this._state.attributes.max_per_day ?? this._maxPerDay;
    const tabs = DAYS.map((d, i) => {
      const changed = d in changes ? " changed" : "";
      const selected = i === e.day ? " selected" : e.copy.has(d) ? " copy" : "";
      // While copying, the other days' tabs take the shown day's rows or give them back.
      const pick = e.copying && i !== e.day;
      const title = pick ? t("copy_day_hint", { day: dayName(i, "long") }) : dayName(i, "long");
      return `<button class="tab${selected}${changed}${pick ? " pick" : ""}" data-action="day" data-day="${i}" aria-pressed="${i === e.day || e.copy.has(d)}" title="${title}">
        <span class="label">${dayName(i)}</span><span class="mini">${this._miniHtml(week, i)}</span></button>`;
    }).join("");
    const actions = e.discarding
      ? `<span class="ask">${t("discard_question")}</span>
          <span class="answers"><button class="action" data-action="keep">${t("keep_editing")}</button>
            <button class="action danger" data-action="discard">${t("discard")}</button></span>`
      : `<button class="action${e.copying ? " active" : ""}" data-action="copy" aria-pressed="${e.copying}" ${e.saving ? "disabled" : ""} title="${t("copy_hint")}"><ha-icon icon="mdi:content-copy"></ha-icon>${t("copy")}</button>
          <button class="action primary${this._water ? " water" : ""}" data-action="save" title="${t("save_hint")}"
            ${!Object.keys(changes).length || problems.size || e.saving ? "disabled" : ""}>${e.saving ? t("saving") : t("save")}</button>`;
    const errors = DAYS.flatMap((d, i) => (problems.get(d) ?? []).map((text) =>
      d === name ? text : `${dayName(i, "long")}: ${text}`));
    if (e.error) errors.push(e.error);
    // The time field being typed in, or the button pressed from the keyboard, to have it again once redrawn.
    const active = this.shadowRoot.activeElement;
    const focus = active && dialog.contains(active)
      ? active.localName + [...active.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("")
      : null;
    dialog.innerHTML = `
      <div class="panel${this._drag ? " dragging" : ""}" role="document">
        <div class="panel-head">
          <span class="panel-title" id="editor-title">${escapeHtml(this._title())}</span>
          <button class="icon-button" data-action="close" aria-label="${t("close")}" title="${t("close_hint")}"><ha-icon icon="mdi:close"></ha-icon></button>
        </div>
        <div class="tabs">${tabs}</div>
        <div class="day-head"><span class="day-name">${dayName(e.day, "long")}</span><span class="carry">${this._carryText(week, e.day)}</span></div>
        <div class="bar">${this._dayBarHtml(week, e.day, false)}${this._handlesHtml(problems)}</div>
        ${this._axis(false)}
        <div class="rows">
          ${rows.map((r, i) => this._rowHtml(r, i, problems.get(`${name}:${i}`))).join("")}
          <button class="add" data-action="add" title="${rows.length >= max ? t("at_most_a_day", { max }) : this._addLabel}" ${rows.length >= max ? "disabled" : ""}>
            <ha-icon icon="mdi:plus"></ha-icon>${this._addLabel}</button>
        </div>
        ${errors.length ? `<div class="errors">${[...new Set(errors)].map(escapeHtml).join("<br>")}</div>` : ""}
        <div class="actions">${actions}</div>
      </div>`;
    fit(dialog);
    if (focus) dialog.querySelector(focus)?.focus();
  }

  _click(event) {
    const target = event.target.closest("[data-action]");
    const action = target?.dataset.action;
    // The boost menu closes on any click in the card outside it.
    if (this._menu && action !== "boost-menu" && action !== "boost") {
      this._menu = false;
      this._render();
    }
    if (!target) return;
    if (action === "open") return this._open(target.dataset.day === undefined ? undefined : Number(target.dataset.day));
    if (action === "toggle") return this._toggle();
    if (action === "boost-menu" || action === "boost") return this._boost(target);
    const e = this._editor;
    if (!e) return;
    const rows = e.draft[DAYS[e.day]];
    // The question about discarding stands until the next press.
    e.discarding = false;
    switch (action) {
      case "close":
        if (e.saving || !this._dirty()) return this._close();
        e.discarding = true;
        break;
      case "discard":
        return this._close();
      case "keep":
        break;
      case "day": {
        const day = Number(target.dataset.day);
        if (e.copying) {
          if (day !== e.day && !e.copy.delete(DAYS[day])) e.copy.add(DAYS[day]);
        } else {
          // The days copied to keep the rows they were given.
          for (const name of e.copy) e.draft[name] = rows.map((r) => ({ ...r }));
          e.copy.clear();
          e.day = day;
        }
        break;
      }
      case "add":
        rows.push(this._newRow(rows));
        break;
      case "remove":
        rows.splice(Number(target.dataset.row), 1);
        break;
      case "step":
        this._step(rows[Number(target.dataset.row)], Number(target.dataset.by), target.dataset.which);
        break;
      case "meridiem": {
        const row = rows[Number(target.dataset.row)];
        row[target.dataset.field] = hhmm(toMinutes(row[target.dataset.field]) + DAY / 2);
        break;
      }
      case "copy":
        e.copying = !e.copying;
        break;
      case "save":
        return this._save();
      default:
        return;
    }
    e.error = null;
    this._renderEditor();
  }

  _change(event) {
    const input = event.target;
    const e = this._editor;
    if (!e || !input.dataset.field) return;
    const row = e.draft[DAYS[e.day]][Number(input.dataset.row)];
    const [h, m] = (row[input.dataset.field] ?? "00:00").split(":");
    let n = Number.parseInt(input.value, 10);
    // On the 12-hour clock, 1 to 12 is an hour of the half of the day the time
    // is in; 0 and 13 to 23 are the 24-hour clock's.
    if (twelveHour && input.dataset.part === "h" && n >= 1 && n <= 12) n = (n % 12) + (Number(h) >= 12 ? 12 : 0);
    if (Number.isInteger(n) && n >= 0 && n <= Number(input.dataset.max)) {
      const value = String(n).padStart(2, "0");
      row[input.dataset.field] = input.dataset.part === "h" ? `${value}:${m}` : `${h}:${value}`;
    }
    e.error = null;
    if (this._pressing) this._redraw = true;
    else this._renderEditor();
  }

  // --- Dragging on the day's bar: an edge changes a time, the middle moves the slot ---

  _active(drag, row, owner) {
    return this._drag?.id === `${drag}:${owner}:${row}` ? " active" : "";
  }

  /** A slot's middle, which moves it whole. */
  _grab(row, left, width) {
    const owner = DAYS[this._editor.day];
    return `<div class="grab${this._active("move", row, owner)}" data-drag="move" data-row="${row}" data-day="${owner}"
      style="left:${along(left)};width:${along(width)}" title="${t("drag_move_hint")}"></div>`;
  }

  /** An edge, which changes one time: 14 px, at most half the shortest slot it borders that has a middle to grab. */
  _edge(drag, row, at, room, owner = DAYS[this._editor.day]) {
    const width = room ? `min(14px, ${along(room / 2)})` : "14px";
    return `<div class="edge${this._active(drag, row, owner)}" data-drag="${drag}" data-row="${row}" data-day="${owner}"
      style="left:${along(at)};width:${width}" title="${t("drag_edge_hint")}"></div>`;
  }

  /** A drag of the time `was` to the grid's points within lo..hi, each given to `set`; null when it has nowhere to go. */
  _mover(was, lo, hi, set) {
    const first = Math.ceil(lo / SNAP) * SNAP;
    const last = Math.floor(hi / SNAP) * SNAP;
    if (first > last || (first === last && first === was)) return null;
    return (delta) => {
      // Where it was until the pointer has moved half a step: a time off the grid stays as it is.
      const m = Math.abs(delta) < SNAP / 2 ? was : bound(snap(was + delta), first, last, was);
      set(m);
      return m;
    };
  }

  _dragStart(event) {
    const target = event.target.closest?.("[data-drag]");
    if (!target || event.button !== 0 || !this._editor || this._editor.saving || this._drag) return;
    const { drag, row, day } = target.dataset;
    // A time being typed counts before the drag: it is in the draft the drag starts from.
    const field = this.shadowRoot.activeElement;
    if (field?.matches?.("input[data-field]")) {
      this._change({ target: field });
      this.shadowRoot.activeElement?.blur();
    }
    const apply = this._dragger(drag, Number(row), day);
    if (!apply) return;
    event.preventDefault();
    this.shadowRoot.querySelector("dialog").setPointerCapture(event.pointerId);
    const width = this.shadowRoot.querySelector("dialog .bar").getBoundingClientRect().width;
    this._drag = { id: `${drag}:${day}:${row}`, pointer: event.pointerId, x: event.clientX, width, apply, last: null };
    this._renderEditor();
  }

  _dragMove(event) {
    const d = this._drag;
    if (!d || event.pointerId !== d.pointer || !this._editor) return;
    const key = d.apply(((event.clientX - d.x) / d.width) * DAY);
    if (key === d.last) return;
    d.last = key;
    this._editor.error = null;
    this._renderEditor();
  }

  _dragEnd(event) {
    if (!this._drag || event.pointerId !== this._drag.pointer) return;
    this._drag = null;
    this._renderEditor();
  }

  async _save() {
    const e = this._editor;
    const days = this._changes();
    if (!Object.keys(days).length) return;
    if (this._state?.attributes.mode !== e.mode || this._state?.attributes.schedule_handle !== e.handle) {
      e.error = t("mode_changed");
      return this._renderEditor();
    }
    e.saving = true;
    e.error = null;
    this._renderEditor();
    try {
      await this._hass.callService("unfr0zen", this._service, { days }, { entity_id: this._config.entity });
      this._close();
    } catch (err) {
      e.saving = false;
      e.error = await this._message(err);
      this._renderEditor();
    }
  }

  /** An error from the integration in the user's language, from its translation key. */
  async _message(err) {
    if (err?.translation_key && err?.translation_domain && this._hass.loadBackendTranslation) {
      try {
        const localize = await this._hass.loadBackendTranslation("exceptions", err.translation_domain);
        const key = `component.${err.translation_domain}.exceptions.${err.translation_key}.message`;
        const text = localize(key, err.translation_placeholders ?? {});
        if (text) return text;
      } catch {
        // The English message below.
      }
    }
    return err?.message ?? String(err);
  }
}

class Unfr0zenHeatingCard extends ScheduleCard {
  static getConfigForm() {
    return {
      computeLabel: (field) => t(`config_${field.name}`),
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { domain: "calendar", integration: "unfr0zen" } } } },
        { name: "name", selector: { text: {} } },
        { name: "climate", selector: { entity: { filter: { domain: "climate" } } } },
      ],
    };
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("calendar.") && hass.states[id].attributes.kind === "heating",
    );
    return { entity: entity ?? "" };
  }

  get _service() {
    return "set_schedule";
  }

  get _maxPerDay() {
    return 10;
  }

  get _addLabel() {
    return t("add_change");
  }

  /** The schedule the Nest runs: its cooling or heat-cool one as its mode is. */
  _title() {
    const mode = this._state?.attributes.mode;
    return this._config.name ?? t(mode === "cool" ? "cooling" : mode === "range" ? "heat_cool" : "heating");
  }

  get _range() {
    return this._state?.attributes.mode === "range";
  }

  _relatedEntity() {
    return this._config?.climate ?? this._state?.attributes.related?.climate ?? null;
  }

  _relatedEntities() {
    return [this._relatedEntity()].filter(Boolean);
  }

  _limits() {
    const a = this._state.attributes;
    return { min: Number(a.min_temp ?? 4.5), max: Number(a.max_temp ?? 35), step: Number(a.temp_step ?? 0.5) };
  }

  /** How strongly a setpoint is coloured, 0 to 100: the week's warmest the
   * most when heating, its coolest the most when cooling. */
  _warmth(points) {
    // A range by its middle.
    const level = (p) => (p.high === null || p.high === undefined ? p.temp : (p.temp + p.high) / 2);
    const levels = points.map(level);
    const lo = Math.min(...levels);
    const hi = Math.max(...levels);
    const cooling = this._state?.attributes.mode === "cool";
    return (p) => {
      // Ranges aren't warmer or cooler than each other: one shade.
      if (this._range || hi <= lo) return 70;
      const share = cooling ? (hi - level(p)) / (hi - lo) : (level(p) - lo) / (hi - lo);
      return Math.round(Math.pow(share, 1.6) * 100);
    };
  }

  _segmentsHtml(points, day, labels, warmth) {
    return heatingSegments(points, day)
      .filter((s) => s.temp !== null)
      .map((s) => {
        const left = (s.start / DAY) * 100;
        const width = ((s.end - s.start) / DAY) * 100;
        const w = warmth(s);
        const style = `left:${left}%;width:${width}%;--u0-fill:color-mix(in srgb, var(--u0-warm) ${w}%, var(--u0-cool))`;
        // Ranges share a shade: a divider marks where one gives way to the next.
        const cls = `seg${w > 45 ? " warm" : ""}${width < 13 ? " small" : ""}${this._range && s.start > 0 ? " divided" : ""}`;
        const label = labels && width >= (s.high === null ? 6 : 11) ? temps(s) : "";
        const title = labels ? ` title="${clock(s.start)}–${clock(s.end)} · ${temps(s)}"` : "";
        return `<span class="${cls}" style="${style}"${title}>${label}</span>`;
      })
      .join("");
  }

  _cardHtml(state) {
    const week = this._week(state);
    const points = setpoints(week);
    const now = this._now;
    const warmth = this._warmth(points);
    const { current, next } = heatingNow(points, now);
    const away = unavailable(state);
    const climate = this._hass.states[this._relatedEntity()];
    const a = climate && !["unavailable", "unknown"].includes(climate.state) ? climate.attributes : {};
    const live = a.temperature != null ? shown(Number(a.temperature))
      : a.target_temp_low != null && a.target_temp_high != null ? `${shown(Number(a.target_temp_low))}–${shown(Number(a.target_temp_high))}` : "";
    const scheduled = current && !away ? temps(current) : "";
    const notes = [];
    if (!scheduled) notes.push(t(away ? "unavailable" : "no_schedule"));
    if (next && !away) notes.push(t("next_change", { temps: temps(next), when: when(now, next.day, next.minute, next.ahead) }));
    if (scheduled && live && live !== scheduled) notes.push(t("scheduled_temp", { temps: scheduled }));
    const subtitle = escapeHtml(notes.join(" · "));
    const rows = DAYS.map((_, day) => this._dayRow(state, day, now, points.length && !away
      ? this._segmentsHtml(points, day, true, warmth)
      : `<span class="empty">${t(away ? "unavailable" : "no_setpoints")}</span>`)).join("");
    return `
      <div class="head">
        <div class="titles"><div class="title">${escapeHtml(this._title())}</div>
          ${subtitle ? `<div class="subtitle" title="${subtitle}">${subtitle}</div>` : ""}</div>
        <div class="controls">${this._pillHtml(live, scheduled, a.hvac_action)}${this._editHtml(state)}</div>
      </div>
      <div class="week">${rows}</div>
      ${this._axis(true)}`;
  }

  _pillHtml(live, scheduled, hvacAction) {
    if (!live && !scheduled) return "";
    const text = live || t("scheduled_temp", { temps: scheduled });
    const action = hvacAction === "heating" || hvacAction === "cooling" ? hvacAction : "";
    const hint = live ? t(action ? `target_${action}` : "target") : text;
    // The schedule's mode, in Home Assistant's icons for it.
    const icon = { cool: "mdi:snowflake", range: "mdi:sun-snowflake-variant" }[this._state?.attributes.mode] ?? "mdi:fire";
    return `<span class="pill${action ? ` ${action}` : ""}" title="${hint}"><ha-icon icon="${icon}"></ha-icon><span class="text">${text}</span></span>`;
  }

  // --- Editor rows: a time and a temperature ---

  _rowsOf(list) {
    return list.map((p) =>
      p.high === undefined ? { time: p.time, temp: Number(p.temp) } : { time: p.time, temp: Number(p.low), high: Number(p.high) },
    );
  }

  _sorted(rows) {
    return [...rows].sort((a, b) => (toMinutes(a.time) ?? 0) - (toMinutes(b.time) ?? 0));
  }

  _payloadOf(row) {
    return this._range ? { time: row.time, low: row.temp, high: row.high } : { time: row.time, temp: row.temp };
  }

  _draftPoints(draft) {
    return setpoints(draft);
  }

  _miniHtml(draft, day) {
    const points = this._draftPoints(draft);
    return points.length ? this._segmentsHtml(points, day, false, this._warmth(points)) : "";
  }

  _dayBarHtml(draft, day) {
    const points = this._draftPoints(draft);
    return points.length ? this._segmentsHtml(points, day, true, this._warmth(points)) : "";
  }

  _carryText(draft, day) {
    const from = carried(this._draftPoints(draft), day);
    return from === null ? "" : t("from_midnight", { temps: temps(from) });
  }

  _rowHtml(row, i, problem) {
    const { min, max, step } = this._limits();
    // One stepper, or a range's two: the low it heats to, the high it cools to.
    const stepper = (which, label) => {
      const value = row[which];
      return `<span class="stepper">
        ${label ? `<span class="which">${label}</span>` : ""}
        <button class="round" data-action="step" data-row="${i}" data-which="${which}" data-by="-1" aria-label="${t("cooler")}" title="${t("cooler_hint", { step })}" ${value <= min ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
        <span class="temp">${degrees(value)}</span>
        <button class="round" data-action="step" data-row="${i}" data-which="${which}" data-by="1" aria-label="${t("warmer")}" title="${t("warmer_hint", { step })}" ${value >= max ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button>
      </span>`;
    };
    // A range's two steppers share a line under the time.
    const steppers = this._range
      ? `<div class="steppers">${stepper("temp", t("low"))}${stepper("high", t("high"))}</div>`
      : stepper("temp", "");
    return `<div class="row${problem ? " invalid" : ""}${this._range ? " range" : ""}">
      ${this._timeHtml("time", row.time, i, "mdi:clock-outline", t("time"))}
      <span class="grow"></span>
      ${this._range ? "" : steppers}
      <button class="icon-button" data-action="remove" data-row="${i}" aria-label="${t("remove")}" title="${t("remove")}"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>
      ${this._range ? steppers : ""}
    </div>`;
  }

  /** The shown day's changes by time, [{i, m}]; null while a time is missing or doubled. */
  _timeline() {
    const e = this._editor;
    const list = e.draft[DAYS[e.day]].map((r, i) => ({ i, m: toMinutes(r.time) }));
    if (list.some((x) => x.m === null) || new Set(list.map((x) => x.m)).size !== list.length) return null;
    return list.sort((a, b) => a.m - b.m);
  }

  /** An edge at each change; the middle of each slot between two of the day's changes. */
  _handlesHtml() {
    const list = this._timeline();
    if (!list?.length) return "";
    const grabs = list
      .slice(0, -1)
      .map((a, k) => this._grab(a.i, a.m, list[k + 1].m - a.m))
      .join("");
    const edges = list
      .map((x, k) => {
        // The slots either side with a middle: the day's first and last run to midnight without one.
        const sides = [k > 0 ? x.m - list[k - 1].m : 0, k + 1 < list.length ? list[k + 1].m - x.m : 0].filter(Boolean);
        return this._edge("edge", x.i, x.m, sides.length ? Math.min(...sides) : 0);
      })
      .join("");
    return `<div class="handles">${grabs}${edges}</div>`;
  }

  /** The nearest changes on other days, in minutes from midnight, on the shown day and each it is copied to: the
   * latest last change before it, and the earliest first change after. */
  _around() {
    const e = this._editor;
    const points = setpoints(this._effective());
    const days = [e.day, ...[...e.copy].map((name) => DAYS.indexOf(name))];
    let before = -Infinity;
    let after = Infinity;
    for (const day of days) {
      const others = points.filter((p) => p.day !== day);
      const ahead = (p) => ((p.day - day + 7) % 7) * DAY + p.minute;
      before = Math.max(before, ...others.map((p) => ahead(p) - WEEK));
      after = Math.min(after, ...others.map(ahead));
    }
    return { before, after };
  }

  /** A change's time between its neighbours', SNAP apart; a slot moved whole, its neighbours taking up the difference. */
  _dragger(drag, row) {
    const rows = this._editor.draft[DAYS[this._editor.day]];
    const list = this._timeline();
    const k = list?.findIndex((x) => x.i === row) ?? -1;
    if (k < 0) return null;
    // Midnight's slot runs on from the day before's last change, and the day's last into the next day's first.
    const { before: carried, after: next } = this._around();
    const lo = k > 0 ? list[k - 1].m + SNAP : Math.max(0, carried + SNAP);
    const hiAfter = (j) => (j < list.length ? list[j].m - SNAP : Math.min(DAY - SNAP, next - SNAP));
    if (drag === "edge") {
      return this._mover(list[k].m, lo, hiAfter(k + 1), (m) => {
        rows[row].time = hhmm(m);
      });
    }
    const [a, b] = [list[k], list[k + 1]];
    if (!b) return null;
    const length = b.m - a.m;
    return this._mover(a.m, lo, hiAfter(k + 2) - length, (m) => {
      rows[a.i].time = hhmm(m);
      rows[b.i].time = hhmm(m + length);
    });
  }

  _step(row, by, which = "temp") {
    const { min, max, step } = this._limits();
    const next = Math.round((row[which] + by * step) / step) * step;
    row[which] = Math.min(max, Math.max(min, Number(next.toFixed(1))));
  }

  _newRow(rows) {
    const sorted = this._sorted(rows);
    const last = sorted.at(-1);
    const after = last ? Math.min((toMinutes(last.time) ?? 0) + 60, DAY - 1) : 12 * 60;
    const { min, max } = this._limits();
    if (this._range) {
      return last ? { time: hhmm(after), temp: last.temp, high: last.high } : { time: hhmm(after), temp: 19, high: 24 };
    }
    const temp = last ? last.temp : Math.min(max, Math.max(min, 20));
    return { time: hhmm(after), temp };
  }

  /** What the server would refuse, by day ("mon") and row ("mon:2"). */
  _problems(draft) {
    const problems = new Map();
    const { min, max } = this._limits();
    const limit = this._state.attributes.max_per_day ?? this._maxPerDay;
    const add = (key, text) => problems.set(key, [...(problems.get(key) ?? []), text]);
    for (const name of DAYS) {
      const rows = draft[name];
      if (rows.length > limit) add(name, t("too_many_changes", { max: limit }));
      const seen = new Map();
      rows.forEach((r, i) => {
        const m = toMinutes(r.time);
        if (m === null) {
          add(`${name}:${i}`, "time");
          add(name, t("change_needs_time"));
        } else if (seen.has(m)) {
          add(`${name}:${i}`, "duplicate");
          add(name, t("two_changes", { time: clock(m) }));
        } else seen.set(m, i);
        const values = this._range ? [r.temp, r.high] : [r.temp];
        if (!values.every((v) => v >= min && v <= max)) add(name, t("temperatures_between", { min: degrees(min), max: degrees(max) }));
        if (this._range && !(r.high - r.temp >= RANGE_GAP)) {
          add(`${name}:${i}`, "gap");
          add(name, t("range_gap", { gap: RANGE_GAP }));
        }
      });
    }
    return problems;
  }
}

class Unfr0zenHotWaterCard extends ScheduleCard {
  static getConfigForm() {
    return {
      computeLabel: (field) => t(`config_${field.name}`),
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { domain: "calendar", integration: "unfr0zen" } } } },
        { name: "name", selector: { text: {} } },
        { name: "switch", selector: { entity: { filter: { domain: "switch" } } } },
        { name: "boost", selector: { entity: { filter: { domain: ["number", "select", "switch"] } } } },
        { name: "water_heater", selector: { entity: { filter: { domain: "water_heater" } } } },
        { name: "active", selector: { entity: { filter: { domain: "binary_sensor" } } } },
      ],
    };
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("calendar.") && hass.states[id].attributes.kind === "hot_water",
    );
    return { entity: entity ?? "" };
  }

  get _service() {
    return "set_hot_water_schedule";
  }

  get _maxPerDay() {
    return 6;
  }

  get _addLabel() {
    return t("add_period");
  }

  get _water() {
    return true;
  }

  _title() {
    return this._config.name ?? t("hot_water");
  }

  /** The entities beside the calendar: its switch, boost, water heater and "heating now" sensor. */
  _related() {
    const r = this._state?.attributes.related ?? {};
    const c = this._config ?? {};
    return {
      switch: c.switch ?? r.hot_water_switch ?? null,
      boost: c.boost ?? r.hot_water_boost ?? null,
      waterHeater: c.water_heater ?? r.water_heater ?? null,
      active: c.active ?? r.hot_water_active ?? null,
    };
  }

  _relatedEntities() {
    return Object.values(this._related()).filter(Boolean);
  }

  _blocksHtml(spans, day, labels) {
    return hotWaterBlocks(spans, day)
      .map((b) => {
        const left = (b.start / DAY) * 100;
        const width = ((b.end - b.start) / DAY) * 100;
        const label = labels && b.first && width >= 5 ? duration(b.length) : "";
        const title = labels ? ` title="${clock(b.start)}–${clock(b.end)} · ${duration(b.length)}"` : "";
        return `<span class="block${width < 9 ? " small" : ""}" style="left:${left}%;width:${width}%"${title}>${label}</span>`;
      })
      .join("");
  }

  _cardHtml(state) {
    const spans = periods(this._week(state));
    const now = this._now;
    const status = hotWaterNow(spans, now);
    const boost = this._boostState();
    let subtitle = t("no_periods");
    if (spans.length) {
      const next = status.next ? t("next_period", { when: when(now, status.next.day, status.next.on, status.next.ahead) }) : "";
      subtitle = [status.on ? t("on_until", { time: clock(status.until) }) : "", next].filter(Boolean).join(" · ");
    }
    if (boost.active) subtitle = boost.minutes ? t("boosting_for", { duration: duration(boost.minutes) }) : t("boosting");
    const away = unavailable(state);
    if (away) subtitle = t("unavailable");
    const active = this._related().active;
    const heating = active && this._hass.states[active]?.state === "on"
      ? `<span class="heating-now"><ha-icon icon="mdi:fire"></ha-icon>${t("heating_now")}</span>`
      : "";
    const rows = DAYS.map((_, day) => this._dayRow(state, day, now,
      away ? `<span class="empty">${t("unavailable")}</span>` : this._blocksHtml(spans, day, true))).join("");
    return `
      <div class="head">
        <div class="titles"><div class="title">${escapeHtml(this._title())}${heating}</div>
          <div class="subtitle" title="${escapeHtml(subtitle)}">${escapeHtml(subtitle)}</div></div>
        <div class="controls">${this._boostHtml(boost)}${this._pillHtml()}${this._editHtml(state)}</div>
      </div>
      <div class="week">${rows}</div>
      ${this._axis(true)}`;
  }

  _pillHtml() {
    const { switch: sw, waterHeater } = this._related();
    const schedule = this._hass.states[sw];
    const entity = schedule || this._hass.states[waterHeater];
    if (!entity) return "";
    const available = !["unknown", "unavailable"].includes(entity.state);
    const on = available && (schedule ? entity.state === "on" : entity.state !== "off");
    const label = t(schedule ? "schedule" : "hot_water");
    const status = t(!available ? "unavailable" : on ? "on" : "off");
    return `<button class="pill${on ? " on" : ""}" data-action="toggle" role="switch" aria-label="${label}" aria-checked="${on}"
      title="${available ? t(on ? "turn_off" : "turn_on") : status}" ${available ? "" : "disabled"}>
      <ha-icon icon="mdi:calendar-clock"></ha-icon><span class="text">${status}</span></button>`;
  }

  async _toggle() {
    const { switch: sw, waterHeater } = this._related();
    if (sw && this._hass.states[sw]) {
      await this._hass.callService("switch", "toggle", {}, { entity_id: sw });
    } else if (waterHeater && this._hass.states[waterHeater]) {
      const off = this._hass.states[waterHeater].state === "off";
      await this._hass.callService("water_heater", "set_operation_mode", { operation_mode: off ? "eco" : "off" }, { entity_id: waterHeater });
    }
  }

  /** The boost: through its number (remaining minutes, zero for none) or legacy select; over Matter, the water
   * heater's boost of a length, its switch ending it; through its switch (a fixed boost); else high demand mode. */
  _boostState() {
    const { boost, waterHeater } = this._related();
    const select = boost && this._hass.states[boost];
    const heater = waterHeater && this._hass.states[waterHeater];
    if (select && boost.startsWith("number.")) {
      const remaining = Number(select.state);
      const minutes = Number.isInteger(remaining) && remaining > 0 ? remaining : 0;
      return { via: "number", active: minutes > 0, minutes, options: BOOST_MINUTES, off: "0" };
    }
    if (heater && this._hass.entities?.[waterHeater]?.platform === "matter" && !boost?.startsWith("select.")) {
      // Home Assistant's Matter water heater is in high demand while a boost runs.
      return { via: "matter", active: heater.state === "high_demand", minutes: 0, options: BOOST_MINUTES };
    }
    if (select && boost.startsWith("switch.")) return { via: "switch", active: select.state === "on", minutes: 0, options: [] };
    if (select) {
      // Its options are lengths, "30" or Matter's "30 min", and one that ends a boost, "off" or Matter's "Off".
      const all = select.attributes.options ?? [];
      const length = (o) => Number.parseInt(o, 10) || 0;
      const minutes = length(select.state);
      const off = all.find((o) => o.toLowerCase() === "off") ?? "off";
      return { via: "select", active: minutes > 0 || select.state === "Custom duration", minutes, options: all.filter(length), off };
    }
    if (heater) return { via: "water_heater", active: heater.state === "high_demand", minutes: 0, options: [] };
    return { via: null, active: false };
  }

  _boostHtml(boost) {
    if (!boost.via) return "";
    const label = boost.active && boost.minutes ? t("boost_for", { duration: duration(boost.minutes) }) : t("boost");
    const items =
      boost.options.length
        ? boost.options.map((o) => {
            const minutes = Number.parseInt(o, 10);
            return { option: o, text: minutes >= 60 ? t("boost_hours", { n: minutes / 60 }) : t("boost_minutes", { n: minutes }) };
          })
        : [{ option: "on", text: t("boost_now") }];
    // Ending a boost is offered only while one runs.
    const off = boost.off ?? "off";
    if (boost.active) items.push({ option: off, text: t("off") });
    const menu = this._menu
      ? `<div class="menu" role="menu">${items
          .map((i) => {
            const hint =
              i.option === off ? t("boost_end") : i.option === "on" ? t("boost_heat") : t("boost_heat_for", { duration: i.text });
            return `<button class="menu-item" data-action="boost" data-option="${escapeHtml(i.option)}" title="${escapeHtml(hint)}">${escapeHtml(i.text)}</button>`;
          })
          .join("")}</div>`
      : "";
    return `<span class="boost-wrap"><button class="pill boost${boost.active ? " active" : ""}" data-action="boost-menu"
      aria-haspopup="menu" aria-expanded="${Boolean(this._menu)}" aria-label="${label}"
      title="${t(boost.active ? "boost_running" : "boost_start")}"><ha-icon icon="mdi:rocket-launch-outline"></ha-icon><span class="text">${label}</span></button>${menu}</span>`;
  }

  async _boost(target) {
    if (target.dataset.action === "boost-menu") {
      this._menu = !this._menu;
      return this._render();
    }
    this._menu = false;
    this._render();
    const option = target.dataset.option;
    const { boost, waterHeater } = this._related();
    const via = this._boostState().via;
    if (via === "number") {
      await this._hass.callService("number", "set_value", { value: Number(option) }, { entity_id: boost });
    } else if (via === "select") {
      await this._hass.callService("select", "select_option", { option }, { entity_id: boost });
    } else if (via === "matter" && option !== "off") {
      await this._hass.callService("matter", "water_heater_boost", { duration: Number(option) * 60 }, { entity_id: waterHeater });
    } else if (via === "matter" && boost && this._hass.states[boost]) {
      await this._hass.callService("switch", "turn_off", {}, { entity_id: boost });
    } else if (via === "switch") {
      await this._hass.callService("switch", option === "off" ? "turn_off" : "turn_on", {}, { entity_id: boost });
    } else {
      const mode = option === "off" ? "eco" : "high_demand";
      await this._hass.callService("water_heater", "set_operation_mode", { operation_mode: mode }, { entity_id: waterHeater });
    }
  }

  // --- Editor rows: an on and an off ---

  _rowsOf(list) {
    return list.map((p) => ({ on: p.on, off: p.off }));
  }

  _sorted(rows) {
    return [...rows].sort((a, b) => (toMinutes(a.on) ?? 0) - (toMinutes(b.on) ?? 0));
  }

  _payloadOf(row) {
    return { on: row.on, off: row.off };
  }

  _miniHtml(draft, day) {
    return this._blocksHtml(periods(draft), day, false);
  }

  _dayBarHtml(draft, day) {
    return this._blocksHtml(periods(draft), day, true);
  }

  _carryText(draft, day) {
    const spill = hotWaterBlocks(periods(draft), day).find((b) => !b.first && b.start === 0);
    return spill ? t("on_from_midnight", { time: clock(spill.end) }) : "";
  }

  _rowHtml(row, i, problem) {
    return `<div class="row${problem ? " invalid" : ""}">
      ${this._timeHtml("on", row.on, i, "mdi:water-boiler", t("on"))}
      <span class="dash">–</span>
      ${this._timeHtml("off", row.off, i, "mdi:water-boiler-off", t("off"))}
      <span class="grow"></span>
      <button class="icon-button" data-action="remove" data-row="${i}" aria-label="${t("remove")}" title="${t("remove")}"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>
    </div>`;
  }

  /** The week's periods as saved, as spans of the week: {name, i, day, start, end}. */
  _spans() {
    const week = this._effective();
    const out = [];
    DAYS.forEach((name, day) =>
      week[name].forEach((r, i) => {
        const on = toMinutes(r.on);
        const off = toMinutes(r.off);
        const length = on === null || off === null ? 0 : (off - on + DAY) % DAY;
        if (length) out.push({ name, i, day, start: day * DAY + on, end: day * DAY + on + length });
      }),
    );
    return out;
  }

  /** Each of the shown day's periods: an edge at its on and off, and its middle; the off of one from an earlier day
   * that ends in this one. None while the week has a problem. */
  _handlesHtml(problems) {
    if (problems.size) return "";
    const e = this._editor;
    const shown = DAYS[e.day];
    const from = e.day * DAY;
    // Each block in the bar, [on, off) from the shown day's midnight, with whose it is.
    const blocks = this._spans().flatMap((s) =>
      [-1, 0]
        .map((k) => ({ s, on: s.start + k * WEEK - from, off: s.end + k * WEEK - from }))
        .filter((b) => b.off > 0 && b.on < DAY),
    );
    const own = blocks.filter((b) => b.s.name === shown);
    const length = (b) => Math.min(b.off, DAY) - Math.max(b.on, 0);
    // An edge another of the day's periods shares: as narrow as the shorter of the two.
    const room = (b, at) => Math.min(length(b), ...own.filter((o) => o !== b && (o.on === at || o.off === at)).map(length));
    const html = blocks.map(({ s, on, off }, n) => {
      const b = blocks[n];
      if (s.name === shown) {
        return (
          this._grab(s.i, on, length(b)) +
          this._edge("on", s.i, on, room(b, on)) +
          (off <= DAY ? this._edge("off", s.i, off, room(b, off)) : "")
        );
      }
      // From an earlier day, unless that day is the shown one's copy.
      // Sized against the day's period starting where it ends, which has a middle to grab.
      const next = own.filter((o) => o.on === off).map(length);
      return on < 0 && !e.copy.has(s.name) ? this._edge("off", s.i, off, next.length ? Math.min(...next) : 0, s.name) : "";
    });
    return `<div class="handles">${html.join("")}</div>`;
  }

  /** An on or off time up to the neighbouring period, or with it when they touch; a period moved whole within the gap
   * around it. Each day the shown one is copied to has the same room. A period stays under a day, its on in its day. */
  _dragger(drag, row, owner) {
    const e = this._editor;
    const shown = DAYS[e.day];
    owner = owner ?? shown;
    if (owner !== shown && e.copy.has(owner)) return null;
    const spans = this._spans();
    const span = spans.find((s) => s.name === owner && s.i === row);
    if (!span) return null;
    // A row's periods: on its own day and, for the shown day's, each day it is copied to.
    const copies = (s) => spans.filter((o) => o.i === s.i && (o.name === s.name || (s.name === shown && e.copy.has(o.name))));
    // The nearest periods that stay, before and after, a week either side too.
    const nearest = (target, moving) => {
      const still = spans
        .filter((o) => !moving.includes(o))
        .flatMap((o) => [-1, 0, 1].map((k) => ({ ...o, k, os: o.start + k * WEEK, oe: o.end + k * WEEK })));
      return {
        prev: still.filter((o) => o.oe <= target.start).sort((a, b) => b.oe - a.oe)[0],
        next: still.filter((o) => o.os >= target.end).sort((a, b) => a.os - b.os)[0],
      };
    };
    const mine = copies(span);
    const { prev, next } = nearest(span, mine);
    // How far back and ahead every copy can go.
    const room = () => {
      let back = -Infinity;
      let ahead = Infinity;
      for (const c of mine) {
        const n = nearest(c, mine);
        back = Math.max(back, (n.prev?.oe ?? -Infinity) - c.start);
        ahead = Math.min(ahead, (n.next?.os ?? Infinity) - c.end);
      }
      return { back, ahead };
    };
    // A touching period follows the edge: one on the row's day, its copies beside the row's; or one elsewhere when
    // neither has copies.
    const follows = (o) =>
      o && (o.name === shown || !e.copy.has(o.name)) && (o.name === owner || (mine.length === 1 && copies(o).length === 1));
    const firstOn = (s, k = 0) => s.day * DAY + k * WEEK;
    const write = (s, start, end, k = 0) => {
      const r = e.draft[s.name][s.i];
      r.on = hhmm(start - firstOn(s, k));
      r.off = hhmm(((end % DAY) + DAY) % DAY);
    };
    const { start, end } = span;
    const day = firstOn(span);
    const longest = DAY - SNAP;
    if (drag === "on") {
      const shared = prev?.oe === start && follows(prev);
      const lo = Math.max(day, end - longest, shared ? prev.os + SNAP : start + room().back);
      const hi = Math.min(day + DAY - SNAP, end - SNAP, shared ? prev.os + longest : Infinity);
      return this._mover(start, lo, hi, (m) => {
        write(span, m, end);
        if (shared) write(prev, prev.os, m, prev.k);
      });
    }
    if (drag === "off") {
      const shared = next?.os === end && follows(next);
      const nextDay = shared ? firstOn(next, next.k) : 0;
      const lo = Math.max(start + SNAP, shared ? Math.max(next.oe - longest, nextDay) : -Infinity);
      const hi = Math.min(start + longest, shared ? Math.min(next.oe - SNAP, nextDay + DAY - SNAP) : end + room().ahead);
      return this._mover(end, lo, hi, (m) => {
        write(span, start, m);
        if (shared) write(next, m, next.oe, next.k);
      });
    }
    const { back, ahead } = room();
    return this._mover(start, Math.max(day, start + back), Math.min(day + DAY - SNAP, start + ahead), (m) =>
      write(span, m, m + end - start),
    );
  }

  _newRow(rows) {
    const last = this._sorted(rows).at(-1);
    const on = last ? Math.min((toMinutes(last.off) ?? 0) + 60, DAY - 60) : 6 * 60;
    return { on: hhmm(on), off: hhmm(on + 60) };
  }

  /** What the server would refuse, by day ("mon") and row ("mon:2"), overlaps checked across the week. */
  _problems(draft) {
    const problems = new Map();
    const limit = this._state.attributes.max_per_day ?? this._maxPerDay;
    const add = (key, text) => problems.set(key, [...(problems.get(key) ?? []), text]);
    const spans = [];
    DAYS.forEach((name, day) => {
      const rows = draft[name];
      if (rows.length > limit) add(name, t("too_many_periods", { max: limit }));
      rows.forEach((r, i) => {
        const on = toMinutes(r.on);
        const off = toMinutes(r.off);
        if (on === null || off === null) {
          add(name, t("period_needs_times"));
          add(`${name}:${i}`, "time");
          return;
        }
        if (on === off) {
          add(name, t("period_to_itself", { time: clock(on) }));
          add(`${name}:${i}`, "empty");
          return;
        }
        const start = day * DAY + on;
        spans.push({ name, i, start, end: start + ((off - on + DAY) % DAY) });
      });
    });
    spans.sort((a, b) => a.start - b.start);
    spans.forEach((s, k) => {
      const next = spans[(k + 1) % spans.length];
      const nextStart = k + 1 < spans.length ? next.start : next.start + WEEK;
      if (spans.length > 1 && s.end > nextStart) {
        add(`${s.name}:${s.i}`, "overlap");
        add(`${next.name}:${next.i}`, "overlap");
        add(s.name, t("periods_overlap"));
        if (next.name !== s.name) add(next.name, t("periods_overlap"));
      }
    });
    return problems;
  }
}


// ----- The temperature lock -----

/** The dial's sweep, degrees, from its start at the bottom left, clockwise. */
const SWEEP = 270;
const DIAL = { size: 240, radius: 100, width: 18 };

/** A temperature's place along the dial, 0 to 1. */
function dialAlong(value, min, max) {
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** The point at `fraction` of the sweep, in the dial's coordinates. */
function dialPoint(fraction) {
  const angle = ((135 + fraction * SWEEP) * Math.PI) / 180;
  const c = DIAL.size / 2;
  return [c + DIAL.radius * Math.cos(angle), c + DIAL.radius * Math.sin(angle)];
}

/** The arc from `from` to `to` (fractions of the sweep), as an SVG path. */
function arc(from, to) {
  if (to - from < 0.001) return "";
  const [x1, y1] = dialPoint(from);
  const [x2, y2] = dialPoint(to);
  const large = (to - from) * SWEEP > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${DIAL.radius} ${DIAL.radius} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** A pointer's place along the sweep, 0 to 1, from its position over the dial's box. */
function dialFraction(x, y, box) {
  const dx = x - (box.left + box.width / 2);
  const dy = y - (box.top + box.height / 2);
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI - 135;
  angle = ((angle % 360) + 360) % 360;
  // The gap at the bottom goes to whichever end is nearer.
  if (angle > SWEEP) angle = angle - SWEEP < (360 - SWEEP) / 2 ? SWEEP : 0;
  return angle / SWEEP;
}

/** A Celsius temperature as the dial shows it: whole and tenths apart, in Home Assistant's unit. */
function bigTemp(celsius) {
  const value = fahrenheit ? Math.round((celsius * 9) / 5 + 32) : celsius;
  const whole = Math.trunc(value);
  const tenth = Math.round(Math.abs(value - whole) * 10);
  const unit = fahrenheit ? "°F" : "°C";
  return `<span class="big">${whole}</span><span class="small"><span>${unit}</span><span>.${tenth}</span></span>`;
}

const LOCK_STYLES = `
  :host {
    --u0-locked: var(--state-lock-locked-color, var(--green-color, #43a047));
    --u0-unlocked: var(--state-lock-unlocked-color, var(--red-color, #db4437));
    --u0-heat: var(--state-climate-heat-color, #ff6f22);
    --u0-cool: var(--state-climate-cool-color, #2196f3);
    --u0-card: var(--ha-card-background, var(--card-background-color, #1c1c1e));
    --u0-surface: var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--primary-background-color, #1c1c1e)));
    --u0-text: var(--primary-text-color, #e1e1e1);
    --u0-muted: var(--secondary-text-color, #9b9b9b);
    --u0-control: color-mix(in srgb, var(--u0-text) 14%, transparent);
    --u0-track: color-mix(in srgb, var(--u0-text) 12%, var(--u0-card));
    display: block;
  }
  ha-card { padding: 12px; color: var(--u0-text); }
  .tile { display: flex; align-items: center; gap: 12px; }
  .badge {
    width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
    color: var(--u0-state); background: color-mix(in srgb, var(--u0-state) 20%, transparent); flex: none;
  }
  .locked { --u0-state: var(--u0-locked); }
  .unlocked { --u0-state: var(--u0-unlocked); }
  .unknown { --u0-state: var(--u0-muted); }
  .names { min-width: 0; }
  .name, .state { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .name { font-weight: 500; font-size: 1rem; }
  .state { color: var(--u0-muted); font-size: 0.875rem; margin-top: 2px; }
  .buttons { display: flex; justify-content: center; margin-top: 12px; }
  .toggle {
    border: 0; background: transparent; color: var(--u0-text); width: 100%; height: 40px; border-radius: 10px;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  }
  .toggle:hover { background: var(--u0-control); }
  .toggle:disabled { opacity: .4; cursor: default; }
  .warning { color: var(--error-color, #db4437); padding: 8px; }
  dialog {
    border: 0; padding: 0; background: var(--u0-surface); color: var(--u0-text); border-radius: 28px;
    width: min(340px, calc(100vw - 32px)); box-shadow: 0 10px 40px rgba(0,0,0,.45);
  }
  dialog::backdrop { background: rgba(0,0,0,.5); }
  .panel { padding: 16px 20px 22px; }
  .panel-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
  .panel-title { font-size: 1.3rem; font-weight: 500; }
  .icon-button {
    border: 0; background: transparent; color: var(--u0-text); width: 40px; height: 40px; border-radius: 50%;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  }
  .icon-button:hover { background: var(--u0-control); }
  .code {
    display: flex; align-items: center; gap: 8px; border-bottom: 1px solid var(--u0-muted); padding: 12px 4px 12px 16px;
    margin-bottom: 24px; background: color-mix(in srgb, var(--u0-text) 5%, transparent); border-radius: 4px 4px 0 0;
  }
  .code-text {
    flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--u0-text);
    font: inherit; font-size: 1.2rem; letter-spacing: .3em; min-height: 1.5em; padding: 0;
  }
  .code-text:placeholder-shown { font-size: 0.95rem; letter-spacing: normal; }
  .code-text::placeholder { color: var(--u0-muted); opacity: 1; }
  .code:focus-within { border-bottom: 2px solid var(--u0-locked); padding-bottom: 11px; }
  .pad { display: grid; grid-template-columns: repeat(3, 64px); justify-content: center; gap: 16px 22px; }
  .key {
    width: 64px; height: 64px; border-radius: 50%; border: 0; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-size: 1.5rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  }
  .key.clear { color: var(--u0-muted); }
  .key.confirm { background: color-mix(in srgb, var(--u0-locked) 22%, transparent); color: var(--u0-locked); }
  .key:disabled { opacity: .35; cursor: default; }
  .tabs { display: flex; gap: 6px; padding: 4px; border-radius: 999px; background: var(--u0-control); margin-bottom: 8px; }
  .tab {
    flex: 1; border: 0; border-radius: 999px; padding: 8px 12px; background: transparent; color: var(--u0-text);
    font: inherit; font-weight: 600; cursor: pointer;
  }
  .tab[aria-selected="true"] { background: var(--u0-surface); box-shadow: 0 1px 3px rgba(0,0,0,.3); }
  .dial { position: relative; width: 100%; max-width: 280px; margin: 0 auto; touch-action: none; user-select: none; }
  .dial svg { display: block; width: 100%; height: auto; }
  .dial .track { stroke: var(--u0-track); }
  .dial .heat { stroke: color-mix(in srgb, var(--u0-heat) 55%, var(--u0-surface)); }
  .dial .cool { stroke: color-mix(in srgb, var(--u0-cool) 55%, var(--u0-surface)); }
  .dial path { fill: none; stroke-width: ${DIAL.width}; stroke-linecap: round; }
  .dial .now { fill: var(--u0-text); }
  .handle { cursor: grab; outline: none; }
  .handle circle { fill: #fff; stroke-width: 4; }
  .handle.low circle { stroke: var(--u0-heat); }
  .handle.high circle { stroke: var(--u0-cool); }
  .handle:focus-visible circle, .handle.active circle { stroke-width: 6; }
  .readout {
    position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    pointer-events: none;
  }
  .readout .label { color: var(--u0-muted); font-size: 0.9rem; font-weight: 500; margin-bottom: 4px; }
  .readout .values { display: flex; gap: 18px; align-items: flex-start; }
  .readout .value { display: flex; align-items: flex-start; }
  .readout .value.dim { opacity: .55; }
  .readout .big { font-size: 3rem; line-height: 1; font-weight: 400; }
  .readout .one .big { font-size: 3.6rem; }
  .readout .small { display: flex; flex-direction: column; font-size: 1rem; line-height: 1.2; margin-left: 2px; }
  .readout .current { color: var(--u0-muted); font-size: 0.9rem; margin-top: 6px; }
  .steps { display: flex; justify-content: center; gap: 24px; margin-top: -12px; }
  .round {
    width: 44px; height: 44px; border-radius: 50%; background: transparent; color: var(--u0-text); cursor: pointer;
    border: 1.5px solid var(--u0-ring, var(--u0-heat)); display: inline-flex; align-items: center; justify-content: center;
  }
  .round.high { --u0-ring: var(--u0-cool); }
  .round:disabled { opacity: .35; cursor: default; }
  .actions { display: flex; justify-content: space-between; gap: 10px; margin-top: 22px; }
  .action {
    border: 0; border-radius: 12px; padding: 12px 18px; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 600; cursor: pointer; display: inline-flex; gap: 8px; align-items: center;
  }
  .action.primary { background: color-mix(in srgb, var(--u0-locked) 25%, transparent); color: var(--u0-locked); }
  .action:disabled { opacity: .4; cursor: default; }
  .errors { color: var(--error-color, #db4437); margin-top: 14px; font-size: 0.92rem; }
  button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 3px; }
`;

/** The Nest's temperature lock as a lock tile: locking asks for the PIN to
 * set, then the range (or one temperature) the setpoint is kept in; unlocking
 * asks for four digits, which the Nest doesn't check over its transports. */
class Unfr0zenLockCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._flow = null;
  }

  static getConfigForm() {
    return {
      computeLabel: (field) => t(`config_${field.name}`),
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { domain: "lock", integration: "unfr0zen" } } } },
        { name: "name", selector: { text: {} } },
        { name: "climate", selector: { entity: { filter: { domain: "climate" } } } },
      ],
    };
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("lock.") && hass.states[id].attributes.pin_settable !== undefined,
    );
    return { entity: entity ?? "" };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error(t("choose_lock"));
    this._config = config;
    this._rendered = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    useLanguage(hass.locale?.language ?? hass.language).then(() => {
      if (this._language !== language) {
        this._render();
        this._renderFlow();
      }
    });
    fahrenheit = hass.config?.unit_system?.temperature === "°F";
    const state = hass.states[this._config?.entity];
    if (state !== this._rendered) {
      this._rendered = state;
      this._render();
    }
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 4, rows: 2 };
  }

  get _state() {
    return this._hass?.states[this._config?.entity];
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    if (!this.shadowRoot.querySelector("ha-card")) {
      this.shadowRoot.innerHTML = `<style>${LOCK_STYLES}</style><ha-card></ha-card><dialog aria-labelledby="lock-title"></dialog>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("keydown", (e) => this._key(e));
      this.shadowRoot.addEventListener("input", (e) => this._typed(e));
      const dialog = this.shadowRoot.querySelector("dialog");
      dialog.addEventListener("close", () => (this._flow = null));
      dialog.addEventListener("pointerdown", (e) => this._dragStart(e));
      dialog.addEventListener("pointermove", (e) => this._dragMove(e));
      dialog.addEventListener("pointerup", () => (this._drag = null));
      dialog.addEventListener("pointercancel", () => (this._drag = null));
    }
    if (!this._hass) return;
    const card = this.shadowRoot.querySelector("ha-card");
    const state = this._state;
    if (!state) {
      card.innerHTML = `<div class="warning">${escapeHtml(t("entity_not_found", { entity: this._config.entity }))}</div>`;
      return;
    }
    this._language = language;
    this.setAttribute("lang", language);
    card.innerHTML = this._tileHtml(state);
  }

  _stateText(state) {
    if (unavailable(state)) return t("unavailable");
    if (state.state !== "locked") return t("unlocked");
    const { temperature_low: low, temperature_high: high } = state.attributes;
    if (typeof low !== "number" || typeof high !== "number") return t("locked");
    return low === high
      ? t("locked_at", { temp: degrees(low) })
      : t("locked_range", { low: degrees(low), high: degrees(high) });
  }

  _tileHtml(state) {
    const locked = state.state === "locked";
    const kind = unavailable(state) ? "unknown" : locked ? "locked" : "unlocked";
    const name = this._config.name || state.attributes.friendly_name || this._config.entity;
    const action = locked ? "unlock" : "lock";
    return `
      <div class="tile ${kind}">
        <span class="badge"><ha-icon icon="${locked ? "mdi:lock" : "mdi:lock-open-variant"}"></ha-icon></span>
        <div class="names"><div class="name">${escapeHtml(name)}</div><div class="state">${escapeHtml(this._stateText(state))}</div></div>
      </div>
      <div class="buttons">
        <button class="toggle" data-action="start" data-mode="${action}" aria-label="${t(action)}" title="${t(action)}"
          ${unavailable(state) ? "disabled" : ""}><ha-icon icon="${locked ? "mdi:lock-open" : "mdi:lock"}"></ha-icon></button>
      </div>`;
  }

  // ----- The flow: the PIN, then (locking) the range -----

  _start() {
    const a = this._state.attributes;
    const [min, max] = [a.min_temp ?? 4.5, a.max_temp ?? 35];
    const low = typeof a.temperature_low === "number" ? a.temperature_low : 20;
    const high = typeof a.temperature_high === "number" ? a.temperature_high : low;
    // Over Matter the Nest's own PIN stands: locking asks for none.
    const step = a.pin_settable === false ? "range" : "pin";
    this._flow = {
      step, code: "", show: false, error: null, busy: false,
      kind: low === high ? "temperature" : "range",
      low, high, active: "low", min, max, step_by: a.temperature_step ?? 0.5,
    };
    // A range set on the Nest in °F can be off the step.
    this._flow.low = this._snap(low);
    this._flow.high = this._snap(high);
    const dialog = this.shadowRoot.querySelector("dialog");
    this._renderFlow();
    if (!dialog.open) dialog.showModal();
  }

  _close() {
    this.shadowRoot.querySelector("dialog")?.close();
  }

  _renderFlow() {
    const f = this._flow;
    const dialog = this.shadowRoot?.querySelector("dialog");
    if (!f || !dialog) return;
    const title = t("lock");
    const body = f.step === "pin" ? this._padHtml(f) : this._rangeHtml(f);
    dialog.innerHTML = `
      <div class="panel" role="document">
        <div class="panel-head">
          <button class="icon-button" data-action="close" aria-label="${t("close")}" title="${t("close_hint")}"><ha-icon icon="mdi:close"></ha-icon></button>
          <span class="panel-title" id="lock-title">${escapeHtml(title)}</span>
        </div>
        ${body}
        ${f.error ? `<div class="errors">${escapeHtml(f.error)}</div>` : ""}
      </div>`;
    // With a keyboard at hand the PIN goes straight to its field; on touch,
    // the pad stands in for the on-screen keyboard.
    const input = dialog.querySelector(".code-text");
    if (input && window.matchMedia?.("(pointer: fine)").matches) {
      input.focus();
      input.setSelectionRange(f.code.length, f.code.length);
    }
  }

  _padHtml(f) {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]
      .map((d) => `<button class="key" data-action="digit" data-digit="${d}" ${f.code.length >= 4 ? "disabled" : ""}>${d}</button>`)
      .join("");
    return `
      <div class="code">
        <input class="code-text" type="${f.show ? "text" : "password"}" inputmode="numeric" autocomplete="off" maxlength="4"
          value="${escapeHtml(f.code)}" placeholder="${t("pin_new")}" aria-label="${t("pin_new")}">
        <button class="icon-button" data-action="show" aria-label="${t(f.show ? "hide_code" : "show_code")}" title="${t(f.show ? "hide_code" : "show_code")}">
          <ha-icon icon="${f.show ? "mdi:eye-off" : "mdi:eye"}"></ha-icon></button>
      </div>
      <div class="pad">
        ${keys}
        <button class="key clear" data-action="clear" aria-label="${t("clear")}" title="${t("clear")}" ${f.code ? "" : "disabled"}><ha-icon icon="mdi:close"></ha-icon></button>
        <button class="key" data-action="digit" data-digit="0" ${f.code.length >= 4 ? "disabled" : ""}>0</button>
        <button class="key confirm" data-action="confirm" aria-label="${t("confirm")}" title="${t("confirm")}" ${f.code.length === 4 && !f.busy ? "" : "disabled"}><ha-icon icon="mdi:check"></ha-icon></button>
      </div>`;
  }

  _rangeHtml(f) {
    const range = f.kind === "range";
    const at = (v) => dialAlong(v, f.min, f.max);
    const track = `<path class="track" d="${arc(0, 1)}"></path>`;
    const fills = range
      ? `<path class="heat" d="${arc(0, at(f.low))}"></path><path class="cool" d="${arc(at(f.high), 1)}"></path>`
      : `<path class="heat" d="${arc(0, at(f.low))}"></path>`;
    const handle = (which, value) => {
      const [x, y] = dialPoint(at(value));
      const label = t(range ? which : "temperature");
      return `<g class="handle ${range ? which : "low"}${f.active === which ? " active" : ""}" tabindex="0" role="slider" data-which="${which}"
        aria-label="${label}" aria-valuemin="${f.min}" aria-valuemax="${f.max}" aria-valuenow="${value}" aria-valuetext="${degrees(value)}">
        <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="11"></circle></g>`;
    };
    const handles = range ? handle("low", f.low) + handle("high", f.high) : handle("low", f.low);
    const values = range
      ? `<span class="value${f.active === "low" ? "" : " dim"}">${bigTemp(f.low)}</span><span class="value${f.active === "high" ? "" : " dim"}">${bigTemp(f.high)}</span>`
      : `<span class="value one">${bigTemp(f.low)}</span>`;
    const which = range ? f.active : "low";
    const blocked = (by) => {
      const next = this._next(which, by);
      return next === f[which] || (range && (which === "low" ? next > f.high : next < f.low));
    };
    // The room's temperature, from the thermostat, in Home Assistant's unit.
    const climate = this._hass?.states[this._config.climate ?? this._state?.attributes.climate];
    const current = climate?.attributes.current_temperature;
    const now = typeof current === "number" ? current : null;
    const nowC = now === null ? null : fahrenheit ? ((now - 32) * 5) / 9 : now;
    const marker = nowC === null ? "" : (() => {
      const [x, y] = dialPoint(at(nowC));
      return `<circle class="now" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3"></circle>`;
    })();
    return `
      <div class="tabs" role="tablist">
        <button class="tab" role="tab" data-action="kind" data-kind="range" aria-selected="${range}">${t("range")}</button>
        <button class="tab" role="tab" data-action="kind" data-kind="temperature" aria-selected="${!range}">${t("temperature")}</button>
      </div>
      <div class="dial">
        <svg viewBox="0 0 ${DIAL.size} ${DIAL.size}" aria-hidden="false">${track}${fills}${marker}${handles}</svg>
        <div class="readout"><span class="label">${t(range ? "keep_between" : "keep_at")}</span><span class="values">${values}</span>
          ${now === null ? "" : `<span class="current">${escapeHtml(t("currently", { temp: shown(now) }))}</span>`}</div>
      </div>
      <div class="steps">
        <button class="round ${which}" data-action="step" data-by="-1" aria-label="${t("cooler")}" ${blocked(-1) ? "disabled" : ""}><ha-icon icon="mdi:minus"></ha-icon></button>
        <button class="round ${which}" data-action="step" data-by="1" aria-label="${t("warmer")}" ${blocked(1) ? "disabled" : ""}><ha-icon icon="mdi:plus"></ha-icon></button>
      </div>
      <div class="actions">
        ${this._state?.attributes.pin_settable === false ? "<span></span>" : `<button class="action" data-action="back">${t("back")}</button>`}
        <button class="action primary" data-action="submit" ${f.busy ? "disabled" : ""}><ha-icon icon="mdi:lock"></ha-icon>${t(f.busy ? "locking" : "lock")}</button>
      </div>`;
  }

  /** `value` on the step and within the limits. */
  _snap(value) {
    const f = this._flow;
    const stepped = Math.round((value - f.min) / f.step_by) * f.step_by + f.min;
    return Math.min(f.max, Math.max(f.min, Number(stepped.toFixed(2))));
  }

  /** Where a step of `by` (±1) takes `which`: the next step, or in °F the
   * next step shown as another whole degree. */
  _next(which, by) {
    const f = this._flow;
    if (!fahrenheit) return this._snap(f[which] + by * f.step_by);
    const shownF = (c) => Math.round((c * 9) / 5 + 32);
    const from = shownF(f[which]);
    const end = by > 0 ? f.max : f.min;
    let target = from;
    let next;
    do {
      target += by;
      next = this._snap(((target - 32) * 5) / 9);
    } while (shownF(next) === from && next !== end);
    return next;
  }

  /** Sets `which` to `value`, on the step, within the limits and keeping low at or below high. */
  _set(which, value) {
    const f = this._flow;
    let v = this._snap(value);
    if (f.kind === "range") {
      if (which === "low") v = Math.min(v, f.high);
      else v = Math.max(v, f.low);
      f[which] = v;
    } else {
      f.low = f.high = v;
    }
  }

  _click(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "start") return target.dataset.mode === "unlock" ? this._unlock() : this._start();
    const f = this._flow;
    if (!f) return;
    f.error = null;
    switch (action) {
      case "close":
        return this._close();
      case "digit":
        if (f.code.length < 4) f.code += target.dataset.digit;
        break;
      case "clear":
        f.code = "";
        break;
      case "show":
        f.show = !f.show;
        break;
      case "confirm":
        if (f.code.length !== 4) return;
        f.step = "range";
        break;
      case "kind":
        if (target.dataset.kind === f.kind) break;
        f.kind = target.dataset.kind;
        if (f.kind === "temperature") {
          f.lastRange = { low: f.low, high: f.high };
          f.high = f.low;
        } else if (f.lastRange && f.lastRange.low < f.lastRange.high) {
          // Back to the range left.
          ({ low: f.low, high: f.high } = f.lastRange);
        } else {
          // No range yet: a degree either side of the temperature, whole.
          const middle = Math.round(f.low);
          f.low = this._snap(middle - 1);
          f.high = this._snap(middle + 1);
        }
        f.active = "low";
        break;
      case "step": {
        const which = f.kind === "range" ? f.active : "low";
        this._set(which, this._next(which, Number(target.dataset.by)));
        break;
      }
      case "back":
        f.step = "pin";
        break;
      case "submit":
        return this._submit();
      default:
        return;
    }
    this._renderFlow();
  }

  _key(event) {
    const f = this._flow;
    if (!f) return;
    if (f.step === "pin") {
      // The field takes its own digits; elsewhere in the dialog they go to it.
      const field = event.target.classList?.contains("code-text");
      if (!field && /^\d$/.test(event.key) && f.code.length < 4) f.code += event.key;
      else if (!field && event.key === "Backspace") f.code = f.code.slice(0, -1);
      else if (event.key === "Enter" && f.code.length === 4) {
        event.preventDefault();
        f.step = "range";
      } else return;
      this._renderFlow();
      return;
    }
    const handle = event.target.closest?.(".handle");
    if (!handle) return;
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const which = handle.dataset.which;
    f.active = which;
    this._set(which, this._next(which, by));
    this._renderFlow();
    this.shadowRoot.querySelector(`.handle[data-which="${which}"]`)?.focus();
  }

  _typed(event) {
    const f = this._flow;
    if (!f || !event.target.classList?.contains("code-text")) return;
    f.code = event.target.value.replace(/\D/g, "").slice(0, 4);
    f.error = null;
    this._renderFlow();
  }

  _dragStart(event) {
    const f = this._flow;
    const svg = event.target.closest?.(".dial svg");
    if (!f || f.step !== "range" || !svg) return;
    const box = svg.getBoundingClientRect();
    const value = f.min + dialFraction(event.clientX, event.clientY, box) * (f.max - f.min);
    // The handle nearer the press moves; in a range, the low when they meet below it.
    const which = f.kind === "range" ? (Math.abs(value - f.low) <= Math.abs(value - f.high) && value <= f.high ? "low" : "high") : "low";
    this._drag = { which, box };
    f.active = which;
    svg.setPointerCapture?.(event.pointerId);
    this._dragMove(event);
  }

  _dragMove(event) {
    const f = this._flow;
    if (!this._drag || !f) return;
    const value = f.min + dialFraction(event.clientX, event.clientY, this._drag.box) * (f.max - f.min);
    this._set(this._drag.which, value);
    this._renderFlow();
  }

  /** Unlocks at once: the Nest's PIN isn't known here, so none is asked for. */
  async _unlock() {
    try {
      await this._hass.callService("lock", "unlock", {}, { entity_id: this._config.entity });
    } catch {
      // Home Assistant shows the failure itself.
    }
  }

  async _submit() {
    const f = this._flow;
    const entity_id = this._config.entity;
    f.busy = true;
    this._renderFlow();
    try {
      const data = { low: f.low, high: f.kind === "range" ? f.high : f.low };
      if (f.code) data.code = f.code;
      await this._hass.callService("unfr0zen", "lock_temperature", data, { entity_id });
      this._close();
    } catch (err) {
      f.busy = false;
      f.error = err?.message ?? String(err);
      this._renderFlow();
    }
  }
}

customElements.get("unfr0zen-heating-card") || customElements.define("unfr0zen-heating-card", Unfr0zenHeatingCard);
customElements.get("unfr0zen-hot-water-card") || customElements.define("unfr0zen-hot-water-card", Unfr0zenHotWaterCard);
customElements.get("unfr0zen-lock-card") || customElements.define("unfr0zen-lock-card", Unfr0zenLockCard);

const THEME_STYLES = `
  :host {
    --u0-accent: var(--primary-color, #03a9f4);
    --u0-card: var(--ha-card-background, var(--card-background-color, #1c1c1e));
    --u0-surface: var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--primary-background-color, #1c1c1e)));
    --u0-text: var(--primary-text-color, #e1e1e1);
    --u0-muted: var(--secondary-text-color, #9b9b9b);
    --u0-control: color-mix(in srgb, var(--u0-text) 14%, transparent);
    --u0-error: var(--error-color, #db4437);
    display: block;
    container-type: inline-size;
  }
  ha-card { padding: 12px; color: var(--u0-text); container-type: inline-size; }
  .tile { display: flex; align-items: center; gap: 12px; padding-left: 4px; }
  .names { flex: 1; min-width: 0; }
  .name, .state, .label { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  /* The schedule cards' title, which narrows at the same card width (their
     420px content box less their wider padding). */
  .name { font-size: 1.35rem; font-weight: 600; line-height: 1.2; }
  @container (max-width: 436px) {
    .name { font-size: 1.2rem; }
  }
  .state { color: var(--u0-muted); font-size: 0.95rem; margin-top: 4px; }
  .state.error, .notice.error { color: var(--u0-error); }
  .bar { height: 4px; border-radius: 2px; background: var(--u0-control); margin-top: 6px; overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--u0-accent); }
  .list { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; max-height: 170px; overflow-y: auto; }
  .row { display: flex; align-items: center; gap: 2px; border-radius: 10px; }
  .row.active { background: color-mix(in srgb, var(--u0-accent) 14%, transparent); }
  .pick {
    flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; height: 36px; padding: 0 8px;
    border: 0; border-radius: 10px; background: transparent; color: var(--u0-text); font: inherit; text-align: left; cursor: pointer;
  }
  .pick ha-icon { color: var(--u0-muted); flex: none; --mdc-icon-size: 20px; }
  .active .pick ha-icon { color: var(--u0-accent); }
  .active .pick { cursor: default; }
  .label { flex: 1; min-width: 0; }
  .version { color: var(--u0-muted); font-size: 0.8rem; font-weight: 400; flex: none; }
  .pick:not(:disabled):hover, .icon-button:not(:disabled):hover { background: var(--u0-control); }
  .icon-button {
    border: 0; background: transparent; color: var(--u0-text); width: 36px; height: 36px; border-radius: 50%; flex: none;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; --mdc-icon-size: 20px;
  }
  .icon-button.spacer { visibility: hidden; }
  .icon-button.filled { width: 40px; height: 40px; background: var(--u0-control); }
  .icon-button.filled:not(:disabled):hover { background: color-mix(in srgb, var(--u0-text) 24%, transparent); }
  button:disabled { opacity: .4; cursor: default; }
  .active .pick:disabled { opacity: 1; }
  .notice { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; color: var(--u0-muted); margin-top: 10px; }
  .notice span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .text-button {
    border: 0; border-radius: 999px; padding: 6px 14px; background: var(--u0-control); color: var(--u0-text);
    font: inherit; font-weight: 600; font-size: 0.875rem; cursor: pointer; flex: none;
  }
  .text-button.primary { background: color-mix(in srgb, var(--u0-accent) 22%, transparent); color: var(--u0-accent); }
  dialog {
    border: 0; padding: 0; background: var(--u0-surface); color: var(--u0-text); border-radius: 28px;
    width: min(520px, calc(100vw - 32px)); height: min(560px, calc(100vh - 32px)); box-shadow: 0 10px 40px rgba(0,0,0,.45);
  }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: rgba(0,0,0,.5); }
  .panel-head { display: flex; align-items: center; gap: 12px; padding: 16px 16px 8px; }
  .panel-title { flex: 1; font-size: 1.3rem; font-weight: 500; }
  .search {
    display: flex; align-items: center; gap: 8px; margin: 0 20px 8px; padding: 0 12px; height: 40px; border-radius: 999px;
    background: var(--u0-control); color: var(--u0-muted); --mdc-icon-size: 20px;
  }
  .search input {
    flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--u0-text); font: inherit; padding: 0;
  }
  .search input::placeholder { color: var(--u0-muted); opacity: 1; }
  .search:focus-within { outline: 2px solid var(--u0-accent); }
  .market { flex: 1; overflow-y: auto; padding: 0 20px 20px; }
  .item { display: flex; align-items: center; gap: 12px; padding: 10px 0; }
  .item + .item { border-top: 1px solid var(--divider-color, var(--u0-control)); }
  .preview { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; flex: none; background: var(--u0-control); }
  .about { flex: 1; min-width: 0; }
  .about .label { font-weight: 500; }
  .description {
    color: var(--u0-muted); font-size: 0.85rem; line-height: 1.35; margin-top: 2px;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  /* Every row holds its language's three labels unseen, so the column takes
     the widest and the actions line up whatever the language. */
  .act { flex: none; display: grid; }
  .act > * { grid-area: 1 / 1; justify-content: center; text-align: center; }
  .act > .sizer { visibility: hidden; }
  .tag { color: var(--u0-muted); font-size: 0.85rem; flex: none; display: inline-flex; align-items: center; gap: 4px; --mdc-icon-size: 18px; }
  .market > .notice:first-child { margin-top: 0; }
  .shots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 4px 0 16px; }
  .shots figure { margin: 0; text-align: center; color: var(--u0-muted); font-size: 0.75rem; }
  .shots img { display: block; width: 100%; aspect-ratio: 1; border-radius: 50%; background: var(--u0-control); margin-bottom: 4px; }
  .detail-text { margin: 0 0 14px; line-height: 1.45; }
  .facts { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 0 0 16px; font-size: 0.9rem; }
  .facts dt { color: var(--u0-muted); }
  .facts dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
  .facts a { color: var(--u0-accent); }
  .detail-action { display: flex; justify-content: flex-end; }
  /* Fill: a fixed grid height, which the list stretches or scrolls to. */
  :host([fill]) { height: 100%; }
  :host([fill][layout="card"]) ha-card { height: 100%; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; }
  :host([fill][layout="card"]) .list { max-height: none; flex: 1; min-height: 0; }
  /* Split: the installed themes and the marketplace side by side, each
     filling the height it is given. */
  :host([layout="split"]) { height: 100%; container-name: themes-split; }
  .split { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; height: 100%; min-height: 0; }
  .split > ha-card { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
  .split .list { max-height: none; flex: 1; min-height: 0; }
  .split .shop { padding: 0; }
  .shop .panel-head { padding: 12px 12px 8px 16px; }
  .shop .search { margin: 0 16px 8px; }
  .shop .market { padding: 0 16px 16px; }
  /* Named: the cards inside are containers too, and narrower. */
  @container themes-split (max-width: 720px) {
    .split { grid-template-columns: 1fr; grid-template-rows: minmax(0, 2fr) minmax(0, 3fr); }
  }
  button:focus-visible { outline: 2px solid var(--u0-accent); outline-offset: 2px; }
`;

/** A theme's version to show: MAJOR.MINOR.PATCH, never an older
 * catalogue's digest-named version. */
function themeVersion(version) {
  return /^\d+\.\d+\.\d+$/.test(version ?? "") ? version : "";
}

// Progress states and recovery actions, as the cards' locale keys.
const THEME_BUSY = { downloading: "downloading", receiving: "installing", activate: "activating", rollback: "rolling_back", remove: "deleting" };
const THEME_RECOVERY = { rolled_back: "recovered_previous", stock: "recovered_stock", error: "recovery_failed" };

/** The Nest's home screen themes: the installed ones as a list to pick from,
 * and, where the firmware deploys themes, the catalogue in a dialog. */
class Unfr0zenThemesCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._catalog = null;
    this._dismissed = null;
  }

  static getConfigForm() {
    return {
      computeLabel: (field) => t(field.name === "entity" ? "themes_config_entity" : `config_${field.name}`),
      schema: [
      { name: "entity", required: true, selector: { entity: { filter: { domain: "select", integration: "unfr0zen" } } } },
      { name: "name", selector: { text: {} } },
    ] };
  }

  static getStubConfig(hass) {
    const entities = Object.keys(hass.states).filter(id => id.startsWith("select."));
    return { entity: entities.find(id => hass.states[id].attributes.theme_inventory)
      ?? entities.find(id => hass.states[id].attributes.theme_selector === true)
      ?? entities.find(id => id.endsWith("_theme")) ?? "" };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error(t("themes_choose"));
    this._config = config;
    // The panel's layout: the marketplace beside the list, not in a dialog.
    this._split = config.layout === "split";
    this.setAttribute?.("layout", this._split ? "split" : "card");
    // A fixed height from the dashboard's layout editor: the list fills it.
    this.toggleAttribute?.("fill", typeof config.grid_options?.rows === "number");
    this._shopReady = false;
    this._state = this._hass?.states[config.entity];
    this._catalog = null;
    this._loadedOnce = false;
    this._last = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    useLanguage(hass.locale?.language ?? hass.language).then(() => {
      if (this._language !== language) {
        this._language = language;
        this.setAttribute?.("lang", language);
        this._render();
        // The integration's errors, which the card shows by their keys.
        hass.loadBackendTranslation?.("exceptions", "unfr0zen")?.then?.(() => this._render());
      }
    });
    const state = hass.states[this._config?.entity];
    if (state !== this._state) {
      this._state = state;
      this._render();
    }
  }

  getCardSize() { return 3; }

  getGridOptions() { return { columns: 6, min_columns: 4 }; }

  /** The attributes to show: Home Assistant drops them while the entity is
   * unavailable, so the last report stays, with every action disabled. */
  get _attributes() {
    const state = this._state;
    if (state && !unavailable(state)) this._last = { attributes: state.attributes, option: state.state };
    return (unavailable(state) ? this._last?.attributes : state?.attributes) ?? {};
  }

  get _admin() { return this._hass?.user?.is_admin !== false; }

  _view() {
    const attr = this._attributes;
    const inv = attr.theme_inventory;
    const offline = unavailable(this._state);
    const busy = !!(attr.theme_busy || this._sending);
    const pending = !!attr.theme_pending;
    return { attr, inv, offline, busy, pending, locked: offline || busy || pending || !this._admin };
  }

  _label(inv, id) {
    const installed = inv?.themes.find(theme => theme.id === id);
    if (installed) return this._installedLabel(installed);
    return this._themeName(this._catalog?.themes?.find(theme => theme.id === id)) || (id === "stock" ? t("themes_stock") : id);
  }

  /** An installed theme's name: Stock's in the cards' language, a catalogue theme's as the catalogue
   * translates it, a theme of the user's own as its theme.lua names it. */
  _installedLabel(theme) {
    if (theme.id === "stock" && theme.source === "bundled") return t("themes_stock");
    const release = theme.source === "managed" && this._catalog?.themes?.find(item => item.id === theme.id);
    return release ? this._themeName(release) : theme.label;
  }

  /** A catalogue theme's name and description in the cards' language, where the catalogue has them. */
  _themeName(theme) {
    return theme?.translations?.[language]?.name ?? theme?.name ?? "";
  }

  _themeDescription(theme) {
    return theme?.translations?.[language]?.description ?? theme?.description ?? "";
  }

  /** An error the integration gave, in the user's language from its key, or as it came. */
  _say(problem) {
    if (!problem) return "";
    if (typeof problem === "string") return problem;
    const said = problem.key && this._hass?.localize?.(`component.unfr0zen.exceptions.${problem.key}.message`, problem.placeholders ?? {});
    return said || problem.text || "";
  }

  /** The error a rejected call carries: its text, and its key when the integration gave one. */
  static _problem(err) {
    return { text: err?.message ?? String(err), key: err?.translation_key, placeholders: err?.translation_placeholders };
  }

  /** A theme progress report's error. */
  static _progressProblem(p) {
    return p?.error ? { text: p.error, key: p.error_key, placeholders: p.error_placeholders } : null;
  }

  _iconButton(op, id, icon, label, disabled, kind = "") {
    return `<button class="icon-button${kind ? ` ${kind}` : ""}" data-op="${op}" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(label)}"
      title="${escapeHtml(label)}" ${disabled ? "disabled" : ""}><ha-icon icon="${icon}"></ha-icon></button>`;
  }

  _textButton(op, label, primary = false, disabled = false) {
    return `<button class="text-button${primary ? " primary" : ""}" data-op="${op}" ${disabled ? "disabled" : ""}>${escapeHtml(label)}</button>`;
  }

  /** The line under the title: what is happening, or nothing. */
  _status(v) {
    if (!this._state) return { text: t("entity_not_found", { entity: this._config.entity }), error: true };
    if (v.offline) return { text: t("unavailable") };
    const p = v.attr.theme_progress ?? {};
    if (v.busy && THEME_BUSY[p.state]) {
      const percent = p.state === "receiving" && p.size > 0 ? Math.round((100 * p.offset) / p.size) : null;
      const doing = t(`themes_${THEME_BUSY[p.state]}_name`, { name: this._label(v.inv, p.id) });
      return { text: `${doing}${percent === null ? "" : ` · ${percent}%`}`, percent };
    }
    if (v.busy) return { text: t("themes_working") };
    if (v.pending) return { text: t("themes_interrupted"), error: true };
    if (v.inv && !this._admin) return { text: t("themes_admin") };
    return null;
  }

  _cardHtml() {
    const v = this._view();
    const status = this._status(v);
    const p = v.attr.theme_progress ?? {};
    const error = this._say(this._error ?? (!v.busy && p.state === "error" ? Unfr0zenThemesCard._progressProblem(p) : null));
    const failure = v.inv?.last_failure;
    const name = this._config.name ?? t("themes_title");
    return `
      <div class="tile">
        <div class="names"><div class="name">${escapeHtml(name)}</div>
          ${status ? `<div class="state${status.error ? " error" : ""}" role="status">${escapeHtml(status.text)}</div>` : ""}
          ${status?.percent != null ? `<div class="bar"><span style="width:${status.percent}%"></span></div>` : ""}
        </div>
        ${v.busy && this._admin && ["downloading", "receiving"].includes(p.state)
          ? this._iconButton("cancel", "", "mdi:close-circle-outline", t("themes_cancel_install"), v.offline) : ""}
        ${v.inv && this._admin && !this._split ? this._iconButton("market", "", "mdi:storefront-outline", t("themes_marketplace"), v.offline, "filled") : ""}
      </div>
      ${v.pending && !v.busy ? `<div class="notice"><span>${escapeHtml(t("themes_unfinished", { name: this._label(v.inv, p.id) }))}</span>
        ${v.attr.theme_can_cancel ? this._textButton("cancel", t("themes_cancel"), false, v.offline || !this._admin) : ""}
        ${this._textButton("retry", t("themes_retry"), true, v.offline || !this._admin)}</div>` : ""}
      ${error && error !== this._dismissed ? `<div class="notice error" role="alert"><span>${escapeHtml(error)}</span>
        ${this._iconButton("dismiss", error, "mdi:close", t("themes_dismiss"), false)}</div>` : ""}
      ${failure ? `<div class="notice error"><span>${escapeHtml(t("themes_failed", { name: this._label(v.inv, failure.id) }))}${
        THEME_RECOVERY[failure.action] ? ` · ${escapeHtml(t(`themes_${THEME_RECOVERY[failure.action]}`))}` : ""}</span></div>` : ""}
      ${this._state ? `<div class="list" role="list">${v.inv ? this._installed(v) : this._options(v)}</div>` : ""}`;
  }

  _installed(v) {
    const { inv, locked } = v;
    const deletable = inv.themes.some(theme => theme.source !== "bundled");
    return inv.themes.map(theme => {
      const active = theme.id === inv.active;
      const version = this._installedVersion(theme);
      const release = theme.source === "managed" && this._catalog?.themes?.some(item => item.id === theme.id);
      return `<div class="row${active ? " active" : ""}" role="listitem">
        <button class="pick" data-op="activate" data-id="${escapeHtml(theme.id)}" aria-pressed="${active}" ${locked || active ? "disabled" : ""}>
          <ha-icon icon="${active ? "mdi:check-circle" : "mdi:circle-outline"}"></ha-icon>
          <span class="label">${escapeHtml(this._installedLabel(theme))}</span>
          ${version ? `<span class="version">${escapeHtml(version)}</span>` : ""}
        </button>
        ${release ? this._iconButton("details", theme.id, "mdi:information-outline", t("themes_about", { name: this._installedLabel(theme) }), false) : ""}
        ${theme.source !== "bundled"
          ? this._iconButton("remove", theme.id, "mdi:delete-outline", active ? t("themes_delete_active") : t("themes_delete", { name: this._installedLabel(theme) }), locked || active)
          : deletable ? '<span class="icon-button spacer"></span>' : ""}
      </div>`;
    }).join("");
  }

  /** An installed theme's version: its own, or, where it was installed under
   * a digest-named version, the marketplace's for the same package. */
  _installedVersion(theme) {
    if (themeVersion(theme.version) || theme.source !== "managed") return themeVersion(theme.version);
    const release = this._catalog?.themes?.find(item => item.id === theme.id && item.url?.slice(-64) === theme.sha256);
    return themeVersion(release?.version);
  }

  /** Firmware without theme deployment: its themes, picked through the select. */
  _options(v) {
    const current = this._last?.option;
    return (v.attr.options ?? []).map(option => {
      const active = option === current;
      return `<div class="row${active ? " active" : ""}" role="listitem">
        <button class="pick" data-option="${escapeHtml(option)}" aria-pressed="${active}" ${v.offline || active ? "disabled" : ""}>
          <ha-icon icon="${active ? "mdi:check-circle" : "mdi:circle-outline"}"></ha-icon>
          <span class="label">${escapeHtml(option === "Stock" ? t("themes_stock") : option)}</span>
        </button></div>`;
    }).join("");
  }

  /** The marketplace's head, built once as it opens so typing keeps the search's focus. */
  _marketShell() {
    return `
      <div class="panel-head">
        ${this._split ? "" : this._iconButton("close", "", "mdi:close", t("close"), false)}
        <span class="panel-title" id="themes-market-title">${escapeHtml(t("themes_marketplace"))}</span>
        ${this._iconButton("refresh", "", "mdi:refresh", t("themes_refresh"), false)}
      </div>
      <label class="search"><ha-icon icon="mdi:magnify"></ha-icon>
        <input type="search" placeholder="${escapeHtml(t("themes_search"))}" aria-label="${escapeHtml(t("themes_search"))}" autocomplete="off"></label>
      <div class="market"></div>`;
  }

  _actionSizers() {
    return ["themes_install", "themes_update"]
      .map((key) => `<span class="text-button primary sizer" aria-hidden="true">${escapeHtml(t(key))}</span>`)
      .join("") + `<span class="tag sizer" aria-hidden="true"><ha-icon icon="mdi:check"></ha-icon>${escapeHtml(t("themes_installed"))}</span>`;
  }

  /** What the marketplace offers for a theme: install, update, its progress, or that it is installed. */
  _marketAction(v, theme) {
    const p = v.attr.theme_progress ?? {};
    const installed = v.inv?.themes.find(item => item.id === theme.id);
    // The package, not the version string, tells an update: a release that
    // only renamed its version is the same package.
    const update = installed?.source === "managed" && installed.sha256 !== theme.url?.slice(-64);
    if (v.busy && p.id === theme.id && THEME_BUSY[p.state]) {
      const percent = p.state === "receiving" && p.size > 0 ? ` ${Math.round((100 * p.offset) / p.size)}%` : "";
      return `<span class="tag">${escapeHtml(t(`themes_${THEME_BUSY[p.state]}`))}${percent}</span>`;
    }
    if (installed && !update) return `<span class="tag"><ha-icon icon="mdi:check"></ha-icon>${escapeHtml(t("themes_installed"))}</span>`;
    return `<button class="text-button primary" data-op="install" data-id="${escapeHtml(theme.id)}"
      ${v.locked ? "disabled" : ""}>${escapeHtml(t(update ? "themes_update" : "themes_install"))}</button>`;
  }

  /** A theme's author or contributor: a name, linked to their page, and their email. */
  _person(person) {
    if (typeof person === "string") return escapeHtml(person);
    const name = escapeHtml(person?.name);
    const page = /^https:\/\/[^\s]+$/.test(person?.url ?? "")
      ? `<a href="${escapeHtml(person.url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name;
    const email = /^[^@\s<>]+@[^@\s<>]+$/.test(person?.email ?? "")
      ? ` · <a href="mailto:${escapeHtml(person.email)}">${escapeHtml(person.email)}</a>` : "";
    return page + email;
  }

  /** A failed download or transfer of a marketplace theme, for the marketplace to show. */
  _transferError(v, id) {
    const p = v.attr.theme_progress ?? {};
    const error = this._say(Unfr0zenThemesCard._progressProblem(p));
    if (v.busy || p.state !== "error" || !error || error === this._dismissed) return "";
    const theme = this._catalog?.themes?.find(item => item.id === p.id && (id === undefined || item.id === id));
    return theme ? `<div class="notice error" role="alert"><span>${escapeHtml(this._themeName(theme))}: ${escapeHtml(error)}</span></div>` : "";
  }

  /** One marketplace theme in full: its previews, version, people and license. */
  _detailsHtml() {
    const v = this._view();
    const theme = this._catalog?.themes?.find(item => item.id === this._details);
    const back = this._split || this._detailsFrom === "market"
      ? this._iconButton("back", "", "mdi:arrow-left", t("back"), false)
      : this._iconButton("close", "", "mdi:close", t("close"), false);
    const head = `<div class="panel-head">${back}
      <span class="panel-title" id="themes-market-title">${escapeHtml(this._themeName(theme) || this._details)}</span></div>`;
    if (!theme) return `${head}<div class="market"><div class="notice"><span>${escapeHtml(t("themes_gone"))}</span></div></div>`;
    const shots = [["heating", t("heating")], ["cooling", t("cooling")], ["idle", t("themes_idle")], ["off", t("off")]]
      .filter(([state]) => theme.previews?.[state])
      .map(([state, label]) => `<figure><img src="${escapeHtml(theme.previews[state])}" alt="${label}" loading="lazy"
        referrerpolicy="no-referrer"><figcaption>${label}</figcaption></figure>`).join("");
    const fact = (term, value) => (value ? `<dt>${term}</dt><dd>${value}</dd>` : "");
    const contributors = Array.isArray(theme.contributors) ? theme.contributors.map(person => this._person(person)).join("<br>") : "";
    return `${head}<div class="market">
      ${this._marketError ? `<div class="notice error" role="alert"><span>${escapeHtml(this._say(this._marketError))}</span></div>` : ""}
      ${this._transferError(v, theme.id)}
      ${shots ? `<div class="shots">${shots}</div>` : ""}
      ${this._themeDescription(theme) ? `<p class="detail-text">${escapeHtml(this._themeDescription(theme))}</p>` : ""}
      <dl class="facts">
        ${fact(t("themes_version"), escapeHtml(themeVersion(theme.version)))}
        ${fact(t("themes_author"), theme.author ? this._person(theme.author) : "")}
        ${fact(t("themes_contributors"), contributors)}
        ${fact(t("themes_license"), escapeHtml(theme.license ?? ""))}
      </dl>
      <div class="detail-action">${this._marketAction(v, theme)}</div>
    </div>`;
  }

  /** The marketplace's themes that match the search. */
  _marketHtml() {
    const v = this._view();
    const catalog = this._catalog;
    const query = (this._query ?? "").trim().toLowerCase();
    const matches = (catalog?.themes ?? []).filter(theme =>
      !query || [theme.name, theme.description, this._themeName(theme), this._themeDescription(theme), theme.id]
        .some(text => String(text ?? "").toLowerCase().includes(query)));
    const items = matches.map(theme => `<div class="item">
        <img class="preview" src="${escapeHtml(theme.preview)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <div class="about"><div class="label">${escapeHtml(this._themeName(theme))}${
          themeVersion(theme.version) ? ` <span class="version">${escapeHtml(theme.version)}</span>` : ""}</div>
          ${this._themeDescription(theme) ? `<div class="description">${escapeHtml(this._themeDescription(theme))}</div>` : ""}</div>
        ${this._iconButton("details", theme.id, "mdi:information-outline", t("themes_about", { name: this._themeName(theme) }), false)}
        <div class="act">${this._actionSizers()}${this._marketAction(v, theme)}</div></div>`).join("");
    let body = items;
    const notice = (text) => `<div class="notice"><span>${escapeHtml(text)}</span></div>`;
    if (this._loading && !catalog) body = notice(t("themes_loading"));
    else if (catalog && !catalog.themes?.length) body = notice(t("themes_empty"));
    else if (catalog && !items) body = notice(t("themes_no_match", { query: this._query.trim() }));
    return `${this._marketError ? `<div class="notice error" role="alert"><span>${escapeHtml(this._say(this._marketError))}</span></div>` : ""}
      ${this._transferError(v)}
      ${catalog?.warning ? `<div class="notice"><span>${escapeHtml(this._say({ text: catalog.warning, key: catalog.warning_key }))}</span></div>` : ""}
      ${body}`;
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;
    if (!this.shadowRoot.querySelector("ha-card")) {
      this.shadowRoot.innerHTML = this._split
        ? `<style>${THEME_STYLES}</style><div class="split"><ha-card class="mine"></ha-card><ha-card class="shop" aria-labelledby="themes-market-title"></ha-card></div><dialog></dialog>`
        : `<style>${THEME_STYLES}</style><ha-card></ha-card><dialog aria-labelledby="themes-market-title"></dialog>`;
      this.shadowRoot.addEventListener("click", (event) => this._click(event));
      this.shadowRoot.addEventListener("input", (event) => {
        if (!event.target.matches?.(".search input")) return;
        this._query = event.target.value;
        this._render();
      });
      const dialog = this.shadowRoot.querySelector("dialog");
      // A click on the dialog itself, outside its content, is on the backdrop.
      dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
      dialog.addEventListener("close", () => (this._details = null));
    }
    // The marketplace names the versions of themes installed under digest-named ones.
    if (!this._catalog && !this._loading && !this._loadedOnce && this._attributes.theme_inventory && this._admin && this._hass) {
      this._loadedOnce = true;
      this._load();
      return;
    }
    // Only a change is written, so the lists keep their scroll and previews.
    const card = this.shadowRoot.querySelector("ha-card");
    const html = this._cardHtml();
    if (html !== this._cardShown) {
      const scroll = card.querySelector(".list")?.scrollTop ?? 0;
      card.innerHTML = html;
      this._cardShown = html;
      const list = card.querySelector(".list");
      if (list) list.scrollTop = scroll;
    }
    const host = this._host;
    if (this._split && !this._shopReady && !this._details) {
      this._shopReady = true;
      this._marketShown = null;
      host.innerHTML = this._marketShell();
    }
    if (this._hostOpen && this._details) {
      const details = this._detailsHtml();
      if (details !== this._detailsShown) host.innerHTML = this._detailsShown = details;
      return;
    }
    const market = this._hostOpen && host.querySelector(".market");
    if (market) {
      const items = this._marketHtml();
      if (items !== this._marketShown) market.innerHTML = this._marketShown = items;
    }
  }

  /** Where the marketplace and a theme's details show: the dialog, or the
   * split's second card. */
  get _host() {
    return this.shadowRoot.querySelector(this._split ? ".shop" : "dialog");
  }

  get _hostOpen() {
    return this._split || this._host.open;
  }

  async _request(op, id = "") {
    return this._hass.callWS({ type: "unfr0zen/themes", entity_id: this._config.entity, op, theme_id: id });
  }

  async _load(refresh = false) {
    this._loading = true;
    this._marketError = null;
    this._render();
    try { this._catalog = await this._request(refresh ? "refresh" : "browse"); }
    catch (err) { this._marketError = Unfr0zenThemesCard._problem(err); }
    finally { this._loading = false; this._render(); }
  }

  _openMarket() {
    const dialog = this.shadowRoot.querySelector("dialog");
    this._query = "";
    this._details = null;
    this._marketShown = null;
    dialog.innerHTML = this._marketShell();
    if (!dialog.open) dialog.showModal();
    this._render();
    if (!this._catalog && !this._loading) this._load();
  }

  _openDetails(id) {
    const host = this._host;
    if (!this._details) this._marketScroll = host.querySelector(".market")?.scrollTop ?? 0;
    this._detailsFrom = this._hostOpen && !this._details ? "market" : "card";
    this._details = id;
    this._detailsShown = null;
    if (!this._hostOpen) host.showModal();
    this._render();
  }

  /** Back from a theme's details to the marketplace, as it was left. */
  _backToMarket() {
    const host = this._host;
    this._details = null;
    this._marketShown = null;
    host.innerHTML = this._marketShell();
    host.querySelector(".search input").value = this._query ?? "";
    this._render();
    host.querySelector(".market").scrollTop = this._marketScroll ?? 0;
  }

  _confirm(op, id) {
    const label = this._label(this._view().inv, id);
    const question = { remove: t("themes_delete_question", { name: label }), cancel: t("themes_cancel_question") }[op];
    return !question || window.confirm(question);
  }

  async _click(event) {
    const button = event.target.closest?.("button");
    if (!button || button.disabled) return;
    const { op, id, option } = button.dataset;
    if (option !== undefined) return this._select(option);
    switch (op) {
      case "market": return this._openMarket();
      case "details": return this._openDetails(id);
      case "back": return this._backToMarket();
      case "close": return this.shadowRoot.querySelector("dialog")?.close();
      case "refresh": return this._loading ? undefined : this._load(true);
      case "dismiss": this._dismissed = id; this._error = null; return this._render();
      case undefined: return;
    }
    if (this._sending || !this._confirm(op, id)) return;
    this._sending = true;
    // A new attempt shows its own failure, even one dismissed before.
    this._dismissed = null;
    this._error = null;
    this._marketError = null;
    this._render();
    try { await this._request(op, id ?? ""); }
    catch (err) {
      const problem = Unfr0zenThemesCard._problem(err);
      if (op === "install") this._marketError = problem;
      else this._error = problem;
    }
    finally { this._sending = false; this._render(); }
  }

  async _select(option) {
    try {
      await this._hass.callService("select", "select_option", { option }, { entity_id: this._config.entity });
    } catch (err) {
      this._error = Unfr0zenThemesCard._problem(err);
      this._render();
    }
  }
}

customElements.get("unfr0zen-themes-card") || customElements.define("unfr0zen-themes-card", Unfr0zenThemesCard);

pickerEntries();

// The integration's icons, as a Home Assistant icon set: unfr0zen:snowflake
// for the sidebar, and the marks of the transports the panel shows. MQTT's
// is Simple Icons' (CC0), Matter's Material Symbols' (Apache-2.0).
const ICONS = {
  snowflake: { path: "M11.15 12.00L11.15 1.40L12.85 1.40L12.85 12.00ZM11.49 4.59L13.68 2.40L14.70 3.42L12.51 5.61ZM11.49 5.61L9.30 3.42L10.32 2.40L12.51 4.59ZM11.49 7.59L13.19 5.89L14.21 6.91L12.51 8.61ZM11.49 8.61L9.79 6.91L10.81 5.89L12.51 7.59ZM11.57 11.26L20.75 5.96L21.60 7.44L12.43 12.74ZM18.16 7.85L21.16 8.66L20.78 10.05L17.79 9.25ZM17.28 8.36L18.08 5.37L19.47 5.74L18.67 8.74ZM15.56 9.35L17.88 9.98L17.51 11.37L15.19 10.75ZM14.68 9.86L15.30 7.55L16.69 7.92L16.07 10.24ZM12.43 11.26L21.60 16.56L20.75 18.04L11.57 12.74ZM18.67 15.26L19.47 18.26L18.08 18.63L17.28 15.64ZM17.79 14.75L20.78 13.95L21.16 15.34L18.16 16.15ZM16.07 13.76L16.69 16.08L15.30 16.45L14.68 14.14ZM15.19 13.25L17.51 12.63L17.88 14.02L15.56 14.65ZM12.85 12.00L12.85 22.60L11.15 22.60L11.15 12.00ZM12.51 19.41L10.32 21.60L9.30 20.58L11.49 18.39ZM12.51 18.39L14.70 20.58L13.68 21.60L11.49 19.41ZM12.51 16.41L10.81 18.11L9.79 17.09L11.49 15.39ZM12.51 15.39L14.21 17.09L13.19 18.11L11.49 16.41ZM12.43 12.74L3.25 18.04L2.40 16.56L11.57 11.26ZM5.84 16.15L2.84 15.34L3.22 13.95L6.21 14.75ZM6.72 15.64L5.92 18.63L4.53 18.26L5.33 15.26ZM8.44 14.65L6.12 14.02L6.49 12.63L8.81 13.25ZM9.32 14.14L8.70 16.45L7.31 16.08L7.93 13.76ZM11.57 12.74L2.40 7.44L3.25 5.96L12.43 11.26ZM5.33 8.74L4.53 5.74L5.92 5.37L6.72 8.36ZM6.21 9.25L3.22 10.05L2.84 8.66L5.84 7.85ZM7.93 10.24L7.31 7.92L8.70 7.55L9.32 9.86ZM8.81 10.75L6.49 11.37L6.12 9.98L8.44 9.35Z" },
  // Each viewBox sizes its mark to look as large as MDI's Zigbee: MQTT's
  // fills its whole box, a solid square; Matter's is thin.
  mqtt: {
    viewBox: "-5 -5 34 34",
    path: "M10.657 23.994h-9.45A1.212 1.212 0 0 1 0 22.788v-9.18h.071c5.784 0 10.504 4.65 10.586 10.386Zm7.606 0h-4.045C14.135 16.246 7.795 9.977 0 9.942V6.038h.071c9.983 0 18.121 8.044 18.192 17.956Zm4.53 0h-.97C21.754 12.071 11.995 2.407 0 2.372v-1.16C0 .55.544.006 1.207.006h7.64C15.733 2.49 21.257 7.789 24 14.508v8.291c0 .663-.544 1.195-1.207 1.195ZM16.713.006h6.092A1.19 1.19 0 0 1 24 1.2v5.914c-.91-1.242-2.046-2.65-3.158-3.762C19.588 2.11 18.122.987 16.714.005Z",
  },
  matter: {
    viewBox: "47 -956 867 867",
    path: "M480-540q-66 0-123-24.5T256-632l72-43q24 20 52 33t60 18v-212l40-24 40 24v212q32-5 60-18t52-33l72 43q-44 43-101 67.5T480-540Zm-49 375-74-39q2-9 2.5-18t.5-18q0-23-4-45.5T344-328L161-218l-41-22v-47l182-109q-20-23-46-41t-56-29v-84q104 27 172 112.5T440-240q0 20-2 38.5t-7 36.5Zm98 0q-5-18-7-36.5t-2-38.5q0-112 68-197.5T760-550v84q-30 11-56 29t-46 41l182 109v47l-41 22-183-110q-8 20-12 42.5t-4 45.5q0 9 .5 18t2.5 18l-74 39Z",
  },
};
window.customIcons = window.customIcons || {};
window.customIcons.unfr0zen = {
  getIcon: async (name) => ICONS[name],
  getIconList: async () => Object.keys(ICONS).map((name) => ({ name })),
};

/** Draws again the unfr0zen icons Home Assistant drew before the set above
 * existed: it loads this module after the sidebar can have drawn, and an icon
 * of an unknown set stays blank. */
function redrawIcons(root = document, depth = 0) {
  if (depth > 12 || !root?.querySelectorAll) return;
  for (const element of root.querySelectorAll("*")) {
    if (element.localName === "ha-icon" && element.icon?.startsWith("unfr0zen:")) {
      const icon = element.icon;
      element.icon = undefined;
      element.icon = icon;
      element.requestUpdate?.();
    }
    if (element.shadowRoot) redrawIcons(element.shadowRoot, depth + 1);
  }
}
if (typeof document !== "undefined" && document.querySelectorAll) {
  redrawIcons();
  // The sidebar may still be on its way.
  setTimeout(redrawIcons, 2000);
}

// What the sidebar panel shares with the cards, imported from this same URL.
export { escapeHtml, language, t, unavailable, useLanguage };
