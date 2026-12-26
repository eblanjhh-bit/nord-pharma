/* ============================================================
   NORD PHARMA — оформление: пресеты, акцент, фон, эффекты.
   Хранит тему в localStorage, применяет CSS-переменные на :root
   и рисует панель настроек в #theme-settings.
   ============================================================ */

(function () {
  "use strict";

  const STORAGE_KEY = "nord-pharma-theme";
  const EVENT_NAME = "nord-theme-change";

  const DEFAULTS = Object.freeze({
    preset: "graphite",
    accent: "#0a84ff",
    bg: "#05070a",
    glowA: "#0a84ff",
    glowB: "#ff9f0a",
    glow: 1,        // 0..1.5
    blur: 1,        // 0..1.5
    sat: 1.8,       // фиксировано, без UI
    radius: 1,      // 0.5..1.5
    font: 1,        // 0.9..1.15
    grain: true,
    motion: true,
    density: "comfortable", // или "compact"
  });

  const PRESETS = Object.freeze([
    Object.freeze({ id: "graphite", name: "Графит",   accent: "#0a84ff", bg: "#05070a", glowA: "#0a84ff", glowB: "#ff9f0a", glow: 1 }),
    Object.freeze({ id: "obsidian", name: "Обсидиан", accent: "#f4f6f9", bg: "#000000", glowA: "#6e7b8b", glowB: "#2c3440", glow: 0.6 }),
    Object.freeze({ id: "emerald",  name: "Изумруд",  accent: "#30d158", bg: "#040806", glowA: "#30d158", glowB: "#0a84ff", glow: 1 }),
    Object.freeze({ id: "bordeaux", name: "Бордо",    accent: "#ff453a", bg: "#0a0506", glowA: "#ff453a", glowB: "#ff9f0a", glow: 1 }),
    Object.freeze({ id: "ocean",    name: "Океан",    accent: "#64d2ff", bg: "#04070c", glowA: "#0a84ff", glowB: "#30d158", glow: 1 }),
    Object.freeze({ id: "amber",    name: "Янтарь",   accent: "#ffb340", bg: "#0b0906", glowA: "#ff9f0a", glowB: "#ff453a", glow: 1 }),
  ]);

  const ACCENTS = [
    { hex: "#0a84ff", name: "Синий" },
    { hex: "#30d158", name: "Зелёный" },
    { hex: "#ff9f0a", name: "Оранжевый" },
    { hex: "#ff453a", name: "Красный" },
    { hex: "#64d2ff", name: "Голубой" },
    { hex: "#ffd60a", name: "Жёлтый" },
    { hex: "#f4f6f9", name: "Белый" },
    { hex: "#ff7a45", name: "Коралловый" },
  ];

  const BACKGROUNDS = [
    { hex: "#05070a", name: "Графит" },
    { hex: "#000000", name: "Чёрный" },
    { hex: "#06101a", name: "Полночь" },
    { hex: "#0b0906", name: "Тёмный янтарь" },
    { hex: "#0a0506", name: "Тёмный бордо" },
    { hex: "#040806", name: "Тёмный изумруд" },
  ];

  const RANGES = [
    { key: "glow",   label: "Свечение фона", min: 0,  max: 150, step: 5 },
    { key: "blur",   label: "Сила стекла",   min: 0,  max: 150, step: 5 },
    { key: "radius", label: "Скругление",    min: 50, max: 150, step: 5 },
    { key: "font",   label: "Размер текста", min: 90, max: 115, step: 1 },
  ];

  const SWITCHES = [
    { key: "grain",   label: "Зерно плёнки" },
    { key: "motion",  label: "Анимации" },
    { key: "density", label: "Компактные карточки" },
  ];

  /* ---------- Утилиты ---------- */

  function copy(theme) {
    return Object.assign({}, theme);
  }

  function clampNum(value, min, max, fallback) {
    if (typeof value !== "number" || !isFinite(value)) return fallback;
    const v = Math.min(max, Math.max(min, value));
    return Math.round(v * 1000) / 1000;
  }

  function normalizeHex(value) {
    if (typeof value !== "string") return null;
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
    if (!m) return null;
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return "#" + h;
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex) || "#000000";
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const to = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return "#" + to(r) + to(g) + to(b);
  }

  /* Смешивает цвет с белым: amount 0..1 */
  function lighten(hex, amount) {
    const c = hexToRgb(hex);
    return rgbToHex(
      c.r + (255 - c.r) * amount,
      c.g + (255 - c.g) * amount,
      c.b + (255 - c.b) * amount
    );
  }

  function rgbTriple(hex) {
    const c = hexToRgb(hex);
    return c.r + ", " + c.g + ", " + c.b;
  }

  /* Цвет «чернил» поверх акцента: тёмный на светлом акценте, белый на тёмном */
  function accentInk(hex) {
    const c = hexToRgb(hex);
    const lin = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const L = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    return L > 0.65 ? "#0a0c0f" : "#ffffff";
  }

  /* ---------- Валидация ---------- */

  /* Некорректные поля заменяются значениями из base (по умолчанию DEFAULTS) */
  function sanitize(raw, base) {
    const src = raw && typeof raw === "object" ? raw : {};
    const fallback = base || DEFAULTS;
    const out = copy(fallback);

    if (typeof src.preset === "string" && (src.preset === "custom" || PRESETS.some((p) => p.id === src.preset))) {
      out.preset = src.preset;
    }
    const accent = normalizeHex(src.accent);
    if (accent) out.accent = accent;
    const bg = normalizeHex(src.bg);
    if (bg) out.bg = bg;
    const glowA = normalizeHex(src.glowA);
    if (glowA) out.glowA = glowA;
    const glowB = normalizeHex(src.glowB);
    if (glowB) out.glowB = glowB;

    out.glow = clampNum(src.glow, 0, 1.5, fallback.glow);
    out.blur = clampNum(src.blur, 0, 1.5, fallback.blur);
    out.sat = DEFAULTS.sat;
    out.radius = clampNum(src.radius, 0.5, 1.5, fallback.radius);
    out.font = clampNum(src.font, 0.9, 1.15, fallback.font);
    out.grain = typeof src.grain === "boolean" ? src.grain : fallback.grain;
    out.motion = typeof src.motion === "boolean" ? src.motion : fallback.motion;
    out.density = src.density === "compact" || src.density === "comfortable" ? src.density : fallback.density;

    /* Пресет актуален, только пока его цвета совпадают с темой */
    if (out.preset !== "custom") {
      const p = PRESETS.find((x) => x.id === out.preset);
      if (!p || p.accent !== out.accent || p.bg !== out.bg || p.glowA !== out.glowA || p.glowB !== out.glowB) {
        out.preset = "custom";
      }
    }
    return out;
  }

  /* ---------- Хранилище ---------- */

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return copy(DEFAULTS);
      return sanitize(JSON.parse(raw));
    } catch (e) {
      return copy(DEFAULTS);
    }
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (e) {}
  }

  /* ---------- Состояние ---------- */

  let current = load();
  let ui = null;
  const bound = typeof WeakSet === "function" ? new WeakSet() : null;

  /* ---------- Применение темы ---------- */

  function apply(theme) {
    const t = sanitize(Object.assign({}, current, theme && typeof theme === "object" ? theme : {}), current);
    const root = document.documentElement;
    const s = root.style;

    s.setProperty("--bg", t.bg);
    s.setProperty("--bg-hi", lighten(t.bg, 0.075));
    s.setProperty("--accent", t.accent);
    s.setProperty("--accent-hi", lighten(t.accent, 0.22));
    s.setProperty("--accent-rgb", rgbTriple(t.accent));
    s.setProperty("--accent-ink", accentInk(t.accent));
    s.setProperty("--glow-a-rgb", rgbTriple(t.glowA));
    s.setProperty("--glow-b-rgb", rgbTriple(t.glowB));
    s.setProperty("--glow", String(t.glow));
    s.setProperty("--blur-scale", String(t.blur));
    s.setProperty("--glass-blur", (22 * t.blur).toFixed(1) + "px");
    s.setProperty("--glass-blur-heavy", (34 * t.blur).toFixed(1) + "px");
    s.setProperty("--glass-sat", String(t.sat));
    s.setProperty("--glass-bright", "1.08");
    s.setProperty("--radius-scale", String(t.radius));
    s.setProperty("--r-xl", (32 * t.radius).toFixed(1) + "px");
    s.setProperty("--r-lg", (26 * t.radius).toFixed(1) + "px");
    s.setProperty("--r-md", (18 * t.radius).toFixed(1) + "px");
    s.setProperty("--r-sm", (13 * t.radius).toFixed(1) + "px");
    s.setProperty("--font-scale", String(t.font));
    s.setProperty("--grain-opacity", t.grain ? "0.035" : "0");
    s.setProperty("--pb-scale", String(t.blur));

    root.dataset.motion = t.motion ? "on" : "off";
    root.dataset.density = t.density;

    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      (document.head || root).appendChild(meta);
    }
    meta.setAttribute("content", t.bg);

    try {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: copy(t) }));
    } catch (e) {}
  }

  /* ---------- Публичные операции ---------- */

  function get() {
    return copy(current);
  }

  function set(patch) {
    if (!patch || typeof patch !== "object") return get();
    const next = Object.assign({}, current, patch);

    /* Ручная смена акцента или фона снимает пресет */
    if (!("preset" in patch)) {
      const a = "accent" in patch ? normalizeHex(patch.accent) : null;
      const b = "bg" in patch ? normalizeHex(patch.bg) : null;
      if ((a && a !== current.accent) || (b && b !== current.bg)) next.preset = "custom";
    }

    current = sanitize(next, current);
    save();
    apply(current);
    syncUI();
    return get();
  }

  function reset() {
    current = copy(DEFAULTS);
    save();
    apply(current);
    if (ui && ui.el) renderUI();
    return get();
  }

  function selectPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    set({ preset: p.id, accent: p.accent, bg: p.bg, glowA: p.glowA, glowB: p.glowB, glow: p.glow });
  }

  /* ---------- Панель настроек ---------- */

  function presetDot(p) {
    return "background: radial-gradient(circle at 32% 28%, " + p.accent + " 0%, " + p.accent + " 16%, transparent 56%), " +
      "radial-gradient(circle at 72% 78%, " + p.glowB + " 0%, transparent 58%), " +
      "linear-gradient(150deg, " + p.glowA + " 0%, " + p.bg + " 82%);";
  }

  function buildHTML() {
    const presets = PRESETS.map((p) => `
      <button type="button" class="theme-preset" data-preset="${p.id}" aria-pressed="false">
        <span class="theme-preset-dot" style="${presetDot(p)}"></span>
        <span class="theme-preset-name">${p.name}</span>
      </button>`).join("");

    const accents = ACCENTS.map((c) => `
      <button type="button" class="theme-swatch" data-accent="${c.hex}" style="--sw:${c.hex}" aria-label="${c.name}" aria-pressed="false"></button>`).join("");

    const bgs = BACKGROUNDS.map((c) => `
      <button type="button" class="theme-swatch" data-bg="${c.hex}" style="--sw:${c.hex}" aria-label="${c.name}" aria-pressed="false"></button>`).join("");

    const ranges = RANGES.map((r) => `
      <div class="theme-range-row">
        <div class="theme-range-head">
          <label for="theme-range-${r.key}">${r.label}</label>
          <output for="theme-range-${r.key}" data-readout="${r.key}">100%</output>
        </div>
        <input class="theme-range" id="theme-range-${r.key}" type="range" min="${r.min}" max="${r.max}" step="${r.step}" value="100" data-key="${r.key}" />
      </div>`).join("");

    const switches = SWITCHES.map((s) => `
      <div class="theme-switch-row">
        <span id="theme-switch-${s.key}">${s.label}</span>
        <button type="button" class="theme-switch" role="switch" aria-checked="false" aria-labelledby="theme-switch-${s.key}" data-switch="${s.key}"></button>
      </div>`).join("");

    return `
      <div class="theme-group">
        <div class="theme-group-title">Пресеты</div>
        <div class="theme-presets" role="group" aria-label="Пресеты оформления">${presets}</div>
      </div>
      <div class="theme-group">
        <div class="theme-group-title">Акцент</div>
        <div class="theme-swatches" role="group" aria-label="Цвет акцента">
          ${accents}
          <label class="theme-color-wrap">
            <input type="color" class="theme-color" data-accent-custom value="${current.accent}" aria-label="Свой цвет акцента" />
            <span class="theme-color-label">Свой</span>
          </label>
        </div>
      </div>
      <div class="theme-group">
        <div class="theme-group-title">Фон</div>
        <div class="theme-swatches" role="group" aria-label="Цвет фона">
          ${bgs}
          <label class="theme-color-wrap">
            <input type="color" class="theme-color" data-bg-custom value="${current.bg}" aria-label="Свой цвет фона" />
            <span class="theme-color-label">Свой</span>
          </label>
        </div>
      </div>
      <div class="theme-group">
        <div class="theme-group-title">Эффекты</div>
        ${ranges}
      </div>
      <div class="theme-group">
        <div class="theme-group-title">Интерфейс</div>
        ${switches}
      </div>
      <button type="button" class="theme-reset">Сбросить оформление</button>`;
  }

  function renderUI() {
    if (!ui || !ui.el) return;
    ui.el.innerHTML = buildHTML();
    syncUI();
  }

  /* Обновляет элементы управления под текущую тему без перерисовки DOM
     (чтобы не сбивать перетаскивание ползунков и выбор цвета) */
  function syncUI() {
    if (!ui || !ui.el) return;
    const root = ui.el;
    const t = current;

    root.querySelectorAll("[data-preset]").forEach((b) => {
      const on = b.dataset.preset === t.preset;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    let accentMatched = false;
    root.querySelectorAll("[data-accent]").forEach((b) => {
      const on = b.dataset.accent === t.accent;
      if (on) accentMatched = true;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const accentInput = root.querySelector("[data-accent-custom]");
    if (accentInput) {
      accentInput.value = t.accent;
      accentInput.classList.toggle("active", !accentMatched);
      if (accentInput.parentNode && accentInput.parentNode.classList) {
        accentInput.parentNode.classList.toggle("active", !accentMatched);
      }
    }

    let bgMatched = false;
    root.querySelectorAll("[data-bg]").forEach((b) => {
      const on = b.dataset.bg === t.bg;
      if (on) bgMatched = true;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const bgInput = root.querySelector("[data-bg-custom]");
    if (bgInput) {
      bgInput.value = t.bg;
      bgInput.classList.toggle("active", !bgMatched);
      if (bgInput.parentNode && bgInput.parentNode.classList) {
        bgInput.parentNode.classList.toggle("active", !bgMatched);
      }
    }

    root.querySelectorAll(".theme-range").forEach((input) => {
      const key = input.dataset.key;
      const v = Math.round(t[key] * 100);
      input.value = String(v);
      const out = root.querySelector('[data-readout="' + key + '"]');
      if (out) out.textContent = v + "%";
    });

    root.querySelectorAll("[data-switch]").forEach((b) => {
      const key = b.dataset.switch;
      const on = key === "density" ? t.density === "compact" : !!t[key];
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.classList.toggle("active", on);
    });
  }

  function bindEvents(el) {
    if (bound) {
      if (bound.has(el)) return;
      bound.add(el);
    } else {
      if (el.__nordThemeBound) return;
      el.__nordThemeBound = true;
    }

    el.addEventListener("click", (e) => {
      const target = e.target && e.target.closest ? e.target : null;
      if (!target) return;

      const presetBtn = target.closest("[data-preset]");
      if (presetBtn && el.contains(presetBtn)) {
        selectPreset(presetBtn.dataset.preset);
        return;
      }

      const accentBtn = target.closest("[data-accent]");
      if (accentBtn && el.contains(accentBtn)) {
        set({ accent: accentBtn.dataset.accent, preset: "custom" });
        return;
      }

      const bgBtn = target.closest("[data-bg]");
      if (bgBtn && el.contains(bgBtn)) {
        set({ bg: bgBtn.dataset.bg, preset: "custom" });
        return;
      }

      const sw = target.closest("[data-switch]");
      if (sw && el.contains(sw)) {
        const key = sw.dataset.switch;
        if (key === "density") set({ density: current.density === "compact" ? "comfortable" : "compact" });
        else if (key === "grain" || key === "motion") set({ [key]: !current[key] });
        return;
      }

      const resetBtn = target.closest(".theme-reset");
      if (resetBtn && el.contains(resetBtn)) {
        reset();
      }
    });

    el.addEventListener("input", (e) => {
      const target = e.target;
      if (!target || !target.matches) return;

      if (target.matches("[data-accent-custom]")) {
        const hex = normalizeHex(target.value);
        if (hex) set({ accent: hex, preset: "custom" });
        return;
      }

      if (target.matches("[data-bg-custom]")) {
        const hex = normalizeHex(target.value);
        if (hex) set({ bg: hex, preset: "custom" });
        return;
      }

      if (target.matches(".theme-range")) {
        const key = target.dataset.key;
        if (key === "glow" || key === "blur" || key === "radius" || key === "font") {
          set({ [key]: Number(target.value) / 100 });
        }
      }
    });
  }

  function mount(container) {
    if (!container || container.nodeType !== 1) return;
    ui = { el: container };
    bindEvents(container);
    renderUI();
  }

  /* ---------- Запуск ---------- */

  window.NordTheme = {
    DEFAULTS: DEFAULTS,
    PRESETS: PRESETS,
    get: get,
    set: set,
    reset: reset,
    apply: apply,
    mount: mount,
  };

  apply(current);

  function autoMount() {
    const el = document.getElementById("theme-settings");
    if (el) mount(el);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }
})();
