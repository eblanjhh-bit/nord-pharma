/* ============================================================
   NORD PHARMA — Liquid Glass: прогрессивный блюр у краёв экрана.
   Полноразмерные слои с градиентной маской (iOS-style): блюр
   сильный у края и плавно тает к контенту. Без узких полосок
   (Chromium растеризует их блоками) и без SVG url() в
   backdrop-filter (в Chromium он ломает размытие целиком).
   ============================================================ */

(function () {
  "use strict";

  function addLayer(container, opts) {
    const s = document.createElement("i");
    const solid = Math.round(opts.solid * 100);
    const fade = Math.round(opts.fade * 100);
    const mask = opts.dir === "top"
      ? `linear-gradient(to bottom, #000 0%, #000 ${solid}%, transparent ${fade}%)`
      : `linear-gradient(to top, #000 0%, #000 ${solid}%, transparent ${fade}%)`;
    const bf = `blur(${opts.blur}px) saturate(1.8)`;
    s.style.backdropFilter = bf;
    s.style.webkitBackdropFilter = bf;
    s.style.maskImage = mask;
    s.style.webkitMaskImage = mask;
    container.appendChild(s);
  }

  function installEdgeBlur() {
    const bar = document.querySelector(".topbar");
    if (bar) {
      const wrap = document.createElement("div");
      wrap.className = "lg-pb";
      bar.insertBefore(wrap, bar.firstChild);
      /* сверху сильно, книзу плавно тает */
      addLayer(wrap, { dir: "top", blur: 8,  solid: 0.85, fade: 1.00 });
      addLayer(wrap, { dir: "top", blur: 20, solid: 0.60, fade: 0.95 });
      addLayer(wrap, { dir: "top", blur: 40, solid: 0.35, fade: 0.80 });
    }

    const bottom = document.createElement("div");
    bottom.className = "lg-pb-bottom";
    document.body.appendChild(bottom);
    /* снизу сильно, кверху плавно тает */
    addLayer(bottom, { dir: "bottom", blur: 8,  solid: 0.70, fade: 1.00 });
    addLayer(bottom, { dir: "bottom", blur: 22, solid: 0.35, fade: 0.80 });
    addLayer(bottom, { dir: "bottom", blur: 36, solid: 0.12, fade: 0.55 });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installEdgeBlur);
  } else {
    installEdgeBlur();
  }
})();
