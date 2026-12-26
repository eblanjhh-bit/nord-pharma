/* ============================================================
   NORD PHARMA — Liquid Glass: прогрессивный блюр у краёв экрана.
   Полноразмерные слои с градиентной маской (iOS-style): блюр
   сильный у края и плавно тает к контенту. Без узких полосок
   (Chromium растеризует их блоками) и без SVG url() в
   backdrop-filter (в Chromium он ломает размытие целиком).
   Сила блюра масштабируется настройкой «Сила стекла» (--pb-scale).
   ============================================================ */

(function () {
  "use strict";

  function pbScale() {
    try {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pb-scale"));
      return Number.isFinite(v) && v >= 0 ? v : 1;
    } catch (e) {
      return 1;
    }
  }

  function paintLayer(el) {
    const base = parseFloat(el.dataset.blur) || 0;
    const px = Math.round(base * pbScale() * 10) / 10;
    const bf = `blur(${px}px) saturate(var(--glass-sat, 1.8))`;
    el.style.backdropFilter = bf;
    el.style.webkitBackdropFilter = bf;
  }

  function addLayer(container, opts) {
    const s = document.createElement("i");
    const solid = Math.round(opts.solid * 100);
    const fade = Math.round(opts.fade * 100);
    const mask = opts.dir === "top"
      ? `linear-gradient(to bottom, #000 0%, #000 ${solid}%, transparent ${fade}%)`
      : `linear-gradient(to top, #000 0%, #000 ${solid}%, transparent ${fade}%)`;
    s.dataset.blur = String(opts.blur);
    s.style.maskImage = mask;
    s.style.webkitMaskImage = mask;
    paintLayer(s);
    container.appendChild(s);
  }

  function repaintAll() {
    document.querySelectorAll(".lg-pb > i, .lg-pb-bottom > i").forEach(paintLayer);
  }

  /* На телефонах — 2 слоя вместо 3: меньше backdrop-проходов при скролле */
  const compact = window.matchMedia("(max-width: 760px)").matches;

  function installEdgeBlur() {
    const bar = document.querySelector(".topbar");
    if (bar) {
      const wrap = document.createElement("div");
      wrap.className = "lg-pb";
      bar.insertBefore(wrap, bar.firstChild);
      /* сверху сильно, книзу плавно тает */
      if (compact) {
        addLayer(wrap, { dir: "top", blur: 10, solid: 0.80, fade: 1.00 });
        addLayer(wrap, { dir: "top", blur: 34, solid: 0.45, fade: 0.92 });
      } else {
        addLayer(wrap, { dir: "top", blur: 8,  solid: 0.85, fade: 1.00 });
        addLayer(wrap, { dir: "top", blur: 20, solid: 0.60, fade: 0.95 });
        addLayer(wrap, { dir: "top", blur: 40, solid: 0.35, fade: 0.80 });
      }
    }

    const bottom = document.createElement("div");
    bottom.className = "lg-pb-bottom";
    document.body.appendChild(bottom);
    /* снизу сильно, кверху плавно тает */
    if (compact) {
      addLayer(bottom, { dir: "bottom", blur: 10, solid: 0.65, fade: 1.00 });
      addLayer(bottom, { dir: "bottom", blur: 28, solid: 0.25, fade: 0.72 });
    } else {
      addLayer(bottom, { dir: "bottom", blur: 8,  solid: 0.70, fade: 1.00 });
      addLayer(bottom, { dir: "bottom", blur: 22, solid: 0.35, fade: 0.80 });
      addLayer(bottom, { dir: "bottom", blur: 36, solid: 0.12, fade: 0.55 });
    }

    window.addEventListener("nord-theme-change", repaintAll);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installEdgeBlur);
  } else {
    installEdgeBlur();
  }
})();
