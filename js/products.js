const ORDERS_STORAGE_PREFIX = "anElectronicsOrders_v3__";
const NOTIFICATIONS_STORAGE_PREFIX = "anElectronicsNotifications_v3__";
const CART_STORAGE_PREFIX = "anElectronicsCart_v3__";
const GUEST_CART_STORAGE_KEY = "anElectronicsCart_v3__guest";
const CART_THUMBS_SESSION_PREFIX = "anCartThumbMap_v3__";
const CATALOGS_STORAGE_KEY = "anStoreCatalogs";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

window.__anMemoryCartByAccount =
  window.__anMemoryCartByAccount && typeof window.__anMemoryCartByAccount === "object"
    ? window.__anMemoryCartByAccount
    : {};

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

function getActiveSession() {
  try {
    return JSON.parse(localStorage.getItem("anStoreSession") || "null");
  } catch {
    return null;
  }
}

function isUserAuthenticated() {
  const session = getActiveSession();
  return Boolean(
    session &&
      session.loggedIn === true &&
      (session.username || session.uid || session.userId || session.email)
  );
}

function getCurrentUserIdentity() {
  const session = getActiveSession();
  if (!session || session.loggedIn !== true) {
    return { uid: "", username: "", email: "", name: "", key: "" };
  }
  const username = String(session.username || session.uid || session.userId || "")
    .trim()
    .toLowerCase();
  const email = String(session.email || "").trim().toLowerCase();
  const uid = username || email;
  const name = String(session.name || username || email).trim();
  const key = username || email;
  return { uid, username: username || key, email, name, key };
}

function getActiveCartBucketId() {
  const identity = getCurrentUserIdentity();
  return identity && identity.key ? identity.key : "guest";
}

function getActiveCartStorageKey() {
  const bucket = getActiveCartBucketId();
  return bucket === "guest"
    ? GUEST_CART_STORAGE_KEY
    : CART_STORAGE_PREFIX + encodeURIComponent(bucket);
}

function getActiveCartThumbsSessionKey() {
  const bucket = getActiveCartBucketId();
  return CART_THUMBS_SESSION_PREFIX + encodeURIComponent(bucket);
}

function purgeLegacySharedData() {
  const legacyKeys = [
    "anElectronicsOrders",
    "anElectronicsNotifications",
    "anElectronicsCart",
    "anStoreReferralCodeIndex_v2",
    "anPendingReferralAttribution_v2",
    "anDeletedCustomerEmails"
  ];
  legacyKeys.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {}
  });
  try {
    sessionStorage.removeItem("anElectronicsCart");
    sessionStorage.removeItem("anCartThumbMap_v1");
  } catch {}
}

function getSessionCartThumbs() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(getActiveCartThumbsSessionKey()) || "{}");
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
    sessionStorage.setItem(getActiveCartThumbsSessionKey(), JSON.stringify(map));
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

function hydrateCartThumbs(list) {
  const thumbMap = getSessionCartThumbs();
  return (Array.isArray(list) ? list : []).map((item) => {
    if (!item || typeof item !== "object") return item;
    if (item.imageUrl) return item;
    const key = String(item.docId || item.id || item.name || "");
    if (key && thumbMap[key]) {
      return { ...item, imageUrl: thumbMap[key] };
    }
    return item;
  });
}

function getCart() {
  purgeLegacySharedData();
  const bucket = getActiveCartBucketId();
  const storageKey = getActiveCartStorageKey();

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const hydrated = hydrateCartThumbs(parsed);
        window.__anMemoryCartByAccount[bucket] = hydrated;
        return hydrated;
      }
    }
  } catch {}

  const mem = Array.isArray(window.__anMemoryCartByAccount[bucket])
    ? window.__anMemoryCartByAccount[bucket]
    : [];
  return hydrateCartThumbs(mem);
}

function saveCart(cart) {
  purgeLegacySharedData();
  const bucket = getActiveCartBucketId();
  const storageKey = getActiveCartStorageKey();
  const rawList = Array.isArray(cart) ? cart : [];
  const hydrated = hydrateCartThumbs(rawList);
  const safeCart = rawList.map((item) => {
    const key = String(item.docId || item.id || item.name || "");
    return {
      ...item,
      ownerKey: bucket,
      imageUrl: sanitizeCartImage(item.imageUrl, key)
    };
  });

  window.__anMemoryCartByAccount[bucket] = hydrated;

  try {
    localStorage.setItem(storageKey, JSON.stringify(safeCart));
  } catch {
    try {
      const minimalCart = safeCart.map(({ imageUrl, ...rest }) => rest);
      localStorage.setItem(storageKey, JSON.stringify(minimalCart));
    } catch {}
  }

  updateCartBadge(true);
  if (typeof window.updateShellCartBadge === "function") {
    window.updateShellCartBadge();
  }
  window.dispatchEvent(new CustomEvent("an:cart-updated", { detail: { bucket } }));
}

function clearGuestCart() {
  delete window.__anMemoryCartByAccount["guest"];
  try {
    localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    sessionStorage.removeItem(CART_THUMBS_SESSION_PREFIX + "guest");
  } catch {}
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
  const product = typeof resolveProductForCart === "function"
    ? resolveProductForCart(productOrId)
    : productOrId;

  if (!product || typeof product !== "object") {
    if (typeof showToast === "function") {
      showToast("Product not ready yet. Please try again.");
    }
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
    if (typeof showToast === "function") {
      showToast("This item is currently out of stock.");
    }
    return false;
  }

  const prodDocId = String(product.docId || "").trim();
  const prodId = String(product.id ?? "").trim();
  const prodName = String(product.name || "Product").trim();
  const cartKey = prodDocId || prodId || prodName;

  const rawCover =
    (Array.isArray(product.images) && product.images[0]) ||
    product.imageUrl ||
    "";
  const coverSrc =
    typeof sanitizeCartImage === "function"
      ? sanitizeCartImage(rawCover, cartKey)
      : rawCover;

  const cart = typeof getCart === "function" ? getCart().slice() : [];

  const existingIndex = cart.findIndex((item) => {
    if (!item || typeof item !== "object") return false;
    const itemDocId = String(item.docId || "").trim();
    const itemId = String(item.id ?? "").trim();
    const itemName = String(item.name || "").trim();

    if (prodDocId && itemDocId && prodDocId === itemDocId) return true;
    if (prodId && itemId && prodId === itemId) return true;
    if (!prodDocId && !itemDocId && !prodId && !itemId && prodName && itemName) {
      return prodName.toLowerCase() === itemName.toLowerCase();
    }
    return false;
  });

  const existing = existingIndex >= 0 ? cart[existingIndex] : null;
  const currentQty = existing ? Math.max(0, Number(existing.qty || 0)) : 0;
  const nextQty = currentQty + addQty;

  if (hasStockField && nextQty > maxQty) {
    if (typeof showToast === "function") {
      showToast("Only " + maxQty + " available in stock.");
    }
    return false;
  }

  if (existing) {
    cart[existingIndex] = {
      ...existing,
      id: existing.id ?? (product.id ?? (prodDocId || Date.now())),
      docId: existing.docId || prodDocId,
      name: existing.name || prodName,
      price: Number(product.price ?? existing.price ?? 0),
      imageUrl: existing.imageUrl || rawCover || coverSrc,
      qty: nextQty,
      maxQty: hasStockField ? maxQty : existing.maxQty || 99
    };
  } else {
    cart.push({
      id: product.id ?? (prodDocId || Date.now()),
      docId: prodDocId,
      name: prodName,
      price: Number(product.price || 0),
      imageUrl: rawCover || coverSrc,
      maxQty: hasStockField ? maxQty : 99,
      qty: addQty
    });
  }

  if (typeof saveCart === "function") {
    saveCart(cart);
  }
  if (typeof showToast === "function") {
    showToast(prodName + " added to cart");
  }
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

function getUserScopedKey(prefix, userKey = "") {
  const resolvedKey = String(userKey || getCurrentUserIdentity().key || "").trim().toLowerCase();
  return resolvedKey ? prefix + encodeURIComponent(resolvedKey) : "";
}

function setActiveSession(nextSession) {
  const prev = getActiveSession();
  const prevKey =
    prev && prev.loggedIn === true
      ? String(prev.username || prev.uid || prev.userId || prev.email || "").trim().toLowerCase()
      : "";
  const nextKey =
    nextSession && nextSession.loggedIn === true
      ? String(nextSession.username || nextSession.uid || nextSession.userId || nextSession.email || "").trim().toLowerCase()
      : "";

  purgeLegacySharedData();

  if (nextSession) {
    localStorage.setItem("anStoreSession", JSON.stringify(nextSession));
  } else {
    localStorage.removeItem("anStoreSession");
  }

  updateCartBadge(false);
  if (typeof window.updateShellCartBadge === "function") {
    window.updateShellCartBadge();
  }
  updateNotificationBadge();
  window.dispatchEvent(new CustomEvent("an:session-changed", { detail: { prevKey, nextKey } }));
  window.dispatchEvent(new CustomEvent("an:cart-updated", { detail: { bucket: nextKey || "guest" } }));
}

function orderBelongsToUser(order, identity = getCurrentUserIdentity()) {
  if (!order || !identity || !identity.key) return false;
  const orderUsername = String(order.username || order.customerUsername || order.userId || "").trim().toLowerCase();
  const orderEmail = String(order.userEmail || order.customerEmail || order.email || "").trim().toLowerCase();

  if (identity.username && orderUsername && identity.username === orderUsername) return true;
  if (identity.key && orderUsername && identity.key === orderUsername) return true;
  if (identity.email && orderEmail && identity.email === orderEmail) return true;
  return false;
}

function getUserOrders(userKey = "") {
  purgeLegacySharedData();
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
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
  purgeLegacySharedData();
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const storageKey = getUserScopedKey(ORDERS_STORAGE_PREFIX, identity.key);
  const ownedOnly = (Array.isArray(orders) ? orders : [])
    .map((o) => ({
      ...o,
      username: o.username || identity.username,
      customerUsername: o.customerUsername || identity.username,
      userId: o.userId || identity.username,
      userEmail: o.userEmail || identity.email || "",
      customerEmail: o.customerEmail || identity.email || ""
    }))
    .filter((o) => orderBelongsToUser(o, identity));

  try {
    localStorage.setItem(storageKey, JSON.stringify(ownedOnly));
  } catch {
    const compact = ownedOnly.map((o) => ({
      ...o,
      items: (o.items || []).map(({ imageUrl, ...rest }) => rest)
    }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {}
  }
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
    username: identity.username,
    customerUsername: identity.username,
    userId: identity.username,
    userEmail: identity.email || "",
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
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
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
      username: o.username || identity.username,
      userId: o.userId || identity.username,
      updatedAtMs: Date.now()
    };
  });

  if (updated) {
    saveUserOrders(next, identity.key);
  }
  return updated;
}

function removeUserOrderLocal(orderId, userKey = "") {
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key || !orderId) return;
  const next = getUserOrders(identity.key).filter((o) => String(o.orderId) !== String(orderId));
  saveUserOrders(next, identity.key);
}

function notificationBelongsToUser(notif, identity = getCurrentUserIdentity()) {
  if (!notif || !identity || !identity.key) return false;
  const recipientId = String(
    notif.recipientUsername ||
      notif.recipientId ||
      notif.username ||
      notif.userId ||
      notif.userEmail ||
      notif.targetEmail ||
      ""
  )
    .trim()
    .toLowerCase();
  if (!recipientId || recipientId === "all" || recipientId === "global" || recipientId === "*") {
    return false;
  }
  return (
    (identity.username && recipientId === identity.username) ||
    (identity.key && recipientId === identity.key) ||
    (identity.email && recipientId === identity.email)
  );
}

function anIsNotificationExpired(notif, nowMs = Date.now()) {
  if (!notif) return true;
  const rawTs = notif.createdAtMs ?? notif.timeMs ?? notif.timestamp ?? notif.createdAt;
  const ts = typeof rawTs === "number" ? rawTs : Date.parse(String(rawTs || ""));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return nowMs - ts > THIRTY_DAYS_MS;
}

function anFilterValidNotifications(list) {
  const now = Date.now();
  return (Array.isArray(list) ? list : []).filter((n) => !anIsNotificationExpired(n, now));
}

function getUserNotifications(userKey = "") {
  purgeLegacySharedData();
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return [];

  const storageKey = getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, identity.key);
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(raw)) return [];
    const valid = anFilterValidNotifications(raw).filter((n) => notificationBelongsToUser(n, identity));
    if (valid.length !== raw.length) {
      localStorage.setItem(storageKey, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

function saveUserNotifications(notifications, userKey = "") {
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const storageKey = getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, identity.key);
  const owned = anFilterValidNotifications(notifications).filter((n) => notificationBelongsToUser(n, identity));
  try {
    localStorage.setItem(storageKey, JSON.stringify(owned.slice(0, 60)));
  } catch {}
  updateNotificationBadge();
  window.dispatchEvent(new CustomEvent("an:notifications-updated", { detail: { userKey: identity.key } }));
}

function pushUserNotification(payload = {}, userKey = "") {
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return null;

  const now = Date.now();
  const entry = {
    id: String(payload.id || "notif_" + now + "_" + Math.floor(Math.random() * 10000)),
    recipientUsername: identity.username,
    recipientId: identity.username,
    username: identity.username,
    userId: identity.username,
    title: String(payload.title || "Notification"),
    message: String(payload.message || ""),
    type: String(payload.type || "general"),
    orderId: String(payload.orderId || ""),
    read: false,
    createdAt: new Date(now).toLocaleString(),
    createdAtMs: now
  };

  const list = getUserNotifications(identity.key).filter((n) => String(n.id) !== entry.id);
  list.unshift(entry);
  saveUserNotifications(list, identity.key);
  return entry;
}

function markUserNotificationRead(notifId, userKey = "") {
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key || !notifId) return;

  const list = getUserNotifications(identity.key).map((n) =>
    String(n.id) === String(notifId) ? { ...n, read: true } : n
  );
  saveUserNotifications(list, identity.key);
}

function markAllUserNotificationsRead(userKey = "") {
  const identity = userKey
    ? { uid: userKey, username: String(userKey).trim().toLowerCase(), email: "", key: String(userKey).trim().toLowerCase() }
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

function anNormalizeCatalogItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name || "").trim();
  if (!name) return null;
  const img = String(raw.imageUrl || raw.image || "").trim();
  const createdAtMs = Number(raw.createdAtMs || Date.parse(raw.createdAt || "") || Date.now());
  return {
    id: String(raw.id || "cat_" + createdAtMs + "_" + Math.floor(Math.random() * 10000)),
    name,
    image: img,
    imageUrl: img,
    createdAt: raw.createdAt || new Date(createdAtMs).toISOString(),
    createdAtMs
  };
}

function anReadCatalogsLocal() {
  try {
    const local = JSON.parse(localStorage.getItem(CATALOGS_STORAGE_KEY) || "[]");
    if (!Array.isArray(local)) return [];
    return local.map(anNormalizeCatalogItem).filter(Boolean);
  } catch {
    return [];
  }
}

function anWriteCatalogsLocal(list) {
  const clean = (Array.isArray(list) ? list : []).map(anNormalizeCatalogItem).filter(Boolean);
  try {
    localStorage.setItem(CATALOGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    const withoutImages = clean.map((c) => ({ ...c, image: "", imageUrl: "" }));
    try {
      localStorage.setItem(CATALOGS_STORAGE_KEY, JSON.stringify(withoutImages));
    } catch {}
  }
  return clean;
}

async function anFetchCatalogs() {
  let list = anReadCatalogsLocal();

  if (typeof firebaseReady !== "undefined" && firebaseReady && typeof db !== "undefined" && db) {
    try {
      const snap = await db.collection("storeSettings").doc("catalogs").get();
      if (snap.exists) {
        const data = snap.data() || {};
        if (Array.isArray(data.items)) {
          list = data.items.map(anNormalizeCatalogItem).filter(Boolean);
          anWriteCatalogsLocal(list);
        }
      }
    } catch (err) {
      console.warn("anFetchCatalogs cloud read fallback:", err);
    }
  }

  return list;
}

async function anSaveCatalogs(list) {
  const cleanList = anWriteCatalogsLocal(list);

  if (typeof firebaseReady !== "undefined" && firebaseReady && typeof db !== "undefined" && db) {
    try {
      await db.collection("storeSettings").doc("catalogs").set(
        {
          items: cleanList,
          updatedAtMs: Date.now()
        },
        { merge: true }
      );
    } catch (err) {
      console.warn("anSaveCatalogs cloud write fallback:", err);
    }
  }

  window.dispatchEvent(new CustomEvent("an:catalogs-updated", { detail: { catalogs: cleanList } }));
  return cleanList;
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

  const activeUsername = String((session && (session.username || session.uid)) || "")
    .trim()
    .toLowerCase();
  const activeEmail = String((session && session.email) || "").trim().toLowerCase();

  const matchedUser =
    (activeUsername &&
      users.find((u) => u && String(u.username || "").trim().toLowerCase() === activeUsername)) ||
    (activeEmail &&
      users.find((u) => u && String(u.email || "").trim().toLowerCase() === activeEmail)) ||
    null;

  const key = activeUsername || (matchedUser && String(matchedUser.username || "").toLowerCase()) || activeEmail;
  const savedDetails = (key && detailsAll[key]) || {};

  const cleanUsername = String(
    (session && session.username) || (matchedUser && matchedUser.username) || savedDetails.username || key || ""
  ).trim();
  const cleanEmail = String(
    (session && session.email) || (matchedUser && matchedUser.email) || savedDetails.email || ""
  ).trim();
  const cleanName = String(
    (session && session.name) || (matchedUser && matchedUser.name) || savedDetails.name || ""
  ).trim();
  const cleanPhone = String(
    (session && session.phone) || (matchedUser && matchedUser.phone) || savedDetails.phone || ""
  ).trim();
  const cleanCity = String(
    (session && session.city) || (matchedUser && matchedUser.city) || savedDetails.city || ""
  ).trim();
  const cleanArea = String(
    (session && session.area) || (matchedUser && matchedUser.area) || savedDetails.area || ""
  ).trim();
  const cleanFullAddress = String(
    (session && session.fullAddress) || (matchedUser && matchedUser.fullAddress) || savedDetails.fullAddress || ""
  ).trim();

  const combined =
    [cleanFullAddress, cleanArea, cleanCity].filter(Boolean).join(", ") ||
    String((session && session.address) || (matchedUser && matchedUser.address) || savedDetails.address || "").trim();

  return {
    username: cleanUsername || "Not set",
    name: cleanName || "Not set",
    phone: cleanPhone || "Not set",
    city: cleanCity,
    area: cleanArea,
    fullAddress: cleanFullAddress,
    address: combined || "Not set",
    email: cleanEmail || "Not set",
    uid: cleanUsername || cleanEmail,
    hasCompleteDeliveryInfo: Boolean(cleanName && cleanPhone && combined)
  };
}

function signOutToLogin() {
  const prev = getActiveSession();
  const prevKey = prev ? String(prev.username || prev.uid || prev.email || "").trim().toLowerCase() : "";

  purgeLegacySharedData();
  clearGuestCart();
  try {
    sessionStorage.clear();
  } catch {}

  localStorage.removeItem("anStoreSession");

  updateCartBadge(false);
  if (typeof window.updateShellCartBadge === "function") {
    window.updateShellCartBadge();
  }
  updateNotificationBadge();
  window.dispatchEvent(new CustomEvent("an:session-changed", { detail: { prevKey, nextKey: "", loggedOut: true } }));
  window.dispatchEvent(new CustomEvent("an:cart-updated", { detail: { bucket: "guest" } }));
  window.location.replace("login.html");
}

function enforceSessionGuard(protectedPage = false) {
  const authed = isUserAuthenticated();
  if (!authed) {
    purgeLegacySharedData();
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
  purgeLegacySharedData();
  clearHomeSearchInput();
  updateCartBadge(false);
  updateNotificationBadge();
  const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
  if (file === "profile.html" || file === "edit-profile.html") {
    enforceSessionGuard(true);
  }
});

window.addEventListener("storage", (e) => {
  if (!e.key || e.key.startsWith(CART_STORAGE_PREFIX) || e.key === GUEST_CART_STORAGE_KEY || e.key === "anStoreSession") {
    updateCartBadge(false);
  }
  if (!e.key || e.key.startsWith(NOTIFICATIONS_STORAGE_PREFIX) || e.key === "anStoreSession") {
    updateNotificationBadge();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  purgeLegacySharedData();
  updateCartBadge(false);
  updateNotificationBadge();
  clearHomeSearchInput();
});
