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

function formatPrice(amount) {
  return "৳" + Number(amount).toLocaleString();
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
  const total = getCart().reduce((sum, item) => sum + item.qty, 0);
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
  }, 1700);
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
  return Boolean(session && (session.email || session.loggedIn === true || session.registered === true));
}

function getProfileDeliveryInfo() {
  const fallback = {
    name: "Customer",
    phone: "+880 1700-000000",
    address: "Rupganj, Narayanganj, Dhaka Division, Bangladesh"
  };

  function readJson(key) {
    try {
      const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function extractAddress(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj.trim();
    if (typeof obj !== "object") return "";

    const direct =
      obj.address ||
      obj.deliveryAddress ||
      obj.profileAddress ||
      obj.userAddress ||
      obj.location ||
      obj.streetAddress ||
      "";
    if (typeof direct === "string" && direct.trim()) return direct.trim();

    const parts = [
      obj.house,
      obj.road,
      obj.street,
      obj.area,
      obj.thana,
      obj.upazila,
      obj.city,
      obj.district,
      obj.division,
      obj.country
    ]
      .filter((v) => typeof v === "string" && v.trim())
      .map((v) => v.trim());

    return parts.join(", ");
  }

  const candidateKeys = [
    "anStoreProfile",
    "anProfile",
    "anUserProfile",
    "anStoreSession",
    "anUserSession",
    "anCurrentUser",
    "anUser",
    "profileData"
  ];

  const candidateObjects = candidateKeys.map(readJson).filter(Boolean);

  let users = [];
  const rawUsers = readJson("anRegisteredUsers") || readJson("anUsers");
  if (Array.isArray(rawUsers)) users = rawUsers;

  const sessionObj = readJson("anStoreSession") || readJson("anUserSession") || readJson("anCurrentUser");
  const activeEmail = sessionObj && sessionObj.email ? String(sessionObj.email).toLowerCase() : "";
  const matchedUser = activeEmail
    ? users.find((u) => u && u.email && String(u.email).toLowerCase() === activeEmail)
    : null;

  if (matchedUser) candidateObjects.unshift(matchedUser);

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (/profile|address|user/i.test(k) && !candidateKeys.includes(k)) {
        const val = localStorage.getItem(k);
        if (val) {
          try {
            candidateObjects.push(JSON.parse(val));
          } catch {
            if (/address/i.test(k) && val.trim()) {
              candidateObjects.push({ address: val.trim() });
            }
          }
        }
      }
    }
  } catch {}

  let resolvedAddress = "";
  for (const obj of candidateObjects) {
    const found = extractAddress(obj);
    if (found) {
      resolvedAddress = found;
      break;
    }
  }

  let resolvedName = "";
  let resolvedPhone = "";
  for (const obj of candidateObjects) {
    if (typeof obj === "object" && obj) {
      if (!resolvedName && (obj.name || obj.fullName || obj.username)) {
        resolvedName = String(obj.name || obj.fullName || obj.username).trim();
      }
      if (!resolvedPhone && (obj.phone || obj.mobile || obj.phoneNumber)) {
        resolvedPhone = String(obj.phone || obj.mobile || obj.phoneNumber).trim();
      }
    }
  }

  return {
    name: resolvedName || fallback.name,
    phone: resolvedPhone || fallback.phone,
    address: resolvedAddress || fallback.address
  };
}

function replacePage(url) {
  window.location.replace(url);
}

function signOutToLogin() {
  localStorage.removeItem("anStoreSession");
  sessionStorage.removeItem("anPendingAuth");
  sessionStorage.removeItem("anPendingVerification");
  window.location.replace("signin-account.html");
}

function enforceSessionGuard(protectedPage = false) {
  const hasSession = isUserAuthenticated();
  if (protectedPage && !hasSession) {
    window.location.replace("signup-account.html");
    return false;
  }
  return hasSession;
}

window.addEventListener("pageshow", () => {
  const file = (window.location.pathname.split("/").pop() || "").toLowerCase();
  if (file === "profile.html" || file === "edit-profile.html") {
    enforceSessionGuard(true);
  }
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
  const loggedIn = isUserAuthenticated();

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

  const items = [
    { label: "Profile", href: loggedIn ? "profile.html" : "signup-account.html" },
    { label: "Orders", href: loggedIn ? "orders.html" : "signup-account.html" },
    { label: "Sign In", href: "signin-account.html" }
  ];

  items.forEach((it) => {
    const link = document.createElement("a");
    link.href = it.href;
    link.className = "home-nav-item";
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

  const brandLink = document.createElement("a");
  brandLink.href = "index.html";
  brandLink.className = "brand-center";

  const spark = document.createElement("span");
  spark.className = "brand-spark";
  spark.textContent = "✦";

  const wordmark = document.createElement("span");
  wordmark.className = "brand-wordmark";
  wordmark.textContent = "AN ELECTRONICS";

  brandLink.appendChild(spark);
  brandLink.appendChild(wordmark);

  const rightSpacer = document.createElement("div");
  rightSpacer.className = "header-right-spacer";

  mainHeader.appendChild(leftSlot);
  mainHeader.appendChild(brandLink);
  mainHeader.appendChild(rightSpacer);

  if (searchForm) {
    mainHeader.appendChild(searchForm);
  }
}

function injectScreenPinnedDock() {
  const file = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const excluded = [
    "profile.html",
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
        "</a>" +
        '<a href="cart.html" class="dock-item' + cartActive + '" aria-label="Cart">' +
          '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1L21 7.5H6"/></svg>' +
          '<span class="dock-badge" id="cartCount">0</span>' +
        "</a>" +
      "</nav>" +
    "</div>";

  document.body.appendChild(dock);
}

function initSearchForms() {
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

  let orders = [];
  try {
    orders = JSON.parse(localStorage.getItem("anElectronicsOrders") || "[]");
  } catch {
    orders = [];
  }

  if (!Array.isArray(orders) || orders.length === 0) {
    box.innerHTML = '<div class="meta-row" style="font-size:12.5px;">No recent orders yet.</div>';
    return;
  }

  const latest = orders[0];
  box.innerHTML =
    '<div style="padding:14px; border-radius:13px; background:var(--surface-elevated); border:1px solid rgba(56,189,248,0.28);">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">' +
        '<strong style="font-size:13.5px; color:var(--text);">Recent Order: ' + latest.orderId + "</strong>" +
        '<span class="flash-badge">' + (latest.deliveryStatus || latest.status || "Confirmed") + "</span>" +
      "</div>" +
      '<div class="meta-row" style="font-size:12px;">Delivery Place: ' + latest.deliveryPlace + "</div>" +
      '<div class="meta-row" style="font-size:12px; margin-top:2px;">Payment: ' + latest.paymentMethod + " • " + (latest.createdAt || "") + "</div>" +
    "</div>";
}

document.addEventListener("DOMContentLoaded", () => {
  injectAmbientSparks();
  upgradeHeaderBranding();
  injectScreenPinnedDock();
  updateCartBadge(false);
  initSearchForms();
  renderRecentOrderBox("recentOrderBox");
});
                          
