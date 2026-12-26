/* ============================================================
   NORD PHARMA — панель администратора
   IIFE, без зависимостей. Работает поверх window.NordApp:
     store.orders, getProducts(), setOrderStatus(), setProductOverride(),
     resetCatalog(), clearOrders(), toast(), esc(), money()
   ============================================================ */
(function () {
  "use strict";

  var ADMIN_ID = 8698642197;
  var ADMIN_FLAG_KEY = "nord-pharma-admin";
  var STATUSES = ["Обрабатывается", "Принят", "Готов", "Доставлен", "Отменён"];

  var state = {
    tab: "orders",   // "orders" | "products"
    query: "",       // поиск по товарам
    root: null,      // контейнер #admin-panel
    auto: false      // панель смонтирована автоматически
  };

  var boundRoots = new WeakSet();
  var toastTimer = null;

  /* ---------- Доступ ---------- */

  function telegramUser() {
    try {
      var tg = window.Telegram;
      var wa = tg && tg.WebApp;
      var user = wa && wa.initDataUnsafe && wa.initDataUnsafe.user;
      return user || null;
    } catch (e) {
      return null;
    }
  }

  function isAdmin() {
    var user = telegramUser();
    if (user) return Number(user.id) === ADMIN_ID;

    try {
      if (new URLSearchParams(window.location.search).get("admin") === "1") return true;
    } catch (e) {}

    try {
      if (window.localStorage && window.localStorage.getItem(ADMIN_FLAG_KEY) === "1") return true;
    } catch (e) {}

    return false;
  }

  /* ---------- Обёртки над NordApp ---------- */

  function app() {
    return window.NordApp || null;
  }

  function esc(value) {
    var a = app();
    if (a && typeof a.esc === "function") {
      try { return a.esc(value == null ? "" : value); } catch (e) {}
    }
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function money(value) {
    var n = Number(value);
    if (!isFinite(n)) n = 0;
    var a = app();
    if (a && typeof a.money === "function") {
      try { return a.money(n); } catch (e) {}
    }
    try { return n.toLocaleString("ru-RU") + " ₽"; } catch (e) { return n + " ₽"; }
  }

  function toast(text) {
    var a = app();
    if (a && typeof a.toast === "function") {
      try { a.toast(text); return; } catch (e) {}
    }
    try {
      var el = document.getElementById("toast");
      if (!el) return;
      el.textContent = text;
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1500);
    } catch (e) {}
  }

  function orders() {
    var a = app();
    return a && a.store && Array.isArray(a.store.orders) ? a.store.orders : [];
  }

  function products() {
    var a = app();
    if (!a || typeof a.getProducts !== "function") return [];
    try {
      var list = a.getProducts();
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function findOrder(rawId) {
    var list = orders();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(rawId)) return list[i];
    }
    return null;
  }

  function findProduct(rawId) {
    var list = products();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(rawId)) return list[i];
    }
    return null;
  }

  /* ---------- Разметка: заказы ---------- */

  function statusOf(order) {
    return order && STATUSES.indexOf(order.status) !== -1 ? order.status : STATUSES[0];
  }

  function orderHTML(o) {
    var id = esc(String(o.id));
    var st = statusOf(o);
    var c = o.customer || {};
    var d = o.delivery || {};
    var items = Array.isArray(o.items) ? o.items : [];

    var options = STATUSES.map(function (s) {
      return '<option value="' + esc(s) + '"' + (s === st ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");

    var itemsHTML = items.map(function (it) {
      var item = it || {};
      var name = esc(item.name == null ? "" : item.name);
      var spec = item.spec ? " (" + esc(item.spec) + ")" : "";
      var qty = Number(item.qty) || 0;
      var price = Number(item.price) || 0;
      return '<li class="adm-item"><span class="adm-item-name">' + name + spec +
        '</span><span class="adm-item-calc"> · ' + qty + " × " + money(price) + "</span></li>";
    }).join("");

    var delivery = d.method ? esc(d.method) : "Способ получения не указан";
    if (d.method) {
      var dPrice = Number(d.price) || 0;
      delivery += dPrice > 0 ? " · " + money(dPrice) : " · бесплатно";
    }

    var customer = [];
    customer.push(
      '<div class="adm-cust-main">' +
        '<span class="adm-cust-name">' + esc(c.name || "Без имени") + "</span>" +
        (c.phone ? '<span class="adm-cust-phone">' + esc(c.phone) + "</span>" : "") +
      "</div>"
    );
    if (c.address) {
      customer.push('<div class="adm-cust-line"><span>Адрес</span>' + esc(c.address) + "</div>");
    }
    if (c.comment) {
      customer.push('<div class="adm-cust-line"><span>Комментарий</span>' + esc(c.comment) + "</div>");
    }
    customer.push('<div class="adm-cust-tags"><span class="adm-tag">Пользователь: ' + esc(o.user || "guest") + "</span></div>");

    return '' +
      '<article class="adm-order" data-order="' + id + '">' +
        '<div class="adm-order-head">' +
          '<div class="adm-order-title">' +
            "<b>Заказ №" + id + "</b>" +
            '<span class="adm-order-date">' + esc(o.date || "") + "</span>" +
          "</div>" +
          '<select class="adm-status" data-order="' + id + '" data-status="' + esc(st) + '" aria-label="Статус заказа №' + id + '">' +
            options +
          "</select>" +
        "</div>" +
        '<div class="adm-customer">' + customer.join("") + "</div>" +
        (itemsHTML ? '<ul class="adm-items">' + itemsHTML + "</ul>" : "") +
        '<div class="adm-order-foot">' +
          '<span class="adm-delivery">' + delivery + "</span>" +
          '<b class="adm-total">Итого: ' + money(o.total) + "</b>" +
        "</div>" +
      "</article>";
  }

  function ordersBodyHTML() {
    var list = orders();
    if (!list.length) {
      return '<div class="adm-empty"><p>Заказов пока нет.</p>' +
        '<p class="adm-dim">Новые заказы появятся здесь после оформления в витрине.</p></div>';
    }
    return '<div class="adm-orders">' + list.map(orderHTML).join("") + "</div>";
  }

  /* ---------- Разметка: товары ---------- */

  function filteredProducts() {
    var list = products();
    var q = state.query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(function (p) {
      return p && String(p.name == null ? "" : p.name).toLowerCase().indexOf(q) !== -1;
    });
  }

  function productHTML(p) {
    var id = esc(String(p.id));
    var name = esc(p.name == null ? "" : p.name);
    var spec = esc(p.spec == null ? "" : p.spec);
    var price = Number(p.price) || 0;
    var stock = Number(p.stock) || 0;
    var featured = !!p.featured;
    var hidden = !!p.hidden;

    return '' +
      '<div class="adm-product' + (hidden ? " is-hidden" : "") + '" data-id="' + id + '">' +
        '<div class="adm-product-head">' +
          '<span class="adm-product-name">' + name + "</span>" +
          '<span class="adm-product-spec">' + spec + "</span>" +
        "</div>" +
        '<div class="adm-product-controls">' +
          '<label class="adm-field">' +
            "<span>Цена, ₽</span>" +
            '<input class="adm-input" type="number" min="0" step="1" inputmode="numeric" autocomplete="off" value="' + esc(String(price)) + '" data-field="price" data-id="' + id + '" aria-label="Цена: ' + name + '" />' +
          "</label>" +
          '<label class="adm-field">' +
            "<span>Остаток, шт.</span>" +
            '<input class="adm-input" type="number" min="0" step="1" inputmode="numeric" autocomplete="off" value="' + esc(String(stock)) + '" data-field="stock" data-id="' + id + '" aria-label="Остаток: ' + name + '" />' +
          "</label>" +
          '<div class="adm-toggles">' +
            '<button type="button" class="adm-toggle' + (featured ? " active" : "") + '" data-toggle="featured" data-id="' + id + '" aria-pressed="' + (featured ? "true" : "false") + '">Хит</button>' +
            '<button type="button" class="adm-toggle' + (hidden ? " active" : "") + '" data-toggle="hidden" data-id="' + id + '" aria-pressed="' + (hidden ? "true" : "false") + '">Скрыт</button>' +
          "</div>" +
        "</div>" +
      "</div>";
  }

  function productsListHTML() {
    var all = products();
    var list = filteredProducts();
    if (!list.length) {
      if (!all.length) {
        return '<div class="adm-empty"><p>Товары недоступны.</p>' +
          '<p class="adm-dim">Список товаров пуст или ещё не загружен.</p></div>';
      }
      return '<div class="adm-empty"><p>Ничего не найдено.</p>' +
        '<p class="adm-dim">Измените поисковый запрос.</p></div>';
    }
    return '<div class="adm-products">' + list.map(productHTML).join("") + "</div>";
  }

  function productsBodyHTML() {
    return '' +
      '<div class="adm-search">' +
        '<input id="adm-search" class="adm-search-input" type="search" placeholder="Поиск по товарам" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Поиск по товарам" value="' + esc(state.query) + '" />' +
      "</div>" +
      '<div id="adm-products-list">' + productsListHTML() + "</div>" +
      '<div class="adm-actions">' +
        '<button type="button" class="adm-action" data-action="reset-catalog">Сбросить каталог</button>' +
        '<button type="button" class="adm-action danger" data-action="clear-orders">Очистить заказы</button>' +
      "</div>";
  }

  /* ---------- Отрисовка ---------- */

  function render() {
    var root = state.root;
    if (!root) return;

    var tab = state.tab === "products" ? "products" : "orders";
    state.tab = tab;

    var user = telegramUser();
    var badge = user ? "ID " + esc(String(user.id)) : "локальный режим";
    var ordersCount = orders().length;
    var productsCount = products().length;

    root.innerHTML = '' +
      '<div class="adm">' +
        '<div class="adm-head">' +
          '<h3 class="adm-title">Администратор</h3>' +
          '<span class="adm-badge">' + badge + "</span>" +
        "</div>" +
        '<div class="adm-tabs" role="tablist" aria-label="Разделы панели администратора">' +
          '<button type="button" class="adm-tab' + (tab === "orders" ? " active" : "") + '" role="tab" aria-selected="' + (tab === "orders" ? "true" : "false") + '" data-tab="orders">Заказы <span class="adm-count" data-count="orders">' + ordersCount + "</span></button>" +
          '<button type="button" class="adm-tab' + (tab === "products" ? " active" : "") + '" role="tab" aria-selected="' + (tab === "products" ? "true" : "false") + '" data-tab="products">Товары <span class="adm-count" data-count="products">' + productsCount + "</span></button>" +
        "</div>" +
        '<div class="adm-body" role="tabpanel">' +
          (tab === "orders" ? ordersBodyHTML() : productsBodyHTML()) +
        "</div>" +
      "</div>";
  }

  function renderProductsList() {
    var root = state.root;
    if (!root) return;
    var box = root.querySelector("#adm-products-list");
    if (box) box.innerHTML = productsListHTML();
  }

  /* ---------- Действия ---------- */

  function markInvalid(input) {
    if (!input || !input.classList) return;
    input.classList.add("invalid");
    setTimeout(function () { input.classList.remove("invalid"); }, 900);
  }

  function handleToggle(btn) {
    var a = app();
    var p = findProduct(btn.getAttribute("data-id"));
    if (!p) { toast("Товар не найден"); render(); return; }

    var field = btn.getAttribute("data-toggle");
    if (field !== "featured" && field !== "hidden") return;

    if (!a || typeof a.setProductOverride !== "function") {
      toast("Изменения недоступны");
      return;
    }

    var next = !p[field];
    var patch = {};
    patch[field] = next;

    try {
      a.setProductOverride(p.id, patch);
    } catch (e) {
      toast("Не удалось сохранить изменения");
      render();
      return;
    }

    render();
    if (field === "featured") {
      toast(next ? "Товар отмечен как хит" : "Отметка «Хит» снята");
    } else {
      toast(next ? "Товар скрыт из каталога" : "Товар снова в каталоге");
    }
  }

  function handleNumber(input) {
    var a = app();
    var field = input.getAttribute("data-field");
    var p = findProduct(input.getAttribute("data-id"));
    if (!p || (field !== "price" && field !== "stock")) { render(); return; }

    var cur = Number(p[field]) || 0;
    var raw = String(input.value).trim().replace(",", ".");
    var n = raw === "" ? NaN : Number(raw);
    var valid = field === "price"
      ? isFinite(n) && n >= 0
      : isFinite(n) && n >= 0 && Math.floor(n) === n;

    if (!valid) {
      input.value = String(cur);
      markInvalid(input);
      toast(field === "price"
        ? "Цена должна быть числом не меньше 0"
        : "Остаток должен быть целым числом не меньше 0");
      return;
    }

    if (field === "price") n = Math.round(n * 100) / 100;
    if (n === cur) { input.value = String(cur); return; }

    if (!a || typeof a.setProductOverride !== "function") {
      input.value = String(cur);
      toast("Изменения недоступны");
      return;
    }

    var patch = {};
    patch[field] = n;
    try {
      a.setProductOverride(p.id, patch);
    } catch (e) {
      input.value = String(cur);
      toast("Не удалось сохранить изменения");
      return;
    }

    render();
    toast(field === "price" ? "Цена обновлена" : "Остаток обновлён");
  }

  function handleStatus(select) {
    var a = app();
    var o = findOrder(select.getAttribute("data-order"));
    if (!o) { toast("Заказ не найден"); render(); return; }

    var value = select.value;
    if (STATUSES.indexOf(value) === -1) { render(); return; }
    if (value === o.status) { select.setAttribute("data-status", value); return; }

    if (!a || typeof a.setOrderStatus !== "function") {
      toast("Изменения недоступны");
      render();
      return;
    }

    try {
      a.setOrderStatus(o.id, value);
    } catch (e) {
      toast("Не удалось обновить статус");
      render();
      return;
    }

    render();
    toast("Статус заказа обновлён");
  }

  function handleAction(name) {
    var a = app();

    if (name === "reset-catalog") {
      if (!a || typeof a.resetCatalog !== "function") { toast("Действие недоступно"); return; }
      try {
        a.resetCatalog();
      } catch (e) {
        toast("Не удалось сбросить каталог");
        return;
      }
      render();
      toast("Каталог сброшен");
      return;
    }

    if (name === "clear-orders") {
      var list = orders();
      if (!list.length) { toast("Заказов пока нет"); return; }

      var ok = false;
      try {
        ok = window.confirm("Очистить историю заказов (" + list.length + " шт.)? Это действие нельзя отменить.");
      } catch (e) { ok = false; }
      if (!ok) return;

      if (!a || typeof a.clearOrders !== "function") { toast("Действие недоступно"); return; }
      try {
        a.clearOrders();
      } catch (e) {
        toast("Не удалось очистить заказы");
        return;
      }
      render();
      toast("История заказов очищена");
    }
  }

  /* ---------- События (делегирование на контейнере) ---------- */

  function onClick(e) {
    var root = state.root;
    if (!root || e.currentTarget !== root) return;
    var t = e.target;
    if (!t || typeof t.closest !== "function") return;

    var tabBtn = t.closest("[data-tab]");
    if (tabBtn && root.contains(tabBtn)) {
      var next = tabBtn.getAttribute("data-tab");
      if ((next === "orders" || next === "products") && state.tab !== next) {
        state.tab = next;
        render();
      }
      return;
    }

    var toggle = t.closest("[data-toggle]");
    if (toggle && root.contains(toggle)) {
      handleToggle(toggle);
      return;
    }

    var action = t.closest("[data-action]");
    if (action && root.contains(action)) {
      handleAction(action.getAttribute("data-action"));
    }
  }

  function onChange(e) {
    var root = state.root;
    if (!root || e.currentTarget !== root) return;
    var t = e.target;
    if (!t || !t.classList) return;

    if (t.classList.contains("adm-status")) {
      handleStatus(t);
      return;
    }
    if (t.classList.contains("adm-input")) {
      handleNumber(t);
    }
  }

  function onInput(e) {
    var root = state.root;
    if (!root || e.currentTarget !== root) return;
    var t = e.target;
    if (t && t.id === "adm-search") {
      state.query = t.value || "";
      renderProductsList();
    }
  }

  function bind(root) {
    if (boundRoots.has(root)) return;
    boundRoots.add(root);
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
  }

  /* ---------- Публичный интерфейс ---------- */

  function mount(container) {
    var el = container;
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) el = document.getElementById("admin-panel");
    if (!el) return;

    state.root = el;
    state.auto = false;
    bind(el);
    render();
  }

  function refresh() {
    var root = state.root;
    if (!root || !root.isConnected) {
      /* если панель ещё не монтировали, чужим сюда нельзя */
      if (!isAdmin()) return;
      var panel = document.getElementById("admin-panel");
      if (!panel) return;
      root = panel;
      state.root = panel;
      bind(panel);
    }
    render();
  }

  function autoMount() {
    var panel = document.getElementById("admin-panel");
    if (!panel) return;

    if (!isAdmin()) {
      if (state.auto && state.root === panel) {
        panel.innerHTML = "";
        state.root = null;
        state.auto = false;
      }
      return;
    }

    if (state.root === panel && panel.firstChild) {
      render();
      return;
    }

    mount(panel);
    state.auto = true;
  }

  window.NordAdmin = {
    isAdmin: isAdmin,
    mount: mount,
    refresh: refresh
  };

  /* ---------- Автозапуск ---------- */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }

  /* SDK Telegram грузится асинхронно: перепроверяем доступ, когда он готов */
  window.addEventListener("tg-ready", autoMount);
  window.addEventListener("load", autoMount);
})();
