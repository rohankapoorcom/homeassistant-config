// Battery Manager Card & Header Badge for Home Assistant (HA-Battery-Notes)

const CARD_VERSION = "2.1.0";
const BADGE_THROTTLE_MS = 1200;
const TELEMETRY_REFRESH_MS = 60000;
const CUSTOM_LOCALE_ERROR_TTL_MS = 30000;
const VALID_THEME_PRESETS = ["auto", "light", "pearl", "dark", "milky_way", "matte"];
const LEGACY_THEME_MAP = {
  prism_auto: "auto",
  pearl_quartz: "light",
  iridescent_pearl: "pearl",
  obsidian_pulse: "dark",
  titanium_silk: "matte"
};
const LIGHT_THEME_PRESETS = new Set(["light", "pearl"]);
const DARK_THEME_PRESETS = new Set(["dark", "milky_way"]);
const TODO_FEATURE_CREATE_ITEM = 1;
const TODO_FEATURE_SET_DESCRIPTION = 64;

function normalizeThemePreset(raw) {
  const key = String(raw || "").trim();
  const mapped = LEGACY_THEME_MAP[key] || key;
  return VALID_THEME_PRESETS.includes(mapped) ? mapped : "auto";
}

console.info(
  `%c BATTERY-MANAGER-CARD %c v${CARD_VERSION} `,
  "color:#fff;background:#0f172a;font-weight:700;padding:2px 6px;border-radius:4px 0 0 4px;",
  "color:#052e16;background:#34d399;font-weight:700;padding:2px 6px;border-radius:0 4px 4px 0;"
);

// @BM-I18N-START (auto-generated from locales/*.json via node scripts/sync-locales.mjs)
const I18N_KEYS = [
  "native_name",
  "card_name",
  "card_desc",
  "badge_name",
  "badge_desc",
  "title_default",
  "sub_all_ok",
  "sub_attention",
  "sub_next_eta",
  "sub_next_charge",
  "sub_urgent_replace",
  "sub_urgent_charge",
  "sub_avg",
  "tab_overview",
  "tab_attention",
  "tab_forecast",
  "tab_inventory",
  "hud_healthy",
  "hud_attention",
  "hud_next_replace",
  "hud_next_charge",
  "hud_none_soon",
  "hud_filter_active",
  "search_ph",
  "expand_all",
  "collapse_all",
  "fold_card",
  "grp_area",
  "grp_status",
  "grp_type",
  "grp_flat",
  "area_unassigned",
  "rechargeable_type",
  "unknown_type",
  "st_good",
  "st_warning",
  "st_warn_charge",
  "st_critical",
  "st_need_replace",
  "st_need_charge",
  "st_offline",
  "st_charging",
  "devices_cnt",
  "pcs",
  "days_short",
  "per_day",
  "eta_replace_now",
  "eta_charge_now",
  "eta_in_days",
  "eta_in_months",
  "eta_over_year",
  "eta_no_data",
  "eta_chem_hint",
  "eta_hist_hint",
  "hz_urgent",
  "hz_month",
  "hz_safe",
  "forecast_summary_30d",
  "forecast_all_calm",
  "no_forecast_items",
  "att_all_good",
  "att_banner_crit",
  "att_banner_offline",
  "att_banner_stale",
  "att_banner_charge",
  "att_banner_charging",
  "chg_badge",
  "inv_to_charge",
  "inv_to_buy_now",
  "inv_to_buy_30d",
  "inv_all_stocked",
  "inv_in_home",
  "inv_copy_btn",
  "inv_copied_btn",
  "inv_copied",
  "inv_copy_manual",
  "inv_todo_btn",
  "inv_todo_done_btn",
  "inv_todo_added",
  "inv_todo_exists",
  "inv_todo_err",
  "inv_filter_tip",
  "drw_type",
  "drw_area",
  "drw_replaced",
  "drw_charged",
  "drw_reported",
  "drw_drain",
  "drw_eta",
  "drw_note",
  "drw_history",
  "drw_mark_replaced",
  "drw_mark_charged",
  "drw_confirm",
  "toast_replaced",
  "toast_charged",
  "toast_replace_err",
  "never_replaced",
  "stale_ago",
  "sleep_cached",
  "ed_title",
  "ed_theme",
  "ed_theme_auto",
  "ed_theme_light",
  "ed_theme_pearl",
  "ed_theme_dark",
  "ed_theme_milky_way",
  "ed_theme_matte",
  "ed_display_mode",
  "ed_mode_middle",
  "ed_mode_compact",
  "ed_mode_smart",
  "ed_mode_expanded",
  "ed_lists_collapsed",
  "ed_group_by",
  "ed_default_tab",
  "ed_threshold",
  "ed_charge_threshold",
  "ed_warning_threshold",
  "ed_offline_grace_hours",
  "ed_stale_days",
  "ed_chem_estimate",
  "ed_ambient_pulse",
  "ed_hide_good",
  "ed_todo_entity",
  "ed_lang",
  "ed_lang_auto",
  "ed_custom_locale_url",
  "ed_badge_mode",
  "ed_badge_smart",
  "ed_badge_problems",
  "ed_badge_forecast"
];

const I18N_PACKS = {
  ru: ["Русский","Менеджер батарей","Компактный контроль батарей со свёрнутыми списками, прогнозом замены ETA и живыми SVG-ячейками","Батареи: Мини-бейдж","Компактная капсула состояния батарей и ближайшего прогноза в шапку дашборда","Контроль батарей","Все {0} в норме","Внимание: {0}","Замена {0}","К зарядке {0}","Срочно заменить","⚡ Срочно зарядить","Ø {0}%","Обзор","Внимание","Прогноз","Склад","В норме","Внимание","Замена","К зарядке","> 30 дн.","Фильтр: {0} (сбросить)","Поиск: устройство, комната, тип...","Развернуть все списки","Свернуть все списки","Свернуть / развернуть карточку","Комнаты","Статус","Типы","Список","Без комнаты","Аккумулятор","Тип не указан","В норме","Скоро замена","Скоро на зарядку","Критично","Требуют замены","Требуют зарядки","Нет связи / завис","Заряжается","{0} устр.","шт.","дн.","%/дн.","Заменить","⚡ Зарядить","~{0} дн.","~{0} мес.","> 1 года","Сбор истории","≈ оценка по типу","по истории замен","Срочно · до 7 дней","Планово · 8–30 дней","Запас хода · более 30 дней","Прогноз закупки на 30 дн.","В ближайшие 30 дней замен не прогнозируется","Недостаточно данных для расчёта прогноза","Все элементы питания работают штатно","На замену: {0}","Нет связи: {0}","Зависли: {0}","На зарядку: {0}","⚡ Заряжается: {0}","⚡ Зарядка","Зарядить сейчас (<{0}%)","Купить срочно (<{0}%)","Понадобятся за 30 дней (прогноз)","Срочных закупок и зарядки не требуется","Используемые элементы","Скопировать список","Скопировано!","Список покупок скопирован в буфер","Выделите и скопируйте список:","В список покупок","В списке!","✓ Добавлено в список покупок: {0}","Все позиции уже есть в списке покупок","Не удалось добавить в список покупок HA","Нажмите на плитку типа, чтобы показать устройства","Форм-фактор","Пространство","Последняя замена","Последняя зарядка","Отчёт датчика","Темп разряда","Прогноз ресурса","Заметка","График HA","Обновить дату замены","Отметить зарядку","Подтвердить ✓","✓ Дата замены обновлена: {0}","✓ Дата зарядки обновлена: {0}","Не удалось вызвать сервис Battery Notes","Не указана","{0} дн. назад","💤 в сне","Свой заголовок карточки (необязательно)","Тема оформления","Авто (по теме Home Assistant)","Светлая","Белый перламутр","Тёмное стекло","Млечный Путь","Матовая (без размытия)","Вид карточки при открытии","Стандартный (сводка + свёрнутые списки)","Компактная строка","Авто (строка в норме, сводка при проблемах)","Развёрнутый список","Сворачивать группы по умолчанию","Группировка устройств","Стартовая вкладка","Порог замены батареек (%)","Порог зарядки аккумуляторов (%)","Порог предупреждения «Скоро» (%)","Игнорировать кратковременный сон / оффлайн (часов, 0 = сразу во Внимание)","Дней без отчёта до статуса «Завис» (0 = выкл)","Оценочный прогноз по химии, если нет даты замены","Фоновая подсветка карточки","Скрывать карточку, если все устройства в норме","Список покупок Home Assistant (todo.*, необязательно)","Язык интерфейса карточки","Авто (язык Home Assistant)","Свой JSON-файл перевода (/local/..., необязательно)","Режим отображения мини-бейджа","Умный (средний заряд / проблемы)","Только проблемы (скрывать, если 0)","Ближайший прогноз замены"],
  en: ["English","Battery Manager","Compact battery monitor with collapsible lists, ETA replacement forecast & SVG cells","Batteries: Header Badge","Compact battery health & upcoming replacement pill badge for dashboard headers","Battery Monitor","All {0} healthy","Attention: {0}","Next {0}","Charge {0}","Replace now","⚡ Recharge now","Ø {0}%","Overview","Attention","Forecast","Inventory","Healthy","Attention","Next ETA","Next charge","> 30 d.","Filter: {0} (clear)","Search device, room or cell type...","Expand all groups","Collapse all groups","Fold / unfold card","Rooms","Status","Types","Flat list","Unassigned","Rechargeable","Unspecified","Healthy","Replace soon","Charge soon","Critical","Need replacement","Need charging","Offline / Stale","Charging","{0} dev.","pcs","d.","%/d","Replace","⚡ Recharge","~{0} d.","~{0} mo.","> 1 yr","Learning","≈ chemistry est.","from history","Urgent · within 7 days","Upcoming · 8–30 days","Long runway · over 30 days","30-Day Shopping Forecast","No battery replacements predicted in the next 30 days","Not enough telemetry to estimate battery runway","All battery-powered devices are healthy","Replace: {0}","Offline: {0}","Stale: {0}","Charge: {0}","⚡ Charging: {0}","⚡ Charging","Recharge now (<{0}%)","Buy urgently (<{0}%)","Needed within 30 days (forecast)","No urgent charging or purchases needed","Batteries in use","Copy shopping list","Copied!","Shopping list copied to clipboard","Select and copy the list:","Add to shopping list","Added!","✓ Added to shopping list: {0}","All items are already on the shopping list","Failed to add items to HA shopping list","Tap any cell tile to inspect matching devices","Cell format","Area","Last replaced","Last charged","Last report","Drain rate","Est. runway","Note","HA History","Mark replaced today","Mark charged today","Confirm ✓","✓ Replacement date updated: {0}","✓ Charge date updated: {0}","Failed to call Battery Notes service","Not recorded","{0} d. ago","💤 sleeping","Custom card title (optional)","Card theme","Auto (follow Home Assistant)","Light","White Pearl","Dark Glass","Milky Way","Matte (no blur)","Default view mode","Standard (summary + collapsed lists)","Compact single row","Smart (compact when OK, expand on alert)","Expanded list","Collapse groups by default","Group devices by","Default active tab","Disposable battery low threshold (%)","Rechargeable battery low threshold (%)","Replace-soon warning threshold (%)","Ignore brief sleep / offline before alert (hours, 0 = immediate)","Days without report before Stale (0 = off)","Use chemistry baseline estimate when history is missing","Subtle background glow","Hide card completely when all devices are healthy","Home Assistant shopping list (todo.*, optional)","Card interface language","Auto (Home Assistant language)","Custom translation JSON path (/local/..., optional)","Header badge display mode","Smart (average % or alerts)","Alerts only (auto-hide when 0)","Nearest replacement ETA"],
  de: ["Deutsch","Batterie-Manager","Kompakter Batterie-Monitor mit eingeklappten Listen, ETA-Wechselprognose & animierten SVG-Zellen","Batterien: Header-Badge","Kompakte Batteriezustands- und Prognose-Pille für Dashboard-Kopfzeilen","Batterie-Monitor","Alle {0} intakt","Achtung: {0}","Wechsel {0}","Laden {0}","Sofort wechseln","⚡ Jetzt laden","Ø {0}%","Übersicht","Achtung","Prognose","Bestand","Intakt","Achtung","Wechsel","Aufladen","> 30 T.","Filter: {0} (löschen)","Gerät, Raum oder Zelltyp suchen...","Alle Gruppen ausklappen","Alle Gruppen einklappen","Karte ein- / ausklappen","Räume","Status","Typen","Liste","Ohne Raum","Akku","Typ unbekannt","In Ordnung","Bald wechseln","Bald laden","Kritisch","Wechsel nötig","Aufladen nötig","Offline / Inaktiv","Wird geladen","{0} Ger.","Stk.","T.","%/T","Wechseln","⚡ Laden","~{0} T.","~{0} Mon.","> 1 J.","Lernphase","≈ Chemie-Schätz.","aus Historie","Dringend · bis 7 Tage","Geplant · 8–30 Tage","Reserve · über 30 Tage","30-Tage-Einkaufsprognose","Keine Batteriewechsel in den nächsten 30 Tagen prognostiziert","Nicht genügend Daten für eine Laufzeitprognose","Alle batteriebetriebenen Geräte arbeiten normal","Wechseln: {0}","Offline: {0}","Inaktiv: {0}","Laden: {0}","⚡ Lädt: {0}","⚡ Lädt","Jetzt laden (<{0}%)","Dringend kaufen (<{0}%)","Bedarf in 30 Tagen (Prognose)","Kein dringendes Laden oder Kaufen erforderlich","Aktiver Batteriebestand im Haus","Liste kopieren","Kopiert!","Einkaufsliste in die Zwischenablage kopiert","Liste markieren und kopieren:","Zur Einkaufsliste","Hinzugefügt!","✓ Zur Einkaufsliste hinzugefügt: {0}","Alle Positionen stehen bereits auf der Einkaufsliste","Konnte nicht zur HA-Einkaufsliste hinzugefügt werden","Tippen Sie auf einen Typ, um Geräte anzuzeigen","Zellformat","Bereich","Letzter Wechsel","Zuletzt geladen","Letzte Meldung","Verbrauch","Restlaufzeit","Notiz","HA-Verlauf","Wechsel heute speichern","Ladung heute speichern","Bestätigen ✓","✓ Wechseldatum aktualisiert: {0}","✓ Ladedatum aktualisiert: {0}","Battery-Notes-Dienst konnte nicht aufgerufen werden","Nicht erfasst","vor {0} T.","💤 Ruhemodus","Eigener Kartentitel (optional)","Kartendesign","Automatisch (wie Home Assistant)","Hell","Weißes Perlmutt","Dunkles Glas","Milchstraße","Matt (ohne Unschärfe)","Ansicht beim Öffnen","Standard (Übersicht + eingeklappte Listen)","Kompaktzeile","Smart (Zeile bei OK, Übersicht bei Warnung)","Ausgeklappte Liste","Gruppen standardmäßig einklappen","Geräte gruppieren nach","Standard-Tab","Schwellenwert Batterien (%)","Schwellenwert Akkus (%)","Vorwarnung „Bald wechseln“ (%)","Kurzen Ruhemodus / Offline ignorieren (Stunden, 0 = sofort Warnung)","Tage ohne Meldung bis Inaktiv (0 = aus)","Chemie-Schätzung nutzen, wenn Wechseldatum fehlt","Dezentes Hintergrundleuchten","Karte ausblenden, wenn alle Geräte intakt sind","Home-Assistant-Einkaufsliste (todo.*, optional)","Sprache der Karte","Automatisch (Home-Assistant-Sprache)","Eigene Übersetzungs-JSON (/local/..., optional)","Anzeigemodus Header-Badge","Smart (Durchschnitt % oder Warnungen)","Nur Warnungen (ausblenden bei 0)","Nächste Wechselprognose"],
  es: ["Español","Gestor de Baterías","Control compacto de baterías con listas plegadas, pronóstico ETA y celdas SVG animadas","Baterías: Insignia","Píldora compacta del estado y pronóstico de baterías para el encabezado","Control de Baterías","Los {0} en orden","Atención: {0}","Cambio {0}","Carga {0}","Cambiar ya","⚡ Cargar ya","Ø {0}%","Resumen","Atención","Pronóstico","Inventario","En orden","Atención","Cambio","Recarga","> 30 d.","Filtro: {0} (limpiar)","Buscar dispositivo, área o tipo...","Expandir todos los grupos","Plegar todos los grupos","Plegar / desplegar tarjeta","Áreas","Estado","Tipos","Lista","Sin área","Recargable","Sin especificar","En orden","Cambiar pronto","Cargar pronto","Crítico","Requieren cambio","Requieren carga","Sin conexión","Cargando","{0} disp.","uds.","d.","%/d","Cambiar","⚡ Cargar","~{0} d.","~{0} mes.","> 1 año","Aprendiendo","≈ est. química","por historial","Urgente · hasta 7 días","Próximo · 8–30 días","Reserva · más de 30 días","Pronóstico de compra (30 días)","No se prevén reemplazos en los próximos 30 días","Datos insuficientes para calcular pronóstico","Todos los dispositivos funcionan correctamente","Cambiar: {0}","Offline: {0}","Inactivos: {0}","Cargar: {0}","⚡ Cargando: {0}","⚡ Carga","Cargar ahora (<{0}%)","Comprar urgente (<{0}%)","Necesarias en 30 días (pronóstico)","No se requiere carga ni compra urgente","Parque de baterías en casa","Copiar lista","¡Copiado!","Lista de compra copiada al portapapeles","Seleccione y copie la lista:","Añadir a la lista","¡Añadido!","✓ Añadido a la lista de compras: {0}","Todos los artículos ya están en la lista de compras","Error al añadir a la lista de compras de HA","Toca un tipo para ver sus dispositivos","Formato","Área","Último cambio","Última carga","Último reporte","Descarga","Autonomía est.","Nota","Historial HA","Marcar cambio hoy","Marcar carga hoy","Confirmar ✓","✓ Fecha de cambio actualizada: {0}","✓ Fecha de carga actualizada: {0}","Error al llamar al servicio Battery Notes","Sin registro","hace {0} d.","💤 en reposo","Título personalizado (opcional)","Tema de la tarjeta","Automático (según Home Assistant)","Claro","Nácar blanco","Cristal oscuro","Vía Láctea","Mate (sin desenfoque)","Vista inicial","Estándar (resumen + listas plegadas)","Fila compacta","Inteligente (fila si OK, resumen en alerta)","Lista desplegada","Plegar grupos por defecto","Agrupar dispositivos por","Pestaña inicial","Umbral pilas desechables (%)","Umbral baterías recargables (%)","Umbral de aviso previo (%)","Ignorar reposo / desconexión breve (horas, 0 = alerta inmediata)","Días sin reporte para inactivo (0 = off)","Usar estimación química si falta fecha de cambio","Resplandor suave de fondo","Ocultar tarjeta si todo está bien","Lista de compras de Home Assistant (todo.*, opcional)","Idioma de la tarjeta","Automático (idioma de Home Assistant)","Archivo JSON de traducción propio (/local/..., opcional)","Modo de insignia superior","Inteligente (promedio % o alertas)","Solo alertas (ocultar si 0)","Próximo reemplazo ETA"],
  fr: ["Français","Gestionnaire de Batteries","Suivi compact des batteries avec listes pliées, prévision ETA et cellules SVG animées","Batteries : Badge","Pilule compacte d'état et de prévision des batteries pour l'en-tête","Suivi des Batteries","Les {0} sont OK","Attention : {0}","Rempl. {0}","Charge {0}","Remplacer","⚡ Recharger","Ø {0}%","Aperçu","Attention","Prévision","Inventaire","En ordre","Attention","Rempl.","Recharge","> 30 j.","Filtre : {0} (effacer)","Rechercher appareil, pièce ou type...","Déplier tous les groupes","Replier tous les groupes","Plier / déplier la carte","Pièces","Statut","Types","Liste","Sans pièce","Batterie rech.","Non spécifié","En ordre","Bientôt à changer","Bientôt à charger","Critique","À remplacer","À recharger","Hors ligne / Figé","En charge","{0} app.","pcs","j.","%/j","Remplacer","⚡ Charger","~{0} j.","~{0} m.","> 1 an","Apprentissage","≈ est. chimie","via historique","Urgent · sous 7 jours","Prévu · 8–30 jours","Autonomie · plus de 30 jours","Prévision d'achat sur 30 j.","Aucun remplacement prévu dans les 30 prochains jours","Données insuffisantes pour estimer l'autonomie","Tous les appareils fonctionnent normalement","À remplacer : {0}","Hors ligne : {0}","Figés : {0}","À charger : {0}","⚡ En charge : {0}","⚡ Charge","Recharger (<{0}%)","Acheter d'urgence (<{0}%)","À prévoir sous 30 jours","Aucun rechargement ni achat urgent requis","Parc de piles de la maison","Copier la liste","Copié !","Liste d'achats copiée dans le presse-papiers","Sélectionnez et copiez la liste :","Ajouter à la liste","Ajouté !","✓ Ajouté à la liste d'achats : {0}","Tous les articles figurent déjà dans la liste d'achats","Impossible d'ajouter à la liste d'achats HA","Touchez un type pour afficher les appareils","Format","Pièce","Dernier changement","Dernière charge","Dernier rapport","Décharge","Autonomie est.","Note","Historique HA","Marquer remplacée","Marquer chargée","Confirmer ✓","✓ Date de remplacement mise à jour : {0}","✓ Date de charge mise à jour : {0}","Impossible d'appeler le service Battery Notes","Non renseignée","il y a {0} j.","💤 en veille","Titre personnalisé (optionnel)","Thème de la carte","Auto (selon Home Assistant)","Clair","Nacre blanche","Verre sombre","Voie Lactée","Mat (sans flou)","Affichage à l'ouverture","Standard (résumé + listes repliées)","Ligne compacte","Intelligent (ligne si OK, résumé sur alerte)","Liste dépliée","Replier les groupes par défaut","Grouper les appareils par","Onglet par défaut","Seuil piles jetables (%)","Seuil batteries rechargeables (%)","Seuil d'alerte préventive (%)","Ignorer la veille / hors-ligne bref (heures, 0 = alerte immédiate)","Jours sans rapport avant inactivité (0 = off)","Utiliser l'estimation chimique sans historique","Éclairage d'ambiance discret","Masquer la carte si tout est en ordre","Liste d'achats Home Assistant (todo.*, optionnel)","Langue de l'interface","Auto (langue de Home Assistant)","Fichier JSON de traduction perso (/local/..., optionnel)","Mode du badge d'en-tête","Intelligent (moyenne % ou alertes)","Alertes seules (masquer si 0)","Prochain remplacement ETA"]
};

const I18N = Object.fromEntries(
  Object.entries(I18N_PACKS).map(([lang, vals]) => {
    if (vals.length !== I18N_KEYS.length) {
      console.error(`[Battery Manager Card] Locale pack "${lang}" length mismatch (${vals.length} vs ${I18N_KEYS.length})`);
    }
    return [
      lang,
      Object.fromEntries(I18N_KEYS.map((k, idx) => [k, vals[idx] || I18N_PACKS.en?.[idx] || ""]))
    ];
  })
);
// @BM-I18N-END

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeLangCode(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");
}

const CUSTOM_LOCALE_CACHE = new Map();
const CUSTOM_DICTS = new Map();
const CUSTOM_DATE_LOCALE = new Map();
const CUSTOM_LOCALE_SUBSCRIBERS = new Set();

function normalizeCustomLocaleUrl(rawUrl) {
  const raw = String(rawUrl || "").trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.includes("..") || raw.includes("\\")) {
    console.warn(`[Battery Manager Card] Blocked unsafe custom_locale_url "${raw}". Use /local/<lang>.json.`);
    return "";
  }
  let normalized = raw;
  if (/^local\//i.test(normalized)) {
    normalized = `/${normalized}`;
  } else if (!normalized.startsWith("/")) {
    normalized = `/local/${normalized}`;
  }
  if (!/^\/(local|hacsfiles)\/[a-zA-Z0-9._/-]+\.json(\?[a-zA-Z0-9._=&-]+)?$/.test(normalized)) {
    console.warn(`[Battery Manager Card] Invalid custom_locale_url "${raw}". Expected /local/<file>.json.`);
    return "";
  }
  return normalized;
}

function inferBcp47FromLocaleUrl(url) {
  const fileBase = url
    .split("?")[0]
    .split("/")
    .pop()
    .replace(/\.json$/i, "")
    .toLowerCase()
    .replace(/_/g, "-");
  if (/^[a-z]{2}(-[a-z0-9]{2,8})?$/.test(fileBase)) return fileBase;
  const suffix = fileBase.match(/(?:^|[-])([a-z]{2})$/);
  return suffix ? suffix[1] : "";
}

function ensureCustomLocaleLoaded(rawUrl) {
  const url = normalizeCustomLocaleUrl(rawUrl);
  if (!url) return "";
  const langKey = `custom:${url}`;
  const state = CUSTOM_LOCALE_CACHE.get(url);
  if (state === "ready" && CUSTOM_DICTS.has(langKey)) return langKey;
  if (state === "loading") return "";
  if (typeof state === "number" && Date.now() - state < CUSTOM_LOCALE_ERROR_TTL_MS) return "";
  if (typeof fetch !== "function") return "";

  CUSTOM_LOCALE_CACHE.set(url, "loading");
  const inferredBcp = inferBcp47FromLocaleUrl(url);
  if (inferredBcp) CUSTOM_DATE_LOCALE.set(langKey, inferredBcp);

  fetch(url, { cache: "no-cache", credentials: "same-origin" })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((json) => {
      if (!json || typeof json !== "object" || Array.isArray(json)) {
        throw new Error("JSON root must be an object");
      }
      const merged = { ...I18N.en };
      let count = 0;
      for (const k of I18N_KEYS) {
        if (typeof json[k] === "string" && json[k].trim().length > 0) {
          merged[k] = json[k];
          count++;
        }
      }
      if (count === 0) throw new Error("No known translation keys found");
      CUSTOM_DICTS.set(langKey, merged);
      CUSTOM_LOCALE_CACHE.set(url, "ready");
      for (const sub of CUSTOM_LOCALE_SUBSCRIBERS) {
        sub._onCustomLocaleReady?.(url);
      }
    })
    .catch((err) => {
      CUSTOM_LOCALE_CACHE.set(url, Date.now());
      console.warn(`[Battery Manager Card] Failed to load custom locale "${url}":`, err?.message || err);
    });

  return "";
}

function resolveLang(hass, cfgLang, cfgCustomUrl = "") {
  if (cfgCustomUrl) {
    const customKey = ensureCustomLocaleLoaded(cfgCustomUrl);
    if (customKey) return customKey;
  }
  if (cfgLang && cfgLang !== "auto") {
    const normCfg = normalizeLangCode(cfgLang);
    if (I18N[normCfg]) return normCfg;
    const baseCfg = normCfg.split("-")[0];
    if (I18N[baseCfg]) return baseCfg;
  }
  const haEl = typeof document !== "undefined" ? document.querySelector("home-assistant") : null;
  const raw = normalizeLangCode(
    hass?.language ||
      hass?.locale?.language ||
      haEl?.hass?.language ||
      (typeof navigator !== "undefined" ? navigator.language : "en") ||
      "en"
  );
  if (I18N[raw]) return raw;
  const short = raw.split("-")[0];
  return I18N[short] ? short : "en";
}

function tr(lang, key, ...args) {
  const dict = CUSTOM_DICTS.get(lang) || I18N[lang] || I18N.en;
  const str = dict?.[key] ?? I18N.en[key] ?? key;
  return args.reduce((acc, v, idx) => acc.replace(`{${idx}}`, String(v ?? "")), str);
}

function openMoreInfo(node, entityId) {
  if (!node || !entityId) return;
  node.dispatchEvent(
    new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true
    })
  );
}

function parseSolidColorLuminance(rawColor) {
  const s = String(rawColor || "").trim();
  if (!s || s === "transparent" || s === "none" || s === "initial" || s === "inherit") return null;

  const rgbMatch = s.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*(?:,|\s)\s*(\d+(?:\.\d+)?)\s*(?:,|\s)\s*(\d+(?:\.\d+)?)(?:\s*(?:,|\/)\s*(\d*\.?\d+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    let alpha = 1;
    if (rgbMatch[4] !== undefined && rgbMatch[4] !== "") {
      alpha = rgbMatch[4].endsWith("%") ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
    }
    if (isNaN(alpha) || alpha < 0.5) return null;
    return 0.299 * Number(rgbMatch[1]) + 0.587 * Number(rgbMatch[2]) + 0.114 * Number(rgbMatch[3]);
  }

  if (s.startsWith("#") && [4, 5, 7, 9].includes(s.length)) {
    const hex =
      s.length === 4 || s.length === 5
        ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}${s.length === 5 ? `${s[4]}${s[4]}` : ""}`
        : s;
    if (hex.length === 9) {
      const alpha = parseInt(hex.slice(7, 9), 16) / 255;
      if (isNaN(alpha) || alpha < 0.5) return null;
    }
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  return null;
}

function detectIsDarkMode(hass, hostEl) {
  if (hostEl && hostEl.isConnected !== false && typeof getComputedStyle === "function") {
    const styleTarget = hostEl._els?.card || hostEl.shadowRoot?.querySelector?.("ha-card") || hostEl;
    const cs = getComputedStyle(styleTarget);
    const bg =
      cs.getPropertyValue("--ha-card-background").trim() ||
      cs.getPropertyValue("--card-background-color").trim();
    const lum = parseSolidColorLuminance(bg);
    if (lum !== null) return lum < 140;
  }
  if (hass?.themes && typeof hass.themes.darkMode === "boolean") {
    return hass.themes.darkMode;
  }
  const haEl = typeof document !== "undefined" ? document.querySelector("home-assistant") : null;
  if (haEl?.hass?.themes && typeof haEl.hass.themes.darkMode === "boolean") {
    return haEl.hass.themes.darkMode;
  }
  return typeof matchMedia === "function"
    ? matchMedia("(prefers-color-scheme: dark)").matches
    : true;
}

const CHEMISTRY_PROFILES = [
  { re: /cr2450|cr2477/i, shape: "coin", typicalDays: 540 },
  { re: /cr2032|cr2025|cr2016|cr1632|cr1620/i, shape: "coin", typicalDays: 365 },
  { re: /lr44|ag13|sr44|a76|pr44|675|312/i, shape: "coin", typicalDays: 210 },
  { re: /cr123|cr2|er14250|ls14250|14250/i, shape: "cylinder", typicalDays: 720 },
  { re: /9v|6lr61|6f22|pp3/i, shape: "pack9v", typicalDays: 365 },
  { re: /18650|21700|14500|16340|10440|li-?ion|li-?po|lipo|rechargeable|nimh/i, shape: "lithium", typicalDays: 95 },
  { re: /\baaa\b|lr03|hr03/i, shape: "cylinder", typicalDays: 300 },
  { re: /\baa\b|lr6|hr6|fr6/i, shape: "cylinder", typicalDays: 420 },
  { re: /\b(c|d)\b|lr14|lr20/i, shape: "cylinder", typicalDays: 500 }
];

const DISPOSABLE_CELL_RE =
  /\b(cr\d{3,4}[a-z]?|cr2|cr123a?|lr\d{1,3}|sr\d{1,3}|ag\d{1,2}|pr\d{1,3}|er\d{4,5}|ls\d{4,5}|fr6|fr03|6lr61|6f22|pp3|23a|27a|aaaa|a76|alkaline|щелочн)\b/i;

const RECHARGEABLE_CELL_RE =
  /rechargeable|built[ _-]?in|internal|integrated|non[ _-]?replaceable|pouch|polymer|li-?ion|li-?po|lipo|lifepo4|lfp|nimh|ni-mh|nicd|ni-cd|eneloop|\bhr03\b|\bhr6\b|\blir\d+|\bml\d+|18650|21700|14500|16340|10440|18350|26650|32650|\busb\b|type-?c|\bagm\b|\bsla\b|lead[ _-]?acid|аккум|акб|встроен|перезаряж|заряжаем|akku|recargable|batterie rech|oplaadbaar/i;

function isRechargeableBattery(origType, rawTypeAndQty, hasChargingSignal = false) {
  const combined = `${String(origType || "")} ${String(rawTypeAndQty || "")}`.trim();
  if (!combined) return Boolean(hasChargingSignal);
  if (RECHARGEABLE_CELL_RE.test(combined)) return true;
  if (hasChargingSignal && !DISPOSABLE_CELL_RE.test(combined)) return true;
  return false;
}

function detectCellProfile(batteryType, isRechargeable) {
  const raw = String(batteryType || "");
  for (const p of CHEMISTRY_PROFILES) {
    if (p.re.test(raw)) {
      return {
        shape: isRechargeable && p.shape === "cylinder" ? "lithium" : p.shape,
        typicalDays: isRechargeable ? Math.min(p.typicalDays, 110) : p.typicalDays
      };
    }
  }
  if (isRechargeable) {
    return { shape: "lithium", typicalDays: 90 };
  }
  return { shape: "cylinder", typicalDays: 330 };
}

function computeBatteryForecast(item, config, nowMs) {
  if (!item.isAvailable || isNaN(item.level) || item.isCharging) {
    return {
      hasForecast: false,
      source: "none",
      dailyDrain: 0,
      daysToThreshold: null,
      predictedDate: null,
      horizon: "none"
    };
  }
  const effThreshold = item.effectiveThreshold;
  const profile = detectCellProfile(item.origType ?? item.type, item.isRechargeable);
  const baselineDrain = 85 / Math.max(30, profile.typicalDays);

  let dailyDrain = 0;
  let source = "none";

  if (item.lastReplacedMs && nowMs > item.lastReplacedMs) {
    const daysElapsed = (nowMs - item.lastReplacedMs) / 86400000;
    if (daysElapsed >= 0.8 && item.level < 99.5) {
      dailyDrain = Math.min(45, Math.max(0.02, (100 - item.level) / daysElapsed));
      source = "history";
    } else if (!item.isRechargeable && daysElapsed >= 2 && config.enable_chemistry_estimate !== false) {
      dailyDrain = Math.min(baselineDrain, 100 / Math.max(profile.typicalDays, daysElapsed * 3));
      source = "chemistry";
    }
  }

  if (!dailyDrain && !item.isRechargeable && config.enable_chemistry_estimate !== false) {
    dailyDrain = baselineDrain;
    source = "chemistry";
  }

  if (item.level <= effThreshold || item.batteryLowAttr === true) {
    return {
      hasForecast: true,
      source: dailyDrain ? source : "threshold",
      dailyDrain,
      daysToThreshold: 0,
      predictedDate: new Date(nowMs),
      horizon: "now"
    };
  }

  if (!dailyDrain) {
    return {
      hasForecast: false,
      source: "none",
      dailyDrain: 0,
      daysToThreshold: null,
      predictedDate: null,
      horizon: "none"
    };
  }

  const daysToThreshold = Math.max(1, Math.round((item.level - effThreshold) / dailyDrain));
  const predictedDate = new Date(nowMs + daysToThreshold * 86400000);
  const horizon = daysToThreshold <= 7 ? "week" : daysToThreshold <= 30 ? "month" : "safe";

  return {
    hasForecast: true,
    source,
    dailyDrain,
    daysToThreshold,
    predictedDate,
    horizon
  };
}

function formatEtaBadge(lang, fc, isRechargeable = false) {
  if (!fc || !fc.hasForecast) return tr(lang, "eta_no_data");
  if (fc.daysToThreshold <= 0) return tr(lang, isRechargeable ? "eta_charge_now" : "eta_replace_now");
  if (fc.daysToThreshold > 365) return tr(lang, "eta_over_year");
  if (fc.daysToThreshold >= 60) return tr(lang, "eta_in_months", Math.round(fc.daysToThreshold / 30));
  return tr(lang, "eta_in_days", fc.daysToThreshold);
}

function parseDateFlexible(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") {
    const dt = new Date(raw);
    return isNaN(dt.getTime()) ? null : dt;
  }
  const str = String(raw).trim();
  if (!str) return null;
  const dateOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]) - 1;
    const d = Number(dateOnly[3]);
    const dt = new Date(y, m, d, 0, 0, 0, 0);
    return isNaN(dt.getTime()) || dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d
      ? null
      : dt;
  }
  const dt = new Date(str);
  return isNaN(dt.getTime()) ? null : dt;
}

async function copyTextToClipboard(text) {
  const payload = String(text ?? "");
  if (!payload) return false;

  if (typeof window !== "undefined" && window.isSecureContext && navigator?.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(payload);
      return true;
    } catch {
      // Clipboard API rejected; fall back to local HTTP copy helper below
    }
  }

  if (typeof document === "undefined" || !document.body) return false;
  const el = document.createElement("textarea");
  el.value = payload;
  el.readOnly = true;
  el.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;";
  document.body.appendChild(el);
  el.focus({ preventScroll: true });
  el.select();
  const ok = Boolean(document.execCommand?.("copy"));
  el.remove();
  return ok;
}

function resolveTodoTarget(hass, config) {
  if (!hass) return null;
  const hasTodoService = Boolean(hass.services?.todo?.add_item);
  const explicitEntity = typeof config?.todo_entity === "string" ? config.todo_entity.trim() : "";

  if (explicitEntity && explicitEntity.startsWith("todo.")) {
    const st = hass.states?.[explicitEntity] || null;
    if (st && st.state !== "unavailable") {
      return { domain: "todo", entityId: explicitEntity, stateObj: st };
    }
    if (!st && hasTodoService) {
      return { domain: "todo", entityId: explicitEntity, stateObj: null };
    }
  }

  if (hasTodoService && hass.states) {
    const candidates = [];
    for (const [eid, st] of Object.entries(hass.states)) {
      if (!eid.startsWith("todo.") || !st || st.state === "unavailable") continue;
      const reg = hass.entities?.[eid];
      if (reg?.disabled_by || reg?.hidden_by) continue;
      const supFeat = st.attributes?.supported_features;
      if (supFeat !== undefined && (Number(supFeat) & TODO_FEATURE_CREATE_ITEM) === 0) continue;
      candidates.push({ eid, st });
    }
    const directShop = candidates.find((c) => c.eid === "todo.shopping_list");
    if (directShop) {
      return { domain: "todo", entityId: directShop.eid, stateObj: directShop.st };
    }
    const namedShop = candidates.find((c) => {
      const todoLabel = formatStateDisplayName(hass, c.st) || String(c.st.attributes?.friendly_name || "");
      return /shopping|покуп|шопп|buy|einkauf|compra|achat|courses/i.test(`${c.eid} ${todoLabel}`);
    });
    if (namedShop) {
      return { domain: "todo", entityId: namedShop.eid, stateObj: namedShop.st };
    }
    if (candidates.length === 1) {
      return { domain: "todo", entityId: candidates[0].eid, stateObj: candidates[0].st };
    }
  }

  if (hass.services?.shopping_list?.add_item) {
    return { domain: "shopping_list", entityId: "", stateObj: null };
  }

  return null;
}

function formatShortDate(rawDate, lang, includeYear = false) {
  const dt = parseDateFlexible(rawDate);
  if (!dt) return "";
  const opts = includeYear
    ? { day: "numeric", month: "short", year: "numeric" }
    : { day: "numeric", month: "short" };
  const localeTag = CUSTOM_DATE_LOCALE.get(lang) || (String(lang || "").startsWith("custom:") ? "en" : lang);
  try {
    return dt.toLocaleDateString(localeTag, opts);
  } catch (_e) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

function cleanDeviceName(rawName, deviceNameAttr) {
  const cleaned = String(rawName || "")
    .replace(/\s*(Батарея\+|Battery\+|Batterie\+|Batterij\+|Batería\+|Batteria\+|Акумулятор\+)\s*$/i, "")
    .replace(/\s+(Батарея|Battery|Batterie|Batterij|Уровень заряда|Battery Level)\s*$/i, "")
    .trim();
  if (cleaned) return cleaned;
  if (deviceNameAttr && String(deviceNameAttr).trim()) {
    return String(deviceNameAttr).trim();
  }
  return "";
}

function formatStateDisplayName(hass, stateObj, nameConfig = undefined) {
  if (!stateObj || typeof hass?.formatEntityName !== "function") return "";
  try {
    const formatted =
      nameConfig === undefined
        ? hass.formatEntityName(stateObj)
        : hass.formatEntityName(stateObj, nameConfig);
    return typeof formatted === "string" ? formatted.trim() : "";
  } catch {
    return "";
  }
}

function resolveDeviceRegistryLabel(hass, deviceId) {
  if (!deviceId || !hass?.devices?.[deviceId]) return "";
  const dev = hass.devices[deviceId];
  const ownName = String(dev.name_by_user || dev.name || "").trim();
  const parentId = dev.parent_device_id || "";
  const parentDev = parentId ? hass.devices?.[parentId] : null;
  const parentName = parentDev ? String(parentDev.name_by_user || parentDev.name || "").trim() : "";
  if (!parentName) return ownName;
  if (!ownName) return parentName;
  if (ownName.toLowerCase().startsWith(parentName.toLowerCase())) return ownName;
  return `${parentName} ${ownName}`;
}

function resolveBatteryItemName(hass, stateObj, entReg, deviceId, attrs, sat) {
  const eid = stateObj?.entity_id || "";
  const devNameAttr = attrs?.device_name || sat?.device_name || "";
  const hasUserEntityOverride = Boolean(entReg?.name && String(entReg.name).trim());

  if (hasUserEntityOverride) {
    const composedCustom = formatStateDisplayName(hass, stateObj, [
      { type: "parent_device" },
      { type: "device" },
      { type: "entity" }
    ]);
    const cleanedCustom = cleanDeviceName(composedCustom, devNameAttr);
    if (cleanedCustom) return cleanedCustom;
  } else {
    const nativeDeviceLabel = formatStateDisplayName(hass, stateObj, [
      { type: "parent_device" },
      { type: "device" }
    ]);
    if (nativeDeviceLabel) return nativeDeviceLabel;

    const srcState = attrs?.source_entity_id ? hass?.states?.[attrs.source_entity_id] : null;
    if (srcState) {
      const srcDeviceLabel = formatStateDisplayName(hass, srcState, [
        { type: "parent_device" },
        { type: "device" }
      ]);
      if (srcDeviceLabel) return srcDeviceLabel;
      const srcEntityLabel = cleanDeviceName(formatStateDisplayName(hass, srcState), devNameAttr);
      if (srcEntityLabel) return srcEntityLabel;
    }

    const regDeviceLabel = resolveDeviceRegistryLabel(hass, deviceId);
    if (regDeviceLabel) return regDeviceLabel;

    if (devNameAttr && String(devNameAttr).trim()) {
      return String(devNameAttr).trim();
    }
  }

  const fallbackRaw = formatStateDisplayName(hass, stateObj) || attrs?.friendly_name || eid;
  return cleanDeviceName(fallbackRaw, devNameAttr) || eid;
}

function resolveAreaIdFromChain(hass, entReg, deviceId) {
  if (entReg?.area_id) return entReg.area_id;
  if (deviceId && hass?.devices?.[deviceId]) {
    const dev = hass.devices[deviceId];
    if (dev.area_id) return dev.area_id;
    if (dev.parent_device_id && hass.devices[dev.parent_device_id]?.area_id) {
      return hass.devices[dev.parent_device_id].area_id;
    }
  }
  return "";
}

function resolveEffectiveAreaName(hass, entReg, deviceId, attrs) {
  if (attrs?.area_name && String(attrs.area_name).trim()) {
    return String(attrs.area_name).trim();
  }
  if (!hass) return "";
  let areaId = resolveAreaIdFromChain(hass, entReg, deviceId);
  if (!areaId && attrs?.source_entity_id) {
    const srcEntReg = hass.entities?.[attrs.source_entity_id];
    const srcDevId =
      hass.states?.[attrs.source_entity_id]?.attributes?.device_id || srcEntReg?.device_id || "";
    areaId = resolveAreaIdFromChain(hass, srcEntReg, srcDevId);
  }
  return areaId && hass.areas?.[areaId]?.name ? String(hass.areas[areaId].name).trim() : "";
}

const SLEEP_CACHE_STORAGE_KEY = "bm_card_last_known_v2";
const LAST_KNOWN_CACHE = new Map();
let sleepCacheLoaded = false;

function loadSleepCache() {
  if (sleepCacheLoaded) return;
  sleepCacheLoaded = true;
  try {
    if (typeof localStorage === "undefined") return;
    const raw = localStorage.getItem(SLEEP_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      for (const [eid, entry] of Object.entries(parsed)) {
        if (Array.isArray(entry) && typeof entry[0] === "number" && !isNaN(entry[0])) {
          LAST_KNOWN_CACHE.set(eid, {
            level: entry[0],
            ts: Number(entry[1]) || 0,
            rep: typeof entry[2] === "string" ? entry[2] : "",
            chgUntil: Number(entry[3]) || 0
          });
        }
      }
    }
  } catch {
    return;
  }
}

function persistSleepCache(activeEntityIds) {
  try {
    if (typeof localStorage === "undefined") return;
    const out = {};
    for (const [eid, val] of LAST_KNOWN_CACHE.entries()) {
      if (activeEntityIds && !activeEntityIds.has(eid)) {
        LAST_KNOWN_CACHE.delete(eid);
        continue;
      }
      out[eid] = [val.level, val.ts, val.rep || "", val.chgUntil || 0];
    }
    localStorage.setItem(SLEEP_CACHE_STORAGE_KEY, JSON.stringify(out));
  } catch {
    return;
  }
}

function extractBnBaseSlug(entityId) {
  return String(entityId || "")
    .replace(/^(sensor|binary_sensor|button)\./, "")
    .replace(/_battery_(plus_low|plus|type|last_replaced|replaced)(_\d+)?$/, "$2");
}

function extractDeviceRootSlug(entityId) {
  return String(entityId || "")
    .replace(/^(sensor|binary_sensor|button)\./, "")
    .replace(
      /_(battery_plus_low|battery_plus|battery_type|battery_last_replaced|battery_replaced|battery_level|battery_state|battery_charging|charging_state|charge_state|charger_type|power_supply_status|is_charging|charging|zarjad_batarei|battery)(_\d+)?$/,
      ""
    );
}

function isChargingCandidateEntity(eid, attrs) {
  if (eid.startsWith("binary_sensor.")) {
    return attrs.device_class === "battery_charging" || /_(is_charging|battery_charging|charging)(_\d+)?$/.test(eid);
  }
  if (eid.startsWith("sensor.")) {
    return (
      attrs.device_class === "battery" ||
      /_(battery_state|charging_state|charge_state|power_supply_status|charger_type)(_\d+)?$/.test(eid)
    );
  }
  return false;
}

function hasWatchedStatesChanged(hass, prevSummary) {
  if (!hass?.states || !prevSummary?.watchedStates) return true;
  if (!prevSummary.hasRegistry && Object.keys(hass.states).length !== prevSummary.stateKeysCount) {
    return true;
  }
  for (const [eid, prevSt] of prevSummary.watchedStates.entries()) {
    if ((hass.states[eid] || null) !== prevSt) return true;
  }
  return false;
}

function inspectChargingEntitySignal(eid, st) {
  const attrs = st?.attributes || {};
  const rawState = String(st?.state ?? "").trim().toLowerCase();
  if (!rawState || rawState === "unknown" || rawState === "unavailable") {
    return null;
  }

  let isCharging = false;
  let explicitOff = false;
  let chargerType = "";

  if (
    eid.startsWith("binary_sensor.") &&
    (attrs.device_class === "battery_charging" || /_(is_charging|battery_charging|charging)(_\d+)?$/.test(eid))
  ) {
    if (rawState === "on") isCharging = true;
    else if (rawState === "off") explicitOff = true;
  } else if (eid.startsWith("sensor.") && /_(battery_state|charging_state|charge_state|power_supply_status)(_\d+)?$/.test(eid)) {
    if (/^(discharging|not_charging|not charging|unplugged|disconnected|none|idle|off|разрядка|не заряжается)$/.test(rawState)) {
      explicitOff = true;
    } else if (/^(charging|fast[ _-]?charging|quick[ _-]?charging|wireless[ _-]?charging|usb[ _-]?charging|ac[ _-]?charging|trickle|зарядка|заряжается)$/.test(rawState)) {
      isCharging = true;
    }
  } else if (eid.startsWith("sensor.") && /_charger_type(_\d+)?$/.test(eid)) {
    if (/^(none|unplugged|disconnected|off|нет)$/.test(rawState)) {
      explicitOff = true;
    } else if (rawState.includes("wireless") || rawState === "qi") {
      isCharging = true;
      chargerType = "Qi";
    } else if (rawState.includes("usb")) {
      isCharging = true;
      chargerType = "USB";
    } else if (rawState === "ac" || rawState.includes("mains")) {
      isCharging = true;
      chargerType = "AC";
    } else if (rawState.includes("dock")) {
      isCharging = true;
      chargerType = "Dock";
    }
  } else if (eid.startsWith("sensor.") && attrs.device_class === "battery") {
    const icon = String(attrs.icon || "").toLowerCase();
    const attrState = String(attrs.battery_state || attrs.charging_state || attrs.charge_state || "").trim().toLowerCase();
    if (attrs.is_charging === true || attrs.charging === true || icon.includes("battery-charging") || attrState === "charging") {
      isCharging = true;
    } else if (attrs.is_charging === false || attrs.charging === false || attrState === "discharging" || attrState === "not_charging") {
      explicitOff = true;
    }
  }

  if (!isCharging && !explicitOff && !chargerType) return null;
  return { isCharging, explicitOff, chargerType };
}

function collectBatteriesTelemetry(hass, config, lang) {
  if (!hass?.states) {
    return finalizeTelemetrySummary([], 0, 0, new Map(), false, 0);
  }
  loadSleepCache();

  const statesList = Object.values(hass.states);
  const stateKeysCount = statesList.length;
  const hasRegistry = Boolean(hass.entities && Object.keys(hass.entities).length > 0);
  const watchedStates = new Map();
  if (typeof config?.todo_entity === "string" && config.todo_entity.trim()) {
    const explicitTodo = config.todo_entity.trim();
    watchedStates.set(explicitTodo, hass.states[explicitTodo] || null);
  }
  if (hasRegistry) {
    for (const [regEid, reg] of Object.entries(hass.entities)) {
      if (reg?.disabled_by || reg?.hidden_by) continue;
      if (reg?.platform === "battery_notes" || regEid.startsWith("todo.")) {
        watchedStates.set(regEid, hass.states[regEid] || null);
      }
    }
  }

  const nowMs = Date.now();
  const staleLimit = Number(config.stale_days) > 0 ? Number(config.stale_days) : 0;
  const graceRaw = Number(config.offline_grace_hours);
  const graceHours = !isNaN(graceRaw) && graceRaw >= 0 ? graceRaw : 3;
  const dispThr = Number(config.threshold ?? 20);
  const chgThr = Number(config.charge_threshold ?? 15);
  const warnThr = Number(config.warning_threshold ?? 35);

  const satBySlug = new Map();
  const satByDevice = new Map();
  const chgByDevice = new Map();
  const chgByRootSlug = new Map();

  const mergeCharging = (map, key, sig) => {
    if (!key || !sig) return;
    const prev = map.get(key) || { isCharging: false, explicitOff: false, chargerType: "" };
    map.set(key, {
      isCharging: prev.isCharging || sig.isCharging,
      explicitOff: prev.explicitOff || sig.explicitOff,
      chargerType: sig.chargerType || prev.chargerType
    });
  };

  const mergeSatellite = (map, key, patch) => {
    if (!key) return;
    const prev = map.get(key) || {};
    map.set(key, {
      battery_type: patch.battery_type || prev.battery_type || "",
      battery_quantity: patch.battery_quantity ?? prev.battery_quantity,
      battery_type_and_quantity: patch.battery_type_and_quantity || prev.battery_type_and_quantity || "",
      battery_last_replaced: patch.battery_last_replaced || prev.battery_last_replaced || null,
      battery_last_reported: patch.battery_last_reported || prev.battery_last_reported || null,
      battery_last_reported_level: patch.battery_last_reported_level ?? prev.battery_last_reported_level,
      device_name: patch.device_name || prev.device_name || "",
      note: patch.note || prev.note || ""
    });
  };

  for (const st of statesList) {
    if (!st?.entity_id) continue;
    const eid = st.entity_id;
    const attrs = st.attributes || {};
    const entReg = hass.entities?.[eid];
    if (entReg?.disabled_by || entReg?.hidden_by) continue;

    if (eid.startsWith("todo.")) {
      watchedStates.set(eid, st);
    }

    const devId = attrs.device_id || entReg?.device_id || "";
    const isChgCand = isChargingCandidateEntity(eid, attrs);
    if (isChgCand) {
      watchedStates.set(eid, st);
      const chgSig = inspectChargingEntitySignal(eid, st);
      if (chgSig) {
        const rootSlug = extractDeviceRootSlug(eid);
        mergeCharging(chgByDevice, devId, chgSig);
        mergeCharging(chgByRootSlug, rootSlug, chgSig);
      }
    }

    const isBnPlatform = hasRegistry
      ? entReg?.platform === "battery_notes"
      : attrs.battery_type !== undefined ||
        attrs.battery_type_and_quantity !== undefined ||
        /_battery_(plus_low|plus|type|last_replaced)(_\d+)?$/.test(eid);

    if (!isBnPlatform) continue;
    watchedStates.set(eid, st);
    if (attrs.source_entity_id) {
      watchedStates.set(attrs.source_entity_id, hass.states[attrs.source_entity_id] || null);
    }

    const slug = extractBnBaseSlug(eid);
    const isValidState = st.state && st.state !== "unknown" && st.state !== "unavailable";

    const patch = {
      battery_type: attrs.battery_type,
      battery_quantity: attrs.battery_quantity,
      battery_type_and_quantity: attrs.battery_type_and_quantity,
      battery_last_replaced: attrs.battery_last_replaced,
      battery_last_reported: attrs.battery_last_reported,
      battery_last_reported_level: attrs.battery_last_reported_level,
      device_name: attrs.device_name,
      note: attrs.note
    };

    if (/_battery_type(_\d+)?$/.test(eid) && isValidState && !patch.battery_type_and_quantity) {
      patch.battery_type_and_quantity = st.state;
      if (!patch.battery_type) {
        patch.battery_type = st.state.replace(/^\d+\s*[×x]\s*/i, "").trim();
      }
    }
    if (/_battery_last_replaced(_\d+)?$/.test(eid) && isValidState && !patch.battery_last_replaced) {
      patch.battery_last_replaced = st.state;
    }

    mergeSatellite(satBySlug, slug, patch);
    mergeSatellite(satByDevice, devId, patch);
  }

  const items = [];
  const activeBnEntityIds = new Set();
  let cacheDirty = false;
  let levelSum = 0;
  let levelCnt = 0;

  for (const state of statesList) {
    if (!state?.entity_id?.startsWith("sensor.")) continue;
    const eid = state.entity_id;
    const attrs = state.attributes || {};
    if (attrs.device_class !== "battery") continue;

    const entReg = hass.entities?.[eid];
    if (entReg?.disabled_by || entReg?.hidden_by) continue;

    const slug = extractBnBaseSlug(eid);
    const isBnSensor = entReg?.platform
      ? entReg.platform === "battery_notes"
      : !hasRegistry &&
        (attrs.battery_type !== undefined ||
          attrs.battery_type_and_quantity !== undefined ||
          /_battery_plus(_\d+)?$/.test(eid) ||
          satBySlug.has(slug));

    if (!isBnSensor) continue;
    activeBnEntityIds.add(eid);

    const deviceId = attrs.device_id || entReg?.device_id || "";
    const sat = satBySlug.get(slug) || (deviceId ? satByDevice.get(deviceId) : null) || {};

    const rawAvailable = state.state !== "unknown" && state.state !== "unavailable" && state.state !== "";
    const parsed = rawAvailable ? parseFloat(state.state) : NaN;
    const liveLevel = !isNaN(parsed) ? Math.max(0, Math.min(100, parsed)) : NaN;
    const hasLiveLevel = rawAvailable && !isNaN(liveLevel);

    const bnReportedRaw = attrs.battery_last_reported || sat.battery_last_reported || null;

    let isSleeping = false;
    let level = liveLevel;
    let realAvailable = hasLiveLevel;
    let gainDetectedCharging = false;

    const origType = String(attrs.battery_type ?? sat.battery_type ?? "").trim();
    const rawTypeAndQty = attrs.battery_type_and_quantity ?? sat.battery_type_and_quantity;
    const qty = Math.max(1, parseInt(attrs.battery_quantity ?? sat.battery_quantity, 10) || 1);

    const rootSlug = extractDeviceRootSlug(eid);
    const directSig = inspectChargingEntitySignal(eid, state);
    const srcState = attrs.source_entity_id ? hass.states?.[attrs.source_entity_id] : null;
    const srcSig = srcState ? inspectChargingEntitySignal(attrs.source_entity_id, srcState) : null;
    const parentDeviceId = (deviceId && hass.devices?.[deviceId]?.parent_device_id) || "";
    const devSig =
      (deviceId && chgByDevice.get(deviceId)) ||
      (parentDeviceId && chgByDevice.get(parentDeviceId)) ||
      chgByRootSlug.get(rootSlug) ||
      null;
    const hasChargingSignal = Boolean(directSig || srcSig || devSig);

    const isRechargeable = isRechargeableBattery(origType, rawTypeAndQty, hasChargingSignal);

    if (hasLiveLevel) {
      const rounded = Math.round(liveLevel * 10) / 10;
      const prevCache = LAST_KNOWN_CACHE.get(eid);
      let nextChgUntil = prevCache?.chgUntil || 0;

      if (isRechargeable && prevCache && typeof prevCache.level === "number") {
        if (rounded - prevCache.level >= 2) {
          nextChgUntil = nowMs + 45 * 60000;
        } else if (rounded < prevCache.level - 0.3 || (rounded >= 100 && nowMs > nextChgUntil)) {
          nextChgUntil = 0;
        }
      } else if (!isRechargeable) {
        nextChgUntil = 0;
      }

      if (isRechargeable && nextChgUntil > nowMs && rounded < 100) {
        gainDetectedCharging = true;
      }

      if (!prevCache || prevCache.level !== rounded || (prevCache.chgUntil || 0) !== nextChgUntil) {
        LAST_KNOWN_CACHE.set(eid, {
          level: rounded,
          ts: nowMs,
          rep: bnReportedRaw || state.last_updated || "",
          chgUntil: nextChgUntil
        });
        cacheDirty = true;
      }
    } else if (graceHours > 0) {
      const cached = LAST_KNOWN_CACHE.get(eid);
      const changedDt = parseDateFlexible(state.last_changed);
      const repDt = parseDateFlexible(bnReportedRaw);
      const changedMs = changedDt ? changedDt.getTime() : NaN;
      const repMs = repDt ? repDt.getTime() : NaN;
      const refMs = !isNaN(changedMs)
        ? changedMs
        : cached?.ts
          ? cached.ts
          : !isNaN(repMs)
            ? repMs
            : NaN;
      const offlineHours = !isNaN(refMs) ? Math.max(0, (nowMs - refMs) / 3600000) : Infinity;

      if (offlineHours < graceHours) {
        isSleeping = true;
        const satReportedLvl = parseFloat(attrs.battery_last_reported_level ?? sat.battery_last_reported_level);
        if (!isNaN(satReportedLvl)) {
          level = Math.max(0, Math.min(100, satReportedLvl));
          realAvailable = true;
        } else if (cached && typeof cached.level === "number" && !isNaN(cached.level)) {
          level = cached.level;
          realAvailable = true;
        }
      }
    }

    const hasUnknownType = !origType && !isRechargeable;
    const displayType = /^(rechargeable|built[ _-]?in|internal|integrated)$/i.test(origType)
      ? tr(lang, "rechargeable_type")
      : origType || (isRechargeable ? tr(lang, "rechargeable_type") : tr(lang, "unknown_type"));

    let typeStr = rawTypeAndQty
      ? String(rawTypeAndQty).replace(/\b(Rechargeable|Built[ _-]?in|Internal)\b/gi, tr(lang, "rechargeable_type"))
      : displayType;
    if (qty > 1 && !/[×x]/i.test(typeStr)) {
      typeStr = `${qty}× ${displayType}`;
    }

    const explicitNotCharging = Boolean(
      (directSig?.explicitOff && !directSig?.isCharging) ||
      (srcSig?.explicitOff && !srcSig?.isCharging) ||
      (devSig?.explicitOff && !devSig?.isCharging)
    );

    const effectiveThreshold = isRechargeable ? chgThr : dispThr;

    const lastReplacedRaw = attrs.battery_last_replaced || sat.battery_last_replaced || null;
    const lastReplacedDt = parseDateFlexible(lastReplacedRaw);
    const lastReplacedMs = lastReplacedDt ? lastReplacedDt.getTime() : null;
    const cachedEntry = LAST_KNOWN_CACHE.get(eid);
    const lastReportedRaw = bnReportedRaw || (hasLiveLevel ? state.last_updated : cachedEntry?.rep) || state.last_updated || null;
    const lastReportedDt = parseDateFlexible(lastReportedRaw);
    const lastReportedMs = lastReportedDt ? lastReportedDt.getTime() : null;

    let daysSinceReport = 0;
    let isStale = false;
    if (realAvailable && bnReportedRaw && lastReportedMs && !isNaN(lastReportedMs)) {
      daysSinceReport = Math.max(0, Math.floor((nowMs - lastReportedMs) / 86400000));
      if (staleLimit > 0 && daysSinceReport >= staleLimit) isStale = true;
    }

    const isOfflineOrStale = (!realAvailable && !isSleeping) || isStale;
    const isCharging =
      !isOfflineOrStale &&
      Boolean(
        directSig?.isCharging ||
          srcSig?.isCharging ||
          devSig?.isCharging ||
          (!explicitNotCharging && gainDetectedCharging)
      );
    const chargerType = isCharging ? (devSig?.chargerType || srcSig?.chargerType || directSig?.chargerType || "") : "";

    const areaName = resolveEffectiveAreaName(hass, entReg, deviceId, attrs);

    const batteryLowAttr = attrs.battery_low === true;
    let status = "good";
    if (isOfflineOrStale) status = "offline";
    else if (isCharging) status = "charging";
    else if (realAvailable && (level <= effectiveThreshold || batteryLowAttr)) status = "critical";
    else if (realAvailable && level <= Math.max(effectiveThreshold + 1, warnThr)) status = "warning";

    const profile = detectCellProfile(origType, isRechargeable);
    const item = {
      entity_id: eid,
      source_entity_id: attrs.source_entity_id || "",
      device_id: deviceId,
      name: resolveBatteryItemName(hass, state, entReg, deviceId, attrs, sat),
      level: realAvailable ? Math.round(level * 10) / 10 : NaN,
      isAvailable: realAvailable,
      isSleeping,
      isStale,
      daysSinceReport,
      isCharging,
      chargerType,
      isRechargeable,
      hasUnknownType,
      origType,
      type: displayType,
      qty,
      typeStr,
      shape: profile.shape,
      area: areaName,
      note: String(attrs.note || sat.note || "").trim(),
      effectiveThreshold,
      batteryLowAttr,
      lastReplacedRaw,
      lastReplacedMs: lastReplacedMs && !isNaN(lastReplacedMs) ? lastReplacedMs : null,
      lastReportedRaw,
      status
    };
    item.forecast = computeBatteryForecast(item, config, nowMs);
    items.push(item);

    if (realAvailable) {
      levelSum += item.level;
      levelCnt++;
    }
  }

  if (cacheDirty || LAST_KNOWN_CACHE.size > activeBnEntityIds.size) {
    persistSleepCache(activeBnEntityIds);
  }

  return finalizeTelemetrySummary(items, levelSum, levelCnt, watchedStates, hasRegistry, stateKeysCount);
}

function finalizeTelemetrySummary(items, levelSum, levelCnt, watchedStates, hasRegistry = false, stateKeysCount = 0) {
  let goodCount = 0;
  let warningCount = 0;
  let criticalCount = 0;
  let lowDisposableCount = 0;
  let needChargeCount = 0;
  let offlineCount = 0;
  let staleCount = 0;
  let chargingCount = 0;
  let nearestEtaDays = null;
  let nearestEtaItem = null;

  const typesToBuy = {};
  const typesToCharge = {};
  const typesForecast30d = {};
  const allTypesInventory = {};

  const statusRank = { critical: 0, offline: 1, charging: 2, warning: 3, good: 4 };
  items.sort((a, b) => {
    const rDiff = (statusRank[a.status] ?? 5) - (statusRank[b.status] ?? 5);
    if (rDiff !== 0) return rDiff;
    const la = isNaN(a.level) ? -1 : a.level;
    const lb = isNaN(b.level) ? -1 : b.level;
    if (la !== lb) return la - lb;
    return a.name.localeCompare(b.name);
  });

  for (const it of items) {
    if (!allTypesInventory[it.type]) {
      allTypesInventory[it.type] = { qty: 0, devices: 0, shape: it.shape, isRechargeable: it.isRechargeable };
    }
    allTypesInventory[it.type].qty += it.qty;
    allTypesInventory[it.type].devices += 1;

    if (it.status === "offline") {
      if (!it.isAvailable && !it.isSleeping) {
        offlineCount++;
      } else {
        staleCount++;
      }
    } else if (it.status === "charging") {
      chargingCount++;
    } else if (it.status === "critical") {
      criticalCount++;
      if (it.isRechargeable) {
        needChargeCount++;
        typesToCharge[it.type] = (typesToCharge[it.type] || 0) + 1;
      } else {
        lowDisposableCount++;
        if (!it.hasUnknownType) {
          typesToBuy[it.type] = (typesToBuy[it.type] || 0) + it.qty;
        }
      }
    } else if (it.status === "warning") {
      warningCount++;
    } else {
      goodCount++;
    }

    if (it.forecast?.hasForecast && it.status !== "offline" && !it.isCharging) {
      const d = it.forecast.daysToThreshold;
      if (d !== null && (nearestEtaDays === null || d < nearestEtaDays)) {
        nearestEtaDays = d;
        nearestEtaItem = it;
      }
      if (d !== null && d > 0 && d <= 30 && !it.isRechargeable && !it.hasUnknownType) {
        typesForecast30d[it.type] = (typesForecast30d[it.type] || 0) + it.qty;
      }
    }
  }

  const totalProblems = criticalCount + offlineCount + staleCount;
  const avgLevel = levelCnt > 0 ? Math.round(levelSum / levelCnt) : 0;

  return {
    items,
    goodCount,
    warningCount,
    criticalCount,
    lowDisposableCount,
    needChargeCount,
    offlineCount,
    staleCount,
    chargingCount,
    totalProblems,
    avgLevel,
    nearestEtaDays,
    nearestEtaItem,
    typesToBuy,
    typesToCharge,
    typesForecast30d,
    allTypesInventory,
    watchedStates,
    hasRegistry,
    stateKeysCount
  };
}

function svgClipId(rawKey) {
  const s = String(rawKey || "cell");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `bmc_${(h >>> 0).toString(36)}`;
}

function renderLiveBatterySvg(bat, size = 34) {
  const uid = svgClipId(bat.entity_id || bat.uidKey || `${bat.shape || "c"}:${bat.level}:${bat.status}`);
  const shape = bat.shape || "cylinder";
  const pct = bat.isAvailable && !isNaN(bat.level) ? Math.max(5, Math.min(100, bat.level)) : 0;
  const tone = bat.isCharging
    ? "charging"
    : bat.status === "critical"
      ? "critical"
      : bat.status === "warning"
        ? "warning"
        : bat.status === "offline"
          ? "offline"
          : "good";

  const boltOverlay = bat.isCharging
    ? `<path class="bm-svg-bolt" d="M21 10 L15.5 19.5 H19.5 L17 28 L24.5 17.5 H20.2 Z" />
       <circle class="bm-bubble b1" cx="16" cy="26" r="1.4" />
       <circle class="bm-bubble b2" cx="23" cy="24" r="1.1" />`
    : "";

  if (shape === "coin") {
    const fillY = (30 - (pct / 100) * 22).toFixed(1);
    const wavePeak = (Number(fillY) - 2.1).toFixed(1);
    return `<svg class="bm-cell-svg tone-${tone}" width="${size}" height="${size}" viewBox="0 0 38 38" aria-hidden="true">
      <defs><clipPath id="${uid}"><circle cx="19" cy="19" r="11.2" /></clipPath></defs>
      <circle cx="19" cy="19" r="14.4" fill="none" stroke="currentColor" stroke-opacity="0.32" stroke-width="1.5" />
      <circle cx="19" cy="19" r="11.8" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-opacity="0.56" stroke-width="1.2" />
      <g clip-path="url(#${uid})">
        <rect class="bm-liquid" x="6" y="${fillY}" width="26" height="26" rx="3" />
        <path class="bm-wave" d="M4 ${fillY} Q11 ${wavePeak} 19 ${fillY} T34 ${fillY} V34 H4 Z" />
      </g>
      <path d="M19 11.2 V15.2 M17 13.2 H21" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.74" />
      ${boltOverlay}
    </svg>`;
  }

  if (shape === "pack9v") {
    const fillY = (31 - (pct / 100) * 20).toFixed(1);
    const wavePeak = (Number(fillY) - 2).toFixed(1);
    return `<svg class="bm-cell-svg tone-${tone}" width="${size}" height="${size}" viewBox="0 0 38 38" aria-hidden="true">
      <defs><clipPath id="${uid}"><rect x="10.5" y="10.5" width="17" height="21" rx="3.2" /></clipPath></defs>
      <rect x="13" y="5.5" width="3.6" height="3.2" rx="0.9" fill="currentColor" opacity="0.68" />
      <polygon points="21.5,5.5 25.2,5.5 26,8.7 20.7,8.7" fill="currentColor" opacity="0.68" />
      <rect x="9.5" y="9" width="19" height="24" rx="4.2" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.56" stroke-width="1.5" />
      <g clip-path="url(#${uid})">
        <rect class="bm-liquid" x="9" y="${fillY}" width="20" height="24" />
        <path class="bm-wave" d="M7 ${fillY} Q14 ${wavePeak} 20 ${fillY} T33 ${fillY} V34 H7 Z" />
      </g>
      ${boltOverlay}
    </svg>`;
  }

  const bx = 11;
  const bw = 16;
  const rx = shape === "lithium" ? 4.8 : 3.8;
  const fillY = (31 - (pct / 100) * 20.5).toFixed(1);
  const wavePeak = (Number(fillY) - 2.1).toFixed(1);

  return `<svg class="bm-cell-svg tone-${tone}" width="${size}" height="${size}" viewBox="0 0 38 38" aria-hidden="true">
    <defs><clipPath id="${uid}"><rect x="${bx + 1.3}" y="10.3" width="${bw - 2.6}" height="21" rx="${rx - 1}" /></clipPath></defs>
    <rect x="15.2" y="5.3" width="7.6" height="3" rx="1.3" fill="currentColor" opacity="0.68" />
    <rect x="${bx}" y="8.8" width="${bw}" height="24" rx="${rx}" fill="currentColor" fill-opacity="0.07" stroke="currentColor" stroke-opacity="0.56" stroke-width="1.5" />
    <g clip-path="url(#${uid})">
      <rect class="bm-liquid" x="${bx}" y="${fillY}" width="${bw}" height="24" />
      <path class="bm-wave" d="M6 ${fillY} Q13 ${wavePeak} 20 ${fillY} T34 ${fillY} V34 H6 Z" />
    </g>
    ${shape === "lithium" && !bat.isCharging ? `<circle cx="19" cy="20.5" r="2.1" fill="currentColor" opacity="0.45" />` : ""}
    ${boltOverlay}
  </svg>`;
}

function renderHeaderOrbSvg(summary) {
  const tone =
    summary.criticalCount > 0
      ? "critical"
      : summary.offlineCount + summary.staleCount > 0
        ? "offline"
        : summary.warningCount > 0
          ? "warning"
          : "good";
  const pct = Math.max(6, Math.min(100, summary.avgLevel || 0));
  const c = 2 * Math.PI * 13;
  const dash = ((pct / 100) * c).toFixed(1);
  return `<svg class="bm-orb-svg tone-${tone}" width="32" height="32" viewBox="0 0 34 34" aria-hidden="true">
    <circle cx="17" cy="17" r="13" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="2.6" />
    <circle cx="17" cy="17" r="13" fill="none" stroke="currentColor" stroke-width="2.6"
      stroke-linecap="round" stroke-dasharray="${dash} ${c.toFixed(1)}" transform="rotate(-90 17 17)" />
    <rect x="13.2" y="10.8" width="7.6" height="12.8" rx="2.1" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.3" />
    <rect x="15.3" y="8.8" width="3.4" height="1.8" rx="0.8" fill="currentColor" />
  </svg>`;
}

function renderInteractiveHudRing(summary, activeFilter, lang) {
  const total = Math.max(1, summary.items.length);
  const r = 21;
  const circ = 2 * Math.PI * r;
  const segments = [
    { key: "good", count: summary.goodCount, cls: "seg-good", title: tr(lang, "st_good") },
    { key: "charging", count: summary.chargingCount, cls: "seg-chg", title: tr(lang, "st_charging") },
    { key: "warning", count: summary.warningCount, cls: "seg-warn", title: tr(lang, "st_warning") },
    { key: "critical", count: summary.criticalCount, cls: "seg-crit", title: tr(lang, "st_critical") },
    { key: "offline", count: summary.offlineCount + summary.staleCount, cls: "seg-off", title: tr(lang, "st_offline") }
  ].filter((s) => s.count > 0);

  let offset = 0;
  const arcs = segments
    .map((seg) => {
      const len = (seg.count / total) * circ;
      const gap = segments.length > 1 ? Math.min(2, len * 0.25) : 0;
      const draw = Math.max(1, len - gap);
      const isSelected = activeFilter === seg.key;
      const dimmed = activeFilter && !isSelected ? "is-dim" : "";
      const segLabel = escapeHtml(`${seg.title}: ${seg.count}`);
      const svgArc = `<circle class="bm-ring-seg ${seg.cls} ${isSelected ? "is-active" : ""} ${dimmed}"
        data-ring-filter="${seg.key}" cx="27" cy="27" r="${r}" fill="none"
        stroke-width="${isSelected ? "5.6" : "4.5"}" stroke-linecap="round"
        stroke-dasharray="${draw.toFixed(2)} ${circ.toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 27 27)">
        <title>${segLabel}</title>
      </circle>`;
      offset += len;
      return svgArc;
    })
    .join("");

  const ringAria = escapeHtml(segments.map((s) => `${s.title}: ${s.count}`).join(" · ") || tr(lang, "title_default"));
  const centerVal = activeFilter
    ? segments.find((s) => s.key === activeFilter)?.count ?? summary.avgLevel
    : `${summary.avgLevel}%`;
  const centerSub = activeFilter
    ? tr(lang, `st_${activeFilter}`).slice(0, 8)
    : tr(lang, "devices_cnt", summary.items.length);
  const centerTag = activeFilter ? "button" : "div";
  const centerAttrs = activeFilter ? `type="button" data-ring-filter="${escapeHtml(activeFilter)}"` : "";

  return `<div class="bm-ring-wrap">
    <svg class="bm-ring-svg" width="54" height="54" viewBox="0 0 54 54" role="img" aria-label="${ringAria}">
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--bm-track)" stroke-width="4.5" />
      ${arcs}
    </svg>
    <${centerTag} class="bm-ring-center" ${centerAttrs}>
      <div class="bm-ring-val">${escapeHtml(centerVal)}</div>
      <div class="bm-ring-sub">${escapeHtml(centerSub)}</div>
    </${centerTag}>
  </div>`;
}

const CARD_CSS = `
  :host {
    display: block;
    --bm-radius: var(--ha-card-border-radius, 22px);
    --bm-font: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif;
  }
  :host([hidden]), [hidden] {
    display: none !important;
  }
  .bm-hud-slot, .bm-notice-slot, .bm-tab-slot {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  ha-card.bm-card {
    --bm-bg: rgba(16, 19, 29, 0.76);
    --bm-blur: blur(24px) saturate(1.48);
    --bm-text: #f3f5f9;
    --bm-sub: rgba(226, 232, 240, 0.72);
    --bm-muted: rgba(148, 163, 184, 0.64);
    --bm-tile: rgba(255, 255, 255, 0.065);
    --bm-tile-hover: rgba(255, 255, 255, 0.115);
    --bm-pill: rgba(255, 255, 255, 0.10);
    --bm-pill-hover: rgba(255, 255, 255, 0.18);
    --bm-track: rgba(255, 255, 255, 0.10);
    --bm-border: rgba(255, 255, 255, 0.12);
    --bm-rim: 0.5px 0.5px 1px 0 rgba(255, 255, 255, 0.30) inset,
              -0.5px -0.5px 1px 0 rgba(255, 255, 255, 0.08) inset;
    --bm-shadow: 0 10px 28px rgba(0, 0, 0, 0.24);
    --bm-good: #34d399;
    --bm-warn: #fbbf24;
    --bm-crit: #fb7185;
    --bm-off: #94a3b8;
    --bm-chg: #38bdf8;
    --bm-seg-active: rgba(255, 255, 255, 0.18);

    position: relative;
    container-type: inline-size;
    overflow: hidden;
    box-sizing: border-box;
    border-radius: var(--bm-radius);
    background: var(--bm-bg);
    backdrop-filter: var(--bm-blur);
    -webkit-backdrop-filter: var(--bm-blur);
    box-shadow: var(--bm-rim), var(--bm-shadow);
    border: var(--ha-card-border-width, 1px) solid var(--bm-border);
    color: var(--bm-text);
    font-family: var(--bm-font);
    padding: 11px 13px;
    transition: padding 0.24s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease;
  }

  /* Light theme */
  ha-card.bm-card.mode-light {
    --bm-bg: rgba(250, 252, 255, 0.92);
    --bm-blur: blur(22px) saturate(1.35);
    --bm-text: #0f172a;
    --bm-sub: #475569;
    --bm-muted: #64748b;
    --bm-tile: rgba(15, 23, 42, 0.044);
    --bm-tile-hover: rgba(15, 23, 42, 0.082);
    --bm-pill: rgba(15, 23, 42, 0.065);
    --bm-pill-hover: rgba(15, 23, 42, 0.12);
    --bm-track: rgba(15, 23, 42, 0.095);
    --bm-border: rgba(15, 23, 42, 0.09);
    --bm-rim: 0.5px 0.5px 1px 0 rgba(255, 255, 255, 0.92) inset,
              0 1px 2px rgba(15, 23, 42, 0.04);
    --bm-shadow: 0 8px 24px rgba(15, 23, 42, 0.07);
    --bm-good: #059669;
    --bm-warn: #d97706;
    --bm-crit: #e11d48;
    --bm-off: #64748b;
    --bm-chg: #0284c7;
    --bm-seg-active: #ffffff;
  }

  /* White pearl */
  ha-card.bm-card.preset-pearl {
    --bm-bg: rgba(253, 253, 255, 0.94);
    --bm-blur: blur(26px) saturate(1.48);
    --bm-text: #0c1a36;
    --bm-sub: #3b5278;
    --bm-muted: #5b7399;
    --bm-tile: rgba(214, 234, 255, 0.48);
    --bm-tile-hover: rgba(186, 219, 255, 0.68);
    --bm-pill: rgba(59, 130, 246, 0.14);
    --bm-pill-hover: rgba(59, 130, 246, 0.25);
    --bm-track: rgba(37, 99, 235, 0.12);
    --bm-border: rgba(212, 175, 55, 0.46);
    --bm-rim: 0 0 0 0.65px rgba(212, 175, 55, 0.34) inset,
              0 1px 1.5px rgba(255, 255, 255, 0.96) inset,
              0 3px 11px rgba(37, 99, 235, 0.09);
    --bm-shadow: 0 12px 30px rgba(30, 64, 175, 0.10), 0 2px 9px rgba(212, 175, 55, 0.14);
    --bm-good: #059669;
    --bm-warn: #c97a06;
    --bm-crit: #e11d48;
    --bm-off: #5b7399;
    --bm-chg: #0284c7;
    --bm-seg-active: rgba(255, 255, 255, 0.92);
    background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.96) 0%,
      rgba(253, 248, 255, 0.94) 36%,
      rgba(242, 250, 255, 0.95) 70%,
      rgba(255, 251, 240, 0.96) 100%
    );
  }
  ha-card.bm-card.preset-pearl .bm-ambient {
    opacity: 0.88;
    background:
      radial-gradient(circle at 14% 18%, rgba(244, 176, 219, 0.25), transparent 46%),
      radial-gradient(circle at 86% 20%, rgba(96, 176, 255, 0.28), transparent 48%),
      radial-gradient(circle at 78% 84%, rgba(234, 189, 86, 0.24), transparent 46%),
      radial-gradient(circle at 22% 84%, rgba(125, 232, 220, 0.21), transparent 45%);
  }
  ha-card.bm-card.preset-pearl .bm-pill:not(.alert-pill):not(.eta-pill):not(.chg-pill),
  ha-card.bm-card.preset-pearl .bm-kpi,
  ha-card.bm-card.preset-pearl .bm-orb-btn,
  ha-card.bm-card.preset-pearl .bm-mini-act:not(.confirming),
  ha-card.bm-card.preset-pearl .bm-chip:not(.filter-reset) {
    background: linear-gradient(145deg, rgba(226, 241, 255, 0.84), rgba(147, 197, 253, 0.38));
    box-shadow:
      0 0 0 0.7px rgba(59, 130, 246, 0.34) inset,
      0 1px 1px rgba(255, 255, 255, 0.92) inset,
      0 3px 10px rgba(37, 99, 235, 0.14);
    color: #0f2952;
  }
  ha-card.bm-card.preset-pearl .bm-hud,
  ha-card.bm-card.preset-pearl .bm-group,
  ha-card.bm-card.preset-pearl .bm-banner,
  ha-card.bm-card.preset-pearl .bm-inv-tile,
  ha-card.bm-card.preset-pearl .bm-tabs {
    background: linear-gradient(155deg, rgba(235, 246, 255, 0.74), rgba(208, 231, 255, 0.44));
    box-shadow:
      0 0 0 0.65px rgba(212, 175, 55, 0.30) inset,
      0 1px 1.5px rgba(255, 255, 255, 0.92) inset,
      0 4px 12px rgba(37, 99, 235, 0.10);
  }
  ha-card.bm-card.preset-pearl .bm-tab.active {
    background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), rgba(219, 237, 255, 0.86));
    box-shadow:
      0 0 0 0.8px rgba(212, 175, 55, 0.55) inset,
      0 2px 8px rgba(37, 99, 235, 0.16);
    color: #0c1a36;
  }

  /* Milky Way */
  ha-card.bm-card.preset-milky_way {
    --bm-bg: rgba(7, 10, 25, 0.93);
    --bm-blur: blur(26px) saturate(1.62);
    --bm-text: #f0f6ff;
    --bm-sub: rgba(196, 215, 255, 0.78);
    --bm-muted: rgba(140, 165, 220, 0.64);
    --bm-tile: rgba(24, 38, 82, 0.42);
    --bm-tile-hover: rgba(38, 60, 124, 0.58);
    --bm-pill: rgba(56, 189, 248, 0.14);
    --bm-pill-hover: rgba(56, 189, 248, 0.26);
    --bm-track: rgba(99, 179, 255, 0.14);
    --bm-border: rgba(99, 179, 255, 0.30);
    --bm-rim: 0 0 0 0.65px rgba(125, 211, 252, 0.26) inset,
              0 0 12px rgba(56, 189, 248, 0.11);
    --bm-shadow: 0 14px 34px rgba(2, 6, 23, 0.64), 0 0 22px rgba(79, 70, 229, 0.18);
    --bm-good: #2dd4bf;
    --bm-warn: #fbbf24;
    --bm-crit: #fb7185;
    --bm-off: #94a3b8;
    --bm-chg: #38bdf8;
    --bm-seg-active: rgba(99, 102, 241, 0.38);
    background: linear-gradient(
      140deg,
      rgba(5, 8, 20, 0.95) 0%,
      rgba(11, 17, 40, 0.93) 48%,
      rgba(22, 15, 48, 0.94) 100%
    );
  }
  ha-card.bm-card.preset-milky_way .bm-ambient {
    opacity: 0.95;
    background:
      radial-gradient(1.2px 1.2px at 18% 24%, rgba(255, 255, 255, 0.82), transparent 100%),
      radial-gradient(1px 1px at 64% 16%, rgba(186, 230, 253, 0.85), transparent 100%),
      radial-gradient(1.3px 1.3px at 82% 42%, rgba(255, 255, 255, 0.78), transparent 100%),
      radial-gradient(1px 1px at 34% 72%, rgba(199, 210, 254, 0.76), transparent 100%),
      radial-gradient(1.2px 1.2px at 74% 78%, rgba(255, 255, 255, 0.74), transparent 100%),
      radial-gradient(ellipse 68% 28% at 52% 46%, rgba(129, 140, 248, 0.22), transparent 70%),
      radial-gradient(circle at 86% 18%, rgba(56, 189, 248, 0.24), transparent 48%),
      radial-gradient(circle at 14% 84%, rgba(192, 132, 252, 0.20), transparent 48%);
  }
  ha-card.bm-card.preset-milky_way .bm-tab.active {
    background: linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(129, 140, 248, 0.34));
    box-shadow: 0 0 0 0.7px rgba(125, 211, 252, 0.44) inset, 0 0 12px rgba(56, 189, 248, 0.22);
  }

  /* Matte (no blur) */
  ha-card.bm-card.preset-matte {
    --bm-blur: none;
    background: var(--ha-card-background, var(--card-background-color, #1b1e26));
    box-shadow: var(--ha-card-box-shadow, 0 2px 10px rgba(0, 0, 0, 0.10));
  }
  ha-card.bm-card.preset-matte.mode-light {
    background: var(--ha-card-background, var(--card-background-color, #ffffff));
  }
  ha-card.bm-card.preset-matte .bm-ambient { display: none; }
  ha-card.bm-card.is-folded { padding: 8px 13px; }

  .bm-ambient {
    position: absolute;
    inset: -30%;
    pointer-events: none;
    z-index: 0;
    background:
      radial-gradient(circle at 86% 18%, var(--bm-glow, rgba(52, 211, 153, 0.18)), transparent 52%),
      radial-gradient(circle at 12% 85%, rgba(56, 189, 248, 0.09), transparent 50%);
    animation: bm-pulse 8s ease-in-out infinite alternate;
  }
  ha-card.bm-card.mode-light .bm-ambient { opacity: 0.52; }
  @keyframes bm-pulse {
    0% { transform: scale(1); }
    100% { transform: scale(1.06) translate3d(-1.5%, 1.5%, 0); }
  }

  .bm-head {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 32px;
  }
  .bm-orb-btn {
    appearance: none;
    border: none;
    padding: 0;
    font: inherit;
    color: inherit;
    width: 34px;
    height: 34px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    cursor: pointer;
    user-select: none;
    transition: transform 0.16s ease, background 0.16s ease;
  }
  .bm-orb-btn:hover { background: var(--bm-tile-hover); transform: scale(1.04); }
  .bm-titles { flex: 1; min-width: 0; cursor: pointer; }
  .bm-title {
    font-size: 13.5px;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bm-sub {
    font-size: 11px;
    color: var(--bm-sub);
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 1.5px;
    font-variant-numeric: tabular-nums;
  }
  .bm-dot { width: 6.5px; height: 6.5px; border-radius: 50%; flex-shrink: 0; background: var(--bm-good); }
  .bm-controls { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }

  .bm-pill {
    appearance: none;
    border: none;
    outline: none;
    height: 27px;
    border-radius: 999px;
    background: var(--bm-pill);
    box-shadow: var(--bm-rim);
    color: var(--bm-text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    padding: 0 9px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
    transition: background 0.16s ease, transform 0.14s ease;
  }
  .bm-pill.icon-only { width: 27px; padding: 0; }
  .bm-pill ha-icon { --mdc-icon-size: 15px; }
  .bm-pill:hover { background: var(--bm-pill-hover); }
  .bm-pill:active { transform: scale(0.94); }
  .bm-pill.alert-pill {
    background: color-mix(in srgb, var(--bm-crit) 18%, var(--bm-pill));
    color: var(--bm-crit);
  }
  .bm-pill.eta-pill {
    background: color-mix(in srgb, var(--bm-warn) 16%, var(--bm-pill));
    color: var(--bm-warn);
  }
  .bm-pill.chg-pill {
    background: color-mix(in srgb, var(--bm-chg) 18%, var(--bm-pill));
    color: var(--bm-chg);
  }

  /* SVG Cell & Ring Animations */
  .tone-good { color: var(--bm-good); }
  .tone-warning { color: var(--bm-warn); }
  .tone-critical { color: var(--bm-crit); }
  .tone-offline { color: var(--bm-off); }
  .tone-charging { color: var(--bm-chg); }
  .bm-cell-svg .bm-liquid { fill: currentColor; opacity: 0.34; }
  ha-card.bm-card :focus-visible {
    outline: 1.8px solid var(--bm-chg);
    outline-offset: 2px;
  }
  .bm-cell-svg .bm-wave {
    fill: currentColor;
    opacity: 0.68;
    animation: bm-wave-shift 3.4s ease-in-out infinite alternate;
  }
  .bm-svg-bolt {
    fill: #fff;
    stroke: currentColor;
    stroke-width: 0.8;
    animation: bm-bolt-glow 1.3s ease-in-out infinite alternate;
  }
  ha-card.bm-card.mode-light .bm-svg-bolt { fill: var(--bm-chg); stroke: #fff; }
  .bm-bubble { fill: currentColor; animation: bm-rise 1.6s ease-in infinite; }
  .bm-bubble.b2 { animation-delay: 0.7s; }
  @keyframes bm-wave-shift { 0% { transform: translateX(-1.5px); } 100% { transform: translateX(1.5px); } }
  @keyframes bm-bolt-glow { 0% { opacity: 0.65; } 100% { opacity: 1; } }
  @keyframes bm-rise { 0% { transform: translateY(2px); opacity: 0; } 50% { opacity: 0.9; } 100% { transform: translateY(-9px); opacity: 0; } }

  /* Collapsible card body */
  .bm-fold {
    position: relative;
    z-index: 2;
    display: grid;
    grid-template-rows: 1fr;
    margin-top: 8px;
    opacity: 1;
    transition: grid-template-rows 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, margin-top 0.22s ease;
  }
  .bm-fold.folded {
    grid-template-rows: 0fr;
    margin-top: 0;
    opacity: 0;
    pointer-events: none;
  }
  .bm-fold-inner {
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  /* Interactive Middle HUD */
  .bm-hud {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 9px;
    border-radius: 14px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
  }
  .bm-ring-wrap {
    position: relative;
    width: 54px;
    height: 54px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bm-ring-seg { cursor: pointer; transition: opacity 0.18s ease, stroke-width 0.18s ease; }
  .bm-ring-seg.seg-good { stroke: var(--bm-good); }
  .bm-ring-seg.seg-chg { stroke: var(--bm-chg); }
  .bm-ring-seg.seg-warn { stroke: var(--bm-warn); }
  .bm-ring-seg.seg-crit { stroke: var(--bm-crit); }
  .bm-ring-seg.seg-off { stroke: var(--bm-off); }
  .bm-ring-seg.is-dim { opacity: 0.28; }
  .bm-ring-center {
    appearance: none;
    border: none;
    background: transparent;
    padding: 0;
    font: inherit;
    color: inherit;
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    text-align: center;
  }
  .bm-ring-center[data-ring-filter] { pointer-events: auto; cursor: pointer; border-radius: 50%; }
  .bm-ring-val { font-size: 12.5px; font-weight: 750; line-height: 1.05; font-variant-numeric: tabular-nums; }
  .bm-ring-sub { font-size: 8.4px; color: var(--bm-sub); margin-top: 1px; max-width: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .bm-kpi-grid {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .bm-kpi {
    appearance: none;
    border: none;
    font: inherit;
    color: inherit;
    text-align: left;
    width: 100%;
    box-sizing: border-box;
    padding: 5px 7px;
    border-radius: 11px;
    background: var(--bm-pill);
    box-shadow: var(--bm-rim);
    cursor: pointer;
    min-width: 0;
    transition: background 0.15s ease, transform 0.14s ease;
  }
  .bm-kpi:hover { background: var(--bm-pill-hover); transform: translateY(-1px); }
  .bm-kpi.is-active { outline: 1.5px solid var(--bm-good); }
  .bm-kpi-lbl { font-size: 9.5px; color: var(--bm-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bm-kpi-val { font-size: 13px; font-weight: 700; margin-top: 1px; line-height: 1.15; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Segmented Tabs */
  .bm-tabs {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 2.5px;
    border-radius: 999px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
  }
  .bm-tab {
    flex: 1 1 auto;
    border: none;
    background: transparent;
    color: var(--bm-sub);
    font-family: inherit;
    font-size: 10.6px;
    font-weight: 600;
    height: 25px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3.5px;
    padding: 0 6px;
    min-width: 0;
    transition: background 0.16s ease, color 0.16s ease;
  }
  .bm-tab ha-icon { --mdc-icon-size: 13px; flex-shrink: 0; }
  .bm-tab span.t-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bm-tab.active {
    background: var(--bm-seg-active);
    box-shadow: var(--bm-rim);
    color: var(--bm-text);
  }
  .bm-tab-badge {
    background: var(--bm-crit);
    color: #fff;
    font-size: 9.5px;
    font-weight: 700;
    border-radius: 999px;
    padding: 1px 5px;
    line-height: 1.2;
    flex-shrink: 0;
  }
  @container (max-width: 395px) {
    .bm-tab ha-icon { display: none; }
  }

  .bm-toolbar { display: flex; align-items: center; gap: 6px; }
  .bm-search {
    flex: 1;
    min-width: 0;
    height: 30px;
    border-radius: 999px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    display: flex;
    align-items: center;
    padding: 0 10px;
    gap: 6px;
  }
  .bm-search ha-icon { --mdc-icon-size: 15px; color: var(--bm-sub); flex-shrink: 0; }
  .bm-search input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--bm-text);
    font-family: inherit;
    font-size: 12px;
  }
  .bm-search input::placeholder { color: var(--bm-muted); }
  .bm-clear-btn {
    border: none;
    background: transparent;
    color: var(--bm-sub);
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
  }
  .bm-grp-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .bm-chips { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .bm-chip {
    border: none;
    height: 23px;
    padding: 0 8px;
    border-radius: 999px;
    font-family: inherit;
    font-size: 10.5px;
    font-weight: 600;
    background: var(--bm-tile);
    color: var(--bm-sub);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .bm-chip.active {
    background: color-mix(in srgb, var(--bm-good) 20%, var(--bm-pill));
    color: var(--bm-text);
    box-shadow: var(--bm-rim);
  }
  .bm-chip.filter-reset {
    background: color-mix(in srgb, var(--bm-warn) 22%, var(--bm-pill));
    color: var(--bm-text);
  }

  /* Collapsible list groups */
  .bm-groups { display: flex; flex-direction: column; gap: 5px; }
  .bm-group {
    border-radius: 13px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    overflow: hidden;
  }
  .bm-group-head {
    appearance: none;
    border: none;
    background: transparent;
    font: inherit;
    color: inherit;
    text-align: left;
    width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5.5px 9px;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s ease;
  }
  .bm-group-head:hover { background: var(--bm-tile-hover); }
  .bm-group-icon {
    width: 24px;
    height: 24px;
    border-radius: 8px;
    background: var(--bm-pill);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .bm-group-icon ha-icon { --mdc-icon-size: 14px; }
  .bm-group-title {
    flex: 1;
    min-width: 0;
    font-size: 12.2px;
    font-weight: 650;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bm-group-cnt {
    font-size: 10px;
    font-weight: 600;
    color: var(--bm-sub);
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--bm-pill);
  }
  .bm-mini-dots { display: inline-flex; align-items: center; gap: 2.5px; }
  .bm-mini-dot { width: 5.5px; height: 10px; border-radius: 3px; opacity: 0.92; }
  .bm-group-worst { font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .bm-group-chev {
    --mdc-icon-size: 16px;
    color: var(--bm-sub);
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .bm-group.is-open .bm-group-chev { transform: rotate(180deg); }
  .bm-group-body {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .bm-group.is-open .bm-group-body { grid-template-rows: 1fr; }
  .bm-group-inner {
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 0 6px;
  }
  .bm-group.is-open .bm-group-inner { padding: 2px 6px 7px; }

  /* Compact Device Rows & Forecast Bar */
  .bm-row-wrap { border-radius: 11px; overflow: hidden; }
  .bm-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 7px;
    border-radius: 11px;
    cursor: pointer;
    transition: background 0.14s ease;
  }
  .bm-row:hover { background: var(--bm-tile-hover); }
  .bm-cell-box { width: 32px; height: 32px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
  .bm-main { flex: 1; min-width: 0; }
  .bm-name {
    font-size: 12.5px;
    font-weight: 620;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bm-meta {
    font-size: 10.4px;
    color: var(--bm-sub);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 1px;
  }
  .bm-life-bar {
    height: 3px;
    border-radius: 999px;
    background: var(--bm-track);
    margin-top: 4px;
    overflow: hidden;
    display: flex;
  }
  .bm-life-fill { height: 100%; border-radius: 999px; transition: width 0.3s ease; }

  .bm-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
  .bm-eta-tag {
    appearance: none;
    border: none;
    font-family: inherit;
    line-height: 1.4;
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--bm-pill);
    color: var(--bm-sub);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    white-space: nowrap;
  }
  .bm-eta-tag.urgent { color: var(--bm-crit); background: color-mix(in srgb, var(--bm-crit) 15%, var(--bm-pill)); }
  .bm-eta-tag.soon { color: var(--bm-warn); background: color-mix(in srgb, var(--bm-warn) 15%, var(--bm-pill)); }
  .bm-eta-tag.charging { color: var(--bm-chg); background: color-mix(in srgb, var(--bm-chg) 16%, var(--bm-pill)); }
  .bm-lvl {
    font-size: 13.5px;
    font-weight: 740;
    min-width: 35px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .bm-mini-act {
    border: none;
    height: 24px;
    min-width: 24px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--bm-pill);
    color: var(--bm-sub);
    font-family: inherit;
    font-size: 10.5px;
    font-weight: 650;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .bm-mini-act ha-icon { --mdc-icon-size: 13px; }
  .bm-mini-act:hover { background: var(--bm-pill-hover); color: var(--bm-text); }
  .bm-mini-act.confirming { background: var(--bm-good); color: #fff; padding: 0 8px; }

  /* Device details drawer */
  .bm-drawer {
    margin: 2px 6px 6px;
    padding: 8px 10px;
    border-radius: 12px;
    background: var(--bm-pill);
    box-shadow: var(--bm-rim);
    font-size: 11px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bm-drw-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
    gap: 5px 10px;
  }
  .bm-drw-k { font-size: 9.8px; color: var(--bm-sub); }
  .bm-drw-v { font-size: 11.2px; font-weight: 630; font-variant-numeric: tabular-nums; }
  .bm-drw-note {
    padding: 5px 8px;
    border-radius: 8px;
    background: var(--bm-tile);
    color: var(--bm-text);
    font-size: 10.8px;
  }
  .bm-drw-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: wrap; }

  /* Inventory & Forecast Showcase */
  .bm-banner {
    padding: 8px 10px;
    border-radius: 13px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bm-banner-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11.5px; font-weight: 650; }
  .bm-tag-row { display: flex; flex-wrap: wrap; gap: 5px; }
  .bm-buy-pill {
    appearance: none;
    border: none;
    font-family: inherit;
    font-size: 10.8px;
    font-weight: 650;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--bm-pill);
    color: var(--bm-text);
    box-shadow: var(--bm-rim);
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .bm-buy-pill.is-btn {
    cursor: pointer;
    transition: transform 0.14s ease, filter 0.14s ease;
  }
  .bm-buy-pill.is-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }
  .bm-buy-pill.is-btn:active { transform: scale(0.95); }
  .bm-buy-pill.is-selected { outline: 1.6px solid currentColor; outline-offset: 1px; }
  .bm-buy-pill.buy-now { color: var(--bm-crit); background: color-mix(in srgb, var(--bm-crit) 15%, var(--bm-pill)); }
  .bm-buy-pill.chg-now { color: var(--bm-chg); background: color-mix(in srgb, var(--bm-chg) 15%, var(--bm-pill)); }
  .bm-buy-pill.plan-30d { color: var(--bm-warn); background: color-mix(in srgb, var(--bm-warn) 15%, var(--bm-pill)); }

  .bm-inv-hint {
    font-size: 10.4px;
    color: var(--bm-sub);
    line-height: 1.32;
    padding: 0 2px;
  }
  .bm-inv-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
    gap: 7px;
  }
  .bm-inv-tile {
    appearance: none;
    border: none;
    font: inherit;
    color: inherit;
    text-align: left;
    width: 100%;
    box-sizing: border-box;
    padding: 8px 9px;
    border-radius: 13px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    transition: transform 0.15s ease, background 0.15s ease;
  }
  .bm-inv-tile:hover { transform: translateY(-1.5px); background: var(--bm-tile-hover); }
  .bm-inv-info { min-width: 0; flex: 1; }
  .bm-inv-type { font-size: 11.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bm-inv-sub { font-size: 10px; color: var(--bm-sub); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .bm-empty { padding: 12px 8px; text-align: center; font-size: 11.8px; color: var(--bm-sub); }
  .bm-toast {
    padding: 6px 11px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    text-align: center;
    background: color-mix(in srgb, var(--bm-good) 24%, var(--bm-pill));
    box-shadow: var(--bm-rim);
  }
  .bm-copy-fallback {
    padding: 7px 9px;
    border-radius: 12px;
    background: var(--bm-tile);
    box-shadow: var(--bm-rim);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .bm-copy-fallback-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 10.6px;
    font-weight: 600;
    color: var(--bm-sub);
  }
  .bm-copy-area {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid var(--bm-border);
    border-radius: 8px;
    background: var(--bm-pill);
    color: var(--bm-text);
    font-family: inherit;
    font-size: 11px;
    line-height: 1.35;
    padding: 6px 8px;
    resize: none;
    outline: none;
  }
`;

const BADGE_CSS = `
  :host { display: inline-block; }
  :host([hidden]), [hidden] { display: none !important; }
  .bm-b {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 11px;
    border-radius: 999px;
    background: var(--b-bg, rgba(16, 19, 29, 0.76));
    color: var(--b-fg, #f3f5f9);
    backdrop-filter: var(--b-blur, blur(18px) saturate(1.4));
    -webkit-backdrop-filter: var(--b-blur, blur(18px) saturate(1.4));
    box-shadow: 0.5px 0.5px 1px rgba(255, 255, 255, 0.34) inset, 0 2px 8px rgba(0, 0, 0, 0.12);
    border: 1px solid var(--b-border, rgba(255, 255, 255, 0.12));
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    user-select: none;
    font-variant-numeric: tabular-nums;
  }
  .bm-b ha-icon { --mdc-icon-size: 16px; color: var(--b-col, #34d399); }
  .bm-b:focus-visible { outline: 1.8px solid var(--b-col, #38bdf8); outline-offset: 2px; }
`;

const ADOPTED_SHEETS = new Map();

function adoptStyles(shadowRoot, cacheKey, cssText) {
  if (!shadowRoot || shadowRoot._bmStyled) return;
  if (
    typeof CSSStyleSheet !== "undefined" &&
    typeof CSSStyleSheet.prototype.replaceSync === "function" &&
    Array.isArray(shadowRoot.adoptedStyleSheets)
  ) {
    let sheet = ADOPTED_SHEETS.get(cacheKey);
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(cssText);
      ADOPTED_SHEETS.set(cacheKey, sheet);
    }
    shadowRoot.adoptedStyleSheets = [sheet];
    shadowRoot._bmStyled = true;
    return;
  }
  if (typeof document !== "undefined" && typeof document.createElement === "function" && typeof shadowRoot.prepend === "function") {
    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-bm-sheet", cacheKey);
    styleEl.textContent = cssText;
    shadowRoot.prepend(styleEl);
    shadowRoot._bmStyled = true;
  } else {
    shadowRoot._bmFallbackCss = cssText;
    shadowRoot._bmStyled = true;
  }
}

function setSlotHtml(el, html) {
  if (!el || el._lastHtml === html) return false;
  el._lastHtml = html;
  el.innerHTML = html;
  return true;
}

function normalizeLegacyTab(tab) {
  if (tab === "all" || tab === "maintenance") return "overview";
  if (tab === "drain") return "forecast";
  if (tab === "type") return "inventory";
  if (["overview", "attention", "forecast", "inventory"].includes(tab)) return tab;
  return "overview";
}

class BatteryManagerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._els = null;
    this._config = {};
    this._hass = null;
    this._summary = null;
    this._activeTab = "attention";
    this._groupBy = "status";
    this._attGroupBy = "status";
    this._manualFold = null;
    this._groupOverrides = new Map();
    this._statusFilter = "";
    this._typeFilter = "";
    this._attSubFilter = "";
    this._searchOpen = false;
    this._searchQuery = "";
    this._drawerEntity = "";
    this._confirmEntity = "";
    this._confirmTimer = null;
    this._copyDone = false;
    this._copyTimer = null;
    this._todoDone = false;
    this._todoBusy = false;
    this._todoTimer = null;
    this._manualCopyText = "";
    this._toast = "";
    this._toastTimer = null;
    this._sleepWatchTimer = null;
    this._lastStatesRef = null;
    this._lastEntitiesRef = null;
    this._lastDevicesRef = null;
    this._lastAreasRef = null;
    this._lastTelemetryTs = 0;
    this._lastDarkFlag = "";
    this._lastLang = "";
    this._lastSig = "";
    this._initDelegatedEvents();
  }

  connectedCallback() {
    CUSTOM_LOCALE_SUBSCRIBERS.add(this);
    if (this._config?.custom_locale_url) {
      ensureCustomLocaleLoaded(this._config.custom_locale_url);
    }
    if (this._hass) {
      const darkNow = detectIsDarkMode(this._hass, this) ? "D" : "L";
      if (darkNow !== this._lastDarkFlag) {
        this._lastStatesRef = null;
        this.hass = this._hass;
      }
    }
    if (!this._sleepWatchTimer) {
      this._sleepWatchTimer = setInterval(() => {
        if (this._hass && this._summary?.items?.some((it) => it.isSleeping)) {
          this._lastStatesRef = null;
          this.hass = this._hass;
        }
      }, 60000);
    }
  }

  disconnectedCallback() {
    CUSTOM_LOCALE_SUBSCRIBERS.delete(this);
    if (this._sleepWatchTimer) {
      clearInterval(this._sleepWatchTimer);
      this._sleepWatchTimer = null;
    }
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    if (this._confirmTimer) {
      clearTimeout(this._confirmTimer);
      this._confirmTimer = null;
    }
    if (this._copyTimer) {
      clearTimeout(this._copyTimer);
      this._copyTimer = null;
    }
    if (this._todoTimer) {
      clearTimeout(this._todoTimer);
      this._todoTimer = null;
    }
  }

  _onCustomLocaleReady(loadedUrl) {
    if (normalizeCustomLocaleUrl(this._config?.custom_locale_url) !== loadedUrl) return;
    this._lastStatesRef = null;
    this._lastLang = "";
    this._lastSig = "";
    if (this._hass) {
      this.hass = this._hass;
    } else {
      this._render();
    }
  }

  static getStubConfig() {
    return {
      type: "custom:battery-manager-card",
      theme_preset: "auto",
      display_mode: "middle",
      lists_collapsed: true,
      group_by: "status",
      default_tab: "attention",
      threshold: 20,
      charge_threshold: 15,
      warning_threshold: 35,
      offline_grace_hours: 3,
      stale_days: 5,
      enable_chemistry_estimate: true,
      ambient_pulse: true,
      hide_if_all_good: false
    };
  }

  static getConfigForm() {
    return buildBatteryCardConfigForm();
  }

  get lang() {
    return resolveLang(this._hass, this._config.language, this._config.custom_locale_url);
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const legacyFolded = config.start_folded === true ? "compact" : undefined;
    this._config = {
      theme_preset: "auto",
      display_mode: legacyFolded || "middle",
      lists_collapsed: true,
      group_by: "status",
      default_tab: "attention",
      threshold: 20,
      charge_threshold: 15,
      warning_threshold: 35,
      offline_grace_hours: 3,
      stale_days: 5,
      enable_chemistry_estimate: true,
      ambient_pulse: true,
      hide_if_all_good: false,
      todo_entity: "",
      language: "auto",
      custom_locale_url: "",
      ...config
    };
    if (this._config.custom_locale_url) {
      ensureCustomLocaleLoaded(this._config.custom_locale_url);
    }
    this._activeTab = normalizeLegacyTab(this._config.default_tab);
    this._groupBy = ["status", "area", "type", "flat"].includes(this._config.group_by)
      ? this._config.group_by
      : "status";
    this._attGroupBy = "status";
    this._manualFold = null;
    this._groupOverrides = new Map();
    this._lastStatesRef = null;
    this._lastSig = "";
    if (this._hass) {
      this._summary = collectBatteriesTelemetry(this._hass, this._config, this.lang);
      this._render();
    }
  }

  set hass(hass) {
    this._hass = hass;
    const lang = this.lang;
    const darkFlag = detectIsDarkMode(hass, this) ? "D" : "L";
    const entitiesRef = hass?.entities || null;
    const devicesRef = hass?.devices || null;
    const areasRef = hass?.areas || null;
    const sameContext =
      entitiesRef === this._lastEntitiesRef &&
      devicesRef === this._lastDevicesRef &&
      areasRef === this._lastAreasRef &&
      darkFlag === this._lastDarkFlag &&
      lang === this._lastLang;

    const now = Date.now();
    if (hass?.states && sameContext && this._summary && now - this._lastTelemetryTs < TELEMETRY_REFRESH_MS) {
      if (hass.states === this._lastStatesRef) {
        return;
      }
      if (this._lastStatesRef !== null && !hasWatchedStatesChanged(hass, this._summary)) {
        this._lastStatesRef = hass.states;
        return;
      }
    }
    this._lastStatesRef = hass?.states || null;
    this._lastEntitiesRef = entitiesRef;
    this._lastDevicesRef = devicesRef;
    this._lastAreasRef = areasRef;
    this._lastDarkFlag = darkFlag;
    this._lastLang = lang;
    this._lastTelemetryTs = now;

    const summary = collectBatteriesTelemetry(hass, this._config, lang);
    this._summary = summary;

    if (this._config.hide_if_all_good && summary.totalProblems === 0) {
      this.hidden = true;
      this.style.display = "none";
      this._lastSig = "hidden";
      return;
    }
    if (this.hidden) this.hidden = false;
    this.style.display = "block";

    const sig =
      `${darkFlag}|${lang}|` +
      summary.items
        .map((b) => `${b.entity_id}:${b.name}:${b.area}:${b.typeStr}:${b.level}:${b.status}:${b.isSleeping}:${b.isCharging}:${b.chargerType || ""}:${b.lastReplacedMs || 0}:${b.note}`)
        .join("|");

    if (sig === this._lastSig) return;
    this._lastSig = sig;
    this._render();
  }

  _isCardFolded(summary) {
    if (this._manualFold !== null) return this._manualFold;
    const mode = this._config.display_mode || "middle";
    if (mode === "compact") return true;
    if (mode === "smart") {
      const hasUrgentForecast = summary.nearestEtaDays !== null && summary.nearestEtaDays <= 7;
      return summary.totalProblems === 0 && !hasUrgentForecast;
    }
    return false;
  }

  _showToast(msg) {
    this._toast = msg;
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._render();
    this._toastTimer = setTimeout(() => {
      this._toast = "";
      this._renderNoticesOnly();
    }, 2800);
  }

  async _handleReplaceBattery(item, ev) {
    ev.stopPropagation();
    if (!this._hass || !item) return;
    const lang = this.lang;

    if (this._confirmEntity !== item.entity_id) {
      this._confirmEntity = item.entity_id;
      if (this._confirmTimer) clearTimeout(this._confirmTimer);
      this._render();
      this._confirmTimer = setTimeout(() => {
        this._confirmEntity = "";
        this._render();
      }, 3500);
      return;
    }

    this._confirmEntity = "";
    if (this._confirmTimer) clearTimeout(this._confirmTimer);

    try {
      let called = false;
      if (this._hass.states) {
        for (const [eid, st] of Object.entries(this._hass.states)) {
          if (!eid.startsWith("button.") || !eid.includes("battery_replaced")) continue;
          const bDev = st?.attributes?.device_id || this._hass.entities?.[eid]?.device_id || "";
          const bSrc = st?.attributes?.source_entity_id || "";
          if ((item.source_entity_id && bSrc === item.source_entity_id) || (!item.source_entity_id && item.device_id && bDev === item.device_id)) {
            await this._hass.callService("button", "press", { entity_id: eid });
            called = true;
            break;
          }
        }
      }
      if (!called) {
        if (item.source_entity_id) {
          try {
            await this._hass.callService("battery_notes", "set_battery_replaced", {
              source_entity_id: item.source_entity_id
            });
            called = true;
          } catch (_srcErr) {
            if (item.device_id) {
              await this._hass.callService("battery_notes", "set_battery_replaced", { device_id: item.device_id });
              called = true;
            } else {
              throw _srcErr;
            }
          }
        } else if (item.device_id) {
          await this._hass.callService("battery_notes", "set_battery_replaced", { device_id: item.device_id });
          called = true;
        }
      }
      if (called) {
        this._showToast(tr(lang, item.isRechargeable ? "toast_charged" : "toast_replaced", item.name));
      } else {
        this._showToast(tr(lang, "toast_replace_err"));
      }
    } catch (_err) {
      this._showToast(tr(lang, "toast_replace_err"));
    }
  }

  _buildShoppingEntries(summary, lang) {
    const entries = [];
    for (const [t, q] of Object.entries(summary.typesToBuy)) {
      const matched = summary.items
        .filter((it) => !it.isRechargeable && it.status === "critical" && it.type === t)
        .map((it) => it.name);
      entries.push({
        type: t,
        qty: q,
        urgent: true,
        todoLabel: `${t} — ${q} ${tr(lang, "pcs")}`,
        copyLine: `• ${t}: ${q} ${tr(lang, "pcs")} (${tr(lang, "st_critical")})`,
        devicesNote: matched.join(", ")
      });
    }
    for (const [t, q] of Object.entries(summary.typesForecast30d)) {
      if (summary.typesToBuy[t]) continue;
      const matched = summary.items
        .filter(
          (it) =>
            !it.isRechargeable &&
            it.type === t &&
            it.forecast?.hasForecast &&
            it.forecast.daysToThreshold > 0 &&
            it.forecast.daysToThreshold <= 30
        )
        .map((it) => it.name);
      entries.push({
        type: t,
        qty: q,
        urgent: false,
        todoLabel: `${t} — ${q} ${tr(lang, "pcs")} (≤30 ${tr(lang, "days_short")})`,
        copyLine: `• ${t}: ${q} ${tr(lang, "pcs")} (≤30 ${tr(lang, "days_short")})`,
        devicesNote: matched.join(", ")
      });
    }
    return entries;
  }

  async _handleAddTodoShoppingList(summary, ev) {
    ev.stopPropagation();
    if (this._todoBusy || !this._hass) return;
    const lang = this.lang;
    const entries = this._buildShoppingEntries(summary, lang);
    if (!entries.length) return;

    const target = resolveTodoTarget(this._hass, this._config);
    if (!target) {
      this._showToast(tr(lang, "inv_todo_err"));
      return;
    }

    this._todoBusy = true;
    try {
      let toAdd = entries;
      if (target.domain === "todo" && typeof this._hass.callWS === "function") {
        try {
          const wsRes = await this._hass.callWS({
            type: "call_service",
            domain: "todo",
            service: "get_items",
            service_data: { status: ["needs_action"] },
            target: { entity_id: target.entityId },
            return_response: true
          });
          const rawItems = wsRes?.response?.[target.entityId]?.items;
          if (Array.isArray(rawItems)) {
            const openTexts = rawItems.map((it) => String(it?.summary || "").trim().toLowerCase());
            toAdd = entries.filter((entry) => {
              const tLow = entry.type.toLowerCase();
              const lblLow = entry.todoLabel.toLowerCase();
              return !openTexts.some(
                (s) =>
                  s === lblLow ||
                  s === tLow ||
                  s.startsWith(`${tLow} `) ||
                  s.startsWith(`${tLow}:`) ||
                  s.startsWith(`${tLow}—`) ||
                  s.startsWith(`• ${tLow}`)
              );
            });
          }
        } catch (_wsErr) {
          // Proceed with direct add_item if get_items WS call is unsupported
        }
      }

      if (toAdd.length === 0) {
        this._todoDone = true;
        if (this._todoTimer) clearTimeout(this._todoTimer);
        this._todoTimer = setTimeout(() => {
          this._todoDone = false;
          this._render();
        }, 2600);
        this._showToast(tr(lang, "inv_todo_exists"));
        return;
      }

      if (target.domain === "todo") {
        const supFeat = Number(target.stateObj?.attributes?.supported_features ?? 0);
        const canSetDesc = (supFeat & TODO_FEATURE_SET_DESCRIPTION) === TODO_FEATURE_SET_DESCRIPTION;
        for (const entry of toAdd) {
          const payload = { entity_id: target.entityId, item: entry.todoLabel };
          if (canSetDesc && entry.devicesNote) {
            payload.description = entry.devicesNote;
          }
          try {
            await this._hass.callService("todo", "add_item", payload);
          } catch (firstErr) {
            if (payload.description) {
              await this._hass.callService("todo", "add_item", {
                entity_id: target.entityId,
                item: entry.todoLabel
              });
            } else {
              throw firstErr;
            }
          }
        }
      } else {
        for (const entry of toAdd) {
          await this._hass.callService("shopping_list", "add_item", { name: entry.todoLabel });
        }
      }

      this._todoDone = true;
      if (this._todoTimer) clearTimeout(this._todoTimer);
      this._todoTimer = setTimeout(() => {
        this._todoDone = false;
        this._render();
      }, 2600);
      this._showToast(tr(lang, "inv_todo_added", toAdd.length));
    } catch (_err) {
      this._showToast(tr(lang, "inv_todo_err"));
    } finally {
      this._todoBusy = false;
    }
  }

  async _handleCopyShoppingList(summary, ev) {
    ev.stopPropagation();
    const lang = this.lang;
    const lines = this._buildShoppingEntries(summary, lang).map((e) => e.copyLine);
    const text = lines.join("\n");
    if (!text) return;
    const copied = await copyTextToClipboard(text);
    if (copied) {
      this._manualCopyText = "";
      this._copyDone = true;
      if (this._copyTimer) clearTimeout(this._copyTimer);
      this._copyTimer = setTimeout(() => {
        this._copyDone = false;
        this._render();
      }, 2600);
      this._showToast(`✓ ${tr(lang, "inv_copied")}`);
    } else {
      this._copyDone = false;
      this._manualCopyText = text;
      this._render();
      const area = this.shadowRoot?.querySelector(".bm-copy-area");
      if (area) {
        area.focus();
        area.select();
      }
    }
  }

  _filterItems(items, applyAttSub = false) {
    const q = this._searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (this._statusFilter && it.status !== this._statusFilter) return false;
      if (this._typeFilter && it.type !== this._typeFilter) return false;
      if (applyAttSub && this._attSubFilter) {
        if (this._attSubFilter === "low_disp" && !(it.status === "critical" && !it.isRechargeable)) return false;
        if (this._attSubFilter === "charge" && !(it.status === "critical" && it.isRechargeable)) return false;
        if (this._attSubFilter === "charging" && !it.isCharging) return false;
        if (this._attSubFilter === "offline" && (it.isAvailable || it.isSleeping)) return false;
        if (this._attSubFilter === "stale" && !(it.isAvailable && it.isStale)) return false;
      }
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.entity_id.toLowerCase().includes(q) ||
        it.area.toLowerCase().includes(q) ||
        it.typeStr.toLowerCase().includes(q) ||
        it.note.toLowerCase().includes(q)
      );
    });
  }

  _buildGroups(items, groupBy, lang) {
    const map = new Map();
    const ensure = (key, title, icon) => {
      if (!map.has(key)) map.set(key, { key, title, icon, items: [] });
      return map.get(key);
    };

    if (groupBy === "status") {
      const orderKeys = [
        "st:need_replace",
        "st:need_charge",
        "st:offline",
        "st:charging",
        "st:warn_replace",
        "st:warn_charge",
        "st:good"
      ];
      for (const it of items) {
        if (it.status === "critical") {
          if (it.isRechargeable) {
            ensure("st:need_charge", tr(lang, "st_need_charge"), "mdi:battery-charging-low").items.push(it);
          } else {
            ensure("st:need_replace", tr(lang, "st_need_replace"), "mdi:battery-alert-variant-outline").items.push(it);
          }
        } else if (it.status === "offline") {
          ensure("st:offline", tr(lang, "st_offline"), "mdi:lan-disconnect").items.push(it);
        } else if (it.status === "charging") {
          ensure("st:charging", tr(lang, "st_charging"), "mdi:battery-charging-high").items.push(it);
        } else if (it.status === "warning") {
          if (it.isRechargeable) {
            ensure("st:warn_charge", tr(lang, "st_warn_charge"), "mdi:battery-clock-outline").items.push(it);
          } else {
            ensure("st:warn_replace", tr(lang, "st_warning"), "mdi:clock-alert-outline").items.push(it);
          }
        } else {
          ensure("st:good", tr(lang, "st_good"), "mdi:shield-check-outline").items.push(it);
        }
      }
      return orderKeys.filter((k) => map.has(k)).map((k) => map.get(k));
    } else if (groupBy === "type") {
      for (const it of items) {
        const icon = it.shape === "coin" ? "mdi:circle-double" : it.isRechargeable ? "mdi:battery-charging" : "mdi:battery";
        ensure(`tp:${it.type}`, it.type, icon).items.push(it);
      }
    } else {
      for (const it of items) {
        const area = it.area || tr(lang, "area_unassigned");
        ensure(`ar:${area}`, area, it.area ? "mdi:home-floor-1" : "mdi:devices").items.push(it);
      }
    }

    const groups = Array.from(map.values());
    if (groupBy !== "status") {
      const rank = { critical: 0, offline: 1, charging: 2, warning: 3, good: 4 };
      groups.sort((ga, gb) => {
        const wa = Math.min(...ga.items.map((i) => rank[i.status] ?? 4));
        const wb = Math.min(...gb.items.map((i) => rank[i.status] ?? 4));
        if (wa !== wb) return wa - wb;
        return ga.title.localeCompare(gb.title);
      });
    }
    return groups;
  }

  _renderDeviceRow(it, lang, showForecastDetail = false, hideArea = false, hideSingleType = false) {
    const fc = it.forecast;
    const etaStr = formatEtaBadge(lang, fc, it.isRechargeable);
    const etaTone = fc?.horizon === "now" || fc?.horizon === "week" ? "urgent" : fc?.horizon === "month" ? "soon" : "";
    const barColor =
      it.isCharging
        ? "var(--bm-chg)"
        : it.status === "critical"
          ? "var(--bm-crit)"
          : it.status === "warning"
            ? "var(--bm-warn)"
            : it.status === "offline"
              ? "var(--bm-off)"
              : "var(--bm-good)";
    const lvlColor = barColor;
    const lvlText = it.isAvailable && !isNaN(it.level) ? `${Math.round(it.level)}%` : "—";
    const pctWidth = it.isAvailable && !isNaN(it.level) ? Math.max(4, Math.min(100, it.level)) : 0;

    const metaParts = [];
    if (!(hideSingleType && it.qty === 1)) metaParts.push(it.typeStr);
    if (it.area && !hideArea) metaParts.push(it.area);
    if (it.isCharging) {
      metaParts.push(`⚡ ${tr(lang, "st_charging")}${it.chargerType ? ` (${it.chargerType})` : ""}`);
    } else if (!it.isAvailable && !it.isSleeping) {
      metaParts.push(tr(lang, "st_offline"));
    } else if (it.isStale) {
      metaParts.push(tr(lang, "stale_ago", it.daysSinceReport));
    } else if (showForecastDetail && fc?.hasForecast) {
      if (fc.dailyDrain > 0) {
        const dtStr = fc.predictedDate ? formatShortDate(fc.predictedDate, lang, fc.daysToThreshold > 280) : "";
        metaParts.push(`${fc.dailyDrain.toFixed(2)}${tr(lang, "per_day")}${dtStr ? ` · ${dtStr}` : ""}`);
      } else {
        metaParts.push(tr(lang, it.isRechargeable ? "st_need_charge" : "st_need_replace"));
      }
    } else if (it.lastReplacedRaw) {
      metaParts.push(formatShortDate(it.lastReplacedRaw, lang, true));
    }
    if (it.isSleeping && !it.isCharging) {
      metaParts.push(tr(lang, "sleep_cached"));
    }

    const isConfirm = this._confirmEntity === it.entity_id;
    const markLabelKey = it.isRechargeable ? "drw_mark_charged" : "drw_mark_replaced";
    const quickReplaceBtn =
      it.status === "critical" || it.status === "warning" || isConfirm
        ? `<button class="bm-mini-act ${isConfirm ? "confirming" : ""}" data-replace-eid="${escapeHtml(it.entity_id)}"
            title="${escapeHtml(tr(lang, markLabelKey))}">
            ${isConfirm ? escapeHtml(tr(lang, "drw_confirm")) : `<ha-icon icon="${it.isRechargeable ? "mdi:battery-charging-100" : "mdi:autorenew"}"></ha-icon>`}
          </button>`
        : "";

    const isDrawerOpen = this._drawerEntity === it.entity_id;
    let drawerHtml = "";
    if (isDrawerOpen) {
      const replDate = it.lastReplacedRaw ? formatShortDate(it.lastReplacedRaw, lang, true) : tr(lang, "never_replaced");
      const repDate = it.lastReportedRaw ? formatShortDate(it.lastReportedRaw, lang, true) : "—";
      const drainTxt =
        fc?.hasForecast && fc.dailyDrain > 0
          ? `${fc.dailyDrain.toFixed(2)}${tr(lang, "per_day")} (${tr(lang, fc.source === "history" ? "eta_hist_hint" : "eta_chem_hint")})`
          : tr(lang, "eta_no_data");
      const etaFull =
        fc?.hasForecast && fc.predictedDate && fc.daysToThreshold > 0
          ? `${etaStr} · ${formatShortDate(fc.predictedDate, lang, true)}`
          : etaStr;

      drawerHtml = `<div class="bm-drawer">
        <div class="bm-drw-grid">
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, "drw_type"))}</div><div class="bm-drw-v">${escapeHtml(it.typeStr)}</div></div>
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, "drw_area"))}</div><div class="bm-drw-v">${escapeHtml(it.area || tr(lang, "area_unassigned"))}</div></div>
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, it.isRechargeable ? "drw_charged" : "drw_replaced"))}</div><div class="bm-drw-v">${escapeHtml(replDate)}</div></div>
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, "drw_drain"))}</div><div class="bm-drw-v">${escapeHtml(drainTxt)}</div></div>
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, "drw_eta"))}</div><div class="bm-drw-v">${escapeHtml(etaFull)}</div></div>
          <div><div class="bm-drw-k">${escapeHtml(tr(lang, "drw_reported"))}</div><div class="bm-drw-v">${escapeHtml(repDate)}</div></div>
        </div>
        ${it.note ? `<div class="bm-drw-note"><b>${escapeHtml(tr(lang, "drw_note"))}:</b> ${escapeHtml(it.note)}</div>` : ""}
        <div class="bm-drw-actions">
          <button class="bm-mini-act" data-more-eid="${escapeHtml(it.entity_id)}" style="padding:0 9px;">
            <ha-icon icon="mdi:chart-line"></ha-icon>${escapeHtml(tr(lang, "drw_history"))}
          </button>
          <button class="bm-mini-act ${isConfirm ? "confirming" : ""}" data-replace-eid="${escapeHtml(it.entity_id)}" style="padding:0 9px;">
            <ha-icon icon="${it.isRechargeable ? "mdi:battery-charging-100" : "mdi:battery-sync"}"></ha-icon>${escapeHtml(tr(lang, isConfirm ? "drw_confirm" : markLabelKey))}
          </button>
        </div>
      </div>`;
    }

    const etaHintTitle =
      fc?.source === "history"
        ? tr(lang, "eta_hist_hint")
        : fc?.source === "chemistry"
          ? tr(lang, "eta_chem_hint")
          : tr(lang, it.isRechargeable ? "st_need_charge" : "st_need_replace");

    return `<div class="bm-row-wrap">
      <div class="bm-row" data-row-eid="${escapeHtml(it.entity_id)}">
        <div class="bm-cell-box">${renderLiveBatterySvg(it, 31)}</div>
        <div class="bm-main">
          <div class="bm-name">${escapeHtml(it.name)}</div>
          <div class="bm-meta">${escapeHtml(metaParts.join(" · "))}</div>
          ${
            showForecastDetail && it.isAvailable
              ? `<div class="bm-life-bar"><div class="bm-life-fill" style="width:${pctWidth}%;background:${barColor};"></div></div>`
              : ""
          }
        </div>
        <div class="bm-right">
          ${
            it.isCharging
              ? `<button type="button" class="bm-eta-tag charging" aria-expanded="${isDrawerOpen ? "true" : "false"}" data-drawer-eid="${escapeHtml(it.entity_id)}">${escapeHtml(tr(lang, "chg_badge"))}</button>`
              : fc?.hasForecast && it.status !== "offline"
                ? `<button type="button" class="bm-eta-tag ${etaTone}" aria-expanded="${isDrawerOpen ? "true" : "false"}" data-drawer-eid="${escapeHtml(it.entity_id)}" title="${escapeHtml(etaHintTitle)}">${escapeHtml(fc.source === "chemistry" && fc.daysToThreshold > 0 ? (etaStr.startsWith("~") ? `≈ ${etaStr.slice(1)}` : `≈ ${etaStr}`) : etaStr)}</button>`
                : `<button type="button" class="bm-mini-act" aria-expanded="${isDrawerOpen ? "true" : "false"}" data-drawer-eid="${escapeHtml(it.entity_id)}">i</button>`
          }
          ${quickReplaceBtn}
          <span class="bm-lvl" style="color:${lvlColor}">${escapeHtml(lvlText)}</span>
        </div>
      </div>
      ${drawerHtml}
    </div>`;
  }

  _isDefaultOpenMode() {
    return (
      (this._config.lists_collapsed === false && this._config.display_mode === "expanded") ||
      this._searchQuery.trim().length > 0 ||
      Boolean(this._typeFilter) ||
      (this._activeTab === "attention" && Boolean(this._attSubFilter))
    );
  }

  _clearTransientClosedGroups() {
    if (this._config.lists_collapsed === false && this._config.display_mode === "expanded") return;
    for (const [k, isOpen] of Array.from(this._groupOverrides.entries())) {
      if (!isOpen) this._groupOverrides.delete(k);
    }
  }

  _pruneGroupOverrides(validKeys, prefix = "") {
    if (!this._groupOverrides.size || this._searchQuery.trim() || this._statusFilter || this._typeFilter || this._attSubFilter) {
      return;
    }
    const allowed = new Set(validKeys);
    for (const k of Array.from(this._groupOverrides.keys())) {
      if ((!prefix || k.startsWith(prefix)) && !allowed.has(k)) {
        this._groupOverrides.delete(k);
      }
    }
  }

  _isGroupOpen(key) {
    return this._groupOverrides.has(key) ? Boolean(this._groupOverrides.get(key)) : this._isDefaultOpenMode();
  }

  _toggleGroup(key) {
    this._groupOverrides.set(key, !this._isGroupOpen(key));
  }

  _renderAccordionCard(group, lang, showForecastDetail = false, hideArea = false) {
    const open = this._isGroupOpen(group.key);
    const first = group.items[0];
    const firstAvail = group.items.find((b) => b.isAvailable && !isNaN(b.level));
    const worstTone =
      first?.status === "critical"
        ? "var(--bm-crit)"
        : first?.status === "offline"
          ? "var(--bm-off)"
          : first?.isCharging || first?.status === "charging"
            ? "var(--bm-chg)"
            : first?.status === "warning"
              ? "var(--bm-warn)"
              : "var(--bm-good)";
    const worstText =
      !first
        ? ""
        : showForecastDetail && firstAvail?.forecast?.hasForecast
          ? formatEtaBadge(lang, firstAvail.forecast, firstAvail.isRechargeable)
          : firstAvail
            ? `${Math.round(firstAvail.level)}%`
            : "—";

    const dots = group.items
      .slice(0, 5)
      .map((b) => {
        const col =
          b.isCharging
            ? "var(--bm-chg)"
            : b.status === "critical"
              ? "var(--bm-crit)"
              : b.status === "warning"
                ? "var(--bm-warn)"
                : b.status === "offline"
                  ? "var(--bm-off)"
                  : "var(--bm-good)";
        return `<span class="bm-mini-dot" style="background:${col}"></span>`;
      })
      .join("");

    return `<div class="bm-group ${open ? "is-open" : ""}">
      <button type="button" class="bm-group-head" aria-expanded="${open ? "true" : "false"}" data-grp-key="${escapeHtml(group.key)}">
        <span class="bm-group-icon" style="color:${worstTone}"><ha-icon icon="${escapeHtml(group.icon)}"></ha-icon></span>
        <span class="bm-group-title">${escapeHtml(group.title)}</span>
        <span class="bm-mini-dots">${dots}</span>
        <span class="bm-group-worst" style="color:${worstTone}">${escapeHtml(worstText)}</span>
        <span class="bm-group-cnt">${group.items.length}</span>
        <ha-icon class="bm-group-chev" icon="mdi:chevron-down"></ha-icon>
      </button>
      <div class="bm-group-body">
        <div class="bm-group-inner">
          ${group.items.map((it) => this._renderDeviceRow(it, lang, showForecastDetail, hideArea, group.key.startsWith("tp:"))).join("")}
        </div>
      </div>
    </div>`;
  }

  _renderShoppingButtonsHtml(lang) {
    const todoTarget = resolveTodoTarget(this._hass, this._config);
    const copyBtnLabel = tr(lang, this._copyDone ? "inv_copied_btn" : "inv_copy_btn");
    const copyBtnIcon = this._copyDone ? "mdi:check" : "mdi:content-copy";

    if (todoTarget) {
      const todoBtnLabel = tr(lang, this._todoDone ? "inv_todo_done_btn" : "inv_todo_btn");
      const todoBtnIcon = this._todoDone ? "mdi:check" : "mdi:cart-plus";
      const todoTitle = todoTarget.entityId ? `${tr(lang, "inv_todo_btn")} (${todoTarget.entityId})` : tr(lang, "inv_todo_btn");
      return `<div class="bm-chips" style="flex-shrink:0;">
        <button class="bm-mini-act ${this._todoDone ? "confirming" : ""}" data-add-todo="1" title="${escapeHtml(todoTitle)}" style="padding:0 8px;">
          <ha-icon icon="${todoBtnIcon}"></ha-icon>${escapeHtml(todoBtnLabel)}
        </button>
        <button class="bm-mini-act ${this._copyDone ? "confirming" : ""}" data-copy-list="1" title="${escapeHtml(copyBtnLabel)}">
          <ha-icon icon="${copyBtnIcon}"></ha-icon>${this._copyDone ? escapeHtml(copyBtnLabel) : ""}
        </button>
      </div>`;
    }

    return `<button class="bm-mini-act ${this._copyDone ? "confirming" : ""}" data-copy-list="1" style="padding:0 8px;">
      <ha-icon icon="${copyBtnIcon}"></ha-icon>${escapeHtml(copyBtnLabel)}
    </button>`;
  }

  _renderForecastTab(summary, lang) {
    const filtered = this._filterItems(summary.items).filter((i) => i.forecast?.hasForecast && i.status !== "offline");
    filtered.sort((a, b) => (a.forecast.daysToThreshold ?? 9999) - (b.forecast.daysToThreshold ?? 9999));

    const buy30Entries = [
      ...Object.entries(summary.typesToBuy).map(([t, q]) => ({ t, q, cls: "buy-now" })),
      ...Object.entries(summary.typesForecast30d)
        .filter(([t]) => !summary.typesToBuy[t])
        .map(([t, q]) => ({ t, q, cls: "plan-30d" }))
    ];

    const bannerHtml = `<div class="bm-banner">
      <div class="bm-banner-head">
        <span>⏳ ${escapeHtml(tr(lang, "forecast_summary_30d"))}</span>
        ${buy30Entries.length ? this._renderShoppingButtonsHtml(lang) : ""}
      </div>
      ${
        buy30Entries.length
          ? `<div class="bm-tag-row">${buy30Entries
              .map((e) => `<button class="bm-buy-pill is-btn ${e.cls}" data-inv-type="${escapeHtml(e.t)}">${escapeHtml(e.t)} · <b>${e.q} ${escapeHtml(tr(lang, "pcs"))}</b></button>`)
              .join("")}</div>`
          : `<div class="bm-meta">${escapeHtml(tr(lang, "forecast_all_calm"))}</div>`
      }
    </div>`;

    if (!filtered.length) {
      return `${bannerHtml}<div class="bm-empty">${escapeHtml(tr(lang, "no_forecast_items"))}</div>`;
    }

    const buckets = [
      {
        key: "hz:urgent",
        title: tr(lang, "hz_urgent"),
        icon: "mdi:lightning-bolt-circle",
        items: filtered.filter((i) => (i.forecast.daysToThreshold ?? 999) <= 7)
      },
      {
        key: "hz:month",
        title: tr(lang, "hz_month"),
        icon: "mdi:calendar-clock",
        items: filtered.filter((i) => i.forecast.daysToThreshold > 7 && i.forecast.daysToThreshold <= 30)
      },
      {
        key: "hz:safe",
        title: tr(lang, "hz_safe"),
        icon: "mdi:shield-sun-outline",
        items: filtered.filter((i) => i.forecast.daysToThreshold > 30)
      }
    ].filter((b) => b.items.length > 0);

    this._pruneGroupOverrides(buckets.map((b) => b.key), "hz:");
    return `${bannerHtml}<div class="bm-groups">${buckets
      .map((g) => this._renderAccordionCard(g, lang, true))
      .join("")}</div>`;
  }

  _renderInventoryTab(summary, lang) {
    const hasBuy = Object.keys(summary.typesToBuy).length > 0;
    const hasChg = Object.keys(summary.typesToCharge).length > 0;
    const plan30 = Object.entries(summary.typesForecast30d).filter(([t]) => !summary.typesToBuy[t]);
    const hasShopping = hasBuy || plan30.length > 0;

    const blocks = [];
    if (hasShopping) {
      const buyPills = [
        ...Object.entries(summary.typesToBuy).map(
          ([t, q]) => `<button class="bm-buy-pill is-btn buy-now" data-inv-type="${escapeHtml(t)}">🛒 ${escapeHtml(t)} · <b>${q} ${escapeHtml(tr(lang, "pcs"))}</b></button>`
        ),
        ...plan30.map(
          ([t, q]) => `<button class="bm-buy-pill is-btn plan-30d" data-inv-type="${escapeHtml(t)}">⏳ ${escapeHtml(t)} · <b>${q} ${escapeHtml(tr(lang, "pcs"))}</b></button>`
        )
      ].join("");

      blocks.push(`<div class="bm-banner">
        <div class="bm-banner-head">
          <span>${escapeHtml(hasBuy ? tr(lang, "inv_to_buy_now", this._config.threshold) : tr(lang, "inv_to_buy_30d"))}</span>
          ${this._renderShoppingButtonsHtml(lang)}
        </div>
        <div class="bm-tag-row">${buyPills}</div>
      </div>`);
    }

    if (hasChg) {
      const chgPills = Object.entries(summary.typesToCharge)
        .map(
          ([t, q]) => `<button class="bm-buy-pill is-btn chg-now" data-inv-type="${escapeHtml(t)}">⚡ ${escapeHtml(t)} · <b>${escapeHtml(tr(lang, "devices_cnt", q))}</b></button>`
        )
        .join("");
      blocks.push(`<div class="bm-banner">
        <div class="bm-banner-head">
          <span>⚡ ${escapeHtml(tr(lang, "inv_to_charge", this._config.charge_threshold))}</span>
        </div>
        <div class="bm-tag-row">${chgPills}</div>
      </div>`);
    }

    if (!blocks.length) {
      blocks.push(`<div class="bm-banner"><div class="bm-meta">✅ ${escapeHtml(tr(lang, "inv_all_stocked"))}</div></div>`);
    }
    const actionHtml = blocks.join("");

    const invEntries = Object.entries(summary.allTypesInventory).sort((a, b) => b[1].qty - a[1].qty);
    const tilesHtml = invEntries.length
      ? `<div class="bm-inv-grid">
          ${invEntries
            .map(([typeName, info]) => {
              const needNow = summary.typesToBuy[typeName] || summary.typesToCharge[typeName] || 0;
              const mockCell = {
                uidKey: `inv:${typeName}`,
                shape: info.shape,
                isAvailable: true,
                level: needNow > 0 ? 15 : 85,
                status: needNow > 0 ? "critical" : "good",
                isCharging: false
              };
              return `<button type="button" class="bm-inv-tile" data-inv-type="${escapeHtml(typeName)}" title="${escapeHtml(tr(lang, "inv_filter_tip"))}">
                ${renderLiveBatterySvg(mockCell, 32)}
                <div class="bm-inv-info">
                  <div class="bm-inv-type">${escapeHtml(typeName)}</div>
                  <div class="bm-inv-sub">${info.qty} ${escapeHtml(tr(lang, "pcs"))} · ${escapeHtml(tr(lang, "devices_cnt", info.devices))}</div>
                </div>
              </button>`;
            })
            .join("")}
        </div>`
      : `<div class="bm-empty">${escapeHtml(tr(lang, "no_forecast_items"))}</div>`;

    return `${actionHtml}<div class="bm-inv-hint">${escapeHtml(tr(lang, "inv_in_home"))} · ${escapeHtml(tr(lang, "inv_filter_tip"))}</div>${tilesHtml}`;
  }

  _renderMainListTab(summary, lang, onlyAttention) {
    const baseItems = onlyAttention
      ? summary.items.filter((i) => i.status !== "good")
      : summary.items;
    const filtered = this._filterItems(baseItems, onlyAttention);

    let banner = "";
    if (onlyAttention) {
      if (summary.totalProblems === 0 && summary.warningCount === 0 && summary.chargingCount === 0) {
        return `<div class="bm-banner"><div class="bm-meta" style="text-align:center;">✅ ${escapeHtml(tr(lang, "att_all_good"))}</div></div>`;
      }
      const tags = [];
      if (summary.lowDisposableCount > 0) {
        tags.push(`<button class="bm-buy-pill is-btn buy-now ${this._attSubFilter === "low_disp" ? "is-selected" : ""}" data-att-sub="low_disp">${escapeHtml(tr(lang, "att_banner_crit", summary.lowDisposableCount))}</button>`);
      }
      if (summary.needChargeCount > 0) {
        tags.push(`<button class="bm-buy-pill is-btn chg-now ${this._attSubFilter === "charge" ? "is-selected" : ""}" data-att-sub="charge">${escapeHtml(tr(lang, "att_banner_charge", summary.needChargeCount))}</button>`);
      }
      if (summary.chargingCount > 0) {
        tags.push(`<button class="bm-buy-pill is-btn chg-now ${this._attSubFilter === "charging" ? "is-selected" : ""}" data-att-sub="charging">${escapeHtml(tr(lang, "att_banner_charging", summary.chargingCount))}</button>`);
      }
      if (summary.offlineCount > 0) {
        tags.push(`<button class="bm-buy-pill is-btn ${this._attSubFilter === "offline" ? "is-selected" : ""}" data-att-sub="offline">${escapeHtml(tr(lang, "att_banner_offline", summary.offlineCount))}</button>`);
      }
      if (summary.staleCount > 0) {
        tags.push(`<button class="bm-buy-pill is-btn plan-30d ${this._attSubFilter === "stale" ? "is-selected" : ""}" data-att-sub="stale">${escapeHtml(tr(lang, "att_banner_stale", summary.staleCount))}</button>`);
      }
      if (tags.length) banner = `<div class="bm-tag-row">${tags.join("")}</div>`;
    }

    if (!filtered.length) {
      return `${banner}<div class="bm-empty">${escapeHtml(tr(lang, "att_all_good"))}</div>`;
    }

    const effGroupBy = onlyAttention ? (this._attGroupBy || "status") : this._groupBy;
    const hideArea = effGroupBy === "area";

    if (effGroupBy === "flat") {
      const flatGroup = {
        key: "flat:all",
        title: tr(lang, onlyAttention ? "tab_attention" : "tab_overview"),
        icon: "mdi:format-list-bulleted",
        items: filtered
      };
      return `${banner}<div class="bm-groups">${this._renderAccordionCard(flatGroup, lang, false, false)}</div>`;
    }

    const grpPrefix = effGroupBy === "type" ? "tp:" : effGroupBy === "area" ? "ar:" : "st:";
    const groups = this._buildGroups(filtered, effGroupBy, lang);
    if (!onlyAttention) {
      this._pruneGroupOverrides(groups.map((g) => g.key), grpPrefix);
    }
    return `${banner}<div class="bm-groups">${groups
      .map((g) => this._renderAccordionCard(g, lang, false, hideArea))
      .join("")}</div>`;
  }

  _shouldShowToolbar(summary) {
    if (this._activeTab === "inventory") return false;
    const hasFilter = Boolean(this._statusFilter || this._typeFilter);
    if (
      this._activeTab === "attention" &&
      summary.totalProblems === 0 &&
      summary.warningCount === 0 &&
      summary.chargingCount === 0 &&
      !this._searchOpen &&
      !this._searchQuery &&
      !hasFilter
    ) {
      return false;
    }
    return true;
  }

  _renderToolbarBarInnerHtml(lang) {
    const hasFilter = Boolean(this._statusFilter || this._typeFilter);
    const isSearchVisible = this._searchOpen || Boolean(this._searchQuery);
    const activeGrp = this._activeTab === "attention" ? (this._attGroupBy || "status") : this._groupBy;

    const filterChipHtml = hasFilter
      ? `<button class="bm-chip filter-reset" data-clear-filters="1">
          ✕ ${escapeHtml(tr(lang, "hud_filter_active", this._typeFilter || tr(lang, `st_${this._statusFilter}`)))}
        </button>`
      : "";

    const chips =
      this._activeTab !== "forecast"
        ? ["status", "area", "type", "flat"]
            .map(
              (g) =>
                `<button class="bm-chip ${activeGrp === g ? "active" : ""}" data-grp-mode="${g}">${escapeHtml(tr(lang, `grp_${g}`))}</button>`
            )
            .join("")
        : "";

    const actionsHtml = `<div class="bm-chips" style="margin-left:auto;">
      <button class="bm-chip ${isSearchVisible ? "active" : ""}" data-toggle-search="1" title="${escapeHtml(tr(lang, "search_ph"))}">
        <ha-icon icon="mdi:magnify" style="--mdc-icon-size:13px;"></ha-icon>
      </button>
      <button class="bm-chip" data-toggle-all-groups="1" title="${escapeHtml(tr(lang, "expand_all"))}">
        <ha-icon icon="mdi:unfold-more-horizontal" style="--mdc-icon-size:14px;"></ha-icon>
      </button>
    </div>`;

    return `<div class="bm-chips">${chips}${filterChipHtml}</div>${actionsHtml}`;
  }

  _renderHudAndTabsHtml(summary, lang, nextEtaKpi) {
    const nextEtaCol =
      summary.nearestEtaDays !== null && summary.nearestEtaDays <= 7
        ? "var(--bm-crit)"
        : summary.nearestEtaDays !== null && summary.nearestEtaDays <= 30
          ? "var(--bm-warn)"
          : "var(--bm-text)";
    const probNum = summary.totalProblems;
    const warnSuffix =
      summary.warningCount > 0
        ? `<span style="color:var(--bm-warn);font-size:10.5px;font-weight:600;margin-left:3px;">+${summary.warningCount}</span>`
        : "";

    const hudNextLbl = summary.nearestEtaItem?.isRechargeable ? "hud_next_charge" : "hud_next_replace";

    return `
      <div class="bm-hud">
        ${renderInteractiveHudRing(summary, this._statusFilter, lang)}
        <div class="bm-kpi-grid">
          <button type="button" class="bm-kpi ${this._statusFilter === "good" ? "is-active" : ""}" aria-pressed="${this._statusFilter === "good" ? "true" : "false"}" data-kpi-filter="good">
            <div class="bm-kpi-lbl">${escapeHtml(tr(lang, "hud_healthy"))}</div>
            <div class="bm-kpi-val" style="color:var(--bm-good)">${summary.goodCount}</div>
          </button>
          <button type="button" class="bm-kpi" data-jump-tab="attention">
            <div class="bm-kpi-lbl">${escapeHtml(tr(lang, "hud_attention"))}</div>
            <div class="bm-kpi-val" style="color:${probNum > 0 ? "var(--bm-crit)" : "var(--bm-text)"}">${probNum}${warnSuffix}</div>
          </button>
          <button type="button" class="bm-kpi" data-jump-tab="forecast">
            <div class="bm-kpi-lbl">${escapeHtml(tr(lang, hudNextLbl))}</div>
            <div class="bm-kpi-val" style="color:${nextEtaCol}">${escapeHtml(nextEtaKpi)}</div>
          </button>
        </div>
      </div>
      <div class="bm-tabs">
        <button class="bm-tab ${this._activeTab === "attention" ? "active" : ""}" data-tab="attention"><ha-icon icon="mdi:alert-octagon-outline"></ha-icon><span class="t-lbl">${escapeHtml(tr(lang, "tab_attention"))}</span>${summary.totalProblems > 0 ? `<span class="bm-tab-badge">${summary.totalProblems}</span>` : ""}</button>
        <button class="bm-tab ${this._activeTab === "overview" ? "active" : ""}" data-tab="overview"><ha-icon icon="mdi:view-grid-outline"></ha-icon><span class="t-lbl">${escapeHtml(tr(lang, "tab_overview"))}</span></button>
        <button class="bm-tab ${this._activeTab === "forecast" ? "active" : ""}" data-tab="forecast"><ha-icon icon="mdi:timeline-clock-outline"></ha-icon><span class="t-lbl">${escapeHtml(tr(lang, "tab_forecast"))}</span></button>
        <button class="bm-tab ${this._activeTab === "inventory" ? "active" : ""}" data-tab="inventory"><ha-icon icon="mdi:package-variant-closed"></ha-icon><span class="t-lbl">${escapeHtml(tr(lang, "tab_inventory"))}</span></button>
      </div>
    `;
  }

  _ensureShell() {
    if (!this.shadowRoot) return null;
    adoptStyles(this.shadowRoot, "card", CARD_CSS);
    if (this._els) return this._els;

    const wrap = document.createElement("div");
    wrap.id = "bmShell";
    wrap.innerHTML = `
      <ha-card id="bmCard" class="bm-card">
        <div id="bmAmbient" class="bm-ambient"></div>
        <div id="bmHeadSlot" class="bm-head"></div>
        <div id="bmFoldWrap" class="bm-fold">
          <div class="bm-fold-inner">
            <div id="bmHudSlot" class="bm-hud-slot"></div>
            <div id="bmToolbarBarSlot" class="bm-grp-bar" hidden></div>
            <div id="bmSearchWrap" class="bm-toolbar" hidden>
              <div class="bm-search">
                <ha-icon icon="mdi:magnify"></ha-icon>
                <input id="bmSearchInput" type="text" value="" placeholder="" autocomplete="off" />
                <button id="bmClearSearchBtn" class="bm-clear-btn" data-clear-search="1" hidden>
                  <ha-icon icon="mdi:close-circle"></ha-icon>
                </button>
              </div>
            </div>
            <div id="bmNoticeSlot" class="bm-notice-slot" role="region" aria-live="polite" hidden></div>
            <div id="bmTabSlot" class="bm-tab-slot"></div>
          </div>
        </div>
      </ha-card>
    `;
    this.shadowRoot.appendChild(wrap);

    this._els = {
      card: wrap.querySelector("#bmCard"),
      ambient: wrap.querySelector("#bmAmbient"),
      head: wrap.querySelector("#bmHeadSlot"),
      fold: wrap.querySelector("#bmFoldWrap"),
      hud: wrap.querySelector("#bmHudSlot"),
      toolbarBar: wrap.querySelector("#bmToolbarBarSlot"),
      searchWrap: wrap.querySelector("#bmSearchWrap"),
      searchInput: wrap.querySelector("#bmSearchInput"),
      clearSearchBtn: wrap.querySelector("#bmClearSearchBtn"),
      notice: wrap.querySelector("#bmNoticeSlot"),
      tab: wrap.querySelector("#bmTabSlot")
    };
    return this._els;
  }

  _renderTabBodyHtml(summary, lang) {
    if (this._activeTab === "attention") return this._renderMainListTab(summary, lang, true);
    if (this._activeTab === "forecast") return this._renderForecastTab(summary, lang);
    if (this._activeTab === "inventory") return this._renderInventoryTab(summary, lang);
    return this._renderMainListTab(summary, lang, false);
  }

  _renderNoticesHtml(lang) {
    const parts = [];
    if (this._toast) {
      parts.push(`<div class="bm-toast" role="status" aria-live="polite">${escapeHtml(this._toast)}</div>`);
    }
    if (this._manualCopyText) {
      const rows = Math.min(6, Math.max(2, this._manualCopyText.split("\n").length));
      parts.push(`<div class="bm-copy-fallback">
        <div class="bm-copy-fallback-head">
          <span>${escapeHtml(tr(lang, "inv_copy_manual"))}</span>
          <button class="bm-clear-btn" data-close-manual-copy="1"><ha-icon icon="mdi:close-circle"></ha-icon></button>
        </div>
        <textarea class="bm-copy-area" rows="${rows}" readonly>${escapeHtml(this._manualCopyText)}</textarea>
      </div>`);
    }
    return parts.join("");
  }

  _syncToggleAllButton() {
    const els = this._els;
    if (!els?.toolbarBar || !els?.tab) return;
    const btn = els.toolbarBar.querySelector("[data-toggle-all-groups]");
    if (!btn) return;
    const groupEls = Array.from(els.tab.querySelectorAll(".bm-group"));
    const anyOpen = groupEls.some((g) => g.classList.contains("is-open"));
    const lang = this.lang;
    btn.setAttribute("title", tr(lang, anyOpen ? "collapse_all" : "expand_all"));
    const iconEl = btn.querySelector("ha-icon");
    if (iconEl) {
      iconEl.setAttribute("icon", anyOpen ? "mdi:unfold-less-horizontal" : "mdi:unfold-more-horizontal");
    }
  }

  _renderNoticesOnly() {
    const els = this._els;
    if (!els?.notice) return;
    const noticesHtml = this._renderNoticesHtml(this.lang);
    els.notice.hidden = !noticesHtml;
    setSlotHtml(els.notice, noticesHtml);
  }

  _renderSearchOnly() {
    const els = this._ensureShell();
    if (!els) return;
    const lang = this.lang;
    const summary = this._summary || collectBatteriesTelemetry(this._hass, this._config, lang);
    els.clearSearchBtn.hidden = !this._searchQuery;
    setSlotHtml(els.tab, this._renderTabBodyHtml(summary, lang));
    this._syncToggleAllButton();
  }

  _render() {
    const els = this._ensureShell();
    if (!els) return;
    const lang = this.lang;
    const summary = this._summary || collectBatteriesTelemetry(this._hass, this._config, lang);
    this._summary = summary;
    const isFolded = this._isCardFolded(summary);
    const preset = normalizeThemePreset(this._config.theme_preset);

    const isLight = LIGHT_THEME_PRESETS.has(preset)
      ? true
      : DARK_THEME_PRESETS.has(preset)
        ? false
        : !detectIsDarkMode(this._hass, this);

    const glowCol =
      summary.criticalCount > 0
        ? "rgba(244,63,94,0.22)"
        : summary.warningCount > 0
          ? "rgba(245,158,11,0.20)"
          : "rgba(52,211,153,0.18)";
    const dotCol =
      summary.criticalCount > 0
        ? "var(--bm-crit)"
        : summary.offlineCount + summary.staleCount > 0
          ? "var(--bm-off)"
          : summary.warningCount > 0
            ? "var(--bm-warn)"
            : "var(--bm-good)";
    const title =
      this._config.title && String(this._config.title).trim()
        ? this._config.title
        : tr(lang, "title_default");

    const subChunks = [
      summary.totalProblems > 0
        ? tr(lang, "sub_attention", summary.totalProblems)
        : tr(lang, "sub_all_ok", summary.items.length),
      tr(lang, "sub_avg", summary.avgLevel)
    ];
    if (summary.chargingCount > 0) subChunks.push(`⚡ ${summary.chargingCount}`);
    else if (summary.nearestEtaItem && summary.nearestEtaDays !== null && summary.nearestEtaDays <= 30) {
      if (summary.nearestEtaDays <= 0) {
        if (summary.lowDisposableCount > 0 && summary.needChargeCount > 0) {
          subChunks.push(`${tr(lang, "sub_urgent_replace")} · ${tr(lang, "sub_urgent_charge")}`);
        } else {
          subChunks.push(tr(lang, summary.nearestEtaItem.isRechargeable ? "sub_urgent_charge" : "sub_urgent_replace"));
        }
      } else {
        const badgeStr = formatEtaBadge(lang, summary.nearestEtaItem.forecast, summary.nearestEtaItem.isRechargeable);
        subChunks.push(
          tr(lang, summary.nearestEtaItem.isRechargeable ? "sub_next_charge" : "sub_next_eta", badgeStr)
        );
      }
    }

    const nextEtaKpi =
      summary.nearestEtaItem && summary.nearestEtaDays !== null
        ? formatEtaBadge(lang, summary.nearestEtaItem.forecast, summary.nearestEtaItem.isRechargeable)
        : tr(lang, "hud_none_soon");

    els.card.className = `bm-card preset-${preset} ${isLight ? "mode-light" : "mode-dark"}${isFolded ? " is-folded" : ""}`;
    els.card.style.setProperty("--bm-glow", glowCol);
    els.ambient.hidden = this._config.ambient_pulse === false;
    els.fold.classList.toggle("folded", isFolded);

    const headHtml = `
      <button type="button" class="bm-orb-btn" aria-expanded="${isFolded ? "false" : "true"}" data-fold-card="1" title="${escapeHtml(tr(lang, "fold_card"))}">${renderHeaderOrbSvg(summary)}</button>
      <div class="bm-titles" data-fold-card="1">
        <div class="bm-title">${escapeHtml(title)}</div>
        <div class="bm-sub"><span class="bm-dot" style="background:${dotCol}"></span><span>${escapeHtml(subChunks.join(" · "))}</span></div>
      </div>
      <div class="bm-controls">
        ${
          summary.chargingCount > 0
            ? `<button class="bm-pill chg-pill" data-kpi-filter="charging" title="${escapeHtml(tr(lang, "st_charging"))}">⚡ ${summary.chargingCount}</button>`
            : ""
        }
        ${
          summary.totalProblems > 0
            ? `<button class="bm-pill alert-pill" data-jump-tab="attention">⚠️ ${summary.totalProblems}</button>`
            : summary.nearestEtaDays !== null && summary.nearestEtaDays <= 14
              ? `<button class="bm-pill eta-pill" data-jump-tab="forecast">⏳ ${escapeHtml(nextEtaKpi)}</button>`
              : ""
        }
        <button class="bm-pill icon-only" data-fold-card="1" title="${escapeHtml(tr(lang, "fold_card"))}">
          <ha-icon id="bmFoldChev" icon="${isFolded ? "mdi:chevron-down" : "mdi:chevron-up"}"></ha-icon>
        </button>
      </div>
    `;
    setSlotHtml(els.head, headHtml);
    const foldChev = els.head.querySelector("#bmFoldChev");
    if (foldChev) {
      foldChev.setAttribute("icon", isFolded ? "mdi:chevron-down" : "mdi:chevron-up");
    }
    setSlotHtml(els.hud, this._renderHudAndTabsHtml(summary, lang, nextEtaKpi));

    const showToolbar = this._shouldShowToolbar(summary);
    els.toolbarBar.hidden = !showToolbar;
    if (showToolbar) {
      setSlotHtml(els.toolbarBar, this._renderToolbarBarInnerHtml(lang));
    } else {
      setSlotHtml(els.toolbarBar, "");
    }

    const showSearch = showToolbar && (this._searchOpen || Boolean(this._searchQuery));
    els.searchWrap.hidden = !showSearch;
    const searchPh = tr(lang, "search_ph");
    if (els.searchInput.placeholder !== searchPh) {
      els.searchInput.placeholder = searchPh;
    }
    if (els.searchInput.value !== this._searchQuery) {
      els.searchInput.value = this._searchQuery;
    }
    els.clearSearchBtn.hidden = !this._searchQuery;

    const noticesHtml = this._renderNoticesHtml(lang);
    els.notice.hidden = !noticesHtml;
    setSlotHtml(els.notice, noticesHtml);

    setSlotHtml(els.tab, this._renderTabBodyHtml(summary, lang));
    this._syncToggleAllButton();
  }

  _initDelegatedEvents() {
    const root = this.shadowRoot;
    if (!root || typeof root.addEventListener !== "function") return;

    root.addEventListener("input", (e) => {
      if (e.target && e.target.id === "bmSearchInput") {
        this._searchQuery = e.target.value;
        if (!this._searchQuery) this._clearTransientClosedGroups();
        this._renderSearchOnly();
      }
    });

    root.addEventListener("click", (e) => {
      const origin = typeof e.target?.closest === "function" ? e.target : null;
      if (!origin) return;
      const summary = this._summary || collectBatteriesTelemetry(this._hass, this._config, this.lang);

      if (origin.closest("[data-fold-card]")) {
        e.stopPropagation();
        const nextFolded = !this._isCardFolded(summary);
        this._manualFold = nextFolded;
        if (this._els?.card && this._els?.fold) {
          this._els.card.classList.toggle("is-folded", nextFolded);
          this._els.fold.classList.toggle("folded", nextFolded);
          const chev = this._els.head?.querySelector("#bmFoldChev");
          if (chev) chev.setAttribute("icon", nextFolded ? "mdi:chevron-down" : "mdi:chevron-up");
        } else {
          this._render();
        }
        return;
      }

      const jumpEl = origin.closest("[data-jump-tab]");
      if (jumpEl) {
        e.stopPropagation();
        this._activeTab = jumpEl.getAttribute("data-jump-tab") || "overview";
        this._manualFold = false;
        this._render();
        return;
      }

      const tabBtn = origin.closest("[data-tab]");
      if (tabBtn) {
        e.stopPropagation();
        const next = tabBtn.getAttribute("data-tab");
        if (next && next !== this._activeTab) {
          this._activeTab = next;
          this._render();
        }
        return;
      }

      const filterEl = origin.closest("[data-ring-filter], [data-kpi-filter]");
      if (filterEl) {
        e.stopPropagation();
        const f = filterEl.getAttribute("data-ring-filter") || filterEl.getAttribute("data-kpi-filter") || "";
        this._statusFilter = this._statusFilter === f ? "" : f;
        this._attSubFilter = "";
        this._manualFold = false;
        if (
          this._statusFilter &&
          (this._activeTab === "inventory" || (this._statusFilter === "good" && this._activeTab === "attention"))
        ) {
          this._activeTab = "overview";
        }
        this._render();
        return;
      }

      const grpModeBtn = origin.closest("[data-grp-mode]");
      if (grpModeBtn) {
        e.stopPropagation();
        const mode = grpModeBtn.getAttribute("data-grp-mode");
        if (!mode) return;
        if (this._activeTab === "attention") {
          if (mode !== this._attGroupBy) {
            this._attGroupBy = mode;
            this._groupOverrides.clear();
            this._render();
          }
        } else if (mode !== this._groupBy) {
          this._groupBy = mode;
          this._groupOverrides.clear();
          this._render();
        }
        return;
      }

      const attSubBtn = origin.closest("[data-att-sub]");
      if (attSubBtn) {
        e.stopPropagation();
        const sub = attSubBtn.getAttribute("data-att-sub") || "";
        this._attSubFilter = this._attSubFilter === sub ? "" : sub;
        if (!this._attSubFilter) this._clearTransientClosedGroups();
        this._render();
        return;
      }

      if (origin.closest("[data-clear-filters]")) {
        e.stopPropagation();
        this._statusFilter = "";
        this._typeFilter = "";
        this._attSubFilter = "";
        this._clearTransientClosedGroups();
        this._render();
        return;
      }

      if (origin.closest("[data-toggle-search]")) {
        e.stopPropagation();
        this._searchOpen = !this._searchOpen;
        if (!this._searchOpen) {
          this._searchQuery = "";
          this._clearTransientClosedGroups();
        }
        this._render();
        if (this._searchOpen) {
          this._els?.searchInput?.focus?.();
        }
        return;
      }

      if (origin.closest("[data-toggle-all-groups]")) {
        e.stopPropagation();
        const groupEls = Array.from(this._els?.tab?.querySelectorAll(".bm-group") || []);
        const keys = groupEls
          .map((g) => g.querySelector("[data-grp-key]")?.getAttribute("data-grp-key"))
          .filter(Boolean);
        const anyOpen = groupEls.some((g) => g.classList.contains("is-open"));
        const targetOpen = !anyOpen;
        this._groupOverrides.clear();
        keys.forEach((k) => this._groupOverrides.set(k, targetOpen));
        groupEls.forEach((g) => {
          g.classList.toggle("is-open", targetOpen);
          const head = g.querySelector("[data-grp-key]");
          if (head) head.setAttribute("aria-expanded", targetOpen ? "true" : "false");
        });
        if (this._els?.tab) this._els.tab._lastHtml = "";
        this._syncToggleAllButton();
        return;
      }

      const grpHead = origin.closest("[data-grp-key]");
      if (grpHead) {
        e.stopPropagation();
        const key = grpHead.getAttribute("data-grp-key");
        if (key) {
          this._toggleGroup(key);
          const nextOpen = this._isGroupOpen(key);
          const groupEl = grpHead.closest(".bm-group");
          if (groupEl) {
            groupEl.classList.toggle("is-open", nextOpen);
            grpHead.setAttribute("aria-expanded", nextOpen ? "true" : "false");
            if (this._els?.tab) this._els.tab._lastHtml = "";
            this._syncToggleAllButton();
          } else {
            this._render();
          }
        }
        return;
      }

      if (origin.closest("[data-clear-search]")) {
        e.stopPropagation();
        this._searchQuery = "";
        this._clearTransientClosedGroups();
        if (this._els?.searchInput) {
          this._els.searchInput.value = "";
          this._els.searchInput.focus?.();
        }
        this._renderSearchOnly();
        return;
      }

      const drawerBtn = origin.closest("[data-drawer-eid]");
      if (drawerBtn) {
        e.stopPropagation();
        const eid = drawerBtn.getAttribute("data-drawer-eid") || "";
        this._drawerEntity = this._drawerEntity === eid ? "" : eid;
        this._render();
        return;
      }

      const replaceBtn = origin.closest("[data-replace-eid]");
      if (replaceBtn) {
        const eid = replaceBtn.getAttribute("data-replace-eid");
        const item = summary.items.find((i) => i.entity_id === eid);
        if (item) this._handleReplaceBattery(item, e);
        return;
      }

      const moreBtn = origin.closest("[data-more-eid]");
      if (moreBtn) {
        e.stopPropagation();
        openMoreInfo(this, moreBtn.getAttribute("data-more-eid"));
        return;
      }

      const invTile = origin.closest("[data-inv-type]");
      if (invTile) {
        e.stopPropagation();
        this._typeFilter = invTile.getAttribute("data-inv-type") || "";
        this._activeTab = "overview";
        this._render();
        return;
      }

      if (origin.closest("[data-add-todo]")) {
        this._handleAddTodoShoppingList(summary, e);
        return;
      }

      if (origin.closest("[data-copy-list]")) {
        this._handleCopyShoppingList(summary, e);
        return;
      }

      const manualArea = origin.closest(".bm-copy-area");
      if (manualArea) {
        e.stopPropagation();
        manualArea.select?.();
        return;
      }

      if (origin.closest("[data-close-manual-copy]")) {
        e.stopPropagation();
        this._manualCopyText = "";
        this._renderNoticesOnly();
        return;
      }

      const rowEl = origin.closest("[data-row-eid]");
      if (rowEl && !origin.closest("button")) {
        openMoreInfo(this, rowEl.getAttribute("data-row-eid"));
      }
    });
  }

  getCardSize() {
    if (this._summary && this._isCardFolded(this._summary)) return 1;
    if (
      this._activeTab === "attention" &&
      this._summary &&
      this._summary.totalProblems === 0 &&
      this._summary.warningCount === 0 &&
      this._summary.chargingCount === 0
    ) {
      return 2;
    }
    const anyOpen =
      this._els?.tab
        ? Boolean(this._els.tab.querySelector(".bm-group.is-open"))
        : this._isDefaultOpenMode() || Array.from(this._groupOverrides.values()).some(Boolean);
    if (!anyOpen) return 3;
    const itemCount = this._summary?.items?.length || 0;
    const approxRows = Math.ceil(Math.min(itemCount, 30) / 5);
    return Math.min(8, Math.max(4, 3 + approxRows));
  }

  getGridOptions() {
    return {
      columns: 6,
      min_columns: 3,
      max_columns: 12,
      min_rows: 1
    };
  }
}

function buildThemeSelectOptions(lang) {
  return [
    { value: "auto", label: tr(lang, "ed_theme_auto") },
    { value: "light", label: tr(lang, "ed_theme_light") },
    { value: "pearl", label: tr(lang, "ed_theme_pearl") },
    { value: "dark", label: tr(lang, "ed_theme_dark") },
    { value: "milky_way", label: tr(lang, "ed_theme_milky_way") },
    { value: "matte", label: tr(lang, "ed_theme_matte") }
  ];
}

function buildLangSelectOptions(lang) {
  return [
    { value: "auto", label: tr(lang, "ed_lang_auto") },
    ...Object.entries(I18N).map(([k, v]) => ({ value: k, label: `${v.native_name} (${k})` }))
  ];
}

function buildBatteryCardConfigForm() {
  const lang = resolveLang(null, "auto");
  const langOpts = buildLangSelectOptions(lang);

  const labels = {
    title: tr(lang, "ed_title"),
    theme_preset: tr(lang, "ed_theme"),
    display_mode: tr(lang, "ed_display_mode"),
    lists_collapsed: tr(lang, "ed_lists_collapsed"),
    group_by: tr(lang, "ed_group_by"),
    default_tab: tr(lang, "ed_default_tab"),
    threshold: tr(lang, "ed_threshold"),
    charge_threshold: tr(lang, "ed_charge_threshold"),
    warning_threshold: tr(lang, "ed_warning_threshold"),
    offline_grace_hours: tr(lang, "ed_offline_grace_hours"),
    stale_days: tr(lang, "ed_stale_days"),
    enable_chemistry_estimate: tr(lang, "ed_chem_estimate"),
    ambient_pulse: tr(lang, "ed_ambient_pulse"),
    hide_if_all_good: tr(lang, "ed_hide_good"),
    todo_entity: tr(lang, "ed_todo_entity"),
    language: tr(lang, "ed_lang"),
    custom_locale_url: tr(lang, "ed_custom_locale_url")
  };

  const schema = [
    { name: "title", selector: { text: {} } },
    {
      name: "theme_preset",
      selector: {
        select: {
          mode: "dropdown",
          options: buildThemeSelectOptions(lang)
        }
      }
    },
    {
      name: "display_mode",
      selector: {
        select: {
          mode: "dropdown",
          options: [
            { value: "middle", label: tr(lang, "ed_mode_middle") },
            { value: "compact", label: tr(lang, "ed_mode_compact") },
            { value: "smart", label: tr(lang, "ed_mode_smart") },
            { value: "expanded", label: tr(lang, "ed_mode_expanded") }
          ]
        }
      }
    },
    { name: "lists_collapsed", selector: { boolean: {} } },
    {
      name: "group_by",
      selector: {
        select: {
          mode: "dropdown",
          options: [
            { value: "status", label: tr(lang, "grp_status") },
            { value: "area", label: tr(lang, "grp_area") },
            { value: "type", label: tr(lang, "grp_type") },
            { value: "flat", label: tr(lang, "grp_flat") }
          ]
        }
      }
    },
    {
      name: "default_tab",
      selector: {
        select: {
          mode: "dropdown",
          options: [
            { value: "attention", label: tr(lang, "tab_attention") },
            { value: "overview", label: tr(lang, "tab_overview") },
            { value: "forecast", label: tr(lang, "tab_forecast") },
            { value: "inventory", label: tr(lang, "tab_inventory") }
          ]
        }
      }
    },
    { name: "threshold", selector: { number: { min: 5, max: 50, step: 1, mode: "slider" } } },
    { name: "charge_threshold", selector: { number: { min: 5, max: 50, step: 1, mode: "slider" } } },
    { name: "warning_threshold", selector: { number: { min: 15, max: 70, step: 5, mode: "slider" } } },
    { name: "offline_grace_hours", selector: { number: { min: 0, max: 72, step: 1, mode: "box" } } },
    { name: "stale_days", selector: { number: { min: 0, max: 60, step: 1, mode: "box" } } },
    { name: "enable_chemistry_estimate", selector: { boolean: {} } },
    { name: "ambient_pulse", selector: { boolean: {} } },
    { name: "hide_if_all_good", selector: { boolean: {} } },
    { name: "todo_entity", selector: { entity: { domain: "todo" } } },
    { name: "language", selector: { select: { mode: "dropdown", options: langOpts } } },
    { name: "custom_locale_url", selector: { text: {} } }
  ];

  return {
    schema,
    computeLabel: (s) => labels[s.name] || s.name
  };
}

class BatteryManagerBadge extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._badgeEls = null;
    this._targetEntity = "";
    this._config = { badge_mode: "smart", theme_preset: "auto" };
    this._hass = null;
    this._summary = null;
    this._lastStatesRef = null;
    this._lastEntitiesRef = null;
    this._lastDevicesRef = null;
    this._lastAreasRef = null;
    this._lastDarkFlag = "";
    this._lastLang = "";
    this._lastCalcTs = 0;
    this._lastTelemetryTs = 0;
    this._throttleTimer = null;
    this._sleepWatchTimer = null;
    this._lastSig = "";
    this.shadowRoot?.addEventListener?.("click", () => {
      if (this._targetEntity) openMoreInfo(this, this._targetEntity);
    });
  }

  connectedCallback() {
    CUSTOM_LOCALE_SUBSCRIBERS.add(this);
    if (this._config?.custom_locale_url) {
      ensureCustomLocaleLoaded(this._config.custom_locale_url);
    }
    if (this._hass) {
      const darkNow = detectIsDarkMode(this._hass, this) ? "D" : "L";
      if (darkNow !== this._lastDarkFlag) {
        this._lastStatesRef = null;
        this._lastCalcTs = 0;
        this.hass = this._hass;
      }
    }
    if (!this._sleepWatchTimer) {
      this._sleepWatchTimer = setInterval(() => {
        if (this._hass && this._summary?.items?.some((it) => it.isSleeping)) {
          this._lastStatesRef = null;
          this._lastCalcTs = 0;
          this.hass = this._hass;
        }
      }, 60000);
    }
  }

  disconnectedCallback() {
    CUSTOM_LOCALE_SUBSCRIBERS.delete(this);
    if (this._sleepWatchTimer) {
      clearInterval(this._sleepWatchTimer);
      this._sleepWatchTimer = null;
    }
    if (this._throttleTimer) {
      clearTimeout(this._throttleTimer);
      this._throttleTimer = null;
    }
  }

  _onCustomLocaleReady(loadedUrl) {
    if (normalizeCustomLocaleUrl(this._config?.custom_locale_url) !== loadedUrl) return;
    this._lastStatesRef = null;
    this._lastLang = "";
    this._lastCalcTs = 0;
    this._lastSig = "";
    if (this._hass) {
      this.hass = this._hass;
    } else {
      this._render();
    }
  }

  static getStubConfig() {
    return {
      type: "custom:battery-manager-badge",
      badge_mode: "smart",
      theme_preset: "auto",
      threshold: 20,
      charge_threshold: 15
    };
  }

  static getConfigForm() {
    const lang = resolveLang(null, "auto");
    const labels = {
      badge_mode: tr(lang, "ed_badge_mode"),
      theme_preset: tr(lang, "ed_theme"),
      threshold: tr(lang, "ed_threshold"),
      language: tr(lang, "ed_lang"),
      custom_locale_url: tr(lang, "ed_custom_locale_url")
    };
    return {
      schema: [
        {
          name: "badge_mode",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "smart", label: tr(lang, "ed_badge_smart") },
                { value: "problems", label: tr(lang, "ed_badge_problems") },
                { value: "forecast", label: tr(lang, "ed_badge_forecast") }
              ]
            }
          }
        },
        {
          name: "theme_preset",
          selector: {
            select: {
              mode: "dropdown",
              options: buildThemeSelectOptions(lang)
            }
          }
        },
        { name: "threshold", selector: { number: { min: 5, max: 50, step: 1, mode: "slider" } } },
        { name: "language", selector: { select: { mode: "dropdown", options: buildLangSelectOptions(lang) } } },
        { name: "custom_locale_url", selector: { text: {} } }
      ],
      computeLabel: (s) => labels[s.name] || s.name
    };
  }

  setConfig(config) {
    this._config = {
      badge_mode: "smart",
      theme_preset: "auto",
      threshold: 20,
      charge_threshold: 15,
      warning_threshold: 35,
      offline_grace_hours: 3,
      stale_days: 5,
      enable_chemistry_estimate: true,
      language: "auto",
      custom_locale_url: "",
      ...config
    };
    if (this._config.custom_locale_url) {
      ensureCustomLocaleLoaded(this._config.custom_locale_url);
    }
    this._lastStatesRef = null;
    this._lastCalcTs = 0;
    this._lastSig = "";
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const darkFlag = detectIsDarkMode(hass, this) ? "D" : "L";
    const lang = resolveLang(hass, this._config.language, this._config.custom_locale_url);
    const entitiesRef = hass?.entities || null;
    const devicesRef = hass?.devices || null;
    const areasRef = hass?.areas || null;
    const sameContext =
      entitiesRef === this._lastEntitiesRef &&
      devicesRef === this._lastDevicesRef &&
      areasRef === this._lastAreasRef &&
      darkFlag === this._lastDarkFlag &&
      lang === this._lastLang;

    const now = Date.now();
    if (hass?.states && sameContext && this._summary && now - this._lastTelemetryTs < TELEMETRY_REFRESH_MS) {
      if (hass.states === this._lastStatesRef) {
        return;
      }
      if (this._lastStatesRef !== null && !hasWatchedStatesChanged(hass, this._summary)) {
        this._lastStatesRef = hass.states;
        return;
      }
    }
    const elapsed = now - this._lastCalcTs;
    if (this._lastCalcTs === 0 || elapsed >= BADGE_THROTTLE_MS) {
      if (this._throttleTimer) {
        clearTimeout(this._throttleTimer);
        this._throttleTimer = null;
      }
      this._lastCalcTs = now;
      this._lastTelemetryTs = now;
      this._lastStatesRef = hass?.states || null;
      this._lastEntitiesRef = entitiesRef;
      this._lastDevicesRef = devicesRef;
      this._lastAreasRef = areasRef;
      this._lastDarkFlag = darkFlag;
      this._lastLang = lang;
      this._render();
    } else if (!this._throttleTimer) {
      this._throttleTimer = setTimeout(() => {
        this._throttleTimer = null;
        if (!this._hass) return;
        const ts = Date.now();
        this._lastCalcTs = ts;
        this._lastTelemetryTs = ts;
        this._lastStatesRef = this._hass?.states || null;
        this._lastEntitiesRef = this._hass?.entities || null;
        this._lastDevicesRef = this._hass?.devices || null;
        this._lastAreasRef = this._hass?.areas || null;
        this._lastDarkFlag = detectIsDarkMode(this._hass, this) ? "D" : "L";
        this._lastLang = resolveLang(this._hass, this._config.language, this._config.custom_locale_url);
        this._render();
      }, BADGE_THROTTLE_MS - elapsed);
    }
  }

  _render() {
    if (!this.shadowRoot) return;
    const lang = resolveLang(this._hass, this._config.language, this._config.custom_locale_url);
    const summary = collectBatteriesTelemetry(this._hass, this._config, lang);
    this._summary = summary;
    const mode = this._config.badge_mode || "smart";

    if (mode === "problems" && summary.totalProblems === 0) {
      this.hidden = true;
      this.style.display = "none";
      this._lastSig = "hidden";
      return;
    }
    if (this.hidden) this.hidden = false;
    this.style.display = "inline-block";

    const preset = normalizeThemePreset(this._config.theme_preset);
    const isLight = LIGHT_THEME_PRESETS.has(preset)
      ? true
      : DARK_THEME_PRESETS.has(preset)
        ? false
        : !detectIsDarkMode(this._hass, this);

    const col =
      summary.criticalCount > 0
        ? isLight ? "#e11d48" : "#fb7185"
        : summary.chargingCount > 0 && summary.totalProblems === 0
          ? isLight ? "#0284c7" : "#38bdf8"
          : summary.warningCount > 0
            ? isLight ? "#d97706" : "#fbbf24"
            : isLight ? "#059669" : preset === "milky_way" ? "#2dd4bf" : "#34d399";

    const chgSuffix = summary.chargingCount > 0 ? ` · ⚡ ${summary.chargingCount}` : "";
    let label = `${summary.avgLevel}% · ${summary.items.length}${chgSuffix}`;
    if (mode === "problems" || (mode === "smart" && summary.totalProblems > 0)) {
      label = `⚠️ ${summary.totalProblems} · Ø ${summary.avgLevel}%${chgSuffix}`;
    } else if (mode === "forecast" && summary.nearestEtaItem) {
      const fBadge = formatEtaBadge(lang, summary.nearestEtaItem.forecast, summary.nearestEtaItem.isRechargeable);
      label = `${fBadge.startsWith("⚡") ? fBadge : `⏳ ${fBadge}`}${chgSuffix}`;
    }

    const bg =
      preset === "pearl"
        ? "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(236,246,255,0.93) 65%, rgba(255,250,238,0.95) 100%)"
        : preset === "milky_way"
          ? "linear-gradient(135deg, rgba(6,9,22,0.94) 0%, rgba(16,22,52,0.92) 100%)"
          : isLight
            ? "rgba(250, 252, 255, 0.92)"
            : "rgba(16, 19, 29, 0.76)";
    const fg = preset === "pearl" ? "#0c1a36" : isLight ? "#0f172a" : "#f3f5f9";
    const borderCol =
      preset === "pearl"
        ? "rgba(212, 175, 55, 0.48)"
        : preset === "milky_way"
          ? "rgba(99, 179, 255, 0.34)"
          : isLight
            ? "rgba(15,23,42,0.09)"
            : "rgba(255,255,255,0.12)";
    const blurRule = preset === "matte" ? "none" : "blur(18px) saturate(1.4)";
    const sig = `${preset}|${isLight}|${col}|${label}|${summary.totalProblems > 0 ? 1 : 0}`;
    this._targetEntity = summary.items[0]?.entity_id || "";
    if (sig === this._lastSig && this._badgeEls) return;
    this._lastSig = sig;

    adoptStyles(this.shadowRoot, "badge", BADGE_CSS);
    if (!this._badgeEls) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "bm-b";
      const iconEl = document.createElement("ha-icon");
      const textEl = document.createElement("span");
      pill.appendChild(iconEl);
      pill.appendChild(textEl);
      this.shadowRoot.appendChild(pill);
      this._badgeEls = { pill, iconEl, textEl };
    }

    const { pill, iconEl, textEl } = this._badgeEls;
    pill.setAttribute("aria-label", `${tr(lang, "title_default")}: ${label}`);
    pill.style.setProperty("--b-bg", bg);
    pill.style.setProperty("--b-fg", fg);
    pill.style.setProperty("--b-border", borderCol);
    pill.style.setProperty("--b-blur", blurRule);
    pill.style.setProperty("--b-col", col);
    iconEl.setAttribute(
      "icon",
      summary.totalProblems > 0 ? "mdi:battery-alert-variant-outline" : "mdi:battery-heart-variant"
    );
    textEl.textContent = label;
  }
}

if (!customElements.get("battery-manager-card")) {
  customElements.define("battery-manager-card", BatteryManagerCard);
}
if (!customElements.get("battery-manager-badge")) {
  customElements.define("battery-manager-badge", BatteryManagerBadge);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "battery-manager-card")) {
  window.customCards.push({
    type: "battery-manager-card",
    get name() {
      return tr(resolveLang(null, "auto"), "card_name");
    },
    get description() {
      return tr(resolveLang(null, "auto"), "card_desc");
    },
    preview: true,
    documentationURL: "https://github.com/Eugen417/battery-manager-card"
  });
}

window.customBadges = window.customBadges || [];
if (!window.customBadges.some((b) => b.type === "battery-manager-badge")) {
  window.customBadges.push({
    type: "battery-manager-badge",
    get name() {
      return tr(resolveLang(null, "auto"), "badge_name");
    },
    get description() {
      return tr(resolveLang(null, "auto"), "badge_desc");
    },
    preview: true
  });
}

