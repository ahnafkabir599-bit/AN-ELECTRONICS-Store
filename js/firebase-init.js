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
    const auth = JSON.parse(localStorage.getItem("anElectronicsAuth") || "null");
    if (auth && auth.email) {
      return {
        email: String(auth.email).trim().toLowerCase(),
        name: String(auth.name || auth.email).trim()
      };
    }
  } catch {}
  return { email: "guest@anelectronics.local", name: "Guest Customer" };
}

function openProductDetailsPage(item) {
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
    images,
    imageUrl: images[0] || "",
    price: Number(productData.price || 0),
    oldPrice: Number(productData.oldPrice || 0),
    quantity: Math.max(0, Math.floor(Number(productData.quantity ?? 0))),
    desc: String(productData.desc || "").trim(),
    createdAtMs: Date.now()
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
    return snap.docs.map((doc) => {
      const data = doc.data() || {};
      const images = normalizeProductImages(data);
      return {
        id: Number(data.numericId || stableNumericIdFromDocId(doc.id)),
        docId: doc.id,
        name: data.name || "Product",
        images,
        imageUrl: images[0] || "",
        price: Number(data.price || 0),
        oldPrice: Number(data.oldPrice || 0),
        quantity: Math.max(0, Math.floor(Number(data.quantity ?? 0))),
        desc: data.desc || ""
      };
    });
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
        await ref.update({ quantity: Math.max(0, curQty - bought) });
      }
    } catch (err) {
      console.warn("Stock update warning:", err);
    }
  }
}

/* ---------- WISHLIST ---------- */

function getLocalWishlist() {
  try {
    const list = JSON.parse(localStorage.getItem("anElectronicsWishlist") || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveLocalWishlist(list) {
  try {
    localStorage.setItem("anElectronicsWishlist", JSON.stringify(list));
  } catch {}
}

async function addProductToWishlist(product) {
  const user = getCurrentUserIdentity();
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
    customerEmail: user.email,
    customerName: user.name,
    addedAtMs: Date.now()
  };

  const local = getLocalWishlist().filter(
    (w) => !(w.docId && entry.docId && w.docId === entry.docId) && w.name !== entry.name
  );
  local.unshift(entry);
  saveLocalWishlist(local);

  if (firebaseReady && db) {
    const wishDocId = (user.email + "_" + (entry.docId || entry.id)).replace(/[^a-zA-Z0-9_-]/g, "_");
    await db.collection("wishlists").doc(wishDocId).set(entry, { merge: true });
  }
}

async function removeProductFromWishlist(docIdOrId) {
  const user = getCurrentUserIdentity();
  const local = getLocalWishlist().filter(
    (w) => String(w.docId) !== String(docIdOrId) && String(w.id) !== String(docIdOrId)
  );
  saveLocalWishlist(local);

  if (firebaseReady && db) {
    const wishDocId = (user.email + "_" + docIdOrId).replace(/[^a-zA-Z0-9_-]/g, "_");
    try {
      await db.collection("wishlists").doc(wishDocId).delete();
    } catch {}
  }
}

async function fetchUserWishlist() {
  const user = getCurrentUserIdentity();
  if (firebaseReady && db) {
    try {
      const snap = await db.collection("wishlists").where("customerEmail", "==", user.email).get();
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data());
        saveLocalWishlist(list);
        return list;
      }
    } catch {}
  }
  return getLocalWishlist();
}

/* ---------- ORDERS ---------- */

function getLocalOrders() {
  try {
    const list = JSON.parse(localStorage.getItem("anElectronicsOrders") || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveLocalOrders(list) {
  try {
    localStorage.setItem("anElectronicsOrders", JSON.stringify(list));
  } catch {}
}

async function saveCloudOrder(orderObj) {
  if (!orderObj || !orderObj.orderId) return false;
  const user = getCurrentUserIdentity();
  const normalized = {
    ...orderObj,
    customerEmail: String(orderObj.customerEmail || user.email).toLowerCase(),
    stage: orderObj.stage || (orderObj.paymentMethod === "Cash on Delivery" ? "to_ship" : "pending"),
    createdAtMs: orderObj.createdAtMs || Date.now(),
    updatedAtMs: Date.now()
  };

  const local = getLocalOrders().filter((o) => o.orderId !== normalized.orderId);
  local.unshift(normalized);
  saveLocalOrders(local);

  if (firebaseReady && db) {
    try {
      await db.collection("orders").doc(String(normalized.orderId)).set(normalized, { merge: true });
      return true;
    } catch (err) {
      console.warn("Order cloud save error:", err);
    }
  }
  return false;
}

async function fetchCustomerOrders() {
  const user = getCurrentUserIdentity();
  if (firebaseReady && db) {
    try {
      const snap = await db.collection("orders").orderBy("createdAtMs", "desc").get();
      if (!snap.empty) {
        const all = snap.docs.map((d) => d.data());
        const mine =
          user.email === "guest@anelectronics.local"
            ? all
            : all.filter((o) => String(o.customerEmail || "").toLowerCase() === user.email);
        if (mine.length > 0) {
          saveLocalOrders(mine);
          return mine;
        }
      }
    } catch {}
  }
  return getLocalOrders();
}

/* ---------- REVIEWS ---------- */

async function submitProductReview({ orderId, productDocId, productId, productName, rating, comment }) {
  const user = getCurrentUserIdentity();
  const cleanComment = String(comment || "").trim();
  if (!cleanComment) throw new Error("Please write a comment.");

  const reviewObj = {
    orderId: String(orderId || ""),
    productDocId: String(productDocId || ""),
    productId: Number(productId || 0),
    productName: String(productName || "Product"),
    customerEmail: user.email,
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
  const cleanOrderNo = String(orderNumber || "").trim().toUpperCase();
  if (!cleanOrderNo) throw new Error("Please enter the Order Number.");

  let matchedOrder = null;
  if (firebaseReady && db) {
    const orderSnap = await db.collection("orders").doc(cleanOrderNo).get();
    if (orderSnap.exists) {
      matchedOrder = orderSnap.data();
    }
  }
  if (!matchedOrder) {
    matchedOrder = getLocalOrders().find((o) => String(o.orderId).toUpperCase() === cleanOrderNo) || null;
  }

  const reqPayload = {
    requestType: requestType === "Cancellation" ? "Cancellation" : "Return/Refund",
    orderId: cleanOrderNo,
    reason: String(reason || "").trim(),
    customerEmail: (matchedOrder && matchedOrder.customerEmail) || user.email,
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
  
