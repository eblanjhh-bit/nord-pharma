/* ============================================================
   NORD PHARMA — логика приложения
   ============================================================ */

/* ---------- Telegram ---------- */
let tg = window.Telegram?.WebApp;
let IN_TG = !!(tg && tg.initDataUnsafe && tg.initDataUnsafe.user);

function haptic(style = "light") {
  try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(style); } catch (e) {}
}

/* ---------- Данные ---------- */
const CATS = [
  { id: "all",  name: "Все" },
  { id: "vita", name: "Витамины" },
  { id: "meds", name: "Лекарства" },
  { id: "supp", name: "Добавки" },
  { id: "care", name: "Уход" },
];

const SORTS = [
  { id: "pop",  name: "Популярные" },
  { id: "asc",  name: "Сначала дешевле" },
  { id: "desc", name: "Сначала дороже" },
];

const DELIVERY = {
  pickup:  { name: "Самовывоз", price: 0,   note: "Сегодня, бесплатно" },
  courier: { name: "Курьер",    price: 300, note: "Завтра, 300 ₽" },
};

const PRODUCTS = [
  { id: 1,  name: "Магний B6 Форте",          spec: "500 мг · 60 таб",      price: 890,   stock: 14, cat: "supp", featured: true,
    desc: "Комбинированный препарат магния с пиридоксином. Поддерживает работу нервной системы и мышц." },
  { id: 2,  name: "Омега-3 Premium",          spec: "1000 мг · 90 капсул",  price: 1640,  stock: 8,  cat: "supp", featured: true,
    desc: "Концентрат рыбьего жира с повышенным содержанием EPA и DHA. Сырьё очищено методом молекулярной дистилляции." },
  { id: 3,  name: "Витамин D3 5000",          spec: "5000 МЕ · 120 капсул", price: 1250,  stock: 21, cat: "vita", featured: true,
    desc: "Холекальциферол высокой дозировки для коррекции дефицита витамина D. Приём — по согласованию с врачом." },
  { id: 4,  name: "Мелатонин",                spec: "3 мг · 60 таб",        price: 740,   stock: 16, cat: "vita",
    desc: "Мягкая коррекция цикла сна. Рекомендуется принимать за 30–40 минут до сна." },
  { id: 5,  name: "Аскорбиновая кислота",     spec: "1000 мг · 45 таб",     price: 420,   stock: 30, cat: "vita",
    desc: "Витамин C в шипучей форме. Усваивается быстрее таблеток." },
  { id: 6,  name: "Цинк Пиколинат",           spec: "25 мг · 90 таб",       price: 690,   stock: 11, cat: "supp",
    desc: "Органическая форма цинка с высокой биодоступностью. Поддерживает иммунитет и состояние кожи." },
  { id: 7,  name: "Парацетамол",              spec: "500 мг · 20 таб",      price: 120,   stock: 40, cat: "meds",
    desc: "Жаропонижающее и обезболивающее. Не более 4 таблеток в сутки." },
  { id: 8,  name: "Ибупрофен",                spec: "400 мг · 30 таб",      price: 180,   stock: 35, cat: "meds",
    desc: "Нестероидный противовоспалительный препарат. Принимать после еды." },
  { id: 9,  name: "Лоратадин",                spec: "10 мг · 30 таб",       price: 210,   stock: 26, cat: "meds",
    desc: "Антигистаминный препарат без седативного эффекта." },
  { id: 10, name: "Спрей для горла",          spec: "30 мл",                price: 460,   stock: 2,  cat: "meds", featured: true,
    desc: "Местное антисептическое действие. Три распыления до четырёх раз в сутки." },
  { id: 11, name: "Физраствор",               spec: "0,9% · 200 мл",        price: 95,    stock: 50, cat: "meds",
    desc: "Стерильный изотонический раствор натрия хлорида." },
  { id: 12, name: "Термальная вода",          spec: "300 мл",               price: 780,   stock: 9,  cat: "care",
    desc: "Успокаивающий термальный спрей для чувствительной кожи." },
  { id: 13, name: "Крем регенерирующий",      spec: "75 мл",                price: 1340,  stock: 6,  cat: "care",
    desc: "Восстанавливающий крем с пантенолом и церамидами." },
  { id: 14, name: "Гиалуроновая сыворотка",   spec: "30 мл",                price: 2100,  stock: 4,  cat: "care", featured: true,
    desc: "Интенсивное увлажнение. Трёхуровневая гиалуроновая кислота." },
  { id: 15, name: "Пробиотик Баланс",         spec: "10 млрд · 30 капсул",  price: 1480,  stock: 0,  cat: "supp",
    desc: "Комплекс из восьми штаммов бактерий. На складе ожидается поступление." },
];

/* ---------- Состояние ---------- */
const store = {
  view: "home",
  cat: "all",
  sort: "pop",
  query: "",
  cart: new Map(),      // id -> qty
  orders: [],           // история заказов
  delivery: "pickup",
  sheetProduct: null,
  sheetQty: 1,
  orderSeq: 1000,
};

function save() {
  try {
    localStorage.setItem("nord-pharma", JSON.stringify({
      cart: [...store.cart],
      orders: store.orders,
      orderSeq: store.orderSeq,
    }));
  } catch (e) {}
}

function load() {
  try {
    const raw = localStorage.getItem("nord-pharma");
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.cart)) store.cart = new Map(data.cart);
    if (Array.isArray(data.orders)) store.orders = data.orders;
    if (Number.isInteger(data.orderSeq)) store.orderSeq = data.orderSeq;
  } catch (e) {}
}

/* ---------- Переопределения каталога (админ-панель) ---------- */
const CATALOG_KEY = "nord-pharma-catalog";
let catalogOverrides = {};

function loadCatalog() {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data === "object") catalogOverrides = data;
    }
  } catch (e) {}
}

function saveCatalog() {
  try { localStorage.setItem(CATALOG_KEY, JSON.stringify(catalogOverrides)); } catch (e) {}
}

/* Каталог с учётом правок администратора: цена, остаток, скрытие, «Хит» */
function productList() {
  return PRODUCTS.map((p) => ({ ...p, ...(catalogOverrides[p.id] || {}) }));
}

/* ---------- Утилиты ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const money = (n) => n.toLocaleString("ru-RU") + " ₽";
const byId = (id) => productList().find((p) => p.id === id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1500);
}

/* ---------- Карточка товара ---------- */
function stockInfo(p) {
  if (p.stock === 0) return { cls: "none", text: "Нет в наличии" };
  if (p.stock <= 5) return { cls: "low", text: "Осталось: " + p.stock + " шт." };
  return { cls: "", text: "В наличии: " + p.stock + " шт." };
}

function cardHTML(p, i) {
  const st = stockInfo(p);
  return `
    <article class="card ${st.cls === "none" ? "out" : ""}" style="--i:${Math.min(i, 7)}" data-id="${p.id}">
      <h3>${esc(p.name)}</h3>
      <p class="spec">${esc(p.spec)}</p>
      <div class="stock ${st.cls}"><i></i>${st.text}</div>
      <div class="card-foot">
        <span class="price">${money(p.price)}</span>
        <button class="plus" data-add="${p.id}" ${p.stock === 0 ? "disabled" : ""} aria-label="В корзину">
          <svg viewBox="0 0 12 12"><path d="M6 1v10M1 6h10"/></svg>
        </button>
      </div>
    </article>`;
}

function sorted(list) {
  const arr = [...list];
  if (store.sort === "asc") arr.sort((a, b) => a.price - b.price);
  if (store.sort === "desc") arr.sort((a, b) => b.price - a.price);
  if (store.sort === "pop") arr.sort((a, b) => b.featured - a.featured);
  return arr;
}

function catalogList() {
  const q = store.query.trim().toLowerCase();
  return productList().filter((p) =>
    !p.hidden &&
    (store.cat === "all" || p.cat === store.cat) &&
    (!q || p.name.toLowerCase().includes(q))
  );
}

function renderHomeGrid() {
  $("#home-grid").innerHTML = sorted(productList().filter((p) => !p.hidden)).map(cardHTML).join("");
}

function renderCatalogGrid(animate = true) {
  const list = sorted(catalogList());
  const grid = $("#catalog-grid");
  grid.classList.toggle("instant", !animate);
  grid.innerHTML = list.map(cardHTML).join("");
  $("#catalog-empty").hidden = list.length > 0;
}

function renderCards() {
  renderHomeGrid();
  renderCatalogGrid();
}

function renderFeatured() {
  $("#featured").innerHTML = productList().filter((p) => p.featured && !p.hidden).map(cardHTML).join("");
}

function renderChips() {
  $("#chips").innerHTML = CATS.map((c) =>
    `<button class="chip ${c.id === store.cat ? "active" : ""}" data-cat="${c.id}">${c.name}</button>`
  ).join("");
}

function renderSort() {
  $("#sort").innerHTML = SORTS.map((s) =>
    `<button class="${s.id === store.sort ? "active" : ""}" data-sort="${s.id}">${s.name}</button>`
  ).join("");
}

/* ---------- Навигация ---------- */
const VIEWS = ["home", "catalog", "cart", "checkout", "success", "profile"];

function openView(name) {
  store.view = name;
  VIEWS.forEach((v) => { $("#view-" + v).hidden = v !== name; });
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  moveTabIndicator();
  if (name === "cart") renderCart();
  if (name === "checkout") renderCheckout();
  if (name === "profile") renderProfile();
  window.scrollTo({ top: 0 });
  updateBackButton();
}

/* Стеклянная линза, скользящая под активной вкладкой */
function moveTabIndicator() {
  const bar = $(".tabbar");
  const ind = $("#tab-indicator");
  const active = $(".tab.active");
  if (!bar || !ind || !active) return;
  const br = bar.getBoundingClientRect();
  const ar = active.getBoundingClientRect();
  ind.style.width = ar.width + "px";
  ind.style.transform = "translateX(" + (ar.left - br.left) + "px)";
}
window.addEventListener("resize", () => {
  cancelAnimationFrame(moveTabIndicator._raf);
  moveTabIndicator._raf = requestAnimationFrame(moveTabIndicator);
});

document.querySelector(".tabbar").addEventListener("click", (e) => {
  const t = e.target.closest(".tab");
  if (!t) return;
  haptic("light");
  openView(t.dataset.tab);
});

document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-goto]");
  if (go) openView(go.dataset.goto);
});

/* ---------- События каталога ---------- */
function bindCatalog() {
  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    store.cat = b.dataset.cat;
    haptic("light");
    renderChips();
    renderCatalogGrid();
  });

  $("#sort").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sort]");
    if (!b) return;
    store.sort = b.dataset.sort;
    haptic("light");
    renderSort();
    renderHomeGrid();
    renderCatalogGrid();
  });

  let searchTimer;
  $("#search").addEventListener("input", (e) => {
    store.query = e.target.value;
    $("#search-clear").hidden = !store.query;
    if (store.query && store.view === "home") openView("catalog");
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderCatalogGrid(false), 90);
  });

  $("#search-clear").addEventListener("click", () => {
    store.query = "";
    $("#search").value = "";
    $("#search-clear").hidden = true;
    clearTimeout(searchTimer);
    renderCatalogGrid(false);
    $("#search").focus();
  });

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) {
      const p = byId(+add.dataset.add);
      if (!p || p.stock === 0) return;
      addToCart(p.id, 1);
      haptic("light");
      e.stopPropagation();
      return;
    }
    const card = e.target.closest(".card[data-id]");
    if (card) openSheet(+card.dataset.id);
  });
}

/* ---------- Корзина ---------- */
function cartItems() {
  return [...store.cart.entries()].map(([id, qty]) => {
    const p = byId(id);
    return { ...p, qty, sum: p.price * qty };
  });
}

function cartTotal() {
  return cartItems().reduce((s, p) => s + p.sum, 0);
}

function addToCart(id, d) {
  const p = byId(id);
  if (!p) return;
  const next = Math.max(0, Math.min((store.cart.get(id) || 0) + d, p.stock));
  if (next === 0) store.cart.delete(id); else store.cart.set(id, next);
  if (d > 0 && next === p.stock) toast("Больше нет в наличии");
  save();
  syncBadge();
  if (store.view === "cart") renderCart();
  if (store.sheetProduct && store.sheetProduct.id === id) renderSheet();
}

function syncBadge() {
  const n = [...store.cart.values()].reduce((s, q) => s + q, 0);
  const b = $("#badge");
  b.textContent = n;
  b.classList.toggle("on", n > 0);
}

function renderCart() {
  const items = cartItems();
  const empty = items.length === 0;
  $("#cart-list").innerHTML = items.map((p) => `
    <div class="cart-item">
      <div class="ci-info">
        <h4>${esc(p.name)}</h4>
        <p>${esc(p.spec)}</p>
      </div>
      <span class="ci-price">${money(p.sum)}</span>
      <div class="qty">
        <button data-dec="${p.id}">−</button>
        <b>${p.qty}</b>
        <button data-inc="${p.id}" ${p.qty >= p.stock ? "disabled" : ""}>+</button>
      </div>
    </div>`).join("");
  $("#cart-empty").hidden = !empty;
  $("#cart-summary").hidden = empty;
  if (empty) return;
  $("#t-goods").textContent = items.reduce((s, p) => s + p.qty, 0) + " шт.";
  $("#t-delivery").textContent = store.delivery === "pickup" ? "от 0 ₽" : "от 300 ₽";
  $("#t-total").textContent = money(cartTotal());
}

document.addEventListener("click", (e) => {
  const inc = e.target.closest("[data-inc]");
  const dec = e.target.closest("[data-dec]");
  if (inc) addToCart(+inc.dataset.inc, 1);
  if (dec) addToCart(+dec.dataset.dec, -1);
});

/* ---------- Шторка товара ---------- */
function openSheet(id) {
  const p = byId(id);
  if (!p) return;
  store.sheetProduct = p;
  store.sheetQty = 1;
  renderSheet();
  $("#modal-root").hidden = false;
  requestAnimationFrame(() => {
    $("#scrim").classList.add("on");
    $("#sheet").classList.add("on");
  });
  haptic("light");
  updateBackButton(true);
}

function closeSheet() {
  $("#scrim").classList.remove("on");
  $("#sheet").classList.remove("on");
  haptic("light");
  setTimeout(() => {
    $("#modal-root").hidden = true;
    store.sheetProduct = null;
  }, 300);
  updateBackButton();
}

function renderSheet() {
  const p = store.sheetProduct;
  if (!p) return;
  const st = stockInfo(p);
  const out = p.stock === 0;
  const qty = Math.min(store.sheetQty, Math.max(p.stock, 1));
  $("#sheet-body").innerHTML = `
    <h2>${esc(p.name)}</h2>
    <p class="spec">${esc(p.spec)}</p>
    <p class="stock ${st.cls}"><i></i>${st.text}</p>
    <p class="desc">${esc(p.desc)}</p>
    <div class="sheet-meta">
      <span class="price" style="font-size:calc(17px * var(--font-scale, 1))">${money(p.price)}</span>
      ${out ? "" : `
      <div class="qty">
        <button data-sheet-dec>−</button>
        <b>${qty}</b>
        <button data-sheet-inc ${qty >= p.stock ? "disabled" : ""}>+</button>
      </div>`}
    </div>
    <div class="buy-row">
      ${out
        ? `<button class="btn ghost" disabled>Нет в наличии</button>`
        : `<button class="btn primary" id="sheet-add">Добавить в корзину · ${money(p.price * qty)}</button>`}
    </div>`;
}

document.addEventListener("click", (e) => {
  if (e.target.closest("#sheet-add")) {
    addToCart(store.sheetProduct.id, store.sheetQty);
    toast("Добавлено в корзину");
    closeSheet();
    return;
  }
  if (e.target.closest("[data-sheet-inc]")) { store.sheetQty++; haptic("light"); renderSheet(); }
  if (e.target.closest("[data-sheet-dec]")) { store.sheetQty = Math.max(1, store.sheetQty - 1); haptic("light"); renderSheet(); }
  if (e.target.closest("#scrim")) closeSheet();
});

/* ---------- Оформление ---------- */
function renderCheckout() {
  const items = cartItems();
  $("#co-items").innerHTML = items.map((p) => `
    <div class="co-item"><span>${esc(p.name)} · ${p.qty} шт.</span><b>${money(p.sum)}</b></div>`).join("");
  $("#co-total").textContent = money(cartTotal() + DELIVERY[store.delivery].price);
}

$("#to-checkout").addEventListener("click", () => {
  if (store.cart.size === 0) { toast("Корзина пуста"); return; }
  haptic("light");
  renderCheckout();
  openView("checkout");
});

$("#delivery-options").addEventListener("click", (e) => {
  const b = e.target.closest(".option");
  if (!b) return;
  store.delivery = b.dataset.method;
  haptic("light");
  $$("#delivery-options .option").forEach((o) => o.classList.toggle("active", o === b));
  $("#address-field").hidden = store.delivery !== "courier";
  if (store.view === "cart") renderCart();
  if (store.view === "checkout") renderCheckout();
});

function setFieldError(input, on) {
  input.closest(".field").classList.toggle("error", on);
}

$("#checkout-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const items = cartItems();
  if (items.length === 0) { toast("Корзина пуста"); return; }

  const name = $("#f-name").value.trim();
  const phone = $("#f-phone").value.trim();
  const address = $("#f-address").value.trim();
  const comment = $("#f-comment").value.trim();

  const badName = name.length < 2;
  const badPhone = !/^\+?[\d\s()-]{10,18}$/.test(phone);
  const badAddress = store.delivery === "courier" && address.length < 5;
  setFieldError($("#f-name"), badName);
  setFieldError($("#f-phone"), badPhone);
  setFieldError($("#f-address"), badAddress);
  if (badName || badPhone || badAddress) {
    toast("Проверьте выделенные поля");
    haptic("heavy");
    return;
  }

  const delivery = DELIVERY[store.delivery];
  const order = {
    id: store.orderSeq + 1,
    items: items.map((p) => ({ name: p.name, spec: p.spec, qty: p.qty, price: p.price })),
    total: cartTotal() + delivery.price,
    delivery: { method: delivery.name, price: delivery.price },
    customer: { name, phone, address: address || null, comment: comment || null },
    user: IN_TG ? (tg.initDataUnsafe.user.username || "@" + tg.initDataUnsafe.user.id) : "guest",
    status: "Обрабатывается",
    date: new Date().toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
  };

  store.orderSeq = order.id;
  store.orders.unshift(order);
  store.cart.clear();
  save();
  syncBadge();

  sendOrder(order);
  $("#success-num").textContent = "Номер заказа: " + order.id;
  openView("success");
  haptic("heavy");
});

function sendOrder(order) {
  if (tg && tg.sendData) {
    try { tg.sendData(JSON.stringify({ action: "order", order })); } catch (e) {}
  }
}

/* ---------- Профиль ---------- */
function renderProfile() {
  const u = IN_TG ? tg.initDataUnsafe.user : null;
  $("#u-name").textContent = u
    ? [u.first_name, u.last_name].filter(Boolean).join(" ")
    : "Гость";
  $("#u-tag").textContent = u ? (u.username ? "@" + u.username : "ID " + u.id) : "данные недоступны";
  $("#avatar").textContent = (u && (u.first_name || "?")[0]) || "Г";

  $("#orders-list").innerHTML = store.orders.map((o) => `
    <div class="order">
      <div class="order-top"><b>Заказ №${esc(o.id)}</b><span>${esc(o.date)}</span></div>
      <div class="order-bottom"><span>${(o.items || []).length} поз. · ${esc(o.delivery && o.delivery.method)}</span><i data-status="${esc(o.status)}">${esc(o.status)}</i></div>
    </div>`).join("");
  $("#orders-empty").hidden = store.orders.length > 0;

  const adminOn = !!(window.NordAdmin && window.NordAdmin.isAdmin());
  const adminSection = $("#admin-section");
  if (adminSection) adminSection.hidden = !adminOn;
  if (adminOn) window.NordAdmin.refresh();
}

/* ---------- Администрирование (Telegram ID 8698642197) ---------- */
const ADMIN_ID = 8698642197;

function isAdmin() {
  const u = IN_TG ? tg.initDataUnsafe.user : null;
  if (u) return Number(u.id) === ADMIN_ID;
  try {
    if (new URLSearchParams(location.search).get("admin") === "1") return true;
    if (localStorage.getItem("nord-pharma-admin") === "1") return true;
  } catch (e) {}
  return false;
}

function refreshCatalog() {
  renderFeatured();
  renderChips();
  renderSort();
  renderCards();
  renderCart();
  syncBadge();
  if (store.view === "profile") renderProfile();
}

function setOrderStatus(orderId, status) {
  const o = store.orders.find((x) => x.id === orderId);
  if (!o) return false;
  o.status = status;
  save();
  if (store.view === "profile") renderProfile();
  return true;
}

function setProductOverride(id, patch) {
  const base = PRODUCTS.find((p) => p.id === id);
  if (!base || !patch || typeof patch !== "object") return false;
  const cur = { ...(catalogOverrides[id] || {}), ...patch };
  /* убираем значения, совпадающие с исходным каталогом */
  Object.keys(cur).forEach((k) => {
    if (cur[k] === base[k]) delete cur[k];
  });
  if (Object.keys(cur).length) catalogOverrides[id] = cur;
  else delete catalogOverrides[id];
  saveCatalog();
  refreshCatalog();
  return true;
}

function resetCatalog() {
  catalogOverrides = {};
  saveCatalog();
  refreshCatalog();
}

function clearOrders() {
  store.orders = [];
  save();
  if (store.view === "profile") renderProfile();
}

window.NordApp = {
  store,
  ADMIN_ID,
  isAdmin,
  getProducts: productList,
  setOrderStatus,
  setProductOverride,
  resetCatalog,
  clearOrders,
  refreshCatalog,
  refreshProfile: () => { if (store.view === "profile") renderProfile(); },
  toast,
  esc,
  money,
};

$("#clear-cart").addEventListener("click", () => {
  if (store.cart.size === 0) { toast("Корзина и так пуста"); return; }
  store.cart.clear();
  save();
  syncBadge();
  toast("Корзина очищена");
  if (store.view === "cart") renderCart();
});

/* ---------- Telegram ---------- */
function updateBackButton(sheetOpen) {
  if (!tg || !tg.BackButton) return;
  const sheet = sheetOpen || store.sheetProduct;
  if (sheet) tg.BackButton.show();
  else tg.BackButton.hide();
}

function initTelegram() {
  if (!window.Telegram || !window.Telegram.WebApp) return;
  tg = window.Telegram.WebApp;
  IN_TG = !!(tg.initDataUnsafe && tg.initDataUnsafe.user);
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor("#05070a");
    tg.setBackgroundColor("#05070a");
    if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    else if ("isVerticalSwipesEnabled" in tg) tg.isVerticalSwipesEnabled = false;
    if (tg.BackButton) tg.BackButton.onClick(closeSheet);
    const u = tg.initDataUnsafe.user;
    if (u) {
      $("#greeting").textContent = "Здравствуйте, " + u.first_name;
    }
  } catch (e) {}
  if (store.view === "profile") renderProfile();
  updateBackButton();
}

/* Приветствие по времени, если Telegram недоступен */
function greetingFallback() {
  if (IN_TG) return;
  const h = new Date().getHours();
  $("#greeting").textContent =
    h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер";
}

/* ---------- Старт ---------- */
load();
loadCatalog();
bindCatalog();
renderFeatured();
renderChips();
renderSort();
renderCards();
renderCart();
syncBadge();
greetingFallback();
moveTabIndicator();
window.addEventListener("load", moveTabIndicator);

/* Смена темы: красим шапку и фон Telegram под выбранный фон */
window.addEventListener("nord-theme-change", (e) => {
  const bg = e.detail && e.detail.bg;
  if (!bg) return;
  try {
    if (tg && tg.setHeaderColor) tg.setHeaderColor(bg);
    if (tg && tg.setBackgroundColor) tg.setBackgroundColor(bg);
  } catch (err) {}
});

/* SDK Telegram грузится асинхронно и не блокирует отрисовку:
   если он уже здесь — инициализируем сразу, иначе ждём onload скрипта */
if (window.Telegram && window.Telegram.WebApp) initTelegram();
else {
  window.addEventListener("tg-ready", initTelegram);
  window.addEventListener("load", initTelegram);
}


