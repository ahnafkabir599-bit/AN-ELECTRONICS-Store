(function () {
  const isAdminPage = /(?:^|\/)admin\.html(?:$|\?)/i.test(window.location.pathname);

  const AI_CHAT_ENDPOINT = "";

  const ACTIVE_ORDER_KEY = "anActiveOrderSession";
  const COMPLETED_ORDER_KEY = "anCompletedOrderSession";
  const APP_SUBPAGE_DEPTH_KEY = "anAppSubpageDepth";
  const HOME_EXIT_GUARD_KEY = "anHomeExitGuardActive";

  let homeBackPressCount = 0;
  let homeBackResetTimer = null;

  function getPageFileName() {
    const raw = (window.location.pathname || "").split("/").pop() || "index.html";
    return raw.split("?")[0].split("#")[0].toLowerCase();
  }

  function isCurrentHomePage() {
    const page = getPageFileName();
    return page === "" || page === "index.html";
  }

  function isAuthPage() {
    const page = getPageFileName();
    return (
      page === "login.html" ||
      page === "register.html" ||
      page === "signup.html" ||
      page === "sign-up.html"
    );
  }

  function isOrderConfirmationPage() {
    const page = getPageFileName();
    return (
      page.includes("order-confirmation") ||
      page.includes("order-success") ||
      page.includes("order-complete") ||
      page.includes("checkout-success")
    );
  }

  function isLoggedInNow() {
    if (typeof window.isUserAuthenticated === "function") {
      try {
        if (window.isUserAuthenticated() === true) return true;
      } catch {}
    }
    try {
      const session = JSON.parse(localStorage.getItem("anStoreSession") || "null");
      return Boolean(session && session.loggedIn === true && (session.email || session.uid || session.userId));
    } catch {
      return false;
    }
  }

  function hasAnyRegisteredAccountNow() {
    if (typeof window.hasRegisteredAccount === "function") {
      try {
        return Boolean(window.hasRegisteredAccount());
      } catch {}
    }
    try {
      const users = JSON.parse(localStorage.getItem("anRegisteredUsers") || "[]");
      return Array.isArray(users) && users.length > 0;
    } catch {
      return false;
    }
  }

  function redirectUnauthenticatedVisitorToRegistration() {
    const targetPage = hasAnyRegisteredAccountNow() ? "login.html" : "register.html";
    try {
      window.location.replace(targetPage);
    } catch {
      window.location.href = targetPage;
    }
  }

  function replaceWithHome() {
    try {
      sessionStorage.setItem(APP_SUBPAGE_DEPTH_KEY, "0");
      sessionStorage.setItem(HOME_EXIT_GUARD_KEY, "1");
      window.location.replace("index.html");
    } catch {
      window.location.href = "index.html";
    }
  }

  function setActiveOrderSession(orderData) {
    try {
      sessionStorage.removeItem(COMPLETED_ORDER_KEY);
      sessionStorage.setItem(
        ACTIVE_ORDER_KEY,
        JSON.stringify({
          orderId: (orderData && orderData.orderId) || "",
          createdAtMs: Date.now()
        })
      );
    } catch {}
  }

  function markOrderCompleted() {
    try {
      sessionStorage.removeItem(ACTIVE_ORDER_KEY);
      sessionStorage.setItem(
        COMPLETED_ORDER_KEY,
        JSON.stringify({ completedAtMs: Date.now() })
      );
    } catch {}
  }

  function hasValidOrderConfirmationSession() {
    try {
      if (sessionStorage.getItem(COMPLETED_ORDER_KEY)) return false;

      const activeRaw = sessionStorage.getItem(ACTIVE_ORDER_KEY);
      if (activeRaw) {
        const parsed = JSON.parse(activeRaw);
        if (parsed && (parsed.orderId || parsed.createdAtMs)) return true;
      }

      const lastOrder =
        sessionStorage.getItem("anLastPlacedOrder") ||
        localStorage.getItem("anLastPlacedOrder");
      return Boolean(lastOrder && lastOrder.trim());
    } catch {
      return false;
    }
  }

  function trackPageNavigationState() {
    try {
      if (isCurrentHomePage()) {
        const prevDepth = Number(sessionStorage.getItem(APP_SUBPAGE_DEPTH_KEY) || "0");
        if (prevDepth > 0) {
          sessionStorage.setItem(HOME_EXIT_GUARD_KEY, "1");
        }
        sessionStorage.setItem(APP_SUBPAGE_DEPTH_KEY, "0");
      } else {
        const curDepth = Number(sessionStorage.getItem(APP_SUBPAGE_DEPTH_KEY) || "0");
        sessionStorage.setItem(APP_SUBPAGE_DEPTH_KEY, String(Math.max(1, curDepth + 1)));
      }
    } catch {}
  }

  function showBackExitToast(message) {
    if (typeof window.showToast === "function") {
      window.showToast(message);
      return;
    }
    const existing = document.getElementById("anBackExitToast");
    if (existing) existing.remove();
    const toast = document.createElement("div");
    toast.id = "anBackExitToast";
    toast.className = "toast";
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 1800);
  }

  function armHomeThreeStepExitGuard() {
    if (!isCurrentHomePage() || isAdminPage) return;
    let guardActive = false;
    try {
      guardActive = sessionStorage.getItem(HOME_EXIT_GUARD_KEY) === "1";
    } catch {}
    if (!guardActive) return;

    try {
      history.pushState({ anHomeGuard: true, step: Date.now() }, "", window.location.href);
    } catch {}
  }

  function handleHomePopState() {
    if (!isCurrentHomePage() || isAdminPage) return;
    let guardActive = false;
    try {
      guardActive = sessionStorage.getItem(HOME_EXIT_GUARD_KEY) === "1";
    } catch {}
    if (!guardActive) return;

    homeBackPressCount += 1;
    if (homeBackResetTimer) clearTimeout(homeBackResetTimer);
    homeBackResetTimer = setTimeout(() => {
      homeBackPressCount = 0;
    }, 3500);

    if (homeBackPressCount === 1) {
      try {
        history.pushState({ anHomeGuard: true, step: Date.now() }, "", window.location.href);
      } catch {}
      showBackExitToast("Press back again to exit (2 left)");
      return;
    }

    if (homeBackPressCount === 2) {
      try {
        history.pushState({ anHomeGuard: true, step: Date.now() }, "", window.location.href);
      } catch {}
      showBackExitToast("Press back once more to exit");
      return;
    }

    try {
      sessionStorage.removeItem(HOME_EXIT_GUARD_KEY);
    } catch {}
    homeBackPressCount = 0;
    try {
      history.go(-2);
    } catch {}
  }

  function enforceRouteGuards() {
    if (isAuthPage() && isLoggedInNow()) {
      replaceWithHome();
      return;
    }

    if (isOrderConfirmationPage() && !hasValidOrderConfirmationSession()) {
      replaceWithHome();
    }
  }

  function navigateBackSafely(fallbackUrl = "index.html") {
    const page = getPageFileName();
    if (page === "index.html" || page === "") {
      return;
    }

    if (isAuthPage() || isOrderConfirmationPage()) {
      replaceWithHome();
      return;
    }

    const ref = document.referrer || "";
    const sameOriginRef = ref && ref.startsWith(window.location.origin);
    const refLower = ref.toLowerCase();
    const cameFromTerminalScreen =
      refLower.includes("login.html") ||
      refLower.includes("register.html") ||
      refLower.includes("signup.html") ||
      refLower.includes("order-confirmation") ||
      refLower.includes("order-success") ||
      refLower.includes("order-complete") ||
      refLower.includes("checkout");

    if (window.history.length > 1 && sameOriginRef && !cameFromTerminalScreen) {
      window.history.back();
      return;
    }

    window.location.href = fallbackUrl;
  }

  enforceRouteGuards();
  trackPageNavigationState();

  window.anReplaceWithHome = replaceWithHome;
  window.anSetActiveOrderSession = setActiveOrderSession;
  window.anMarkOrderCompleted = markOrderCompleted;
  window.anNavigateBack = navigateBackSafely;

  const SVG_ICONS = {
    menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    arrowRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    home: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z"/></svg>',
    chats: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    notifications: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    cart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
    gift: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>'
  };

  const DEFAULT_AI_GREETING = {
    role: "assistant",
    text: "Hi! I'm the AN ELECTRONICS AI Assistant. Ask me about products, orders, delivery, or reviews."
  };

  let aiMessages = [{ ...DEFAULT_AI_GREETING }];
  let isAiThinking = false;
  let lastRenderedUserKey = "";

  function resetAiConversationForSession() {
    const currentKey =
      typeof window.getCurrentUserIdentity === "function"
        ? window.getCurrentUserIdentity().key
        : "";
    if (currentKey !== lastRenderedUserKey) {
      lastRenderedUserKey = currentKey;
      aiMessages = [{ ...DEFAULT_AI_GREETING }];
      isAiThinking = false;
      renderAiMessages();
    }
  }

  function escapeText(str) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(str);
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function injectGlobalShellStyles() {
    if (document.getElementById("anGlobalShellStyles")) return;
    const style = document.createElement("style");
    style.id = "anGlobalShellStyles";
    style.textContent = `
      :root {
        --an-header-h: 74px;
        --an-bottom-nav-h: 62px;
      }

      body.an-has-fixed-shell {
        padding-top: calc(var(--an-header-h) + 12px) !important;
        padding-bottom: calc(var(--an-bottom-nav-h) + 22px + env(safe-area-inset-bottom)) !important;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
      }

      body.an-admin-shell {
        padding-top: calc(var(--an-header-h) + 12px) !important;
        padding-bottom: 28px !important;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
      }

      .an-fixed-header {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: var(--an-header-h);
        z-index: 1000;
        overflow: hidden;
        display: flex;
        align-items: center;
        background:
          radial-gradient(ellipse at 50% 15%, rgba(14, 165, 233, 0.26), rgba(2, 6, 15, 0.98) 70%),
          linear-gradient(180deg, #071124 0%, #030712 100%);
        border-bottom: 1px solid rgba(56, 189, 248, 0.45);
        box-shadow: 0 8px 24px rgba(2, 132, 199, 0.22);
      }

      .an-fixed-header::before {
        content: "";
        position: absolute;
        inset: 0;
        pointer-events: none;
        background:
          linear-gradient(135deg, rgba(56, 189, 248, 0.34) 0%, rgba(226, 232, 240, 0.16) 14%, transparent 28%),
          linear-gradient(315deg, rgba(56, 189, 248, 0.34) 0%, rgba(226, 232, 240, 0.16) 14%, transparent 28%),
          repeating-linear-gradient(
            90deg,
            rgba(56, 189, 248, 0.06) 0px,
            rgba(56, 189, 248, 0.06) 1px,
            transparent 1px,
            transparent 44px
          );
      }

      .an-fixed-header::after {
        content: "";
        position: absolute;
        left: 8%;
        right: 8%;
        bottom: 0;
        height: 2px;
        pointer-events: none;
        background: linear-gradient(
          90deg,
          transparent 0%,
          rgba(56, 189, 248, 0.35) 20%,
          rgba(125, 211, 252, 0.95) 50%,
          rgba(56, 189, 248, 0.35) 80%,
          transparent 100%
        );
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.75);
      }

      .an-header-bar {
        position: relative;
        z-index: 1;
        width: 100%;
        display: grid;
        grid-template-columns: 44px 1fr 44px;
        align-items: center;
        gap: 8px;
      }

      .an-header-bar.no-menu {
        grid-template-columns: 1fr;
      }

      .an-menu-btn {
        width: 40px;
        height: 40px;
        border-radius: 11px;
        border: 1px solid rgba(56, 189, 248, 0.38);
        background: rgba(15, 23, 42, 0.88);
        color: #e2e8f0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
    }

          .an-menu-btn:hover {
        border-color: #7dd3fc;
        color: #ffffff;
      }

      .an-brand-wordmark {
        margin: 0;
        font-style: italic;
        font-weight: 900;
        font-size: clamp(20px, 5.5vw, 34px);
        letter-spacing: 2px;
        text-transform: uppercase;
        line-height: 1.1;
        text-align: center;
        background: linear-gradient(
          180deg,
          #ffffff 0%,
          #e2e8f0 42%,
          #7dd3fc 68%,
          #0284c7 100%
        );
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        filter: drop-shadow(0 0 12px rgba(56, 189, 248, 0.45));
        text-decoration: none;
        user-select: none;
        display: block;
      }

      .an-fixed-bottom-nav {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        height: calc(var(--an-bottom-nav-h) + env(safe-area-inset-bottom));
        padding-bottom: env(safe-area-inset-bottom);
        z-index: 1000;
        background: rgba(9, 14, 26, 0.97);
        border-top: 1px solid rgba(56, 189, 248, 0.32);
        backdrop-filter: blur(12px);
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        align-items: center;
      }

      .an-bottom-link {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        height: 100%;
        color: #94a3b8;
        text-decoration: none;
        background: transparent;
        border: none;
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
      }

      .an-bottom-link.active,
      .an-bottom-link:hover {
        color: #7dd3fc;
      }

      .an-bottom-label-row {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .an-bottom-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
      }

      .an-cart-badge {
        position: absolute;
        top: 6px;
        right: calc(50% - 21px);
        min-width: 17px;
        height: 17px;
        padding: 0 4px;
        border-radius: 999px;
        background: #0284c7;
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .an-notif-badge {
        position: absolute;
        top: 6px;
        right: calc(50% - 21px);
        min-width: 17px;
        height: 17px;
        padding: 0 4px;
        border-radius: 999px;
        background: #ef4444;
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        display: none;
        align-items: center;
        justify-content: center;
      }

      .an-drawer-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.72);
        z-index: 9998;
        display: none;
      }

      .an-drawer-backdrop.open {
        display: block;
      }

      .an-side-drawer {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        width: min(275px, 80vw);
        background: linear-gradient(180deg, #0b1222 0%, #060a14 100%);
        border-right: 1px solid rgba(56, 189, 248, 0.32);
        z-index: 9999;
        padding: 18px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        transform: translateX(-100%);
        transition: transform 0.22s ease;
      }

      .an-side-drawer.open {
        transform: translateX(0);
      }

      .an-drawer-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 12px;
        margin-bottom: 6px;
        border-bottom: 1px solid rgba(56, 189, 248, 0.2);
      }

      .an-drawer-link {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 11px 12px;
        border-radius: 11px;
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid rgba(96, 165, 250, 0.2);
        color: #f8fafc;
        font-size: 13.5px;
        font-weight: 700;
        text-decoration: none;
      }

      .an-drawer-link:hover {
        border-color: #38bdf8;
        color: #bae6fd;
      }

      .an-drawer-link-left {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
    `;
    document.head.appendChild(style);
  }

  function getActiveBottomTab() {
    const p = window.location.pathname.toLowerCase();
    if (p.endsWith("customer-service.html")) return "chats";
    if (p.endsWith("notifications.html") || p.endsWith("alerts-feed.html")) return "notifications";
    if (p.endsWith("cart.html")) return "cart";
    if (p.endsWith("index.html") || p === "/" || p.endsWith("/")) return "home";
    return "";
  }

  function updateShellCartBadge() {
    const badge = document.getElementById("anFixedCartBadge");
    if (!badge) return;
    let total = 0;
    try {
      if (typeof window.getCart === "function") {
        const cart = window.getCart();
        if (Array.isArray(cart)) {
          total = cart.reduce((sum, item) => sum + Number(item.qty || 1), 0);
        }
      } else {
        const session = JSON.parse(localStorage.getItem("anStoreSession") || "null");
        const key =
          session && session.loggedIn === true
            ? String(session.email || session.uid || session.userId || "").trim().toLowerCase()
            : "";
        const storageKey = key
          ? "anElectronicsCart_v2__" + encodeURIComponent(key)
          : "anElectronicsCart_v2__guest";
        const cart = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (Array.isArray(cart)) {
          total = cart.reduce((sum, item) => sum + Number(item.qty || 1), 0);
        }
      }
    } catch {}
    badge.textContent = String(total);
  }

  function updateShellNotificationBadge() {
    const badge = document.getElementById("anFixedNotificationBadge");
    if (!badge) return;

    const authed =
      typeof window.isUserAuthenticated === "function" ? window.isUserAuthenticated() : false;
    if (!authed) {
      badge.textContent = "0";
      badge.style.display = "none";
      return;
    }

    const unread =
      typeof window.getUnreadNotificationCount === "function"
        ? Number(window.getUnreadNotificationCount() || 0)
        : 0;

    badge.textContent = unread > 99 ? "99+" : String(unread);
    badge.style.display = unread > 0 ? "inline-flex" : "none";
  }

  function renderAiMessages() {
    const box = document.getElementById("anAiChatMessages");
    if (!box) return;

    const itemsHtml = aiMessages.map((msg) => {
      const cls = msg.role === "user" ? "user" : "bot";
      return '<div class="ai-msg ' + cls + '">' + escapeText(msg.text) + "</div>";
    });

    if (isAiThinking) {
      itemsHtml.push(
        '<div class="ai-msg bot"><span class="ai-typing-dots"><span></span><span></span><span></span></span></div>'
      );
    }

    box.innerHTML = itemsHtml.join("");
    box.scrollTop = box.scrollHeight;
  }

  async function generateStoreReply(promptText) {
    const q = String(promptText || "").toLowerCase();

    if (q.includes("order") || q.includes("track") || q.includes("deliver")) {
      const authed =
        typeof window.isUserAuthenticated === "function" ? window.isUserAuthenticated() : false;
      if (!authed) {
        return "Please sign in to your account first so I can check your personal orders.";
      }

      let orders = typeof window.getUserOrders === "function" ? window.getUserOrders() : [];
      if ((!Array.isArray(orders) || orders.length === 0) && typeof window.fetchCustomerOrders === "function") {
        try {
          orders = await window.fetchCustomerOrders();
        } catch {}
      }

      if (Array.isArray(orders) && orders.length > 0) {
        const latest = orders[0];
        return (
          "You have " +
          orders.length +
          " order(s) on your account. Latest order (" +
          (latest.orderId || "N/A") +
          ") status: " +
          (latest.stage || latest.status || "processing") +
          ". Open Orders from the menu for full tracking."
        );
      }
      return "No orders found for your account yet. Once you place an order, you can track it here or on the Orders page.";
    }

    if (q.includes("review") || q.includes("rating") || q.includes("star")) {
      return "Once an order is delivered, open Write Review to rate your product. Items already reviewed are marked Reviewed so duplicates aren't submitted.";
    }

    if (q.includes("support") || q.includes("human") || q.includes("service") || q.includes("contact")) {
      return "For direct support or complaints, you can also visit Customer Service or Contact Us from the top-left menu.";
    }

    if (q.includes("product") || q.includes("price") || q.includes("buy") || q.includes("electronics")) {
      const catalog = Array.isArray(window.PRODUCTS)
        ? window.PRODUCTS
        : typeof ELECTRONICS_PRODUCTS !== "undefined" && Array.isArray(ELECTRONICS_PRODUCTS)
          ? ELECTRONICS_PRODUCTS
          : [];
      if (catalog.length > 0) {
        const names = catalog.slice(0, 4).map((p) => p && p.name).filter(Boolean);
        if (names.length > 0) {
          return "Featured items include " + names.join(", ") + ". Tap any product card to view details or add to your cart.";
        }
      }
      return "Browse available electronics, prices, and flash deals right from the Home catalog.";
    }

    return "I can help with your account's order status, product reviews, store items, or point you to Customer Service. What would you like to know?";
  }

  async function handleAiSend(text) {
    const clean = String(text || "").trim();
    if (!clean || isAiThinking) return;

    resetAiConversationForSession();
    aiMessages.push({ role: "user", text: clean });
    isAiThinking = true;
    renderAiMessages();

    const sendBtn = document.getElementById("anAiChatSendBtn");
    if (sendBtn) sendBtn.disabled = true;

    try {
      let reply = "";
      if (AI_CHAT_ENDPOINT) {
        const res = await fetch(AI_CHAT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: aiMessages })
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        reply = (data && (data.reply || data.message)) || "";
      }

      if (!reply) {
        reply = await generateStoreReply(clean);
      }

      aiMessages.push({ role: "assistant", text: reply });
    } catch {
      const fallback = await generateStoreReply(clean);
      aiMessages.push({ role: "assistant", text: fallback });
    } finally {
      isAiThinking = false;
      if (sendBtn) sendBtn.disabled = false;
      renderAiMessages();
    }
  }

  function openAiChatDrawer() {
    resetAiConversationForSession();
    const backdrop = document.getElementById("anAiChatBackdrop");
    const chatBtn = document.getElementById("anBottomChatBtn");
    if (!backdrop) return;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    if (chatBtn) chatBtn.classList.add("active");
    renderAiMessages();
    const input = document.getElementById("anAiChatInput");
    if (input) setTimeout(() => input.focus(), 50);
  }

  function closeAiChatDrawer() {
    const backdrop = document.getElementById("anAiChatBackdrop");
    const chatBtn = document.getElementById("anBottomChatBtn");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    if (chatBtn && getActiveBottomTab() !== "chats") {
      chatBtn.classList.remove("active");
    }
  }

  function mountAiChatDrawer() {
    if (document.getElementById("anAiChatBackdrop")) return;

    const backdrop = document.createElement("div");
    backdrop.className = "ai-chat-backdrop";
    backdrop.id = "anAiChatBackdrop";
    backdrop.setAttribute("aria-hidden", "true");

    backdrop.innerHTML =
      '<div class="ai-chat-sheet" role="dialog" aria-modal="true" aria-label="AN ELECTRONICS AI Assistant">' +
        '<div class="ai-chat-header">' +
          '<div class="ai-chat-title-wrap">' +
            '<span class="ai-status-dot"></span>' +
            "<div>" +
              '<div class="ai-chat-title">AN ELECTRONICS AI <span class="ai-dock-pill">AI</span></div>' +
              '<div class="ai-chat-sub">Store, Orders &amp; Review Helper</div>' +
            "</div>" +
          "</div>" +
          '<button type="button" class="ai-chat-close" id="anAiChatCloseBtn">Close</button>' +
        "</div>" +
        '<div class="ai-quick-prompts">' +
          '<button type="button" class="ai-quick-btn" data-prompt="Where can I track my orders?">Track Orders</button>' +
          '<button type="button" class="ai-quick-btn" data-prompt="How do I write a product review?">Reviews</button>' +
          '<button type="button" class="ai-quick-btn" data-prompt="What products do you have?">Products</button>' +
          '<button type="button" class="ai-quick-btn" data-prompt="How do I contact customer service?">Support</button>' +
        "</div>" +
        '<div class="ai-chat-messages" id="anAiChatMessages"></div>' +
        '<form class="ai-chat-input-bar" id="anAiChatForm">' +
          '<input type="text" class="ai-chat-input" id="anAiChatInput" placeholder="Ask AI about products, orders, reviews..." autocomplete="off" required />' +
          '<button type="submit" class="ai-chat-send" id="anAiChatSendBtn">Send</button>' +
        "</form>" +
      "</div>";


      document.body.appendChild(backdrop);

    document.getElementById("anAiChatCloseBtn")?.addEventListener("click", closeAiChatDrawer);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeAiChatDrawer();
    });

    backdrop.querySelectorAll(".ai-quick-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const q = btn.getAttribute("data-prompt");
        if (q) handleAiSend(q);
      });
    });

    document.getElementById("anAiChatForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("anAiChatInput");
      if (!input) return;
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      handleAiSend(val);
    });
  }

  function bindSafeBackLinks() {
    document.querySelectorAll("[data-nav-back]").forEach((el) => {
      if (el.dataset.anBackBound === "true") return;
      el.dataset.anBackBound = "true";
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const fallback = el.getAttribute("href") || "index.html";
        navigateBackSafely(fallback);
      });
    });
  }

  function mountUnifiedShell() {
    enforceRouteGuards();
    injectGlobalShellStyles();

    document
      .querySelectorAll("header.site-header, footer.site-bottom-dock")
      .forEach((el) => el.remove());

    if (!isCurrentHomePage()) {
      document.querySelectorAll("footer.site-footer").forEach((el) => el.remove());
    }

    document.body.classList.add(isAdminPage ? "an-admin-shell" : "an-has-fixed-shell");

    if (!document.getElementById("siteHeader")) {
      const header = document.createElement("header");
      header.className = "an-fixed-header";
      header.id = "siteHeader";

      if (isAdminPage) {
        header.innerHTML =
          '<div class="container">' +
            '<div class="an-header-bar no-menu">' +
              '<a href="index.html" class="an-brand-wordmark">AN ELECTRONICS</a>' +
            "</div>" +
          "</div>";
      } else {
        header.innerHTML =
          '<div class="container">' +
            '<div class="an-header-bar">' +
              '<button type="button" class="an-menu-btn" id="anOpenMenuBtn" aria-label="Open Menu">' + SVG_ICONS.menu + "</button>" +
              '<a href="index.html" class="an-brand-wordmark">AN ELECTRONICS</a>' +
              '<span aria-hidden="true"></span>' +
            "</div>" +
          "</div>";
      }

      document.body.prepend(header);
    }

    if (!isAdminPage) {
      if (!document.getElementById("anDrawerBackdrop")) {
        const backdrop = document.createElement("div");
        backdrop.className = "an-drawer-backdrop";
        backdrop.id = "anDrawerBackdrop";

        const drawer = document.createElement("aside");
        drawer.className = "an-side-drawer";
        drawer.id = "anSideDrawer";
        drawer.setAttribute("aria-label", "Main Menu");
        drawer.innerHTML =
          '<div class="an-drawer-header">' +
            '<strong style="font-size:14px; letter-spacing:1px; color:#7dd3fc;">MENU</strong>' +
            '<button type="button" class="an-menu-btn" id="anCloseMenuBtn" style="width:34px; height:34px;" aria-label="Close Menu">' + SVG_ICONS.close + "</button>" +
          "</div>" +
          '<a href="profile.html" class="an-drawer-link"><span>Profile</span>' + SVG_ICONS.arrowRight + "</a>" +
          '<a href="orders.html" class="an-drawer-link"><span>Orders</span>' + SVG_ICONS.arrowRight + "</a>" +
          '<a href="refer.html" id="anDrawerReferLink" class="an-drawer-link"><span class="an-drawer-link-left">' + SVG_ICONS.gift + "<span>Refer &amp; Earn</span></span>" + SVG_ICONS.arrowRight + "</a>" +
          '<a href="customer-service.html" class="an-drawer-link"><span>Customer Service</span>' + SVG_ICONS.arrowRight + "</a>" +
          '<a href="contact-us.html" class="an-drawer-link"><span>Contact Us</span>' + SVG_ICONS.arrowRight + "</a>";

        document.body.appendChild(backdrop);
        document.body.appendChild(drawer);

        const openBtn = document.getElementById("anOpenMenuBtn");
        const closeBtn = document.getElementById("anCloseMenuBtn");
        const referLink = document.getElementById("anDrawerReferLink");

        const openDrawer = () => {
          if (isCurrentHomePage() && !isLoggedInNow()) {
            drawer.classList.remove("open");
            backdrop.classList.remove("open");
            redirectUnauthenticatedVisitorToRegistration();
            return;
          }
          drawer.classList.add("open");
          backdrop.classList.add("open");
        };

        const closeDrawer = () => {
          drawer.classList.remove("open");
          backdrop.classList.remove("open");
        };

        if (openBtn) {
          openBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            openDrawer();
          });
        }
        if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
        backdrop.addEventListener("click", closeDrawer);

        if (referLink) {
          referLink.addEventListener("click", (ev) => {
            if (!isLoggedInNow()) {
              ev.preventDefault();
              closeDrawer();
              redirectUnauthenticatedVisitorToRegistration();
              return;
            }
            closeDrawer();
          });
        }
      }

      mountAiChatDrawer();

      if (!document.querySelector("nav.an-fixed-bottom-nav")) {
        const activeTab = getActiveBottomTab();
        const nav = document.createElement("nav");
        nav.className = "an-fixed-bottom-nav";
        nav.setAttribute("aria-label", "Bottom Navigation");
        nav.innerHTML =
          '<a href="index.html" class="an-bottom-link' + (activeTab === "home" ? " active" : "") + '">' +
            '<span class="an-bottom-icon">' + SVG_ICONS.home + "</span>" +
            "<span>Home</span>" +
          "</a>" +
          '<button type="button" id="anBottomChatBtn" class="an-bottom-link ai-chat-trigger' + (activeTab === "chats" ? " active" : "") + '" aria-label="Open AI Chats">' +
            '<span class="an-bottom-icon">' + SVG_ICONS.chats + "</span>" +
            '<span class="an-bottom-label-row"><span>Chats</span><span class="ai-dock-pill">AI</span></span>' +
          "</button>" +
          '<a href="notifications.html" class="an-bottom-link' + (activeTab === "notifications" ? " active" : "") + '">' +
            '<span class="an-bottom-icon">' + SVG_ICONS.notifications + "</span>" +
            "<span>Notifications</span>" +
            '<span class="an-notif-badge" id="anFixedNotificationBadge">0</span>' +
          "</a>" +
          '<a href="cart.html" class="an-bottom-link' + (activeTab === "cart" ? " active" : "") + '">' +
            '<span class="an-bottom-icon">' + SVG_ICONS.cart + "</span>" +
            "<span>Cart</span>" +
            '<span class="an-cart-badge" id="anFixedCartBadge">0</span>' +
          "</a>";

        document.body.appendChild(nav);
        document.getElementById("anBottomChatBtn")?.addEventListener("click", openAiChatDrawer);
      }

      lastRenderedUserKey =
        typeof window.getCurrentUserIdentity === "function"
          ? window.getCurrentUserIdentity().key
          : "";
      updateShellCartBadge();
      updateShellNotificationBadge();
      armHomeThreeStepExitGuard();
    }

    bindSafeBackLinks();
  }

  window.updateShellCartBadge = updateShellCartBadge;
  window.updateShellNotificationBadge = updateShellNotificationBadge;
  window.openAnAiChat = openAiChatDrawer;
  window.closeAnAiChat = closeAiChatDrawer;

  window.addEventListener("popstate", handleHomePopState);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUnifiedShell);
  } else {
    mountUnifiedShell();
  }

  window.addEventListener("pageshow", () => {
    enforceRouteGuards();
    trackPageNavigationState();
    armHomeThreeStepExitGuard();
    resetAiConversationForSession();
    updateShellCartBadge();
    updateShellNotificationBadge();
  });

  window.addEventListener("storage", () => {
    enforceRouteGuards();
    resetAiConversationForSession();
    updateShellCartBadge();
    updateShellNotificationBadge();
  });

  window.addEventListener("an:notifications-updated", updateShellNotificationBadge);
  window.addEventListener("an:cart-updated", updateShellCartBadge);
  window.addEventListener("an:session-changed", () => {
    enforceRouteGuards();
    resetAiConversationForSession();
    updateShellCartBadge();
    updateShellNotificationBadge();
  });
})();
