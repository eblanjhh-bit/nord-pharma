/* ============================================================
   Liquid Glass engine — vanilla-порт техники @zakisheriff/liquid-glass
   (MIT © Zaki Sheriff). Карта смещения строится на canvas по SDF
   скруглённого прямоугольника (фаска = преломление), кэшируется
   по размеру и подставляется в backdrop-filter через SVG-фильтр.
   Браузеры без url() в backdrop-filter получают blur-фолбэк.
   ============================================================ */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  /* Хром/Эдж умеют url() в backdrop-filter, остальным — blur-фолбэк */
  const CAN_REFRACT = (() => {
    const u = navigator.userAgent;
    return !/firefox|fxios/i.test(u) && !(/^((?!chrome|android|crios).)*safari/i.test(u));
  })();

  const host = document.createElementNS(SVG_NS, "svg");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.cssText = "position:fixed;pointer-events:none";
  const defs = document.createElementNS(SVG_NS, "defs");
  host.appendChild(defs);
  document.body.appendChild(host);

  const cache = new Map();      // ключ размера -> id фильтра
  const BUCKET = 24;            // квантование размеров
  const RADIUS = 22;            // радиус, под который строится карта

  function sdf(x, y, w, h, r) {
    const qx = Math.abs(x - w / 2) - (w / 2 - r);
    const qy = Math.abs(y - h / 2) - (h / 2 - r);
    const ax = Math.max(qx, 0);
    const ay = Math.max(qy, 0);
    return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
  }

  /* Карта смещения: R,G = нормализованный вектор, наружу по нормали,
     величина гаснет внутрь от фаски. maxBend — пик в пикселях. */
  function buildMap(w, h, r, bevel, maxBend) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const e = -sdf(x + 0.5, y + 0.5, w, h, r);   // расстояние внутрь от края
        let dx = 0;
        let dy = 0;
        if (e > 0 && e < bevel) {
          const g = 1.2;                              // шаг градиента
          const gx = sdf(x + 0.5 + g, y + 0.5, w, h, r) - sdf(x + 0.5 - g, y + 0.5, w, h, r);
          const gy = sdf(x + 0.5, y + 0.5 + g, w, h, r) - sdf(x + 0.5, y + 0.5 - g, w, h, r);
          const len = Math.hypot(gx, gy) || 1;
          const t = 1 - e / bevel;                    // 1 у кромки, 0 в глубине
          const m = maxBend * Math.pow(t, 1.35);
          dx = (gx / len) * m;
          dy = (gy / len) * m;
          /* не тянем сэмплы за границу элемента */
          if (e < 1.5) { dx *= e / 1.5; dy *= e / 1.5; }
        }
        d[i] = Math.round(128 + (dx / (2 * maxBend)) * 255);
        d[i + 1] = Math.round(128 + (dy / (2 * maxBend)) * 255);
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  function filterFor(w, h, r, bevel, bend) {
    const W = Math.min(w, 640);
    const H = Math.min(h, 640);
    const key = [Math.round(W / BUCKET), Math.round(H / BUCKET), r, bevel, bend].join("-");
    if (cache.has(key)) return cache.get(key);

    const id = "lg-f-" + cache.size;
    const map = buildMap(W, H, r, bevel, bend);
    const scale = 2 * bend;

    const filter = document.createElementNS(SVG_NS, "filter");
    filter.setAttribute("id", id);
    filter.setAttribute("x", "0");
    filter.setAttribute("y", "0");
    filter.setAttribute("width", "100%");
    filter.setAttribute("height", "100%");
    filter.setAttribute("color-interpolation-filters", "sRGB");

    const feImage = document.createElementNS(SVG_NS, "feImage");
    feImage.setAttribute("href", map);
    feImage.setAttribute("x", "0");
    feImage.setAttribute("y", "0");
    feImage.setAttribute("width", "100%");
    feImage.setAttribute("height", "100%");
    feImage.setAttribute("preserveAspectRatio", "none");
    feImage.setAttribute("result", "map");
    filter.appendChild(feImage);

    const feDisp = document.createElementNS(SVG_NS, "feDisplacementMap");
    feDisp.setAttribute("in", "SourceGraphic");
    feDisp.setAttribute("in2", "map");
    feDisp.setAttribute("scale", scale);
    feDisp.setAttribute("xChannelSelector", "R");
    feDisp.setAttribute("yChannelSelector", "G");
    filter.appendChild(feDisp);

    defs.appendChild(filter);
    cache.set(key, id);
    return id;
  }

  function process(el) {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w < 12 || h < 12) return;
    /* радиус не может быть больше половины меньшей стороны (пилюли 999px) */
    const r = Math.min(parseFloat(getComputedStyle(el).borderRadius) || 22, Math.min(w, h) / 2);
    const bend = parseFloat(el.dataset.lg) ||
      (el.classList.contains("chip") ? 12 :
       el.classList.contains("sheet") ? 44 :
       el.classList.contains("tabbar") ? 30 :
       el.classList.contains("card") ? 28 : 24);
    const bevel = Math.min(r * 2, 30);

    if (!CAN_REFRACT) return;   // фолбэк: чистый blur из CSS

    try {
      const id = filterFor(w, h, r, bevel, bend);
      el.style.backdropFilter =
        "url(#" + id + ") blur(var(--glass-blur, 18px)) saturate(1.8) brightness(1.08)";
    } catch (e) { /* оставляем фолбэк */ }
  }

  const GLASS_SEL =
    "[data-lg], .card, .panel, .cart-item, .chip, .empty, .list, " +
    ".profile-card, .sheet, .tabbar, .option, .order, .search input";

  function scan(root) {
    (root || document).querySelectorAll(GLASS_SEL).forEach(process);
  }

  /* Новые узлы и изменения размера подхватываются автоматически */
  let timer;
  const mo = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => scan(document), 120);
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  const ro = new ResizeObserver((entries) => {
    entries.forEach((en) => process(en.target));
  });

  const origObserve = ro.observe.bind(ro);
  ro.observe = function (el) { origObserve(el); };

  /* ---------- Progressive blur, iOS-style ----------
     Контент, уходящий под шапку и под нижнюю панель,
     размывается постепенно полосами с нарастающим блюром. */
  function installEdgeBlur() {
    const N = 8;

    function fill(container, from, maxB) {
      /* from: "bottom" — блюр растёт кверху, "top" — книзу */
      const H = container.offsetHeight || 1;
      const step = H / N;
      for (let i = 0; i < N; i++) {
        const s = document.createElement("i");
        const f = (i + 1) / N;
        const b = Math.max(2, Math.round(maxB * f * f));
        const blur = `blur(${b}px) saturate(1.9)`;
        s.style.backdropFilter = blur;
        s.style.webkitBackdropFilter = blur;
        s.style.height = Math.ceil(step) + "px";
        if (from === "bottom") s.style.bottom = Math.round(i * step) + "px";
        else s.style.top = Math.round(i * step) + "px";
        container.appendChild(s);
      }
    }

    const bar = document.querySelector(".topbar");
    if (bar) {
      const wrap = document.createElement("div");
      wrap.className = "lg-pb";
      bar.insertBefore(wrap, bar.firstChild);
      fill(wrap, "bottom", 72);
    }

    const bottom = document.createElement("div");
    bottom.className = "lg-pb-bottom";
    document.body.appendChild(bottom);
    fill(bottom, "top", 48);
  }

  function boot() {
    scan(document);
    document.querySelectorAll(GLASS_SEL).forEach((el) => {
      try { ro.observe(el); } catch (e) {}
    });
    installEdgeBlur();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
