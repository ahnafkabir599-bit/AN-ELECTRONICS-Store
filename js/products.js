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
    toast.classList.add("toast-hide");
    setTimeout(() => toast.remove(), 240);
  }, 1900);
}

function getActiveSession() {
  try {
    return JSON.parse(localStorage.getItem("anStoreSession") || "null");
  } catch {
    return null;
  }
}

function replacePage(url) {
  window.location.replace(url);
}

function signOutToLogin() {
  localStorage.removeItem("anStoreSession");
  sessionStorage.removeItem("anPendingAuth");
  sessionStorage.removeItem("anPendingVerification");
  window.location.replace("login.html");
}

function enforceSessionGuard(protectedPage = false) {
  const session = getActiveSession();
  const hasSession = Boolean(session && session.email);
  if (protectedPage && !hasSession) {
    window.location.replace("login.html");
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
  const session = getActiveSession();
  const isLoggedIn = Boolean(session && session.email);

  mainHeader.innerHTML = "";

  // Left: Three-Line Hamburger Menu Button (Profile, Orders, Refer and Earn - No Emojis)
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
    { label: "Profile", href: isLoggedIn ? "profile.html" : "login.html" },
    { label: "Orders", href: isLoggedIn ? "orders.html" : "login.html" },
    { label: "Refer and Earn", href: isLoggedIn ? "refer.html" : "login.html" }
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

  // Center: AN ELECTRONICS Logo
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

  // Right Spacer (Cart removed from upper right corner)
  const rightSpacer = document.createElement("div");
  rightSpacer.className = "header-right-spacer";

  mainHeader.appendChild(leftSlot);
  mainHeader.appendChild(brandLink);
  mainHeader.appendChild(rightSpacer);

  if (searchForm) {
    mainHeader.appendChild(searchForm);
  }
}

function injectBottomDock() {
  const file = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const authPages = ["login.html", "register.html", "verify-gmail.html", "account-verified.html", "signed-in.html"];
  if (authPages.includes(file)) return;
  if (document.querySelector(".bottom-dock-bar")) return;

  const dock = document.createElement("nav");
  dock.className = "bottom-dock-bar";
  dock.setAttribute("aria-label", "Bottom Navigation");

  const homeActive = file === "" || file === "index.html" ? " active" : "";
  const cartActive = file === "cart.html" ? " active" : "";

  dock.innerHTML =
    '<a href="index.html" class="dock-item' + homeActive + '" aria-label="Home">' +
      '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>' +
    "</a>" +
    '<button type="button" class="dock-item" id="dockChatsBtn" aria-label="Chats">' +
      '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>' +
    "</button>" +
    '<button type="button" class="dock-item" id="dockNotifBtn" aria-label="Notifications">' +
      '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
    "</button>" +
    '<a href="cart.html" class="dock-item' + cartActive + '" aria-label="Cart">' +
      '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h2.7l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.4-1.1L21 7.5H6"/></svg>' +
      '<span class="dock-badge" id="cartCount">0</span>' +
    "</a>";

  const backdrop = document.createElement("div");
  backdrop.className = "dock-sheet-backdrop";
  backdrop.innerHTML = '<div class="dock-sheet" id="dockSheetContent"></div>';

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) {
      backdrop.classList.remove("open");
    }
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(dock);

  const sheetContent = document.getElementById("dockSheetContent");

  document.getElementById("dockChatsBtn").addEventListener("click", () => {
    sheetContent.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
        '<strong style="font-size:14px;">Support Chat</strong>' +
        '<span class="flash-badge">Online</span>' +
      "</div>" +
      '<p class="meta-row" style="font-size:12.5px; margin-bottom:10px;">Need help choosing chargers, earbuds, or tracking an order?</p>' +
      '<div style="display:flex; gap:8px;">' +
        '<input type="text" id="quickChatInput" placeholder="Write a message..." style="flex:1; padding:8px 11px; border-radius:10px; border:1px solid var(--border); background:var(--surface-elevated); color:var(--text); font-size:12.5px; outline:none;" />' +
        '<button type="button" id="quickChatSend" class="btn-primary" style="padding:8px 14px; font-size:12px;">Send</button>' +
      "</div>";
    backdrop.classList.add("open");

    document.getElementById("quickChatSend").addEventListener("click", () => {
      const inp = document.getElementById("quickChatInput");
      if (!inp.value.trim()) return;
      inp.value = "";
      backdrop.classList.remove("open");
      showToast("Message sent to AN ELECTRONICS support");
    });
  });

  document.getElementById("dockNotifBtn").addEventListener("click", () => {
    sheetContent.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
        '<strong style="font-size:14px;">Notifications</strong>' +
        '<span class="meta-row">Latest</span>' +
      "</div>" +
      '<div style="padding:9px 11px; border-radius:10px; background:var(--surface-elevated); border:1px solid var(--border); margin-bottom:8px; font-size:12px;">' +
        '<strong style="color:var(--accent);">Flash Tech Drop</strong><div class="meta-row" style="margin-top:2px;">Up to 31% off ANC Earbuds & GaN Chargers today.</div>' +
      "</div>" +
      '<div style="padding:9px 11px; border-radius:10px; background:var(--surface-elevated); border:1px solid var(--border); font-size:12px;">' +
        '<strong>Fast Dispatch Active</strong><div class="meta-row" style="margin-top:2px;">Orders placed before 5 PM ship same day.</div>' +
      "</div>";
    backdrop.classList.add("open");
  });
}

function initSearchForms() {
  const forms = document.querySelectorAll("[data-search-form]");
  forms.forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = form.querySelector("input[name='q']");
      const query = input ? input.value.trim() : "";
      const target = query ? "shop.html?q=" + encodeURIComponent(query) : "shop.html";
      window.location.href = target;
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  injectAmbientSparks();
  upgradeHeaderBranding();
  injectBottomDock();
  updateCartBadge(false);
  initSearchForms();
});
    
