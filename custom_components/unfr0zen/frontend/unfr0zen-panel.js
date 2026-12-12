/**
 * The unfr0zen sidebar panel: every thermostat, with the connections that reach
 * it and the one it runs on, and for the one picked its overview, schedules
 * and themes, shown with the cards.
 */

// The cards' own module, at the URL Home Assistant loads it from, so the panel
// shares its words, icons and elements. Not awaited at the top: Home Assistant
// counts a module as loaded before a top-level await settles, and would make
// the panel before its element is defined.
const VERSION = new URL(import.meta.url).searchParams.get("v") ?? "";
let cards = null;
let cardsFailed = null;
const cardsLoaded = import(new URL(`unfr0zen-cards.js?v=${VERSION}`, import.meta.url).href).then(
  (module) => {
    cards = module;
  },
  (err) => {
    cardsFailed = err;
    console.error("unfr0zen: the cards module did not load", err);
  },
);
const escapeHtml = (text) => cards.escapeHtml(text);
const t = (key, values) => cards.t(key, values);
const unavailable = (state) => cards.unavailable(state);

const PROTOCOLS = {
  mqtt: { name: "MQTT", icon: "unfr0zen:mqtt" },
  zigbee: { name: "Zigbee", icon: "mdi:zigbee" },
  matter: { name: "Matter", icon: "unfr0zen:matter" },
};

// Home Assistant's icons for the climate modes.
const MODE_ICONS = {
  heat: "mdi:fire",
  cool: "mdi:snowflake",
  heat_cool: "mdi:sun-snowflake-variant",
  auto: "mdi:thermostat-auto",
  dry: "mdi:water-percent",
  fan_only: "mdi:fan",
  off: "mdi:power",
};

const TABS = [
  { id: "overview", label: () => t("panel_overview") },
  { id: "heating", label: () => t("heating"), entity: "heating" },
  { id: "hot_water", label: () => t("hot_water"), entity: "hot_water" },
  { id: "themes", label: () => t("panel_themes"), entity: "themes" },
];

const STYLES = `
  :host {
    --u0-accent: var(--primary-color, #03a9f4);
    --u0-text: var(--primary-text-color, #e1e1e1);
    --u0-muted: var(--secondary-text-color, #9b9b9b);
    --u0-control: color-mix(in srgb, var(--u0-text) 12%, transparent);
    --u0-divider: var(--divider-color, rgba(127, 127, 127, 0.2));
    display: flex; flex-direction: column; height: 100%; min-height: 100vh; box-sizing: border-box;
    background: var(--primary-background-color); color: var(--u0-text);
    font-family: var(--ha-font-family-body, Roboto, sans-serif);
  }
  .toolbar {
    display: flex; align-items: center; gap: 4px; height: var(--header-height, 56px); padding: 0 12px; flex: none;
    box-sizing: border-box; background: var(--app-header-background-color, var(--primary-color));
    color: var(--app-header-text-color, white); border-bottom: var(--app-header-border-bottom, none);
  }
  .toolbar .title { font-size: 20px; font-weight: 400; margin-left: 12px; flex: 1; min-width: 0;
    overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  button { font: inherit; color: inherit; }
  .icon-button {
    border: 0; background: transparent; width: 40px; height: 40px; border-radius: 50%; flex: none; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; --mdc-icon-size: 24px;
  }
  .icon-button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
  button:focus-visible { outline: 2px solid var(--u0-accent); outline-offset: 2px; }
  .page { display: flex; flex-direction: column; flex: 1; min-height: 0; height: 100vh; }
  .body { flex: 1; min-height: 0; display: grid; grid-template-columns: 300px 1fr; }
  .narrow .body { grid-template-columns: 1fr; }
  .narrow.picked aside, .narrow:not(.picked) main { display: none; }
  aside { border-right: 1px solid var(--u0-divider); overflow-y: auto; padding: 12px 8px; }
  .narrow aside { border-right: 0; }
  .heading { color: var(--u0-muted); font-size: 0.875rem; font-weight: 500; padding: 4px 12px 8px; }
  .unit {
    display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; padding: 10px 12px; border: 0;
    border-radius: 12px; background: transparent; text-align: left; cursor: pointer;
  }
  .unit:hover { background: var(--u0-control); }
  .unit[aria-current="true"] { background: color-mix(in srgb, var(--u0-accent) 14%, transparent); }
  .unit-icon { flex: none; --mdc-icon-size: 28px; color: var(--u0-muted); }
  .unit-icon.heating { color: var(--state-climate-heat-color, #ff8100); }
  .unit-icon.cooling { color: var(--state-climate-cool-color, #2b9af9); }
  .unit-icon.off { color: var(--disabled-text-color, #6f6f6f); }
  .unit-text { flex: 1; min-width: 0; }
  .unit-name { font-weight: 500; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .unit-sub { color: var(--u0-muted); font-size: 0.875rem; margin-top: 2px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .links { display: flex; gap: 2px; flex: none; }
  .link {
    border: 0; background: transparent; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; color: var(--u0-muted);
    display: inline-flex; align-items: center; justify-content: center; --mdc-icon-size: 18px;
  }
  .link:hover { background: var(--u0-control); }
  .link.up { color: var(--u0-text); }
  .link.used { color: var(--u0-text); background: color-mix(in srgb, var(--u0-accent) 24%, transparent); }
  .link.down { opacity: 0.45; }
  main { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  .head { display: flex; align-items: center; gap: 16px; padding: 20px 24px 8px; flex-wrap: wrap; }
  .head .titles { flex: 1; min-width: 0; }
  .name-row { display: flex; align-items: center; gap: 4px; min-width: 0; }
  .edit { color: var(--u0-muted); width: 36px; height: 36px; --mdc-icon-size: 20px; }
  .rename {
    font: inherit; font-size: 1.75rem; color: var(--u0-text); background: var(--u0-control); border: 0; border-radius: 8px;
    padding: 0 8px; margin-left: -8px; width: min(100%, 480px); outline: 2px solid var(--u0-accent);
  }
  .head h1 { margin: 0; font-size: 1.75rem; font-weight: 400; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .head .sub { color: var(--u0-muted); margin-top: 4px; }
  .head .links { gap: 6px; }
  .head .link { width: 40px; height: 40px; --mdc-icon-size: 22px; }
  .tabs { display: flex; gap: 4px; padding: 0 16px; border-bottom: 1px solid var(--u0-divider); overflow-x: auto; flex: none; }
  .tab {
    border: 0; background: transparent; padding: 12px 16px; cursor: pointer; color: var(--u0-muted); font-weight: 500;
    border-bottom: 2px solid transparent; white-space: nowrap;
  }
  .tab[aria-selected="true"] { color: var(--u0-accent); border-bottom-color: var(--u0-accent); }
  .content { flex: 1; min-height: 0; overflow-y: auto; padding: 24px; box-sizing: border-box; }
  .content.fill { overflow: hidden; display: flex; flex-direction: column; }
  .content.fill > .fill { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .content.fill > .fill > * { flex: 1; min-height: 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; align-items: start; }
  .single { max-width: 960px; margin: 0 auto; }
  .facts { padding: 16px; }
  .facts h2 { margin: 0 0 12px; font-size: 1.2rem; font-weight: 600; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; }
  dt { color: var(--u0-muted); }
  dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
  .update { border: 0; border-radius: 999px; padding: 2px 10px; margin-left: 8px; cursor: pointer; font-size: 0.8rem;
    font-weight: 600; background: color-mix(in srgb, var(--u0-accent) 22%, transparent); color: var(--u0-accent); }
  .route {
    display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px; margin: 0 -8px; border: 0; border-radius: 10px;
    background: transparent; text-align: left; cursor: pointer; --mdc-icon-size: 20px;
  }
  .route:hover { background: var(--u0-control); }
  .route .what { flex: 1; }
  .route .state { color: var(--u0-muted); font-size: 0.875rem; }
  .route.used .state { color: var(--u0-accent); }
  .route.down { opacity: 0.55; }
  .routes h3 { margin: 16px 0 4px; font-size: 0.875rem; font-weight: 500; color: var(--u0-muted); }
  .empty { color: var(--u0-muted); padding: 48px 24px; text-align: center; line-height: 1.5; }
  .error { color: var(--error-color, #db4437); }
`;

/** Whether a connection reaches the unit now: its source device's climate
 * entity is available. */
function up(hass, connection) {
  const climate = connection.entities.climate;
  return !!climate && !unavailable(hass.states[climate]);
}

/** The preferred connection for a feature: the first, in the integration's
 * order of preference, that reaches the unit with that feature available;
 * else the first that reaches it; else the first that has it. Every
 * connection keeps running: this only picks what to show. */
function best(hass, unit, key) {
  const having = unit.connections.filter((connection) => !key || connection.entities[key]);
  const working = (connection) => !key || !unavailable(hass.states[connection.entities[key]]);
  return having.find((connection) => up(hass, connection) && working(connection))
    ?? having.find((connection) => up(hass, connection))
    ?? having[0] ?? null;
}

/** A unit's entity for a feature, over its preferred connection for it. */
function entityOf(hass, unit, key) {
  return best(hass, unit, key)?.entities[key];
}

function navigate(path) {
  history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

class Unfr0zenPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._units = null;
    this._cards = new Map();
    const query = new URLSearchParams(location.search);
    this._picked = query.get("thermostat");
    this._tab = query.get("tab") ?? "overview";
    // Set on the element before it was defined, these hide the setters below.
    for (const name of ["hass", "narrow"]) {
      if (Object.prototype.hasOwnProperty.call(this, name)) {
        const value = this[name];
        delete this[name];
        this[name] = value;
      }
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    cardsLoaded.then(() => cards?.useLanguage(hass.locale?.language ?? hass.language)).then(() => {
      if (!cards) return this._render();
      if (this._language !== cards.language) {
        this._language = cards.language;
        this._render();
      }
    });
    // A registry change can add, remove, rename or move a unit and its entities.
    if (first || hass.entities !== this._entities || hass.devices !== this._devices) {
      this._entities = hass.entities;
      this._devices = hass.devices;
      this._load();
    }
    this._render();
  }

  set narrow(narrow) {
    this._narrow = narrow;
    this._render();
  }

  connectedCallback() {
    if (this._listening) return;
    this._listening = true;
    this.shadowRoot.addEventListener("click", (event) => this._click(event));
    this.shadowRoot.addEventListener("focusout", (event) => {
      if (event.target.matches?.(".rename")) this._saveName(this._unit, event.target.value);
    });
    this.shadowRoot.addEventListener("keydown", (event) => {
      if (event.target.matches?.(".rename")) {
        if (event.key === "Enter") this._saveName(this._unit, event.target.value);
        else if (event.key === "Escape") {
          this._renaming = null;
          this._parts.head = null;
          this._render();
        }
        return;
      }
      if ((event.key === "Enter" || event.key === " ") && event.target.matches?.(".unit")) {
        event.preventDefault();
        this._click(event);
      }
    });
  }

  async _load() {
    if (this._fetching) {
      this._again = true;
      return;
    }
    this._fetching = true;
    try {
      this._units = (await this._hass.callWS({ type: "unfr0zen/thermostats" })).thermostats;
      this._error = null;
    } catch (err) {
      this._error = err?.message ?? String(err);
    } finally {
      this._fetching = false;
    }
    if (this._again) {
      this._again = false;
      return this._load();
    }
    this._render();
  }

  get _unit() {
    return this._units?.find((unit) => unit.key === this._picked) ?? (this._narrow ? null : this._units?.[0]) ?? null;
  }

  /** The tabs a unit has: a schedule or themes only where a transport gives them. */
  _tabs(unit) {
    return TABS.filter((tab) => !tab.entity || entityOf(this._hass, unit, tab.entity))
      .filter((tab) => tab.id !== "themes" || this._themed(unit));
  }

  /** Whether the unit's firmware has themes: its select lists some, or the
   * installer reports them. Kept once seen, while the unit is unavailable. */
  _themed(unit) {
    const attributes = this._hass.states[entityOf(this._hass, unit, "themes")]?.attributes ?? {};
    if (attributes.theme_inventory || attributes.options?.length) (this._themes ??= new Set()).add(unit.key);
    return !!this._themes?.has(unit.key);
  }

  _remember() {
    const query = new URLSearchParams(location.search);
    if (this._picked) query.set("thermostat", this._picked);
    else query.delete("thermostat");
    query.set("tab", this._tab);
    history.replaceState(history.state, "", `${location.pathname}?${query}`);
  }

  _protocolLink(connection, used) {
    const protocol = PROTOCOLS[connection.protocol];
    const live = up(this._hass, connection);
    const state = used ? t("panel_in_use") : live ? t("panel_available") : t("unavailable");
    const label = `${protocol.name} · ${state} · ${t("panel_open_device", { protocol: protocol.name })}`;
    return `<button class="link ${used ? "used" : live ? "up" : "down"}" data-device="${escapeHtml(connection.device_id ?? "")}"
      title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"><ha-icon icon="${protocol.icon}"></ha-icon></button>`;
  }

  _links(unit) {
    const used = best(this._hass, unit);
    return `<span class="links">${unit.connections.map((c) => this._protocolLink(c, c === used)).join("")}</span>`;
  }

  /** A unit's room temperature, from its climate entity over the connection it runs on. */
  _temperature(unit) {
    const state = this._hass.states[entityOf(this._hass, unit, "climate")];
    const value = state?.attributes.current_temperature;
    if (value == null || unavailable(state)) return "";
    const unit_ = this._hass.config?.unit_system?.temperature ?? "°C";
    return `${Number(value).toLocaleString(this._hass.locale?.language, { maximumFractionDigits: 1 })} ${unit_}`;
  }

  /** A unit's mode as Home Assistant draws it, lit while it heats or cools. */
  _stateIcon(unit) {
    const state = this._hass.states[entityOf(this._hass, unit, "climate")];
    if (!state || unavailable(state)) {
      return `<ha-icon class="unit-icon off" icon="unfr0zen:snowflake"></ha-icon>`;
    }
    const action = state.attributes.hvac_action;
    const activity = { heating: "heating", preheating: "heating", cooling: "cooling" }[action] ?? (state.state === "off" ? "off" : "idle");
    const label = [this._hass.formatEntityState?.(state), action && this._hass.formatEntityAttributeValue?.(state, "hvac_action")]
      .filter(Boolean).join(" · ");
    return `<ha-icon class="unit-icon ${activity}" icon="${MODE_ICONS[state.state] ?? "mdi:thermostat"}"
      title="${escapeHtml(label)}"></ha-icon>`;
  }

  _listHtml() {
    return `<div class="heading">${escapeHtml(t("panel_thermostats"))}</div>
      ${this._units.map((unit) => {
        // Units often share a name: the serial tells apart those with no area.
        const sub = [unit.area ?? unit.serial, this._temperature(unit)].filter(Boolean).join(" · ");
        return `<div class="unit" role="button" tabindex="0" data-unit="${escapeHtml(unit.key)}"
          aria-current="${unit === this._unit}">
          ${this._stateIcon(unit)}
          <div class="unit-text"><div class="unit-name">${escapeHtml(unit.name)}</div>
            ${sub ? `<div class="unit-sub">${escapeHtml(sub)}</div>` : ""}</div>
        </div>`;
      }).join("")}`;
  }

  _headHtml(unit) {
    const sub = [unit.area, unit.serial].filter(Boolean).join(" · ");
    const admin = this._hass.user?.is_admin !== false;
    const name = this._renaming === unit.key
      ? `<input class="rename" value="${escapeHtml(unit.name)}" aria-label="${escapeHtml(t("panel_name"))}"
          placeholder="${escapeHtml(t("panel_name"))}" maxlength="100">`
      : `<h1>${escapeHtml(unit.name)}</h1>${admin ? `<button class="icon-button edit" data-rename
          aria-label="${escapeHtml(t("panel_rename"))}" title="${escapeHtml(t("panel_rename"))}"><ha-icon icon="mdi:pencil"></ha-icon></button>` : ""}`;
    return `<div class="head"><div class="titles"><div class="name-row">${name}</div>
      ${sub ? `<div class="sub">${escapeHtml(sub)}</div>` : ""}</div>${this._links(unit)}</div>`;
  }

  /** Names the unit, and with it each connection's device; an empty name brings back its transport's. */
  async _saveName(unit, value) {
    // Enter, then the focus leaving the field: saved once.
    if (!unit || this._renaming !== unit.key) return;
    this._renaming = null;
    if (this._parts) this._parts.head = null;
    const name = value.trim();
    if (name !== unit.name) {
      try {
        await this._hass.callWS({ type: "unfr0zen/rename", entry_id: unit.entry_id, name });
      } catch (err) {
        this._error = err?.message ?? String(err);
      }
      await this._load();
    }
    this._render();
  }

  _tabsHtml(unit, tabs) {
    return `<div class="tabs" role="tablist">${tabs.map((tab) => `<button class="tab" role="tab" data-tab="${tab.id}"
      aria-selected="${tab.id === this._tab}">${escapeHtml(tab.label())}</button>`).join("")}</div>`;
  }

  _factsHtml(unit) {
    const used = best(this._hass, unit);
    const update = entityOf(this._hass, unit, "update");
    const updating = update && this._hass.states[update]?.state === "on";
    const fact = (term, value) => (value ? `<dt>${escapeHtml(term)}</dt><dd>${value}</dd>` : "");
    const routes = unit.connections.map((connection) => {
      const protocol = PROTOCOLS[connection.protocol];
      const live = up(this._hass, connection);
      const state = connection === used ? t("panel_in_use") : live ? t("panel_available") : t("unavailable");
      return `<button class="route ${connection === used ? "used" : live ? "" : "down"}" data-device="${escapeHtml(connection.device_id ?? "")}"
        title="${escapeHtml(t("panel_open_device", { protocol: protocol.name }))}">
        <ha-icon icon="${protocol.icon}"></ha-icon><span class="what">${protocol.name}</span>
        <span class="state">${escapeHtml(state)}</span><ha-icon icon="mdi:chevron-right"></ha-icon></button>`;
    }).join("");
    return `<ha-card class="facts"><h2>${escapeHtml(t("panel_about"))}</h2><dl>
      ${fact(t("panel_area"), escapeHtml(unit.area ?? ""))}
      ${fact(t("panel_serial"), escapeHtml(unit.serial ?? ""))}
      ${fact(t("panel_firmware"), unit.firmware ? `${escapeHtml(unit.firmware)}${updating
        ? `<button class="update" data-more="${escapeHtml(update)}">${escapeHtml(t("panel_update_available"))}</button>` : ""}` : "")}
      </dl><div class="routes"><h3>${escapeHtml(t("panel_connections"))}</h3>${routes}</div></ha-card>`;
  }

  /** A card, made once per unit, tab and entity, and kept while shown. */
  async _card(key, make) {
    if (!this._cards.has(key)) this._cards.set(key, make());
    const card = await this._cards.get(key);
    if (card) card.hass = this._hass;
    return card;
  }

  _element(type, config) {
    const card = document.createElement(type);
    card.setConfig(config);
    return card;
  }

  async _builtIn(config) {
    const helpers = await window.loadCardHelpers?.();
    return helpers ? helpers.createCardElement(config) : null;
  }

  /** The tab's cards. */
  async _content(unit) {
    const pick = (key) => entityOf(this._hass, unit, key);
    const id = (...parts) => [unit.key, this._tab, ...parts].join("|");
    if (this._tab === "overview") {
      const climate = pick("climate");
      const lock = pick("lock");
      return [
        climate && (await this._card(id("climate", climate), () => this._builtIn({ type: "thermostat", entity: climate }))),
        lock && (await this._card(id("lock", lock), () => this._element("unfr0zen-lock-card", { entity: lock }))),
      ].filter(Boolean);
    }
    const entity = pick(this._tab);
    if (!entity) return [];
    if (this._tab === "themes") {
      // The marketplace beside the list for an administrator, where the firmware installs themes.
      const split = this._hass.user?.is_admin !== false && !!this._hass.states[entity]?.attributes.theme_inventory;
      return [await this._card(id(entity, split), () => this._element("unfr0zen-themes-card",
        split ? { entity, layout: "split", name: t("themes_installed") } : { entity }))];
    }
    const type = this._tab === "heating" ? "unfr0zen-heating-card" : "unfr0zen-hot-water-card";
    return [await this._card(id(entity), () => this._element(type, { entity }))];
  }

  async _render() {
    if (cardsFailed) {
      // Without the cards' words: what failed, in plain text.
      this.shadowRoot.textContent = `unfr0zen: ${cardsFailed.message ?? cardsFailed}`;
      return;
    }
    if (!this._hass || !cards) return;
    const root = this.shadowRoot;
    const unit = this._units && this._unit;
    const tabs = unit ? this._tabs(unit) : [];
    if (unit && !tabs.some((tab) => tab.id === this._tab)) this._tab = "overview";
    const narrow = !!this._narrow;
    const back = narrow && unit;
    const toolbar = `<div class="toolbar">
      ${back ? `<button class="icon-button" data-back aria-label="${escapeHtml(t("back"))}"><ha-icon icon="mdi:arrow-left"></ha-icon></button>`
        : narrow ? `<button class="icon-button" data-menu aria-label="${escapeHtml(t("panel_menu"))}"><ha-icon icon="mdi:menu"></ha-icon></button>` : ""}
      <span class="title">${escapeHtml(back ? unit.name : "unfr0zen")}</span></div>`;
    const list = this._units?.length ? this._listHtml() : "";
    const head = unit ? this._headHtml(unit) : "";
    const tabBar = unit ? this._tabsHtml(unit, tabs) : "";
    let body;
    if (this._error && !this._units) body = `<div class="empty error">${escapeHtml(t("panel_load_failed", { error: this._error }))}</div>`;
    else if (!this._units) body = "";
    else if (!this._units.length) body = `<div class="empty">${escapeHtml(t("panel_empty"))}</div>`;
    else body = `<div class="body"><aside>${list}</aside>
      <main>${unit ? `${head}${tabBar}
        <div class="content${this._tab === "themes" ? " fill" : ""}"></div>` : ""}</main></div>`;
    // The page is written again only when its layout changes: another unit,
    // tab or width. Otherwise only the parts that changed are, so the cards
    // shown keep their scroll, focus and dialogs; a name being typed stays
    // until it is saved.
    const layout = JSON.stringify([narrow, !!(unit && this._picked), unit?.key ?? null, this._tab,
      this._error && !this._units ? "error" : !this._units ? "loading" : this._units.length ? "units" : "empty"]);
    const renaming = !!(this._renaming && root.querySelector(".rename"));
    if (layout !== this._layout) {
      const scroll = root.querySelector("aside")?.scrollTop ?? 0;
      root.innerHTML = `<style>${STYLES}</style><div class="page${narrow ? " narrow" : ""}${unit && this._picked ? " picked" : ""}">${toolbar}${body}</div>`;
      this._layout = layout;
      this._parts = { toolbar, list, head, tabBar };
      this._factsShown = null;
      const aside = root.querySelector("aside");
      if (aside) aside.scrollTop = scroll;
    } else {
      const parts = this._parts;
      if (toolbar !== parts.toolbar) {
        root.querySelector(".toolbar").outerHTML = toolbar;
        parts.toolbar = toolbar;
      }
      const aside = root.querySelector("aside");
      if (aside && list !== parts.list) {
        aside.innerHTML = list;
        parts.list = list;
      }
      if (head && head !== parts.head && !renaming) {
        root.querySelector(".head").outerHTML = head;
        parts.head = head;
      }
      if (tabBar && tabBar !== parts.tabBar) {
        root.querySelector(".tabs").outerHTML = tabBar;
        parts.tabBar = tabBar;
      }
    }
    const content = root.querySelector(".content");
    if (!content || !unit) return;
    const shown = await this._content(unit);
    // A newer render may have replaced the page while the cards were made.
    if (root.querySelector(".content") !== content) return;
    let slot = content.firstElementChild;
    if (!slot) {
      slot = document.createElement("div");
      slot.className = { overview: "grid", themes: "fill" }[this._tab] ?? "single";
      content.append(slot);
    }
    if (this._tab === "overview") {
      const facts = this._factsHtml(unit);
      if (facts !== this._factsShown) {
        this._factsShown = facts;
        slot.querySelector(".facts")?.remove();
        slot.insertAdjacentHTML("afterbegin", facts);
      }
    }
    const placed = [...slot.children].filter((child) => !child.classList.contains("facts"));
    if (placed.length !== shown.length || shown.some((card, i) => placed[i] !== card)) {
      for (const child of placed) child.remove();
      slot.append(...shown);
    }
  }

  _click(event) {
    const path = event.composedPath();
    const button = path.find((node) => node instanceof HTMLElement && node.matches?.("button, .unit"));
    if (!button) return;
    if (button.dataset.device !== undefined) {
      event.stopPropagation();
      if (button.dataset.device) navigate(`/config/devices/device/${button.dataset.device}`);
      return;
    }
    if (button.dataset.more) {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: button.dataset.more } }));
      return;
    }
    if (button.dataset.menu !== undefined) {
      this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
      return;
    }
    if (button.dataset.rename !== undefined) {
      this._renaming = this._unit?.key;
      this._render().then(() => {
        const input = this.shadowRoot.querySelector(".rename");
        input?.focus();
        input?.select();
      });
      return;
    }
    if (button.dataset.back !== undefined) {
      this._picked = null;
    } else if (button.dataset.unit) {
      if (this._picked !== button.dataset.unit) this._tab = "overview";
      this._picked = button.dataset.unit;
    } else if (button.dataset.tab) {
      this._tab = button.dataset.tab;
    } else return;
    this._remember();
    this._render();
  }
}

customElements.get("unfr0zen-panel") || customElements.define("unfr0zen-panel", Unfr0zenPanel);
