const firebaseConfig = {
  apiKey: "AIzaSyDRNWrb-yIbLxYHPOKFWEGOetvofNlGigc",
  authDomain: "an-electronics-store.firebaseapp.com",
  projectId: "an-electronics-store",
  storageBucket: "an-electronics-store.firebasestorage.app",
  messagingSenderId: "448850503100",
  appId: "1:448850503100:web:f0bac03877241ac3d5f7b9",
  measurementId: "G-3VCL9V2MDF"
};

let db = null;
let firebaseReady = false;

try {
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    firebaseReady = true;
  }
} catch (err) {
  console.warn("Firebase initialization error:", err);
}

function stableNumericIdFromDocId(docId) {
  let hash = 10000;
  const str = String(docId || "");
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 900000000;
  }
  return hash + 10000;
}

function normalizeProductImages(data) {
  const arr = Array.isArray(data && data.images)
    ? data.images.filter((u) => typeof u === "string" && u.trim()).slice(0, 10)
    : [];
  if (arr.length === 0 && data && typeof data.imageUrl === "string" && data.imageUrl.trim()) {
    arr.push(data.imageUrl.trim());
  }
  return arr;
}

function getCurrentUserIdentity() {
  try {
    const session = JSON.parse(localStorage.getItem("anStoreSession") || "null");
    if (session && session.loggedIn === true && (session.email || session.uid || session.userId)) {
      const email = String(session.email || "").trim().toLowerCase();
      const uid = String(session.uid || session.userId || email || "").trim();
      const name = String(session.name || session.email || uid).trim();
      const key = (email || uid).toLowerCase();
      return { uid, email, name, key };
    }
  } catch {}
  return { uid: "", email: "", name: "", key: "" };
}

function openProductDetailsPage(item) {
  if (!item) return;
  try {
    sessionStorage.setItem("anSelectedProduct", JSON.stringify(item));
  } catch {}
  const targetUrl =
    "gear-details.html?id=" +
    encodeURIComponent(item.id || 0) +
    (item.docId ? "&docId=" + encodeURIComponent(item.docId) : "") +
    "&query=" +
    encodeURIComponent(item.name || "Product");
  window.location.href = targetUrl;
}

/* ---------- NOTICE BOARD (FIRESTORE) ---------- */

async function fetchCloudNotices() {
  if (!firebaseReady || !db) return [];
  try {
    const snap = await db.collection("notices").orderBy("orderIndex", "asc").get();
    if (snap.empty) return [];
    return snap.docs.map((doc, idx) => {
      const data = doc.data() || {};
      return {
        docId: doc.id,
        imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
        text: typeof data.text === "string" ? data.text : "",
        orderIndex: typeof data.orderIndex === "number" ? data.orderIndex : idx,
        createdAtMs: Number(data.createdAtMs || 0)
      };
    });
  } catch (err) {
    console.warn("Failed to load notices:", err);
    return [];
  }
}

async function addCloudNotice({ imageUrl, text }) {
  if (!firebaseReady || !db) throw new Error("Firestore is not initialized.");
  const cleanImage = String(imageUrl || "").trim();
  const cleanText = String(text || "").trim();
  if (!cleanImage && !cleanText) {
    throw new Error("Please upload a notice image or enter notice text.");
  }

  const existing = await fetchCloudNotices();
  const nextOrderIndex =
    existing.length > 0
      ? Math.max(...existing.map((n) => Number(n.orderIndex || 0))) + 1
      : 0;

  const docRef = await db.collection("notices").add({
    imageUrl: cleanImage,
    text: cleanText,
    orderIndex: nextOrderIndex,
    createdAtMs: Date.now()
  });
  return docRef.id;
}

async function updateCloudNoticesOrder(orderedNotices) {
  if (!firebaseReady || !db || !Array.isArray(orderedNotices)) return;
  const batch = db.batch();
  orderedNotices.forEach((notice, index) => {
    if (!notice.docId) return;
    const ref = db.collection("notices").doc(String(notice.docId));
    batch.update(ref, { orderIndex: index });
  });
  await batch.commit();
}

async function deleteCloudNotice(docId) {
  if (!firebaseReady || !db || !docId) return;
  await db.collection("notices").doc(String(docId)).delete();
}

/* ---------- PRODUCTS ---------- */

async function addCloudProduct(productData) {
  if (!firebaseReady || !db) throw new Error("Firestore is not initialized.");
  const images = Array.isArray(productData.images)
    ? productData.images.filter(Boolean).slice(0, 10)
    : [];
  const docRef = await db.collection("products").add({
    name: String(productData.name || "").trim(),
    catalogId: String(productData.catalogId || "").trim(),
    catalogName: String(productData.catalogName || productData.catalog || "").trim(),
    images,
    imageUrl: images[0] || "",
    price: Number(productData.price || 0),
    oldPrice: Number(productData.oldPrice || 0),
    quantity: Math.max(0, Math.floor(Number(productData.quantity ?? 0))),
    desc: String(productData.desc || "").trim(),
    createdAtMs: Date.now(),
    updatedAtMs: Date.now()
  });
  return docRef.id;
}

async function updateCloudProduct(docId, productData) {
  if (!firebaseReady || !db || !docId) throw new Error("Product ID missing.");
  const images = Array.isArray(productData.images)
    ? productData.images.filter(Boolean).slice(0, 10)
    : [];
  await db.collection("products").doc(String(docId)).update({
    name: String(productData.name || "").trim(),
    catalogId: String(productData.catalogId || "").trim(),
    catalogName: String(productData.catalogName || productData.catalog || "").trim(),
    images,
    imageUrl: images[0] || "",
    price: Number(productData.price || 0),
    oldPrice: Number(productData.oldPrice || 0),
    quantity: Math.max(0, Math.floor(Number(productData.quantity ?? 0))),
    desc: String(productData.desc || "").trim(),
    updatedAtMs: Date.now()
  });
}

async function fetchCloudProducts() {
  if (!firebaseReady || !db) return [];
  try {
    const snap = await db.collection("products").orderBy("createdAtMs", "desc").get();
    if (snap.empty) return [];
    const list = snap.docs.map((doc) => {
      const data = doc.data() || {};
      const images = normalizeProductImages(data);
      const createdAtMs = Number(data.createdAtMs || 0);
      const updatedAtMs = Number(data.updatedAtMs || createdAtMs || 0);
      return {
        id: Number(data.numericId || stableNumericIdFromDocId(doc.id)),
        docId: doc.id,
        name: data.name || "Product",
        catalogId: String(data.catalogId || "").trim(),
        catalogName: String(data.catalogName || data.catalog || "").trim(),
        images,
        imageUrl: images[0] || "",
        price: Number(data.price || 0),
        oldPrice: Number(data.oldPrice || 0),
        quantity: Math.max(0, Math.floor(Number(data.quantity ?? 0))),
        desc: data.desc || "",
        createdAtMs,
        updatedAtMs
      };
    });
    window.CLOUD_PRODUCTS = list;
    window.PRODUCTS = list;
    window.ELECTRONICS_PRODUCTS = list;
    window.dispatchEvent(new CustomEvent("an:products-loaded", { detail: { products: list } }));
    return list;
  } catch (err) {
    console.warn("Failed to load Firestore products:", err);
    return [];
  }
}

async function decrementProductQuantities(items) {
  if (!firebaseReady || !db || !Array.isArray(items)) return;
  for (const item of items) {
    if (!item.docId) continue;
    try {
      const ref = db.collection("products").doc(String(item.docId));
      const snap = await ref.get();
      if (snap.exists) {
        const curQty = Math.max(0, Math.floor(Number(snap.data().quantity ?? 0)));
        const bought = Math.max(1, Math.floor(Number(item.qty || 1)));
        await ref.update({
          quantity: Math.max(0, curQty - bought),
          updatedAtMs: Date.now()
        });
      }
    } catch (err) {
      console.warn("Stock update warning:", err);
    }
  }
}

/* ---------- WISHLIST (PER-ACCOUNT) ---------- */

function getWishlistStorageKey(identity = getCurrentUserIdentity()) {
  if (!identity || !identity.key) return "";
  return "anElectronicsWishlist_v2__" + encodeURIComponent(identity.key);
}

function getLocalWishlist() {
  const user = getCurrentUserIdentity();
  if (!user.key) return [];
  const key = getWishlistStorageKey(user);
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((w) => {
      const owner = String(w.customerEmail || w.userEmail || w.userId || "").trim().toLowerCase();
      return !owner || owner === user.key || (user.email && owner === user.email) || (user.uid && owner === user.uid.toLowerCase());
    });
  } catch {
    return [];
  }
}

function saveLocalWishlist(list) {
  const user = getCurrentUserIdentity();
  if (!user.key) return;
  const key = getWishlistStorageKey(user);
  try {
    localStorage.setItem(key, JSON.stringify(Array.isArray(list) ? list : []));
  } catch {}
}

async function addProductToWishlist(product) {
  const user = getCurrentUserIdentity();
  if (!user.key) {
    throw new Error("Please sign in to save items to your wishlist.");
  }
  const cover = (Array.isArray(product.images) && product.images[0]) || product.imageUrl || "";
  const entry = {
    id: product.id || 0,
    docId: product.docId || "",
    name: product.name || "Product",
    price: Number(product.price || 0),
    oldPrice: Number(product.oldPrice || 0),
    quantity: Number(product.quantity ?? 0),
    desc: product.desc || "",
    images: Array.isArray(product.images) ? product.images : cover ? [cover] : [],
    imageUrl: cover,
    userId: user.uid || user.key,
    userEmail: user.email || "",
    customerEmail: user.email || user.key,
    customerName: user.name,
    addedAtMs: Date.now()
  };

  const local = getLocalWishlist().filter(
    (w) => !(w.docId && entry.docId && w.docId === entry.docId) && w.name !== entry.name
  );
  local.unshift(entry);
  saveLocalWishlist(local);

  if (firebaseReady && db) {
    const wishDocId = (user.key + "_" + (entry.docId || entry.id)).replace(/[^a-zA-Z0-9_-]/g, "_");
    await db.collection("wishlists").doc(wishDocId).set(entry, { merge: true });
  }
}

async function removeProductFromWishlist(docIdOrId) {
  const user = getCurrentUserIdentity();
  if (!user.key) return;
  const local = getLocalWishlist().filter(
    (w) => String(w.docId) !== String(docIdOrId) && String(w.id) !== String(docIdOrId)
  );
  saveLocalWishlist(local);

  if (firebaseReady && db) {
    const wishDocId = (user.key + "_" + docIdOrId).replace(/[^a-zA-Z0-9_-]/g, "_");
    try {
      await db.collection("wishlists").doc(wishDocId).delete();
    } catch {}
  }
}

async function fetchUserWishlist() {
  const user = getCurrentUserIdentity();
  if (!user.key) return [];
  if (firebaseReady && db) {
    try {
      const snap = await db.collection("wishlists").where("customerEmail", "==", user.email || user.key).get();
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data());
        saveLocalWishlist(list);
        return list;
      }
    } catch {}
  }
  return getLocalWishlist();
}

/* ---------- ORDERS (PER-ACCOUNT) ---------- */

function getLocalOrders() {
  const user = getCurrentUserIdentity();
  if (!user.key) return [];
  if (typeof window.getUserOrders === "function") {
    return window.getUserOrders(user.key);
  }
  return [];
}

function saveLocalOrders(list) {
  const user = getCurrentUserIdentity();
  if (!user.key) return;
  if (typeof window.saveUserOrders === "function") {
    window.saveUserOrders(list, user.key);
  }
}

async function saveCloudOrder(orderObj) {
  if (!orderObj || !orderObj.orderId) return false;
  const user = getCurrentUserIdentity();
  if (!user.key) return false;

  const ownerEmail = String(orderObj.userEmail || orderObj.customerEmail || user.email || "").trim().toLowerCase();
  const ownerUid = String(orderObj.userId || user.uid || ownerEmail || user.key).trim();

  const normalized = {
    ...orderObj,
    userId: ownerUid,
    userEmail: ownerEmail,
    customerEmail: ownerEmail,
    stage: orderObj.stage || (orderObj.paymentMethod === "Cash on Delivery" ? "to_ship" : "pending"),
    createdAtMs: orderObj.createdAtMs || Date.now(),
    updatedAtMs: Date.now()
  };

  const existing = getLocalOrders().filter((o) => String(o.orderId) !== String(normalized.orderId));
  existing.unshift(normalized);
  saveLocalOrders(existing);

  if (typeof window.pushUserNotification === "function") {
    window.pushUserNotification(
      {
        id: "ord_placed_" + String(normalized.orderId),
        title: "Order Placed (" + normalized.orderId + ")",
        message:
          "Your order of " +
          (typeof formatPrice === "function" ? formatPrice(normalized.totalAmount || 0) : normalized.totalAmount) +
          " is now " +
          (normalized.status || normalized.stage || "pending") +
          ".",
        type: "order",
        orderId: String(normalized.orderId)
      },
      user.key
    );
  }

  if (firebaseReady && db) {
    try {
      await db.collection("orders").doc(String(normalized.orderId)).set(normalized, { merge: true });
      return true;
    } catch (err) {
      console.warn("Order cloud save error:", err);
    }
  }
  return true;
}

async function fetchCustomerOrders() {
  const user = getCurrentUserIdentity();
  if (!user.key) return [];

  const localMine = getLocalOrders();

  if (firebaseReady && db) {
    try {
      const snap = await db.collection("orders").orderBy("createdAtMs", "desc").get();
      if (!snap.empty) {
        const all = snap.docs.map((d) => d.data());
        const remoteMine = all.filter((o) =>
          typeof window.orderBelongsToUser === "function"
            ? window.orderBelongsToUser(o, user)
            : String(o.customerEmail || o.userEmail || "").trim().toLowerCase() === user.email
        );

        const merged = new Map();
        localMine.forEach((o) => merged.set(String(o.orderId), o));
        remoteMine.forEach((o) => merged.set(String(o.orderId), o));

        const finalList = Array.from(merged.values()).sort(
          (a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)
        );
        saveLocalOrders(finalList);
        return finalList;
      }
    } catch {}
  }

  return localMine;
}

/* ---------- REVIEWS ---------- */

async function submitProductReview({ orderId, productDocId, productId, productName, rating, comment }) {
  const user = getCurrentUserIdentity();
  if (!user.key) throw new Error("Please sign in to submit a review.");
  const cleanComment = String(comment || "").trim();
  if (!cleanComment) throw new Error("Please write a comment.");

  const reviewObj = {
    orderId: String(orderId || ""),
    productDocId: String(productDocId || ""),
    productId: Number(productId || 0),
    productName: String(productName || "Product"),
    userId: user.uid || user.key,
    customerEmail: user.email || user.key,
    customerName: user.name,
    rating: Math.min(5, Math.max(1, Number(rating || 5))),
    comment: cleanComment,
    createdAtMs: Date.now()
  };

  if (firebaseReady && db) {
    await db.collection("reviews").add(reviewObj);
  }
  return reviewObj;
}

async function fetchProductReviews(product) {
  if (!firebaseReady || !db || !product) return [];
  try {
    const snap = await db.collection("reviews").orderBy("createdAtMs", "desc").get();
    if (snap.empty) return [];
    return snap.docs
      .map((d) => d.data())
      .filter(
        (r) =>
          (product.docId && r.productDocId === product.docId) ||
          (Number(product.id) && Number(r.productId) === Number(product.id)) ||
          (product.name && r.productName === product.name)
      );
  } catch {
    return [];
  }
}

/* ---------- RETURN / CANCELLATION ---------- */

async function submitReturnCancelRequest({ requestType, orderNumber, reason }) {
  const user = getCurrentUserIdentity();
  if (!user.key) throw new Error("Please sign in to submit a request.");
  const cleanOrderNo = String(orderNumber || "").trim().toUpperCase();
  if (!cleanOrderNo) throw new Error("Please enter the Order Number.");

  const mineOrders = await fetchCustomerOrders();
  const matchedOrder =
    mineOrders.find((o) => String(o.orderId || "").toUpperCase() === cleanOrderNo) || null;

  const reqPayload = {
    requestType: requestType === "Cancellation" ? "Cancellation" : "Return/Refund",
    orderId: cleanOrderNo,
    reason: String(reason || "").trim(),
    userId: user.uid || user.key,
    customerEmail: (matchedOrder && (matchedOrder.userEmail || matchedOrder.customerEmail)) || user.email || user.key,
    customerName: (matchedOrder && matchedOrder.recipientName) || user.name,
    customerPhone: (matchedOrder && matchedOrder.recipientPhone) || "",
    deliveryPlace: (matchedOrder && matchedOrder.deliveryPlace) || "",
    paymentMethod: (matchedOrder && matchedOrder.paymentMethod) || "Unknown",
    walletAccount: (matchedOrder && matchedOrder.walletAccount) || "",
    trxId: (matchedOrder && matchedOrder.trxId) || "",
    totalAmount: (matchedOrder && matchedOrder.totalAmount) || 0,
    items: (matchedOrder && matchedOrder.items) || [],
    status: "Requested",
    createdAtMs: Date.now()
  };

  if (firebaseReady && db) {
    await db.collection("returnRequests").add(reqPayload);
  }
  return reqPayload;
}

/* ---------- CHATS ---------- */

async function sendCloudChatMessage({ customerEmail, customerName, sender, message }) {
  const cleanEmail = String(customerEmail || "").trim().toLowerCase();
  const cleanMessage = String(message || "").trim();
  if (!firebaseReady || !db || !cleanEmail || !cleanMessage) return false;

  await db.collection("chats").add({
    customerEmail: cleanEmail,
    customerName: String(customerName || cleanEmail).trim(),
    sender: sender === "admin" ? "admin" : "customer",
    message: cleanMessage,
    createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    createdAtMs: Date.now()
  });
  return true;
        }
    
