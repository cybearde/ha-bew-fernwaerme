// Compact, dependency-free Lovelace card for the BEW summary entity.
const zone = "Europe/Berlin";
const isoDay = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
function language(hass) {
  return (hass?.language || document.documentElement.lang || navigator.language).startsWith("de");
}

function locale(de) {
  const code = de ? "de-DE" : "en-GB";
  const date = options => new Intl.DateTimeFormat(code, { ...options, timeZone: zone });
  const number = new Intl.NumberFormat(code, { maximumFractionDigits: 2 });
  return {
    weekday: date({ weekday: "short" }),
    shortDate: date({ day: "numeric", month: "short" }),
    clock: date({ hour: "2-digit", minute: "2-digit" }),
    euros: new Intl.NumberFormat(code, { style: "currency", currency: "EUR" }),
    format: value => Number.isFinite(value) ? number.format(value) : "–"
  };
}
const locales = { de: locale(true), en: locale(false) };

function segments(day) {
  if (!day.total) return "";
  return day.parts.map((value, i) =>
    `<i style="flex:${value};background:${colors[i % colors.length]}"></i>`).join("");
}


const colors = ["#ff9166", "#5bd2ec", "#a99afa", "#f7ce63"];
const views = { wochenblick: "Wochenblick", tagesring: "Tagesring", schmalband: "Schmalband" };
const defaultEntity = "sensor.fernwarme_heute";
// Optional reference prices only. A station's contracted flow must be supplied locally.
const pb629 = { heating: 8.105, water: 8.860, emissions: 1.478, factor: 0.7,
                vat: 19, base_rate: 4.089 };
const priceFields = {
  heating: ["Heizung (ct/kWh netto)", "Heating (ct/kWh net)"],
  water: ["Warmwasser (ct/kWh netto)", "Hot water (ct/kWh net)"],
  emissions: ["Emissionen (ct/kWh netto)", "Emissions (ct/kWh net)"],
  factor: ["Zuteilungsfaktor (0–1)", "Allocation factor (0–1)"],
  vat: ["Umsatzsteuer (%)", "VAT (%)"]
};
const baseFields = {
  base_rate: ["Jahresgrundpreis (€ je l/h netto)", "Annual fee (€ per L/h net)"],
  flow: ["Vertraglicher Volumenstrom (l/h)", "Contracted flow (L/h)"]
};
const allFields = { ...priceFields, ...baseFields };

function costMode(config) {
  if (config.cost_mode === undefined) return config.show_costs === true ? "consumption" : "off";
  return ["consumption", "total"].includes(config.cost_mode) ? config.cost_mode : "off";
}

function tariffFor(prices, year) {
  const values = prices?.[year] || {};
  const preset = Number(year) === 2026 && ["pb629", "pb629_no_ep"].includes(values.profile);
  if (!preset) return values;
  return { ...pb629, ...(values.profile === "pb629_no_ep" ? { emissions: 0 } : {}), ...values };
}

function validPrice(field, value) {
  return Number.isFinite(value) && value >= 0 && (field !== "factor" || value <= 1);
}

function dayCost(day, meters, prices, mode, de) {
  if (day.total == null) return { error: "–" };
  const year = Number(day.key.slice(0, 4));
  const price = tariffFor(prices, year);
  const fields = mode === "total" ? allFields : priceFields;
  if (!Object.keys(fields).every(field => validPrice(field, price[field]))) {
    return { error: de ? `Tarif ${year} fehlt` : `Set rates for ${year}` };
  }
  const vatFactor = 1 + price.vat / 100;
  const components = { heating: 0, water: 0 };
  for (const [i, meter] of meters.entries()) {
    const type = meter.role;
    if (!["water", "heating"].includes(type)) {
      return { error: de ? "Zähler zuordnen" : "Assign meters" };
    }
    const cents = price[type] + price.emissions * price.factor;
    components[type] += day.parts[i] * cents * vatFactor / 100;
  }
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const base = mode === "total" ? price.base_rate * price.flow * vatFactor / days : 0;
  return { ...components, base, total: components.heating + components.water + base };
}

class FernwaermeEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.build(language());
    this.shadowRoot.addEventListener("change", event => this.handleChange(event));
  }

  build(de) {
    this.de = de;
    const root = this.shadowRoot;
    root.innerHTML = `<style>
      label {display:grid;gap:6px;margin-bottom:16px;font-weight:500}
      select,input {box-sizing:border-box;font:inherit;color:var(--primary-text-color);background:var(--card-background-color);
              border:1px solid var(--divider-color);border-radius:8px;min-height:44px;padding:8px;width:100%}
      .fields [hidden] {display:none}
      summary {cursor:pointer;margin-bottom:12px}
      p {color:var(--secondary-text-color);font-size:13px;line-height:1.45}
      .fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0 12px}
      .fields label {font-size:13px;align-content:end}
      input:invalid {border-color:var(--error-color,red)}
    </style>
    <label>${de ? "Ansicht" : "View"}<select name="view"></select></label>
    <label>${de ? "Summensensor" : "Summary sensor"}<select name="entity"></select></label>
    <label>${de ? "Kostenanzeige" : "Costs"}<select name="cost_mode">
      <option value="off">${de ? "Kosten ausblenden" : "Hide costs"}</option>
      <option value="consumption">${de ? "Nur Verbrauchskosten" : "Usage only"}</option>
      <option value="total">${de ? "Gesamtkosten inklusive Grundpreis" : "Total including standing charge"}</option>
    </select></label>
    <details>
      <summary>${de ? "Preise und Berechnung" : "Rates and calculation"}</summary>
      <p>${de ? "Schätzung inklusive Emissionsanteil und Umsatzsteuer. Für den täglichen Grundpreis den vertraglichen Volumenstrom eintragen. Das Profil gilt für 55 K. Werte mit dem Vertrag abgleichen." :
        "Estimates include emissions and VAT. Enter the contracted flow for the daily standing charge. The preset assumes 55 K. Check the rates against your contract."}</p>
      <label>${de ? "Tarifjahr" : "Tariff year"}<select name="year"></select></label>
      <label>${de ? "Tarifprofil" : "Rate profile"}<select name="profile">
        <option value="custom">${de ? "Eigene Preise" : "Custom rates"}</option>
        <option value="pb629">PB-629 · 2026 · ${de ? "mit Emissionspreis" : "with emissions"}</option>
        <option value="pb629_no_ep">PB-629 · 2026 · ${de ? "ohne Emissionspreis" : "without emissions"}</option>
      </select></label>
      <div class="fields">${Object.entries(allFields).map(([field, label]) =>
        `<label>${label[de ? 0 : 1]}<input type="number" step="any" min="0" ${field === "factor" ? 'max="1"' : ""} name="${field}" required></label>`
      ).join("")}</div>
    </details>`;
    this.view = root.querySelector('[name="view"]');
    this.sensor = root.querySelector('[name="entity"]');
    this.costs = root.querySelector('[name="cost_mode"]');
    this.year = root.querySelector('[name="year"]');
    this.details = root.querySelector("details");
    this.profile = root.querySelector('[name="profile"]');
    this.sensorList = null;
    const year = Number(isoDay.format(new Date()).slice(0, 4));
    for (const y of [year - 1, year, year + 1]) this.year.add(new Option(String(y), String(y)));
    this.year.value = String(year);
    const titles = de ? views : { wochenblick: "Week", tagesring: "Daily ring", schmalband: "Compact bar" };
    for (const [id, name] of Object.entries(titles)) this.view.add(new Option(name, id));
  }

  handleChange(event) {
    const input = event.target;
    if (input === this.year) {
      this.showPrices();
      return;
    }
    if (input === this.profile) {
      const year = this.year.value;
      const prices = { ...this.config.prices };
      const old = tariffFor(prices, year);
      const profile = input.value;
      prices[year] = profile === "custom" ? { ...old, profile } : { profile };
      if (old.flow != null) prices[year].flow = old.flow;
      this.config = { ...this.config, prices };
      this.showPrices();
    } else if (Object.hasOwn(allFields, input.name)) {
      if (!input.checkValidity()) {
        input.reportValidity();
        return;
      }
      const prices = { ...this.config.prices };
      const year = this.year.value;
      const profile = input.name === "flow" ? this.profile.value : "custom";
      prices[year] = { ...tariffFor(prices, year), profile, [input.name]: input.valueAsNumber };
      this.config = { ...this.config, prices };
      this.profile.value = profile;
    } else {
      this.config = { ...this.config, [input.name]: input.value };
      if (input === this.costs) {
        delete this.config.show_costs;
        this.showPrices();
      }
    }
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this.config }, bubbles: true, composed: true
    }));
  }

  setConfig(config) {
    this.config = config;
    this.view.value = config.view || "wochenblick";
    this.costs.value = costMode(config);
    this.showPrices();
    this.updateSensors();
  }

  showPrices() {
    const year = this.year.value;
    this.details.hidden = this.costs.value === "off";
    const price = tariffFor(this.config.prices, year);
    this.profile.value = price.profile || "custom";
    this.profile.disabled = year !== "2026";
    for (const input of this.shadowRoot.querySelectorAll(".fields input")) {
      const hide = this.costs.value !== "total" && Object.hasOwn(baseFields, input.name);
      input.parentElement.hidden = hide;
      input.disabled = hide;
      input.value = price[input.name] ?? "";
    }
  }

  set hass(hass) {
    if (this.de !== language(hass)) {
      this.build(language(hass));
      if (this.config) this.setConfig(this.config);
    }
    if (this.states === hass.states) return;
    this.states = hass.states;
    this.updateSensors();
  }

  updateSensors() {
    if (!this.config) return;
    const current = this.config.entity || defaultEntity;
    const ids = new Set([current]);
    for (const [id, state] of Object.entries(this.states || {})) {
      if (Array.isArray(state.attributes.meters) && state.attributes.interval_minutes) ids.add(id);
    }
    if (this.sensorList !== [...ids].join(",")) {
      this.sensorList = [...ids].join(",");
      this.sensor.replaceChildren(...Array.from(ids, id => new Option(id, id)));
    }
    this.sensor.value = current;
  }
}

class FernwaermeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.range = 7;
    this.expanded = false;
    this.shadowRoot.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.id === "cost") {
        this.costOpen = !this.costOpen;
      } else if (button.id === "toggle") {
        this.expanded = !this.expanded;
        this.selection = null;
      } else if (button.dataset.range) {
        this.range = Number(button.dataset.range);
        this.selection = null;
      } else if (button.dataset.day) {
        this.selection = button.dataset.day === this.selection ? null : button.dataset.day;
      } else {
        this.dispatchEvent(new CustomEvent("hass-more-info", {
          detail: { entityId: this.entity }, bubbles: true, composed: true
        }));
        return;
      }
      this.render();
      if (event.detail === 0) this.shadowRoot.getElementById(button.id)?.focus({ preventScroll: true });
    });
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(id =>
      Array.isArray(hass.states[id].attributes.meters) && hass.states[id].attributes.interval_minutes
    );
    return { entity: entity || defaultEntity, view: "wochenblick" };
  }

  static getConfigElement() { return document.createElement("fernwaerme-card-editor"); }

  setConfig(config) {
    const view = config.view || "wochenblick";
    if (!Object.hasOwn(views, view)) throw new Error(language(this._hass) ? "Unbekannte Fernwärme-Ansicht" : "Unknown district heating view");
    this.view = view;
    this.entity = config.entity || defaultEntity;
    this.costMode = costMode(config);
    this.costOpen = false;
    this.prices = config.prices;
    this.expanded = false;
    this.selection = null;
    this.state = null;
    if (this._hass) this.hass = this._hass;
  }

  set hass(value) {
    this._hass = value;
    const state = value.states[this.entity];
    if (this.state === state && this.de === language(value) && this.shadowRoot.childElementCount) return;
    this.de = language(value);
    this.state = state;
    this.render();
  }

  connectedCallback() {
    this.timer = setInterval(() => this.render(), 60000);
  }
  disconnectedCallback() { clearInterval(this.timer); }
  getCardSize() { return this.view === "wochenblick" ? 4 : this.expanded ? 5 : 3; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  render() {
    const root = this.shadowRoot;
    const de = this.de;
    const { weekday, shortDate, clock, euros, format } = de ? locales.de : locales.en;
    const heading = de ? "Fernwärme" : "District heat";
    const heat = de ? "Heizung" : "Heating";
    const water = de ? "Warmwasser" : "Hot water";
    const todayText = de ? "Heute" : "Today";
    const history = de ? "Verlauf" : "History";
    const missingText = de ? "Messwerte fehlen" : "Missing readings";
    const state = this.state;
    const meters = state?.attributes.meters;
    if (!meters?.length || state.state === "unavailable") {
      root.innerHTML = `<ha-card style="padding:18px">${heading} · ${state ? missingText : (de ? "Sensor auswählen" : "Select sensor")}</ha-card>`;
      return;
    }
    const ordered = [...meters].sort((a,b) => Number(a.role === "water") - Number(b.role === "water"));
    const today = isoDay.format(new Date());
    const noon = Date.parse(today + "T12:00:00Z");
    const days = Array.from({ length: this.range }, (_, i) => {
      const date = new Date(noon - (this.range - 1 - i) * 86400000);
      const key = isoDay.format(date);
      const parts = ordered.map(m => m.days[key]);
      const total = parts.every(Number.isFinite) ? parts.reduce((a,b) => a+b, 0) : null;
      return { key, date, parts, total };
    });
    if (!days.some(day => day.key === this.selection)) this.selection = null;
    const selected = days.find(d => d.key === this.selection) || days.at(-1);
    const max = Math.max(1, ...days.map(d => d.total || 0));
    const stamps = ordered.map(m => m.timestamp).filter(Number.isFinite);
    const oldest = Math.min(...stamps) * 1000;
    const stale = stamps.length !== meters.length || Date.now() - oldest > 7200000;
    const since = stamps.length ? (isoDay.format(oldest) === today ? "" : shortDate.format(oldest) + " ") + clock.format(oldest) : "–";
    const current = selected.key === today;
    const series = days.map((d,i) => {
      const active = selected === d;
      const label = this.range === 7 ? weekday.format(d.date).replace(".", "") :
        (i === 0 || i === 29 || i % 7 === 0 && i < 28 ? d.date.getUTCDate() + "." : "");
      const title = shortDate.format(d.date) + " · " + (d.total == null ? missingText : format(d.total) + " kWh");
      const bars = segments(d);
      return `<button id="d${i}" class="day" data-day="${d.key}" aria-pressed="${active}" aria-label="${title}" title="${title}">
        <span class="track"><span class="stack" style="height:${100*(d.total || 0)/max}%">${bars}</span>${d.total == null ? "–" : ""}</span>
        <span class="tick">${label}</span></button>`;
    }).join("");
    const focused = root.activeElement?.id;
    const date = current ? todayText : shortDate.format(selected.date);
    const compare = current ? (de ? "Gestern · " : "Yesterday · ") + format(days.at(-2).total) : todayText + " · " + format(days.at(-1).total);
    const stamp = `<span class="minor ${stale ? "warn" : ""}">${stale ? (de ? "Verzögert · " : "Delayed · ") : ""}${since}</span>`;
    const title = `<button id="title" aria-label="${heading} – ${de ? "Sensordetails" : "Sensor details"}">
      <span class="heat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
        <path d="M5 20C-1 13 10 11 5 4M12 20C6 13 17 11 12 4M19 20C13 13 24 11 19 4"/>
      </svg></span>${heading}</button>`;
    const total = `<span class="total"><strong>${format(selected.total)}</strong> kWh</span>`;
    let cost = "";
    let breakdown = "";
    if (this.costMode !== "off") {
      const result = dayCost(selected, ordered, this.prices, this.costMode, de);
      if (result.error) {
        this.costOpen = false;
        cost = `<span class="cost">${result.error}</span>`;
      } else {
        const label = this.costMode === "total" ? (de ? "Gesamtkosten" : "Total") : (de ? "Verbrauchskosten" : "Usage cost");
        const amount = euros.format(result.total);
        cost = `<button class="cost" id="cost" aria-expanded="${this.costOpen}"
          aria-label="${label} ${amount}, ${de ? "Aufschlüsselung" : "Breakdown"}" title="${label}">${amount}</button>`;
        if (this.costOpen) {
          const row = (name, value) => `<div class="row"><span>${name}</span><b>${euros.format(value)}</b></div>`;
          breakdown = `<section class="details costs" aria-live="polite">
            <div class="minor">${date} · ${de ? "inkl. Emissionsanteil und MwSt." : "incl. emissions and VAT"}</div>
            ${row(heat, result.heating)}
            ${row(water, result.water)}
            ${this.costMode === "total" ? row(de ? "Grundpreis" : "Standing charge", result.base) : ""}
            ${row(label, result.total)}
          </section>`;
        }
      }
    }
    const legend = `<div class="legend">${ordered.map((meter, i) =>
      `<div class="row"><span class="name" style="--color:${colors[i % colors.length]}"></span>
        <b>${format(selected.parts[i])} kWh</b></div>`).join("")}</div>`;
    const range = `<div class="range">${[7,30].map(n =>
      `<button id="r${n}" data-range="${n}" aria-pressed="${n === this.range}" aria-label="${n} ${de ? "Tage" : "days"}">${n} ${de ? "T" : "d"}</button>`).join("")}</div>`;
    const chart = `<div class="chart ${this.range === 30 ? "month" : ""}">${series}</div>`;
    const toggle = `<button id="toggle" aria-expanded="${this.expanded}">
      ${this.expanded ? (de ? "Schließen" : "Close") : history}<svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>`;
    const detailLabel = this.view === "tagesring" ? history : compare + " kWh";
    const details = this.expanded ? `<div class="details"><div class="row">
      <span class="minor">${detailLabel}</span>${range}</div>${chart}</div>` : "";
    const missing = selected.total == null ? `<div class="minor missing">${missingText}</div>` : "";
    let content;
    if (this.view === "tagesring") {
      let start = 0;
      const arcs = selected.total ? selected.parts.map((value, i) => {
        const offset = start;
        start += 100 * value / selected.total;
        return `${colors[i % colors.length]} ${offset}% ${start}%`;
      }) : [];
      let fill = "var(--line)";
      if (arcs.length === 1) fill = colors[0];
      if (arcs.length > 1) fill = `conic-gradient(${arcs.join(",")})`;
      content = `<div class="row ringrow">
        <div class="disc"><div class="arc" style="background:${fill}"></div>
          <span class="minor">${date}</span><strong>${format(selected.total)}</strong><span class="minor">kWh</span>
        </div>
        <div class="data"><div class="row">${title}${stamp}</div>${legend}
          <div class="row">${cost || `<span class="minor">${compare} kWh</span>`}${toggle}</div>
        </div>
      </div>${details}`;
    } else if (this.view === "schmalband") {
      content = `<div class="row wrap">${title}<div class="row"><span class="minor">${date}</span>${total}</div></div>
        <div class="strip">${segments(selected)}</div>${legend}
        <div class="row bottom">${cost}<span class="minor">${stale ? "" : (de ? "Stand " : "As of ")}${stamp}</span>${toggle}</div>${details}`;
    } else {
      content = `<div class="row">${title}${range}</div>
        <div class="row read wrap">
          <div class="reading"><div class="minor date">${date}${current ? " · " + stamp : ""}</div>
            <div class="amount">${total}${cost}</div></div>${legend}
        </div>${chart}`;
    }
    root.innerHTML = `<ha-card class="${this.view}"><style>${styles}</style>${content}${missing}${breakdown}</ha-card>`;
    root.querySelectorAll(".name").forEach((el,i) => {
      const meter = ordered[i];
      const unique = ordered.filter(m => m.role === meter.role).length === 1;
      el.textContent = unique && meter.role === "heating" ? heat :
        unique && meter.role === "water" ? water : meter.name;
    });
    if (focused) root.getElementById(focused)?.focus({ preventScroll: true });
  }
}

const styles = `
  :host {
    display:block;
    --dim:var(--secondary-text-color,#9ba5b2);
    --line:color-mix(in srgb,var(--primary-text-color,#fff) 12%,transparent);
  }
  ha-card {
    display:block;
    container-type:inline-size;
    padding:12px 15px;
    color:var(--primary-text-color,#f3f5fa);
    font:inherit;
    font-size:13px;
    line-height:1.26;
    font-variant-numeric:tabular-nums;
  }
  * {box-sizing:border-box}
  .row,button,.name,.heat,.range,.chart {display:flex;align-items:center}
  .row {justify-content:space-between;gap:8px}
  .wrap,.data>.row,.bottom {flex-wrap:wrap}
  button {
    color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation;
    font:inherit;border-radius:7px;justify-content:center;min-width:0;
  }
  button:hover {background:var(--line)}
  button:focus-visible {outline:2px solid #52cbe6;outline-offset:1px}
  #title {gap:6px;letter-spacing:-.25px;font-weight:600;font-size:15px}
  .heat {width:25px;height:25px;justify-content:center;color:#ff9166;background:#ff92661c;border-radius:9px}
  svg {width:18px;height:18px}
  .minor,.tick {font-size:12px;color:var(--dim)}
  .warn {color:var(--warning-color,#ffac69)}
  .range {background:color-mix(in srgb,currentColor 7%,transparent);padding:2px;border-radius:10px}
  .range button {width:44px;height:25px;font-size:12px;color:var(--dim)}
  .range [aria-pressed=true] {background:var(--line);font-weight:600;color:inherit}
  .read {margin-top:9px}
  .reading {flex:1;min-width:85px}
  .amount {display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap}
  .cost {font-size:14px;font-weight:600;overflow-wrap:anywhere;line-height:1.3}
  .amount .cost {font-size:16px}
  #cost {text-decoration:underline dotted;text-underline-offset:4px;padding-block:4px;margin-block:-4px}
  .costs {display:grid;gap:6px}
  .costs b {font-weight:500;white-space:nowrap}
  .costs .row:last-child {border-top:1px solid var(--line);padding-top:6px;font-weight:600}
  .date {margin-bottom:3px}
  .total {display:inline-flex;align-items:baseline;gap:4px;line-height:1;font-size:14px;white-space:nowrap}
  strong {font-size:34px;letter-spacing:-1.35px;font-weight:600}
  .legend {display:grid;min-width:47%;gap:5px}
  .legend b {font-weight:600;white-space:nowrap}
  .name {gap:6px;overflow-wrap:anywhere;min-width:0}
  .name::before {content:"";width:8px;height:8px;border-radius:50%;background:var(--color);flex:none}
  .chart {gap:2px;position:relative;margin-top:10px}
  .chart::before {
    content:"";position:absolute;inset:0 0 auto;pointer-events:none;height:45px;
    background:linear-gradient(to bottom,var(--line) 1px,transparent 1px) left top/100% 50%;
  }
  .day {flex:1;display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:4px}
  .track {height:45px;display:flex;width:100%;align-items:flex-end;justify-content:center;color:var(--dim)}
  .stack {
    display:flex;flex-direction:column-reverse;width:57%;max-width:26px;
    overflow:hidden;border-radius:4px 4px 1px 1px;opacity:.63;
  }
  .day[aria-pressed=true] {background:color-mix(in srgb,currentColor 6%,transparent)}
  .day[aria-pressed=true] .stack,.day:hover .stack {opacity:1}
  .day[aria-pressed=true] .tick {font-weight:700;color:inherit}
  .tick {height:14px;white-space:nowrap;font-size:11px}
  .month .stack {width:100%;border-radius:2px 2px 0 0}
  .month .day:first-child .tick {justify-self:start}
  .month .day:last-child .tick {justify-self:end}
  .disc {display:grid;place-content:center;justify-items:center;position:relative;width:94px;height:94px;flex:none}
  .arc {position:absolute;inset:0;border-radius:50%;mask:radial-gradient(closest-side,transparent 82%,black 84%)}
  .disc strong {font-size:26px;line-height:1;letter-spacing:-1px}
  .ringrow {gap:18px}
  .data {display:grid;gap:8px;min-width:0;flex:1}
  .tagesring .heat {display:none}
  .strip {height:6px;display:flex;gap:3px;background:var(--line);margin:10px 0 8px;border-radius:5px}
  .strip i {border-radius:5px}
  .schmalband .legend {display:flex;gap:6px;justify-content:space-between;flex-wrap:wrap;font-size:12px}
  .schmalband strong {font-size:26px}
  .bottom {margin-top:4px}
  #toggle {gap:3px;min-height:24px;color:var(--dim);font-size:12px}
  #toggle svg {width:15px;height:15px}
  #toggle[aria-expanded=true] svg {transform:rotate(180deg)}
  .details {margin-top:10px;padding-top:9px;border-top:1px solid var(--line)}
  .missing {margin-top:6px}
  @container (max-width:295px) {
    .ringrow {gap:10px}
    .disc {width:80px;height:80px}
    .disc strong {font-size:22px}
    .minor,.schmalband .legend {font-size:11px}
    .legend {font-size:12px}
    .row {gap:4px}
    #title {font-size:14px}
    .heat {display:none}
    .chart {gap:1px}
  }
  @container (max-width:235px) {
    .ringrow {flex-direction:column}
    .data,.legend {width:100%}
    .range button {width:34px}
    .details>.row {flex-wrap:wrap}
  }
`;

if (!customElements.get("fernwaerme-card")) {
  customElements.define("fernwaerme-card-editor", FernwaermeEditor);
  customElements.define("fernwaerme-card", FernwaermeCard);
  window.customCards = window.customCards || [];
  window.customCards.push({type:"fernwaerme-card", name:"BEW Fernwärme", preview:true,
    description:language() ? "Heizung und Warmwasser als Wochenblick, Tagesring oder Schmalband." : "Daily district heating and hot water in three layouts."});
}
