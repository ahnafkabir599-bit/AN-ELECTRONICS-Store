const ORDERS_STORAGE_PREFIX = "anElectronicsOrders_v2__";
const NOTIFICATIONS_STORAGE_PREFIX = "anElectronicsNotifications_v2__";
const LEGACY_SHARED_ORDERS_KEY = "anElectronicsOrders";
const LEGACY_SHARED_NOTIFICATIONS_KEY = "anElectronicsNotifications";
const CART_STORAGE_KEY = "anElectronicsCart";
const CART_THUMBS_SESSION_KEY = "anCartThumbMap_v1";

window.__anMemoryCart = Array.isArray(window.__anMemoryCart) ? window.__anMemoryCart : [];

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

function getSessionCartThumbs() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CART_THUMBS_SESSION_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveSessionCartThumb(key, dataUrl) {
  if (!key || !dataUrl) return;
  try {
    const map = getSessionCartThumbs();
    map[String(key)] = String(dataUrl);
    sessionStorage.setItem(CART_THUMBS_SESSION_KEY, JSON.stringify(map));
  } catch {}
}

function sanitizeCartImage(src, itemKey = "") {
  const s = String(src || "").trim();
  if (!s) return "";
  if (s.startsWith("data:")) {
    if (itemKey) saveSessionCartThumb(itemKey, s);
    return "";
  }
  if (s.length > 500) return "";
  return s;
}

function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        window.__anMemoryCart = parsed;
        return parsed;
      }
    }
  } catch {}

  try {
    const sessionRaw = sessionStorage.getItem(CART_STORAGE_KEY);
    if (sessionRaw !== null) {
      const parsed = JSON.parse(sessionRaw);
      if (Array.isArray(parsed)) {
        window.__anMemoryCart = parsed;
        return parsed;
      }
    }
  } catch {}

  return Array.isArray(window.__anMemoryCart) ? window.__anMemoryCart : [];
}

function saveCart(cart) {
  const safeCart = (Array.isArray(cart) ? cart : []).map((item) => {
    const key = String(item.docId || item.id || item.name || "");
    return {
      ...item,
      imageUrl: sanitizeCartImage(item.imageUrl, key)
    };
  });

  window.__anMemoryCart = safeCart;

  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(safeCart));
  } catch {
    try {
      const minimalCart = safeCart.map(({ imageUrl, ...rest }) => rest);
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(minimalCart));
    } catch {
      try {
        sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(safeCart));
      } catch {}
    }
  }

  updateCartBadge(true);
  if (typeof window.updateShellCartBadge === "function") {
    window.updateShellCartBadge();
  }
}

function resolveProductForCart(productOrId) {
  if (productOrId && typeof productOrId === "object") {
    return productOrId;
  }

  const target = String(productOrId ?? "").trim();
  if (!target) return null;

  const pools = [
    Array.isArray(window.PRODUCTS) ? window.PRODUCTS : [],
    Array.isArray(window.ELECTRONICS_PRODUCTS) ? window.ELECTRONICS_PRODUCTS : [],
    Array.isArray(window.CLOUD_PRODUCTS) ? window.CLOUD_PRODUCTS : []
  ];

  for (const list of pools) {
    const found = list.find(
      (p) =>
        p &&
        (String(p.docId || "") === target ||
          String(p.id || "") === target ||
          (Number.isFinite(Number(target)) && Number(p.id) === Number(target)))
    );
    if (found) return found;
  }

  try {
    const selected = JSON.parse(sessionStorage.getItem("anSelectedProduct") || "null");
    if (
      selected &&
      (String(selected.docId || "") === target ||
        String(selected.id || "") === target ||
        (Number.isFinite(Number(target)) && Number(selected.id) === Number(target)))
    ) {
      return selected;
    }
  } catch {}

  return null;
}

function addToCart(productOrId, qty = 1) {
  const product = resolveProductForCart(productOrId);
  if (!product) {
    showToast("Product not ready yet. Please try again.");
    return false;
  }

  const addQty = Math.max(1, Math.floor(Number(qty) || 1));
  const hasStockField =
    product.quantity !== undefined &&
    product.quantity !== null &&
    product.quantity !== "";
  const maxQty = hasStockField
    ? Math.max(0, Math.floor(Number(product.quantity) || 0))
    : 99;

  if (hasStockField && maxQty <= 0) {
    showToast("This item is currently out of stock.");
    return false;
  }

  const cartKey = String(product.docId || product.id || product.name || "");
  const rawCover =
    (Array.isArray(product.images) && product.images[0]) ||
    product.imageUrl ||
    "";
  const coverSrc = sanitizeCartImage(rawCover, cartKey);

  const cart = getCart().slice();
  const existingIndex = cart.findIndex(
    (item) =>
      (product.docId && item.docId && String(item.docId) === String(product.docId)) ||
      (item.id !== undefined &&
        product.id !== undefined &&
        String(item.id) === String(product.id) &&
        item.name === product.name)
  );

  const existing = existingIndex >= 0 ? cart[existingIndex] : null;
  const nextQty = (existing ? Number(existing.qty || 1) : 0) + addQty;

  if (hasStockField && nextQty > maxQty) {
    showToast("Only " + maxQty + " available in stock.");
    return false;
  }

  if (existing) {
    cart[existingIndex] = {
      ...existing,
      qty: nextQty,
      maxQty: hasStockField ? maxQty : existing.maxQty || 99
    };
  } else {
    cart.push({
      id: product.id ?? product.docId ?? Date.now(),
      docId: product.docId || "",
      name: product.name || "Product",
      price: Number(product.price || 0),
      imageUrl: coverSrc,
      icon: product.icon || "⚡",
      maxQty: hasStockField ? maxQty : 99,
      qty: addQty
    });
  }

  saveCart(cart);
  showToast((product.name || "Item") + " added to cart");
  return true;
}

function updateCartBadge(animate = false) {
  const total = getCart().reduce((sum, item) => sum + Number(item.qty || 1), 0);
  const badge = document.getElementById("cartCount");
  if (badge) {
    badge.textContent = String(total);
    if (animate && badge.parentElement) {
      badge.parentElement.classList.remove("cart-pop");
      void badge.parentElement.offsetWidth;
      badge.parentElement.classList.add("cart-pop");
    }
  }
  const fixedBadge = document.getElementById("anFixedCartBadge");
  if (fixedBadge) {
    fixedBadge.textContent = String(total);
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
  const ownedOnly = (Array.isArray(orders) ? orders : [])
    .map((o) => ({
      ...o,
      userId: o.userId || identity.uid || identity.key,
      userEmail: o.userEmail || identity.email || (identity.key.includes("@") ? identity.key : ""),
      customerEmail: o.customerEmail || identity.email || ""
    }))
    .filter((o) => orderBelongsToUser(o, identity));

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
    id: notifInput.id || "notif_" + now + "_" + Math.floor(Math.random() * 1000),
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
  const badge = document.getElementById("anFixedNotificationBadge") || document.getElementById("notificationCount");
  if (!badge) return;
  badge.textContent = count > 99 ? "99+" : String(count);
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

  const rawName = (session && session.name) || (matchedUser && matchedUser.name) || savedDetails.name || "";
  const rawPhone = (session && session.phone) || (matchedUser && matchedUser.phone) || savedDetails.phone || "";
  const rawAddress = (session && session.address) || (matchedUser && matchedUser.address) || savedDetails.address || "";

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
    localStorage.setItem("anStoreSession", JSON.stringify({ ...prev, loggedIn: false }));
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

function initSearchForms() {
  clearHomeSearchInput();
  document.querySelectorAll("[data-search-form]").forEach((form) => {
    if (form.dataset.searchBound) return;
    form.dataset.searchBound = "true";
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

window.addEventListener("pageshow", () => {
  purgeLegacySharedAccountCache();
  clearHomeSearchInput();
  updateCartBadge(false);
  updateNotificationBadge();
  const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
  if (file === "profile.html" || file === "edit-profile.html") {
    enforceSessionGuard(true);
  }
});

window.addEventListener("storage", (e) => {
  if (!e.key || e.key === CART_STORAGE_KEY) {
    updateCartBadge(false);
  }
  if (!e.key || e.key.startsWith("anElectronicsNotifications") || e.key === "anStoreSession") {
    updateNotificationBadge();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  purgeLegacySharedAccountCache();
  updateCartBadge(false);
  updateNotificationBadge();
  initSearchForms();
  clearHomeSearchInput();
});
