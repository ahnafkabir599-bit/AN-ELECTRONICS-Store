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
    setTimeout(() => toast.remove(), 260);
  }, 1900);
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
  updateCartBadge(false);
  initSearchForms();
});
