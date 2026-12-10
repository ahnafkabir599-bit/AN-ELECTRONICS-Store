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

async function addCloudProduct(productData) {
  if (!firebaseReady || !db) {
    throw new Error("Firestore is not initialized.");
  }
  const docRef = await db.collection("products").add({
    name: String(productData.name || "").trim(),
    category: String(productData.category || "accessories").trim(),
    categoryLabel: String(productData.categoryLabel || "Tech Accessories").trim(),
    icon: String(productData.icon || "🔌").trim(),
    imageUrl: String(productData.imageUrl || "").trim(),
    price: Number(productData.price || 0),
    oldPrice: Number(productData.oldPrice || productData.price || 0),
    discount: String(productData.discount || "").trim(),
    rating: String(productData.rating || "4.8 ★").trim(),
    sold: String(productData.sold || "New").trim(),
    flashSale: Boolean(productData.flashSale),
    desc: String(productData.desc || "").trim(),
    createdAtMs: Date.now()
  });
  return docRef.id;
}

async function fetchCloudProducts() {
  if (!firebaseReady || !db) return null;
  try {
    const snap = await db.collection("products").orderBy("createdAtMs", "desc").get();
    if (snap.empty) return [];
    return snap.docs.map((doc) => {
      const data = doc.data() || {};
      return {
        id: Number(data.numericId || stableNumericIdFromDocId(doc.id)),
        docId: doc.id,
        name: data.name || "Product",
        category: data.category || "accessories",
        categoryLabel: data.categoryLabel || "Tech Accessories",
        icon: data.icon || "🔌",
        imageUrl: data.imageUrl || "",
        price: Number(data.price || 0),
        oldPrice: Number(data.oldPrice || data.price || 0),
        discount: data.discount || "",
        rating: data.rating || "4.8 ★",
        sold: data.sold || "New",
        flashSale: Boolean(data.flashSale),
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
