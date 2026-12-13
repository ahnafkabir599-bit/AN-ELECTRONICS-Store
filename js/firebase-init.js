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
    if (
      session &&
      session.loggedIn === true &&
      (session.username || session.uid || session.userId || session.email)
    ) {
      const username = String(session.username || session.uid || session.userId || "")
        .trim()
        .toLowerCase();
      const email = String(session.email || "").trim().toLowerCase();
      const uid = username || email;
      const name = String(session.name || username || email).trim();
      const key = username || email;
      return { uid, username: username || key, email, name, key };
    }
  } catch {}
  return { uid: "", username: "", email: "", name: "", key: "" };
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

/* ---------- ACCOUNTS (FIRESTORE SYNC FOR ADMIN & MULTI-DEVICE) ---------- */

async function syncCloudAccount(accountData) {
  if (!firebaseReady || !db || !accountData || !accountData.username) return;
  const username = String(accountData.username).trim().toLowerCase();
  try {
    await db
      .collection("customers")
      .doc(username)
      .set(
        {
          username,
          uid: username,
          name: String(accountData.name || "").trim(),
          email: String(accountData.email || "").trim().toLowerCase(),
          phone: String(accountData.phone || "").trim(),
          city: String(accountData.city || "").trim(),
          area: String(accountData.area || "").trim(),
          fullAddress: String(accountData.fullAddress || "").trim(),
          address: String(accountData.address || "").trim(),
          password: String(accountData.password || ""),
          updatedAtMs: Date.now()
        },
        { merge: true }
      );
  } catch (err) {
    console.warn("Cloud account sync warning:", err);
  }
}

async function fetchCloudCustomers() {
  if (!firebaseReady || !db) return [];
  try {
    const snap = await db.collection("customers").get();
    return snap.docs.map((d) => ({ username: d.id, ...(d.data() || {}) }));
  } catch {
    return [];
  }
}

async function deleteCloudCustomer(username) {
  const clean = String(username || "").trim().toLowerCase();
  if (!clean) return;
  if (firebaseReady && db) {
    try {
      await db.collection("customers").doc(clean).delete();
    } catch {}
  }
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

/* ---------- WISHLIST (PER-ACCOUNT BY USERNAME) ---------- */

function getWishlistStorageKey(identity = getCurrentUserIdentity()) {
  if (!identity || !identity.key) return "";
  return "anElectronicsWishlist_v3__" + encodeURIComponent(identity.key);
}

function getLocalWishlist() {
  const user = getCurrentUserIdentity();
  if (!user.key) return [];
  const key = getWishlistStorageKey(user);
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((w) => {
      const owner = String(w.username || w.customerUsername || w.userId || w.customerEmail || "")
        .trim()
        .toLowerCase();
      return !owner || owner === user.key || (user.username && owner === user.username);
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
    username: user.username,
    customerUsername: user.username,
    userId: user.username,
    userEmail: user.email || "",
    customerEmail: user.email || "",
    customerName: user.name,
    addedAtMs: Date.now()
  };

  const local = getLocalWishlist().filter(
    (w) => !(w.docId && entry.docId && w.docId === entry.docId) && w.name !== entry.name
  );
  local.unshift(entry);
  saveLocalWishlist(local);

  if (firebaseReady && db) {
    const wishDocId = (user.username + "_" + (entry.docId || entry.id)).replace(/[^a-zA-Z0-9_-]/g, "_");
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
    const wishDocId = (user.username + "_" + docIdOrId).replace(/[^a-zA-Z0-9_-]/g, "_");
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
      const snap = await db.collection("wishlists").where("username", "==", user.username).get();
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data());
        saveLocalWishlist(list);
        return list;
      }
    } catch {}
  }
  return getLocalWishlist();
}

/* ---------- ORDERS (PER-ACCOUNT BY USERNAME) ---------- */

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

  const ownerUsername = String(
    orderObj.username || orderObj.customerUsername || user.username || user.key
  )
    .trim()
    .toLowerCase();
  const ownerEmail = String(orderObj.userEmail || orderObj.customerEmail || user.email || "")
    .trim()
    .toLowerCase();

  const normalized = {
    ...orderObj,
    username: ownerUsername,
    customerUsername: ownerUsername,
    userId: ownerUsername,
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
      ownerUsername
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
            : String(o.username || o.customerUsername || "").trim().toLowerCase() === user.username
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

async function cancelAndDeleteOrderCompletely(orderId, customerUsername = "") {
  const cleanOrderId = String(orderId || "").trim();
  if (!cleanOrderId) return false;
  const cleanUser = String(customerUsername || "").trim().toLowerCase();

  if (firebaseReady && db) {
    try {
      await db.collection("orders").doc(cleanOrderId).delete();
    } catch {}
  }

  if (cleanUser && typeof window.removeUserOrderLocal === "function") {
    window.removeUserOrderLocal(cleanOrderId, cleanUser);
  }
  const current = getCurrentUserIdentity();
  if (current.key && typeof window.removeUserOrderLocal === "function") {
    window.removeUserOrderLocal(cleanOrderId, current.key);
  }
  return true;
}

async function notifyCustomerPaymentConfirmed(orderObj) {
  if (!orderObj) return;
  const targetUser = String(
    orderObj.username || orderObj.customerUsername || orderObj.userId || orderObj.customerEmail || ""
  )
    .trim()
    .toLowerCase();
  if (!targetUser) return;

  const orderId = String(orderObj.orderId || "").trim();
  const payload = {
    id: "pay_ok_" + orderId + "_" + Date.now(),
    recipientUsername: targetUser,
    recipientId: targetUser,
    username: targetUser,
    title: "Payment Complete & Order Confirmed",
    message:
      "Your payment for Order " +
      (orderId || "") +
      " is complete and your order has been confirmed.",
    type: "payment_confirmed",
    orderId,
    read: false,
    createdAt: new Date().toLocaleString(),
    createdAtMs: Date.now()
  };

  if (typeof window.pushUserNotification === "function") {
    window.pushUserNotification(payload, targetUser);
  }

  if (firebaseReady && db) {
    try {
      await db.collection("notifications").add(payload);
    } catch {}
  }
}

/* ---------- REVIEWS (IMMUTABLE, PER-PRODUCT, USERNAME-TAGGED) ---------- */

function compressReviewImageFile(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.onerror = () => resolve("");
      img.src = String(reader.result || "");
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

async function submitProductReview({
  orderId,
  productDocId,
  productId,
  productName,
  rating,
  comment,
  imageDataUrl
}) {
  const user = getCurrentUserIdentity();
  if (!user.key) throw new Error("Please sign in to submit a review.");
  const cleanComment = String(comment || "").trim();
  if (!cleanComment) throw new Error("Please write a review comment.");

  const safeImage = String(imageDataUrl || "").trim();
  const reviewObj = {
    orderId: String(orderId || ""),
    productDocId: String(productDocId || ""),
    productId: Number(productId || 0),
    productName: String(productName || "Product"),
    username: user.username,
    userId: user.username,
    customerEmail: user.email || "",
    customerName: user.name || user.username,
    rating: Math.min(5, Math.max(1, Number(rating || 5))),
    comment: cleanComment,
    imageUrl: safeImage.length <= 180000 ? safeImage : "",
    immutable: true,
    createdAtMs: Date.now()
  };

  if (firebaseReady && db) {
    const ref = await db.collection("reviews").add(reviewObj);
    reviewObj.docId = ref.id;
  }
  return reviewObj;
}

async function fetchProductReviews(product) {
  if (!firebaseReady || !db || !product) return [];
  try {
    const snap = await db.collection("reviews").orderBy("createdAtMs", "desc").get();
    if (snap.empty) return [];
    return snap.docs
      .map((d) => ({ docId: d.id, ...(d.data() || {}) }))
      .filter(
        (r) =>
          (product.docId && r.productDocId === product.docId) ||
          (Number(product.id) && Number(r.productId) === Number(product.id)) ||
          (product.name &&
            String(r.productName || "").trim().toLowerCase() ===
              String(product.name || "").trim().toLowerCase())
      );
  } catch {
    return [];
  }
}

async function deleteProductReviewById(reviewDocId) {
  if (!firebaseReady || !db || !reviewDocId) return false;
  await db.collection("reviews").doc(String(reviewDocId)).delete();
  return true;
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
    username: user.username,
    userId: user.username,
    customerEmail: (matchedOrder && (matchedOrder.userEmail || matchedOrder.customerEmail)) || user.email || "",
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

/* ---------- CHATS (KEYED BY USERNAME) ---------- */

async function sendCloudChatMessage({ customerUsername, customerEmail, customerName, sender, message }) {
  const cleanUsername = String(customerUsername || customerEmail || "").trim().toLowerCase();
  const cleanMessage = String(message || "").trim();
  if (!firebaseReady || !db || !cleanUsername || !cleanMessage) return false;

  await db.collection("chats").add({
    customerUsername: cleanUsername,
    customerEmail: String(customerEmail || "").trim().toLowerCase(),
    customerName: String(customerName || cleanUsername).trim(),
    sender: sender === "admin" ? "admin" : "customer",
    message: cleanMessage,
    createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    createdAtMs: Date.now()
  });
  return true;
}

async function deleteCloudChatHistoryForUsername(username) {
  const clean = String(username || "").trim().toLowerCase();
  if (!firebaseReady || !db || !clean) return false;
  try {
    const snap = await db.collection("chats").get();
    const batch = db.batch();
    let count = 0;
    snap.docs.forEach((doc) => {
      const d = doc.data() || {};
      const u = String(d.customerUsername || d.customerEmail || "").trim().toLowerCase();
      if (u === clean) {
        batch.delete(doc.ref);
        count += 1;
      }
    });
    if (count > 0) await batch.commit();
    return true;
  } catch {
    return false;
  }
}
