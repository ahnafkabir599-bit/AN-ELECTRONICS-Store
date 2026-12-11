const ELECTRONICS_PRODUCTS = [
  {
    id: 1,
    name: "ANC Pro Wireless Earbuds",
    category: "audio",
    categoryLabel: "Audio & Buds",
    icon: "🎧",
    price: 2490,
    oldPrice: 3600,
    discount: "-31%",
    rating: "4.8 ★",
    sold: "1.2k sold",
    flashSale: true,
    desc: "Active noise cancellation, low-latency mode for gaming, and 32-hour total battery with fast USB-C charging."
  },
  {
    id: 2,
    name: "65W GaN Fast Wall Charger",
    category: "chargers",
    categoryLabel: "Chargers & Power",
    icon: "🔌",
    price: 1850,
    oldPrice: 2500,
    discount: "-26%",
    rating: "4.9 ★",
    sold: "890 sold",
    flashSale: true,
    desc: "Compact multi-port GaN charger with dual USB-C PD and USB-A to power laptops, tablets, and phones safely."
  },
  {
    id: 3,
    name: "AMOLED Fitness Smart Watch",
    category: "wearables",
    categoryLabel: "Smartwatches",
    icon: "⌚",
    price: 3290,
    oldPrice: 4500,
    discount: "-27%",
    rating: "4.7 ★",
    sold: "640 sold",
    flashSale: true,
    desc: "Bright AMOLED display, heart-rate and sleep tracking, Bluetooth calls, and up to 10 days battery life."
  },
  {
    id: 4,
    name: "20000mAh PD Power Bank",
    category: "chargers",
    categoryLabel: "Chargers & Power",
    icon: "🔋",
    price: 2150,
    oldPrice: 2900,
    discount: "-26%",
    rating: "4.8 ★",
    sold: "1.5k sold",
    flashSale: true,
    desc: "High-capacity 20,000mAh power bank with LED battery indicator and 22.5W fast output."
  },
  {
    id: 5,
    name: "Mechanical RGB Gaming Keyboard",
    category: "gaming",
    categoryLabel: "Gaming Gear",
    icon: "⌨️",
    price: 2950,
    oldPrice: 3800,
    discount: "-22%",
    rating: "4.9 ★",
    sold: "430 sold",
    flashSale: false,
    desc: "Tactile switches, hot-swappable sockets, customizable RGB lighting, and detachable braided cable."
  },
  {
    id: 6,
    name: "1080p Full HD Webcam + Mic",
    category: "accessories",
    categoryLabel: "Tech Accessories",
    icon: "📷",
    price: 1690,
    oldPrice: 2200,
    discount: "-23%",
    rating: "4.6 ★",
    sold: "310 sold",
    flashSale: false,
    desc: "Auto light correction, dual noise-reducing microphones, and plug-and-play USB for classes and calls."
  },
  {
    id: 7,
    name: "Wireless Ergonomic Gaming Mouse",
    category: "gaming",
    categoryLabel: "Gaming Gear",
    icon: "🖱️",
    price: 1490,
    oldPrice: 1990,
    discount: "-25%",
    rating: "4.8 ★",
    sold: "720 sold",
    flashSale: false,
    desc: "Lightweight wireless mouse up to 16,000 DPI with crisp micro-switches and rechargeable battery."
  },
  {
    id: 8,
    name: "Magnetic Wireless Car Mount",
    category: "accessories",
    categoryLabel: "Tech Accessories",
    icon: "📱",
    price: 990,
    oldPrice: 1350,
    discount: "-27%",
    rating: "4.7 ★",
    sold: "540 sold",
    flashSale: false,
    desc: "Strong N52 magnets, 360-degree rotation, and vibration-resistant grip for smooth navigation."
  }
];

const ORDERS_STORAGE_PREFIX = "anElectronicsOrders_v2__";
const NOTIFICATIONS_STORAGE_PREFIX = "anElectronicsNotifications_v2__";
const LEGACY_SHARED_ORDERS_KEY = "anElectronicsOrders";
const LEGACY_SHARED_NOTIFICATIONS_KEY = "anElectronicsNotifications";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(amount) {
  return "৳" + Number(amount || 0).toLocaleString();
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem("anElectronicsCart") || "[]");
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("anElectronicsCart", JSON.stringify(cart));
  updateCartBadge(true);
}

function addToCart(productId, qty = 1) {
  const product = ELECTRONICS_PRODUCTS.find((p) => p.id === Number(productId));
  if (!product) return;

  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      icon: product.icon,
      qty
    });
  }
  saveCart(cart);
  showToast(product.name + " added to cart");
}

function updateCartBadge(animate = false) {
  const badge = document.getElementById("cartCount");
  if (!badge) return;
  const total = getCart().reduce((sum, item) => sum + Number(item.qty || 1), 0);
  badge.textContent = String(total);

  if (animate && badge.parentElement) {
    badge.parentElement.classList.remove("cart-pop");
    void badge.parentElement.offsetWidth;
    badge.parentElement.classList.add("cart-pop");
  }
}

function showToast(message) {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 1900);
}

function getRegisteredUsers() {
  try {
    const users = JSON.parse(localStorage.getItem("anRegisteredUsers") || "[]");
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

function saveRegisteredUsers(users) {
  localStorage.setItem("anRegisteredUsers", JSON.stringify(users));
}

function hasRegisteredAccount() {
  return getRegisteredUsers().length > 0;
}

function getActiveSession() {
  try {
    return JSON.parse(localStorage.getItem("anStoreSession") || "null");
  } catch {
    return null;
  }
}

function isUserAuthenticated() {
  const session = getActiveSession();
  return Boolean(session && session.loggedIn === true && (session.email || session.uid || session.userId));
}

function getCurrentUserIdentity() {
  const session = getActiveSession();
  if (!session || session.loggedIn !== true) {
    return { uid: "", email: "", name: "", key: "" };
  }
  const email = String(session.email || "").trim().toLowerCase();
  const uid = String(session.uid || session.userId || email || "").trim();
  const name = String(session.name || "").trim();
  const key = (email || uid).toLowerCase();
  return { uid, email, name, key };
}

function getUserScopedKey(prefix, userKey = "") {
  const resolvedKey = String(userKey || getCurrentUserIdentity().key || "").trim().toLowerCase();
  return resolvedKey ? prefix + encodeURIComponent(resolvedKey) : "";
}

/* Purge shared/unscoped legacy caches so different accounts never leak data */
function purgeLegacySharedAccountCache() {
  try {
    localStorage.removeItem(LEGACY_SHARED_ORDERS_KEY);
    localStorage.removeItem(LEGACY_SHARED_NOTIFICATIONS_KEY);
    sessionStorage.removeItem("anActiveUserOrdersCache");
    sessionStorage.removeItem("anActiveUserNotificationsCache");
  } catch {}
}

function clearAccountScopedCache(userKey = "") {
  purgeLegacySharedAccountCache();
  const targetKey = String(userKey || "").trim().toLowerCase();
  if (targetKey) {
    try {
      localStorage.removeItem(getUserScopedKey(ORDERS_STORAGE_PREFIX, targetKey));
      localStorage.removeItem(getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, targetKey));
    } catch {}
  }
  try {
    sessionStorage.removeItem("anLastOrderId");
  } catch {}
}

function setActiveSession(nextSession) {
  const prev = getActiveSession();
  const prevKey = prev ? String(prev.email || prev.uid || prev.userId || "").trim().toLowerCase() : "";
  const nextKey = nextSession ? String(nextSession.email || nextSession.uid || nextSession.userId || "").trim().toLowerCase() : "";

  if (prevKey && nextKey && prevKey !== nextKey) {
    clearAccountScopedCache(prevKey);
  }
  purgeLegacySharedAccountCache();

  if (nextSession) {
    localStorage.setItem("anStoreSession", JSON.stringify(nextSession));
  } else {
    localStorage.removeItem("anStoreSession");
  }
  window.dispatchEvent(new CustomEvent("an:session-changed", { detail: { prevKey, nextKey } }));
}

function orderBelongsToUser(order, identity = getCurrentUserIdentity()) {
  if (!order || !identity || !identity.key) return false;
  const orderEmail = String(order.userEmail || order.customerEmail || order.email || "").trim().toLowerCase();
  const orderUid = String(order.userId || order.uid || "").trim().toLowerCase();
  const idEmail = String(identity.email || "").trim().toLowerCase();
  const idUid = String(identity.uid || "").trim().toLowerCase();

  if (idUid && orderUid && idUid === orderUid) return true;
  if (idEmail && orderEmail && idEmail === orderEmail) return true;
  if (idEmail && orderUid && idEmail === orderUid) return true;
  if (idUid && orderEmail && idUid === orderEmail) return true;
  return false;
}

function getUserOrders(userKey = "") {
  purgeLegacySharedAccountCache();
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return [];

  const storageKey = getUserScopedKey(ORDERS_STORAGE_PREFIX, identity.key);
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((o) => orderBelongsToUser(o, identity));
  } catch {
    return [];
  }
}

function saveUserOrders(orders, userKey = "") {
  purgeLegacySharedAccountCache();
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const storageKey = getUserScopedKey(ORDERS_STORAGE_PREFIX, identity.key);
  const ownedOnly = (Array.isArray(orders) ? orders : []).map((o) => ({
    ...o,
    userId: o.userId || identity.uid || identity.key,
    userEmail: o.userEmail || identity.email || (identity.key.includes("@") ? identity.key : ""),
    customerEmail: o.customerEmail || identity.email || ""
  })).filter((o) => orderBelongsToUser(o, identity));

  localStorage.setItem(storageKey, JSON.stringify(ownedOnly));
  window.dispatchEvent(new CustomEvent("an:orders-updated", { detail: { userKey: identity.key } }));
}

function createUserOrder(orderInput = {}) {
  const identity = getCurrentUserIdentity();
  if (!identity.key) {
    throw new Error("You must be logged in to place an order.");
  }

  const orderId = String(orderInput.orderId || "ANE-" + Math.floor(100000 + Math.random() * 900000));
  const now = Date.now();
  const newOrder = {
    ...orderInput,
    orderId,
    userId: identity.uid || identity.key,
    userEmail: identity.email || (identity.key.includes("@") ? identity.key : ""),
    customerEmail: identity.email || "",
    stage: orderInput.stage || "pending",
    status: orderInput.status || "Pending",
    deliveryStatus: orderInput.deliveryStatus || "Processing",
    createdAt: orderInput.createdAt || new Date(now).toLocaleString(),
    createdAtMs: Number(orderInput.createdAtMs || now),
    updatedAtMs: now
  };

  const currentOrders = getUserOrders(identity.key);
  currentOrders.unshift(newOrder);
  saveUserOrders(currentOrders, identity.key);

  pushUserNotification(
    {
      title: "Order Placed (" + orderId + ")",
      message: "Your order of " + formatPrice(newOrder.totalAmount || 0) + " is now " + newOrder.status + ".",
      type: "order",
      orderId
    },
    identity.key
  );

  return newOrder;
}

function updateUserOrder(orderId, patch = {}, userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key || !orderId) return false;

  const orders = getUserOrders(identity.key);
  let updated = false;
  const next = orders.map((o) => {
    if (String(o.orderId) !== String(orderId) || !orderBelongsToUser(o, identity)) return o;
    updated = true;
    return {
      ...o,
      ...patch,
      userId: o.userId || identity.uid || identity.key,
      userEmail: o.userEmail || identity.email || "",
      updatedAtMs: Date.now()
    };
  });

  if (updated) {
    saveUserOrders(next, identity.key);
  }
  return updated;
}

function notificationBelongsToUser(notif, identity = getCurrentUserIdentity()) {
  if (!notif || !identity || !identity.key) return false;
  const recipientId = String(notif.recipientId || notif.userId || notif.userEmail || notif.email || "").trim().toLowerCase();
  if (!recipientId || recipientId === "all" || recipientId === "global" || recipientId === "*") {
    return false;
  }
  const idEmail = String(identity.email || "").trim().toLowerCase();
  const idUid = String(identity.uid || "").trim().toLowerCase();
  return (idUid && recipientId === idUid) || (idEmail && recipientId === idEmail);
}

function getUserNotifications(userKey = "") {
  purgeLegacySharedAccountCache();
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return [];

  const storageKey = getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, identity.key);
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((n) => notificationBelongsToUser(n, identity));
  } catch {
    return [];
  }
}

function saveUserNotifications(notifications, userKey = "") {
  purgeLegacySharedAccountCache();
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const storageKey = getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, identity.key);
  const owned = (Array.isArray(notifications) ? notifications : [])
    .map((n) => ({
      ...n,
      recipientId: identity.email || identity.uid || identity.key,
      userId: identity.uid || identity.key,
      userEmail: identity.email || ""
    }))
    .filter((n) => notificationBelongsToUser(n, identity));

  localStorage.setItem(storageKey, JSON.stringify(owned));
  window.dispatchEvent(new CustomEvent("an:notifications-updated", { detail: { userKey: identity.key } }));
  updateNotificationBadge();
}

function pushUserNotification(notifInput = {}, userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return null;

  const now = Date.now();
  const item = {
    id: notifInput.id || ("notif_" + now + "_" + Math.floor(Math.random() * 1000)),
    title: String(notifInput.title || "Account Update"),
    message: String(notifInput.message || ""),
    type: String(notifInput.type || "account"),
    orderId: notifInput.orderId ? String(notifInput.orderId) : "",
    read: Boolean(notifInput.read === true),
    recipientId: identity.email || identity.uid || identity.key,
    userId: identity.uid || identity.key,
    userEmail: identity.email || "",
    createdAt: notifInput.createdAt || new Date(now).toLocaleString(),
    createdAtMs: Number(notifInput.createdAtMs || now)
  };

  const list = getUserNotifications(identity.key);
  list.unshift(item);
  saveUserNotifications(list, identity.key);
  return item;
}

function markUserNotificationRead(notifId, userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key || !notifId) return;

  const list = getUserNotifications(identity.key).map((n) =>
    String(n.id) === String(notifId) ? { ...n, read: true } : n
  );
  saveUserNotifications(list, identity.key);
}

function markAllUserNotificationsRead(userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const list = getUserNotifications(identity.key).map((n) => ({ ...n, read: true }));
  saveUserNotifications(list, identity.key);
}

function getUnreadNotificationCount(userKey = "") {
  if (!isUserAuthenticated()) return 0;
  return getUserNotifications(userKey).filter((n) => !n.read).length;
}

function updateNotificationBadge() {
  const count = getUnreadNotificationCount();
  const badge = document.getElementById("notificationCount") || document.getElementById("anFixedNotificationBadge");
  if (!badge) return;
  badge.textContent = String(count);
  badge.style.display = count > 0 ? "inline-flex" : "none";
}

function getProfileDeliveryInfo() {
  const session = getActiveSession();
  const users = getRegisteredUsers();
  let detailsAll = {};

  try {
    detailsAll = JSON.parse(localStorage.getItem("anStoreProfileDetails") || "{}");
  } catch {
    detailsAll = {};
  }

  const activeEmail = (session && session.email ? session.email : "").toLowerCase();
  const matchedUser = activeEmail
    ? users.find((u) => u && (u.email || "").toLowerCase() === activeEmail)
    : null;

  const savedDetails = (activeEmail && detailsAll[activeEmail]) || {};

  const rawName =
    (session && session.name) ||
    (matchedUser && matchedUser.name) ||
    savedDetails.name ||
    "";

  const rawPhone =
    (session && session.phone) ||
    (matchedUser && matchedUser.phone) ||
    savedDetails.phone ||
    "";

  const rawAddress =
    (session && session.address) ||
    (matchedUser && matchedUser.address) ||
    savedDetails.address ||
    "";

  const cleanName = String(rawName).trim();
  const cleanPhone = String(rawPhone).trim();
  const cleanAddress = String(rawAddress).trim();

  return {
    name: cleanName || "Not set",
    phone: cleanPhone || "Not set",
    address: cleanAddress || "Not set",
    email: activeEmail,
    uid: String((session && (session.uid || session.userId)) || activeEmail || ""),
    hasCompleteDeliveryInfo: Boolean(cleanName && cleanPhone && cleanAddress)
  };
}

function replacePage(url) {
  window.location.replace(url);
}

function signOutToLogin() {
  const prev = getActiveSession();
  const prevKey = prev ? String(prev.email || prev.uid || prev.userId || "").trim().toLowerCase() : "";

  purgeLegacySharedAccountCache();
  try {
    sessionStorage.clear();
  } catch {}

  if (prev) {
    localStorage.setItem(
      "anStoreSession",
      JSON.stringify({
        ...prev,
        loggedIn: false
      })
    );
  } else {
    localStorage.removeItem("anStoreSession");
  }

  updateNotificationBadge();
  window.dispatchEvent(new CustomEvent("an:session-changed", { detail: { prevKey, nextKey: "", loggedOut: true } }));
  window.location.replace("login.html");
}

function enforceSessionGuard(protectedPage = false) {
  const authed = isUserAuthenticated();
  if (!authed) {
    purgeLegacySharedAccountCache();
    updateNotificationBadge();
  }
  if (protectedPage && !authed) {
    if (hasRegisteredAccount()) {
      window.location.replace("login.html");
    } else {
      window.location.replace("register.html");
    }
    return false;
  }
  return authed;
}

function isHomePage() {
  const file = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  return file === "" || file === "index.html";
}

function clearHomeSearchInput() {
  if (!isHomePage()) return;
  sessionStorage.removeItem("anLastSearchQuery");
  document
    .querySelectorAll("[data-search-form] input[name='q'], .search-box input[type='search'], .search-box input[type='text']")
    .forEach((input) => {
      input.value = "";
    });
}

window.addEventListener("pageshow", () => {
  purgeLegacySharedAccountCache();
  clearHomeSearchInput();
  updateNotificationBadge();
  const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
  if (file === "profile.html" || file === "edit-profile.html") {
    enforceSessionGuard(true);
  }
});

window.addEventListener("storage", () => {
  purgeLegacySharedAccountCache();
  updateCartBadge(false);
  updateNotificationBadge();
  renderRecentOrderBox("recentOrderBox");
});

function injectAmbientSparks() {
  if (document.querySelector(".ambient-sparks")) return;
  const wrap = document.createElement("div");
  wrap.className = "ambient-sparks";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    '<span class="spark-dot sd-1"></span>' +
    '<span class="spark-dot sd-2"></span>' +
    '<span class="spark-dot sd-3"></span>' +
    '<span class="spark-dot sd-4"></span>' +
    '<span class="spark-dot sd-5"></span>';
  document.body.prepend(wrap);
}

function upgradeHeaderBranding() {
  const topBar = document.querySelector(".top-bar");
  if (topBar) topBar.remove();

  const mainHeader = document.querySelector(".main-header");
  if (!mainHeader) return;

  const searchForm = mainHeader.querySelector("form.search-box");
  const isSignedIn = isUserAuthenticated();
  const profileHref = isSignedIn ? "profile.html" : "register.html";

  mainHeader.innerHTML = "";

  const leftSlot = document.createElement("div");
  leftSlot.className = "header-left-slot";

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "hamburger-btn";
  menuBtn.setAttribute("aria-label", "Menu");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.innerHTML = "<span></span><span></span><span></span>";

  const dropdown = document.createElement("div");
  dropdown.className = "home-nav-dropdown";
  dropdown.setAttribute("role", "menu");

  const menuItems = [
    { label: "Profile", href: profileHref },
    { label: "Orders", href: "orders.html" },
    { label: "Refer and Earn", href: "refer.html" },
    { label: "Customer Service", href: "customer-service.html" }
  ];

  menuItems.forEach((it) => {
    const link = document.createElement("a");
    link.href = it.href;
    link.className = "home-nav-item";
    link.setAttribute("role", "menuitem");
    link.textContent = it.label;
    dropdown.appendChild(link);
  });

  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const next = !dropdown.classList.contains("show");
    dropdown.classList.toggle("show", next);
    menuBtn.classList.toggle("open", next);
    menuBtn.setAttribute("aria-expanded", String(next));
  });

  document.addEventListener("click", (e) => {
    if (!leftSlot.contains(e.target)) {
      dropdown.classList.remove("show");
      menuBtn.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });

  leftSlot.appendChild(menuBtn);
  leftSlot.appendChild(dropdown);

  const brandLabel = document.createElement("div");
  brandLabel.className = "brand-center brand-non-interactive";
  brandLabel.setAttribute("aria-label", "AN ELECTRONICS");
  brandLabel.style.pointerEvents = "none";
  brandLabel.style.userSelect = "none";

  const spark = document.createElement("span");
  spark.className = "brand-spark";
  spark.textContent = "✦";

  const wordmark = document.createElement("span");
  wordmark.className = "brand-wordmark";
  wordmark.textContent = "AN ELECTRONICS";

  brandLabel.appendChild(spark);
  brandLabel.appendChild(wordmark);

  const rightSpacer = document.createElement("div");
  rightSpacer.className = "header-right-spacer";

  mainHeader.appendChild(leftSlot);
  mainHeader.appendChild(brandLabel);
  mainHeader.appendChild(rightSpacer);

  if (searchForm) {
    mainHeader.appendChild(searchForm);
  }
}

function injectScreenPinnedDock() {
  const file = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const excluded = [
    "profile.html",
    "edit-profile.html",
    "login.html",
    "register.html",
    "signup-account.html",
    "signin-account.html",
    "forgot-password-lookup.html",
    "reset-email-verify.html",
    "set-new-password.html"
  ];
  if (excluded.includes(file)) return;

  const oldDock = document.querySelector(".site-bottom-dock, .bottom-dock-bar, .screen-dock-layer");
  if (oldDock) oldDock.remove();

  const dock = document.createElement("footer");
  dock.className = "site-bottom-dock";
  dock.setAttribute("aria-label", "Bottom Navigation");

  const homeActive = file === "" || file === "index.html" ? " active" : "";
  const chatsActive = file === "inbox-chat.html" ? " active" : "";
  const notifActive = file === "alerts-feed.html" ? " active" : "";
  const cartActive = file === "cart.html" ? " active" : "";

  dock.innerHTML =
    '<div class="container">' +
      '<nav class="bottom-dock-inner">' +
        '<a href="index.html" class="dock-item' + homeActive + '" aria-label="Home">' +
          '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>' +
        "</a>" +
        '<a href="inbox-chat.html" class="dock-item' + chatsActive + '" aria-label="Chats">' +
          '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
        "</a>" +
        '<a href="alerts-feed.html" class="dock-item' + notifActive + '" aria-label="Notifications">' +
          '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
          '<span class="dock-badge" id="notificationCount" style="display:none;">0</span>' +
        "</a>" +
        '<a href="cart.html" class="dock-item' + cartActive + '" aria-label="Cart">' +
          '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1L21 7.5H6"/></svg>' +
          '<span class="dock-badge" id="cartCount">0</span>' +
        "</a>" +
      "</nav>" +
    "</div>";

  document.body.appendChild(dock);
  updateNotificationBadge();
}

function initSearchForms() {
  clearHomeSearchInput();

  const forms = document.querySelectorAll("[data-search-form]");
  forms.forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (document.body.classList.contains("product-single-mode")) return;
      const input = form.querySelector("input[name='q']");
      const query = input ? input.value.trim() : "";
      sessionStorage.setItem("anLastSearchQuery", query);
      const target = query ? "catalog-results.html?q=" + encodeURIComponent(query) : "catalog-results.html";
      window.location.href = target;
    });
  });
}

function renderRecentOrderBox(containerId = "recentOrderBox") {
  const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
  if (file !== "orders.html") return;

  const box = document.getElementById(containerId);
  if (!box) return;

  if (!isUserAuthenticated()) {
    box.innerHTML = '<div class="meta-row" style="font-size:12.5px;">Sign in to view orders for your account.</div>';
    return;
  }

  const orders = getUserOrders();
  if (!Array.isArray(orders) || orders.length === 0) {
    box.innerHTML = '<div class="meta-row" style="font-size:12.5px;">No orders found for your account</div>';
    return;
  }

  const latest = orders[0];
  box.innerHTML =
    '<div style="padding:14px; border-radius:13px; background:var(--surface-elevated); border:1px solid rgba(56,189,248,0.28);">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">' +
        '<strong style="font-size:13.5px; color:var(--text);">Recent Order: ' + escapeHtml(latest.orderId) + "</strong>" +
        '<span class="flash-badge">' + escapeHtml(latest.deliveryStatus || latest.status || "Confirmed") + "</span>" +
      "</div>" +
      '<div class="meta-row" style="font-size:12px;">Delivery Place: ' + escapeHtml(latest.deliveryPlace) + "</div>" +
      '<div class="meta-row" style="font-size:12px; margin-top:2px;">Total Payable: ' + formatPrice(latest.totalAmount || 0) + " • " + escapeHtml(latest.paymentMethod) + "</div>" +
    "</div>";
}

document.addEventListener("DOMContentLoaded", () => {
  purgeLegacySharedAccountCache();
  injectAmbientSparks();
  upgradeHeaderBranding();
  injectScreenPinnedDock();
  updateCartBadge(false);
  updateNotificationBadge();
  initSearchForms();
  clearHomeSearchInput();
  renderRecentOrderBox("recentOrderBox");
});
