(function () {
  const isAdminPage = /(?:^|\/)admin\.html(?:$|\?)/i.test(window.location.pathname);

  const SVG_ICONS = {
    menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    arrowRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    home: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z"/></svg>',
    chats: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    notifications: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    cart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>'
  };

  function injectGlobalShellStyles() {
    if (document.getElementById("anGlobalShellStyles")) return;
    const style = document.createElement("style");
    style.id = "anGlobalShellStyles";
    style.textContent = `
      :root {
        --an-header-h: 74px;
        --an-bottom-nav-h: 62px;
      }

      html, body {
        margin: 0;
        padding: 0;
      }

      body.an-has-fixed-shell {
        padding-top: calc(var(--an-header-h) + 12px) !important;
        padding-bottom: calc(var(--an-bottom-nav-h) + 22px + env(safe-area-inset-bottom)) !important;
        min-height: 100vh;
      }

      body.an-admin-shell {
        padding-top: calc(var(--an-header-h) + 12px) !important;
        padding-bottom: 28px !important;
        min-height: 100vh;
      }

      /* Fixed Top Header (Identical across all pages) */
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

      /* Fixed Bottom Navigation Bar (4 SVG buttons) */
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
        font-size: 11px;
        font-weight: 700;
      }

      .an-bottom-link.active,
      .an-bottom-link:hover {
        color: #7dd3fc;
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

      /* Slide-out Menu Drawer */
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
    `;
    document.head.appendChild(style);
  }

  function getActiveBottomTab() {
    const p = window.location.pathname.toLowerCase();
    if (p.endsWith("customer-service.html")) return "chats";
    if (p.endsWith("notifications.html")) return "notifications";
    if (p.endsWith("cart.html")) return "cart";
    if (p.endsWith("index.html") || p === "/" || p.endsWith("/")) return "home";
    return "";
  }

  function updateShellCartBadge() {
    const badge = document.getElementById("anFixedCartBadge");
    if (!badge) return;
    let total = 0;
    try {
      const cart = JSON.parse(localStorage.getItem("anElectronicsCart") || "[]");
      if (Array.isArray(cart)) {
        total = cart.reduce((sum, item) => sum + Number(item.qty || 1), 0);
      }
    } catch {}
    badge.textContent = String(total);
  }

  function mountUnifiedShell() {
    injectGlobalShellStyles();

    // Remove any legacy site-header or site-footer to keep layout uniform
    document.querySelectorAll("header.site-header, footer.site-footer").forEach((el) => el.remove());

    document.body.classList.add(isAdminPage ? "an-admin-shell" : "an-has-fixed-shell");

    // 1. Fixed Top Header (Admin page omits the Menu button)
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

    // 2. Slide-out Drawer & Fixed Bottom Bar (Customer pages only)
    if (!isAdminPage) {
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
        '<a href="refer-earn.html" class="an-drawer-link"><span>Refer &amp; Earn</span>' + SVG_ICONS.arrowRight + "</a>" +
        '<a href="customer-service.html" class="an-drawer-link"><span>Customer Service</span>' + SVG_ICONS.arrowRight + "</a>" +
        '<a href="contact-us.html" class="an-drawer-link"><span>Contact Us</span>' + SVG_ICONS.arrowRight + "</a>";

      document.body.appendChild(backdrop);
      document.body.appendChild(drawer);

      const openBtn = document.getElementById("anOpenMenuBtn");
      const closeBtn = document.getElementById("anCloseMenuBtn");
      const openDrawer = () => {
        drawer.classList.add("open");
        backdrop.classList.add("open");
      };
      const closeDrawer = () => {
        drawer.classList.remove("open");
        backdrop.classList.remove("open");
      };

      if (openBtn) openBtn.addEventListener("click", openDrawer);
      if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
      backdrop.addEventListener("click", closeDrawer);

      const activeTab = getActiveBottomTab();
      const nav = document.createElement("nav");
      nav.className = "an-fixed-bottom-nav";
      nav.setAttribute("aria-label", "Bottom Navigation");
      nav.innerHTML =
        '<a href="index.html" class="an-bottom-link' + (activeTab === "home" ? " active" : "") + '">' +
          '<span class="an-bottom-icon">' + SVG_ICONS.home + "</span>" +
          "<span>Home</span>" +
        "</a>" +
        '<a href="customer-service.html" class="an-bottom-link' + (activeTab === "chats" ? " active" : "") + '">' +
          '<span class="an-bottom-icon">' + SVG_ICONS.chats + "</span>" +
          "<span>Chats</span>" +
        "</a>" +
        '<a href="notifications.html" class="an-bottom-link' + (activeTab === "notifications" ? " active" : "") + '">' +
          '<span class="an-bottom-icon">' + SVG_ICONS.notifications + "</span>" +
          "<span>Notifications</span>" +
        "</a>" +
        '<a href="cart.html" class="an-bottom-link' + (activeTab === "cart" ? " active" : "") + '">' +
          '<span class="an-bottom-icon">' + SVG_ICONS.cart + "</span>" +
          "<span>Cart</span>" +
          '<span class="an-cart-badge" id="anFixedCartBadge">0</span>' +
        "</a>";

      document.body.appendChild(nav);
      updateShellCartBadge();
    }
  }

  window.updateShellCartBadge = updateShellCartBadge;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUnifiedShell);
  } else {
    mountUnifiedShell();
  }

  window.addEventListener("pageshow", updateShellCartBadge);
  window.addEventListener("storage", updateShellCartBadge);
})();
          
