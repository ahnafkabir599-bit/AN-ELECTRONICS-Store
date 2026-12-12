const ORDERS_STORAGE_PREFIX = "anElectronicsOrders_v2__";
const NOTIFICATIONS_STORAGE_PREFIX = "anElectronicsNotifications_v2__";
const CART_STORAGE_PREFIX = "anElectronicsCart_v2__";
const GUEST_CART_STORAGE_KEY = "anElectronicsCart_v2__guest";
const REFERRAL_STORAGE_PREFIX = "anStoreReferral_v2__";
const REFERRAL_CODE_INDEX_KEY = "anStoreReferralCodeIndex_v2";
const PENDING_REFERRAL_ATTRIBUTION_KEY = "anPendingReferralAttribution_v2";
const REFERRAL_SIGNUP_BONUS = 50;
const REFERRAL_ORDER_BONUS = 100;
const LEGACY_SHARED_ORDERS_KEY = "anElectronicsOrders";
const LEGACY_SHARED_NOTIFICATIONS_KEY = "anElectronicsNotifications";
const LEGACY_SHARED_CART_KEY = "anElectronicsCart";
const CART_THUMBS_SESSION_PREFIX = "anCartThumbMap_v2__";
const CATALOGS_STORAGE_KEY = "anStoreCatalogs";
const DELETED_EMAILS_STORAGE_KEY = "anDeletedCustomerEmails";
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

function getActiveCartBucketId() {
  const identity = typeof getCurrentUserIdentity === "function" ? getCurrentUserIdentity() : null;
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

function purgeLegacySharedCart() {
  try {
    localStorage.removeItem(LEGACY_SHARED_CART_KEY);
    sessionStorage.removeItem(LEGACY_SHARED_CART_KEY);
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
  purgeLegacySharedCart();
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

  try {
    const sessionRaw = sessionStorage.getItem(storageKey);
    if (sessionRaw !== null) {
      const parsed = JSON.parse(sessionRaw);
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
  purgeLegacySharedCart();
  const bucket = getActiveCartBucketId();
  const storageKey = getActiveCartStorageKey();
  const rawList = Array.isArray(cart) ? cart : [];
  const hydrated = hydrateCartThumbs(rawList);
  const safeCart = rawList.map((item) => {
    const key = String(item.docId || item.id || item.name || "");
    return {
      ...item,
      ownerKey: bucket,
      icon: "",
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
    } catch {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(safeCart));
      } catch {}
    }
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
    sessionStorage.removeItem(GUEST_CART_STORAGE_KEY);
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
      icon: "",
      imageUrl: existing.imageUrl || rawCover || coverSrc,
      qty: nextQty,
      maxQty: hasStockField ? maxQty : existing.maxQty || 99
    };
  } else {
    cart.push({
      id: product.id ?? product.docId ?? Date.now(),
      docId: product.docId || "",
      name: product.name || "Product",
      price: Number(product.price || 0),
      imageUrl: rawCover || coverSrc,
      icon: "",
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
    purgeLegacySharedCart();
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
  const prevKey = prev && prev.loggedIn === true ? String(prev.email || prev.uid || prev.userId || "").trim().toLowerCase() : "";
  const nextKey = nextSession && nextSession.loggedIn === true ? String(nextSession.email || nextSession.uid || nextSession.userId || "").trim().toLowerCase() : "";

  if (prevKey && nextKey && prevKey !== nextKey) {
    clearAccountScopedCache(prevKey);
  }
  purgeLegacySharedAccountCache();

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

function normalizeReferralCode(rawCode) {
  return String(rawCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
}

function computeDeterministicReferralCode(userKey) {
  const cleanKey = String(userKey || "").trim().toLowerCase();
  let h1 = 2166136261;
  let h2 = 1315423911;
  for (let i = 0; i < cleanKey.length; i += 1) {
    const ch = cleanKey.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 = Math.imul(h2 ^ ch, 2654435761) ^ (h2 >>> 13);
  }
  const numPart = String((Math.abs(h1 >>> 0) % 9000) + 1000);
  const alphaPool = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const u2 = Math.abs(h2 >>> 0);
  const suffix =
    alphaPool[u2 % alphaPool.length] +
    alphaPool[Math.floor(u2 / alphaPool.length) % alphaPool.length];
  return "AN-" + numPart + "-" + suffix;
}

function getReferralCodeIndex() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REFERRAL_CODE_INDEX_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveReferralCodeIndex(index) {
  try {
    localStorage.setItem(REFERRAL_CODE_INDEX_KEY, JSON.stringify(index));
  } catch {}
}

function registerReferralCodeMapping(code, userKey) {
  const normCode = normalizeReferralCode(code);
  const normKey = String(userKey || "").trim().toLowerCase();
  if (!normCode || !normKey) return;
  const idx = getReferralCodeIndex();
  idx[normCode] = normKey;
  saveReferralCodeIndex(idx);
}

function resolveReferrerKeyByCode(code) {
  const normCode = normalizeReferralCode(code);
  if (!normCode) return "";

  const idx = getReferralCodeIndex();
  if (idx[normCode]) {
    return String(idx[normCode]).trim().toLowerCase();
  }

  const users = getRegisteredUsers();
  for (const u of users) {
    const uKey = String((u && (u.email || u.uid || u.userId)) || "").trim().toLowerCase();
    if (!uKey) continue;
    const candidate = computeDeterministicReferralCode(uKey);
    if (candidate === normCode) {
      registerReferralCodeMapping(normCode, uKey);
      return uKey;
    }
  }
  return "";
}

function getUserReferralState(userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) {
    return {
      userKey: "",
      referralCode: "",
      referredByKey: "",
      referredByCode: "",
      totalReferrals: 0,
      referralBalance: 0,
      signupBonusEarned: 0,
      orderBonusEarned: 0,
      firstOrderBonusClaimed: false,
      referredUsers: [],
      history: []
    };
  }

  const storageKey = REFERRAL_STORAGE_PREFIX + encodeURIComponent(identity.key);
  const defaultCode = computeDeterministicReferralCode(identity.key);
  let state = {
    userKey: identity.key,
    referralCode: defaultCode,
    referredByKey: "",
    referredByCode: "",
    totalReferrals: 0,
    referralBalance: 0,
    signupBonusEarned: 0,
    orderBonusEarned: 0,
    firstOrderBonusClaimed: false,
    referredUsers: [],
    history: []
  };

  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (raw && typeof raw === "object") {
      state = {
        ...state,
        ...raw,
        userKey: identity.key,
        referralCode: normalizeReferralCode(raw.referralCode) || defaultCode,
        referredByKey: String(raw.referredByKey || "").trim().toLowerCase(),
        referredByCode: normalizeReferralCode(raw.referredByCode),
        totalReferrals: Math.max(0, Number(raw.totalReferrals || 0)),
        referralBalance: Math.max(0, Number(raw.referralBalance || 0)),
        signupBonusEarned: Math.max(0, Number(raw.signupBonusEarned || 0)),
        orderBonusEarned: Math.max(0, Number(raw.orderBonusEarned || 0)),
        firstOrderBonusClaimed: Boolean(raw.firstOrderBonusClaimed === true),
        referredUsers: Array.isArray(raw.referredUsers) ? raw.referredUsers : [],
        history: Array.isArray(raw.history) ? raw.history : []
      };
    }
  } catch {}

  registerReferralCodeMapping(state.referralCode, identity.key);
  return state;
}

function saveUserReferralState(nextState, userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return null;

  const storageKey = REFERRAL_STORAGE_PREFIX + encodeURIComponent(identity.key);
  const code = normalizeReferralCode(nextState.referralCode) || computeDeterministicReferralCode(identity.key);
  const normalized = {
    userKey: identity.key,
    referralCode: code,
    referredByKey: String(nextState.referredByKey || "").trim().toLowerCase(),
    referredByCode: normalizeReferralCode(nextState.referredByCode),
    totalReferrals: Math.max(0, Number(nextState.totalReferrals || 0)),
    referralBalance: Math.max(0, Number(nextState.referralBalance || 0)),
    signupBonusEarned: Math.max(0, Number(nextState.signupBonusEarned || 0)),
    orderBonusEarned: Math.max(0, Number(nextState.orderBonusEarned || 0)),
    firstOrderBonusClaimed: Boolean(nextState.firstOrderBonusClaimed === true),
    referredUsers: Array.isArray(nextState.referredUsers) ? nextState.referredUsers : [],
    history: Array.isArray(nextState.history) ? nextState.history : []
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(normalized));
  } catch {}
  registerReferralCodeMapping(code, identity.key);
  window.dispatchEvent(new CustomEvent("an:referral-updated", { detail: { userKey: identity.key, state: normalized } }));
  return normalized;
}

function ensureUserReferralCode(userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return "";
  const state = getUserReferralState(identity.key);
  return saveUserReferralState(state, identity.key).referralCode;
}

function buildReferralShareLink(code) {
  const cleanCode = normalizeReferralCode(code);
  try {
    const url = new URL("register.html", window.location.href);
    if (cleanCode) url.searchParams.set("ref", cleanCode);
    return url.toString();
  } catch {
    return "register.html?ref=" + encodeURIComponent(cleanCode);
  }
}

function captureIncomingReferralCodeFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const rawRef = params.get("ref") || params.get("referral") || params.get("invite") || "";
    const code = normalizeReferralCode(rawRef);
    if (code) {
      localStorage.setItem(PENDING_REFERRAL_ATTRIBUTION_KEY, code);
    }
    return code;
  } catch {
    return "";
  }
}

function getPendingReferralCode() {
  const fromUrl = captureIncomingReferralCodeFromUrl();
  if (fromUrl) return fromUrl;
  try {
    return normalizeReferralCode(localStorage.getItem(PENDING_REFERRAL_ATTRIBUTION_KEY) || "");
  } catch {
    return "";
  }
}

function clearPendingReferralCode() {
  try {
    localStorage.removeItem(PENDING_REFERRAL_ATTRIBUTION_KEY);
  } catch {}
}

function applyReferralOnRegistration(newUserKey, rawCode = "") {
  const referredKey = String(newUserKey || "").trim().toLowerCase();
  if (!referredKey) return { applied: false, reason: "invalid_user" };

  ensureUserReferralCode(referredKey);
  const referredState = getUserReferralState(referredKey);
  const code = normalizeReferralCode(rawCode || getPendingReferralCode());

  if (!code) {
    return { applied: false, reason: "no_code" };
  }

  if (referredState.referredByKey) {
    clearPendingReferralCode();
    return { applied: false, reason: "already_referred" };
  }

  const referrerKey = resolveReferrerKeyByCode(code);
  if (!referrerKey) {
    return { applied: false, reason: "not_found" };
  }

  if (referrerKey === referredKey) {
    clearPendingReferralCode();
    return { applied: false, reason: "self_referral" };
  }

  const referrerState = getUserReferralState(referrerKey);
  const alreadyRecorded = referrerState.referredUsers.some(
    (entry) => String((entry && entry.userKey) || "").toLowerCase() === referredKey
  );

  const now = Date.now();
  const dateLabel = new Date(now).toLocaleString();

  if (!alreadyRecorded) {
    referrerState.totalReferrals += 1;
    referrerState.referralBalance += REFERRAL_SIGNUP_BONUS;
    referrerState.signupBonusEarned += REFERRAL_SIGNUP_BONUS;
    referrerState.referredUsers.unshift({
      userKey: referredKey,
      codeUsed: code,
      joinedAtMs: now,
      joinedAt: dateLabel,
      firstOrderCredited: false
    });
    referrerState.history.unshift({
      id: "ref_signup_" + now + "_" + Math.floor(Math.random() * 10000),
      type: "signup_bonus",
      title: "Referral Signup Bonus",
      detail: "Referred user " + referredKey + " joined with code " + code,
      amount: REFERRAL_SIGNUP_BONUS,
      createdAtMs: now,
      createdAt: dateLabel
    });
    saveUserReferralState(referrerState, referrerKey);

    pushUserNotification(
      {
        title: "Referral Bonus Earned (" + formatPrice(REFERRAL_SIGNUP_BONUS) + ")",
        message: referredKey + " registered using your referral code " + code + ".",
        type: "referral"
      },
      referrerKey
    );
  }

  referredState.referredByKey = referrerKey;
  referredState.referredByCode = code;
  referredState.referralBalance += REFERRAL_SIGNUP_BONUS;
  referredState.signupBonusEarned += REFERRAL_SIGNUP_BONUS;
  referredState.history.unshift({
    id: "ref_welcome_" + now + "_" + Math.floor(Math.random() * 10000),
    type: "welcome_bonus",
    title: "Welcome Referral Bonus",
    detail: "Applied referral code " + code + " on registration",
    amount: REFERRAL_SIGNUP_BONUS,
    createdAtMs: now,
    createdAt: dateLabel
  });
  saveUserReferralState(referredState, referredKey);

  pushUserNotification(
    {
      title: "Welcome Bonus Credited (" + formatPrice(REFERRAL_SIGNUP_BONUS) + ")",
      message: "Referral code " + code + " was applied to your account.",
      type: "referral"
    },
    referredKey
  );

  clearPendingReferralCode();
  return {
    applied: true,
    referrerKey,
    code,
    bonus: REFERRAL_SIGNUP_BONUS
  };
}

function creditReferralOrderBonus(buyerKey = "", orderId = "") {
  const buyer = String(buyerKey || getCurrentUserIdentity().key || "").trim().toLowerCase();
  if (!buyer) return { credited: false };

  const buyerState = getUserReferralState(buyer);
  if (!buyerState.referredByKey || buyerState.firstOrderBonusClaimed) {
    return { credited: false };
  }

  const referrerKey = buyerState.referredByKey;
  if (referrerKey === buyer) return { credited: false };

  const now = Date.now();
  const dateLabel = new Date(now).toLocaleString();

  buyerState.firstOrderBonusClaimed = true;
  buyerState.referralBalance += REFERRAL_ORDER_BONUS;
  buyerState.orderBonusEarned += REFERRAL_ORDER_BONUS;
  buyerState.history.unshift({
    id: "ref_ord_buyer_" + now + "_" + Math.floor(Math.random() * 10000),
    type: "first_order_bonus",
    title: "First Order Referral Bonus",
    detail: "Earned on first order" + (orderId ? " (" + orderId + ")" : ""),
    amount: REFERRAL_ORDER_BONUS,
    createdAtMs: now,
    createdAt: dateLabel
  });
  saveUserReferralState(buyerState, buyer);

  const referrerState = getUserReferralState(referrerKey);
  referrerState.referralBalance += REFERRAL_ORDER_BONUS;
  referrerState.orderBonusEarned += REFERRAL_ORDER_BONUS;
  referrerState.referredUsers = referrerState.referredUsers.map((entry) =>
    String((entry && entry.userKey) || "").toLowerCase() === buyer
      ? { ...entry, firstOrderCredited: true, orderId: orderId || entry.orderId || "" }
      : entry
  );
  referrerState.history.unshift({
    id: "ref_ord_ref_" + now + "_" + Math.floor(Math.random() * 10000),
    type: "referral_order_bonus",
    title: "Referral Order Milestone Bonus",
    detail: "Referred member " + buyer + " completed order" + (orderId ? " (" + orderId + ")" : ""),
    amount: REFERRAL_ORDER_BONUS,
    createdAtMs: now,
    createdAt: dateLabel
  });
  saveUserReferralState(referrerState, referrerKey);

  pushUserNotification(
    {
      title: "Referral Order Bonus (" + formatPrice(REFERRAL_ORDER_BONUS) + ")",
      message: "You earned " + formatPrice(REFERRAL_ORDER_BONUS) + " from " + buyer + "'s order" + (orderId ? " " + orderId : "") + ".",
      type: "referral",
      orderId
    },
    referrerKey
  );

  pushUserNotification(
    {
      title: "Order Bonus Credited (" + formatPrice(REFERRAL_ORDER_BONUS) + ")",
      message: "Your first-order referral bonus of " + formatPrice(REFERRAL_ORDER_BONUS) + " has been added.",
      type: "referral",
      orderId
    },
    buyer
  );



  return { credited: true, amount: REFERRAL_ORDER_BONUS, referrerKey };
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
  const recipientId = String(
    notif.recipientId || notif.userId || notif.userEmail || notif.targetEmail || notif.targetUserId || notif.email || ""
  )
    .trim()
    .toLowerCase();
  if (!recipientId || recipientId === "all" || recipientId === "global" || recipientId === "*") {
    return false;
  }
  const idEmail = String(identity.email || "").trim().toLowerCase();
  const idUid = String(identity.uid || "").trim().toLowerCase();
  return (idUid && recipientId === idUid) || (idEmail && recipientId === idEmail);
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
  purgeLegacySharedAccountCache();
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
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
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return;

  const storageKey = getUserScopedKey(NOTIFICATIONS_STORAGE_PREFIX, identity.key);
  const ownedValid = anFilterValidNotifications(notifications)
    .map((n) => ({
      ...n,
      id: n.id || ("notif_" + Date.now() + "_" + Math.floor(Math.random() * 10000)),
      recipientId: n.recipientId || identity.email || identity.uid || identity.key,
      userEmail: n.userEmail || (identity.email || ""),
      userId: n.userId || identity.uid || identity.key,
      createdAtMs: Number(n.createdAtMs || n.timeMs || Date.now()),
      read: Boolean(n.read === true)
    }))
    .filter((n) => notificationBelongsToUser(n, identity));

  localStorage.setItem(storageKey, JSON.stringify(ownedValid));
  updateNotificationBadge();
  window.dispatchEvent(new CustomEvent("an:notifications-updated", { detail: { userKey: identity.key } }));
}

function pushUserNotification(notifInput = {}, userKey = "") {
  const identity = userKey
    ? { uid: userKey, email: userKey, key: String(userKey).trim().toLowerCase() }
    : getCurrentUserIdentity();
  if (!identity.key) return null;

  const now = Date.now();
  const entry = {
    ...notifInput,
    id: notifInput.id || ("notif_" + now + "_" + Math.floor(Math.random() * 10000)),
    title: notifInput.title || "Notification",
    message: notifInput.message || notifInput.body || "",
    body: notifInput.body || notifInput.message || "",
    recipientId: identity.email || identity.uid || identity.key,
    userEmail: identity.email || "",
    userId: identity.uid || identity.key,
    read: false,
    createdAtMs: Number(notifInput.createdAtMs || notifInput.timeMs || now),
    timeMs: Number(notifInput.timeMs || notifInput.createdAtMs || now),
    createdAt: notifInput.createdAt || new Date(now).toLocaleString()
  };

  const current = getUserNotifications(identity.key);
  current.unshift(entry);
  saveUserNotifications(current, identity.key);
  return entry;
}

async function anPurgeExpiredNotificationsEverywhere() {
  const now = Date.now();

  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k.startsWith(NOTIFICATIONS_STORAGE_PREFIX) || k === "anStoreNotifications" || k.startsWith("anUserNotifications_")) {
      try {
        const parsed = JSON.parse(localStorage.getItem(k) || "[]");
        if (Array.isArray(parsed)) {
          const kept = parsed.filter((n) => !anIsNotificationExpired(n, now));
          if (kept.length !== parsed.length) {
            localStorage.setItem(k, JSON.stringify(kept));
          }
        }
      } catch {}
    }
  }

  if (typeof firebaseReady !== "undefined" && firebaseReady && typeof db !== "undefined" && db) {
    try {
      const snap = await db.collection("notifications").get();
      const batch = db.batch();
      let hasDeletes = false;
      snap.forEach((doc) => {
        if (anIsNotificationExpired(doc.data(), now)) {
          batch.delete(doc.ref);
          hasDeletes = true;
        }
      });
      if (hasDeletes) await batch.commit();
    } catch {}
  }
}

async function anOpenWishlistNotificationProduct(notif) {
  if (!notif) return;
  const pData = notif.productData && typeof notif.productData === "object" ? notif.productData : {};
  const targetDocId = String(pData.docId || notif.productDocId || notif.docId || "").trim();
  const targetId = String(pData.id || notif.productId || notif.id || "").trim();
  const targetName = String(pData.name || notif.productName || notif.name || "").trim();

  let productToOpen = null;
  if (typeof fetchCloudProducts === "function") {
    try {
      const cloudProds = await fetchCloudProducts();
      productToOpen =
        cloudProds.find(
          (p) =>
            (targetDocId && p.docId === targetDocId) ||
            (targetId && String(p.id) === targetId) ||
            (targetName && String(p.name || "").trim().toLowerCase() === targetName.toLowerCase())
        ) || null;
    } catch {}
  }

  if (!productToOpen && (targetName || targetId || targetDocId)) {
    productToOpen = {
      id: targetId || targetDocId || ("wish_prod_" + Date.now()),
      docId: targetDocId,
      name: targetName || "Product",
      price: Number(pData.price || notif.price || 0),
      quantity: Number(pData.quantity ?? 10),
      desc: pData.desc || "",
      imageUrl: pData.imageUrl || (Array.isArray(pData.images) ? pData.images[0] : "") || "",
      images: Array.isArray(pData.images) ? pData.images : pData.imageUrl ? [pData.imageUrl] : []
    };
  }

  if (productToOpen && typeof openProductDetailsPage === "function") {
    openProductDetailsPage(productToOpen);
  } else if (productToOpen) {
    sessionStorage.setItem("anSelectedProduct", JSON.stringify(productToOpen));
    window.location.href = "gear-details.html?id=" + encodeURIComponent(productToOpen.id || "");
  }
}

function anNormalizeCatalogItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name || "").trim();
  if (!name) return null;
  const img = String(raw.imageUrl || raw.image || "").trim();
  const createdAtMs = Number(raw.createdAtMs || Date.parse(raw.createdAt || "") || Date.now());
  return {
    id: String(raw.id || ("cat_" + createdAtMs + "_" + Math.floor(Math.random() * 10000))),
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
      await db.collection("storeSettings").doc("catalogs").set({
        items: cleanList,
        updatedAtMs: Date.now()
      }, { merge: true });
    } catch (err) {
      console.warn("anSaveCatalogs cloud write fallback:", err);
    }
  }

  window.dispatchEvent(new CustomEvent("an:catalogs-updated", { detail: { catalogs: cleanList } }));
  return cleanList;
}

function anAllowReRegistrationForEmail(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return;
  try {
    const list = JSON.parse(localStorage.getItem(DELETED_EMAILS_STORAGE_KEY) || "[]");
    const next = (Array.isArray(list) ? list : []).filter((x) => String(x || "").trim().toLowerCase() !== clean);
    localStorage.setItem(DELETED_EMAILS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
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
  clearGuestCart();
  try {
    sessionStorage.clear();
  } catch {}

  if (prev) {
    localStorage.setItem("anStoreSession", JSON.stringify({ ...prev, loggedIn: false }));
  } else {
    localStorage.removeItem("anStoreSession");
}

  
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

function initSearchForms() {}

window.addEventListener("pageshow", () => {
  purgeLegacySharedAccountCache();
  anPurgeExpiredNotificationsEverywhere();
  captureIncomingReferralCodeFromUrl();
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
  if (!e.key || e.key.startsWith("anElectronicsNotifications") || e.key === "anStoreSession") {
    updateNotificationBadge();
  }
  if (!e.key || e.key.startsWith(REFERRAL_STORAGE_PREFIX) || e.key === "anStoreSession") {
    window.dispatchEvent(new CustomEvent("an:referral-updated"));
  }
});

document.addEventListener("DOMContentLoaded", () => {
  purgeLegacySharedAccountCache();
  anPurgeExpiredNotificationsEverywhere();
  captureIncomingReferralCodeFromUrl();
  updateCartBadge(false);
  updateNotificationBadge();
  initSearchForms();
  clearHomeSearchInput();
});

