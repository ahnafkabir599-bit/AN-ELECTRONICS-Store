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

async function addCloudProduct(productData) {
  if (!firebaseReady || !db) {
    throw new Error("Firestore is not initialized.");
  }
  const images = Array.isArray(productData.images)
    ? productData.images.filter(Boolean).slice(0, 10)
    : [];
  const priceNum = Number(productData.price || 0);
  const oldPriceNum = Number(productData.oldPrice || 0);

  const docRef = await db.collection("products").add({
    name: String(productData.name || "").trim(),
    images,
    imageUrl: images[0] || "",
    price: priceNum,
    oldPrice: oldPriceNum,
    desc: String(productData.desc || "").trim(),
    createdAtMs: Date.now()
  });
  return docRef.id;
}

async function updateCloudProduct(docId, productData) {
  if (!firebaseReady || !db || !docId) {
    throw new Error("Firestore or product ID is missing.");
  }
  const images = Array.isArray(productData.images)
    ? productData.images.filter(Boolean).slice(0, 10)
    : [];
  const priceNum = Number(productData.price || 0);
  const oldPriceNum = Number(productData.oldPrice || 0);

  await db.collection("products").doc(String(docId)).update({
    name: String(productData.name || "").trim(),
    images,
    imageUrl: images[0] || "",
    price: priceNum,
    oldPrice: oldPriceNum,
    desc: String(productData.desc || "").trim(),
    updatedAtMs: Date.now()
  });
}

async function fetchCloudProducts() {
  if (!firebaseReady || !db) return null;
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
        desc: data.desc || ""
      };
    });
  } catch (err) {
    console.warn("Failed to load Firestore products:", err);
    return null;
  }
}

async function saveCloudOrder(orderObj) {
  if (!firebaseReady || !db || !orderObj || !orderObj.orderId) return false;
  try {
    await db.collection("orders").doc(String(orderObj.orderId)).set(
      {
        ...orderObj,
        createdAtMs: orderObj.createdAtMs || Date.now(),
        updatedAtMs: Date.now()
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn("Failed to save order to Firestore:", err);
    return false;
  }
}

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
