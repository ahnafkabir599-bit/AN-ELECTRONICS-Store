(function () {
  if (window.__anSearchAutocompleteInitialized) return;
  window.__anSearchAutocompleteInitialized = true;

  const DROPDOWN_CLASS = "an-search-suggest-dropdown";
  const ITEM_CLASS = "an-search-suggest-item";

  function isHomePage() {
    const file = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    return file === "" || file === "index.html";
  }

  function injectAutocompleteStyles() {
    if (document.getElementById("anSearchAutocompleteStyles")) return;
    const style = document.createElement("style");
    style.id = "anSearchAutocompleteStyles";
    style.textContent = `
      [data-search-form],
      form.search-box {
        position: relative;
      }

      .${DROPDOWN_CLASS} {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        z-index: 900;
        max-height: 240px;
        overflow-y: auto;
        border-radius: 12px;
        background: var(--surface-elevated, #121a2d);
        border: 1px solid rgba(56, 189, 248, 0.35);
        box-shadow: 0 12px 28px rgba(2, 6, 23, 0.72);
        display: none;
        padding: 4px 0;
      }

      .${DROPDOWN_CLASS}.open {
        display: block;
      }

      .${ITEM_CLASS} {
        width: 100%;
        display: block;
        text-align: left;
        background: transparent;
        border: none;
        color: var(--text, #f8fafc);
        padding: 10px 14px;
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: background 0.14s ease, color 0.14s ease;
      }

      .${ITEM_CLASS}:hover,
      .${ITEM_CLASS}:focus-visible {
        background: rgba(56, 189, 248, 0.16);
        color: var(--accent, #38bdf8);
        outline: none;
      }
    `;
    document.head.appendChild(style);
  }

  function collectProductCatalog() {
    const pools = [
      Array.isArray(window.PRODUCTS) ? window.PRODUCTS : [],
      Array.isArray(window.ELECTRONICS_PRODUCTS) ? window.ELECTRONICS_PRODUCTS : [],
      Array.isArray(window.CLOUD_PRODUCTS) ? window.CLOUD_PRODUCTS : []
    ];

    const seenNames = new Set();
    const items = [];

    pools.forEach((list) => {
      list.forEach((p) => {
        if (!p || typeof p !== "object") return;
        const name = String(p.name || "").trim();
        if (!name) return;
        const dedupKey = name.toLowerCase();
        if (seenNames.has(dedupKey)) return;
        seenNames.add(dedupKey);
        items.push({
          ...p,
          name
        });
      });
    });

    return items;
  }

  function getPrefixMatches(rawQuery) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (!q) return [];
    return collectProductCatalog().filter((prod) =>
      String(prod.name || "").trim().toLowerCase().startsWith(q)
    );
  }

  function ensureDropdown(form) {
    let dropdown = form.querySelector("." + DROPDOWN_CLASS);
    if (!dropdown) {
      dropdown = document.createElement("div");
      dropdown.className = DROPDOWN_CLASS;
      dropdown.setAttribute("role", "listbox");
      dropdown.setAttribute("aria-label", "Product suggestions");
      form.appendChild(dropdown);
    }
    return dropdown;
  }

  function closeDropdown(dropdown) {
    if (!dropdown) return;
    dropdown.classList.remove("open");
    dropdown.innerHTML = "";
  }

  function triggerSearchWithQuery(form, input, exactName) {
    const cleanQuery = String(exactName || "").trim();
    input.value = cleanQuery;

    try {
      sessionStorage.setItem("anLastSearchQuery", cleanQuery);
    } catch {}

    if (typeof window.runCatalogSearch === "function") {
      window.runCatalogSearch(cleanQuery);
      return;
    }
    if (typeof window.renderSearchResults === "function") {
      window.renderSearchResults(cleanQuery);
      return;
    }

    const target = cleanQuery
      ? "catalog-results.html?q=" + encodeURIComponent(cleanQuery)
      : "catalog-results.html";
    window.location.href = target;
  }

  function renderSuggestions(form, input, dropdown) {
    const query = String(input.value || "");
    if (!query.trim()) {
      closeDropdown(dropdown);
      return;
    }

    const matches = getPrefixMatches(query);
    if (matches.length === 0) {
      closeDropdown(dropdown);
      return;
    }

    dropdown.innerHTML = "";
    matches.slice(0, 8).forEach((prod) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = ITEM_CLASS;
      btn.setAttribute("role", "option");
      btn.textContent = prod.name;

      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
      });

      btn.addEventListener("click", () => {
        closeDropdown(dropdown);
        if (typeof window.openProductDetailsPage === "function") {
          window.openProductDetailsPage(prod);
        } else {
          triggerSearchWithQuery(form, input, prod.name);
        }
      });

      dropdown.appendChild(btn);
    });

    dropdown.classList.add("open");
  }

  function bindSearchForm(form) {
    if (!form || form.dataset.anAutocompleteBound === "true") return;
    if (isHomePage() && form.id === "homeSearchForm") return;
    const input = form.querySelector(
      "input[name='q'], input[type='search'], input[type='text']"
    );
    if (!input) return;

    form.dataset.anAutocompleteBound = "true";
    input.setAttribute("autocomplete", "off");
    const dropdown = ensureDropdown(form);

    input.addEventListener("focus", () => {
      if (!String(input.value || "").trim()) {
        closeDropdown(dropdown);
        return;
      }
      renderSuggestions(form, input, dropdown);
    });

    input.addEventListener("click", () => {
      if (!String(input.value || "").trim()) {
        closeDropdown(dropdown);
        return;
      }
      renderSuggestions(form, input, dropdown);
    });

    input.addEventListener("input", () => {
      if (!String(input.value || "").trim()) {
        closeDropdown(dropdown);
        return;
      }
      renderSuggestions(form, input, dropdown);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDropdown(dropdown);
      }
    });

    input.addEventListener("blur", () => {
      setTimeout(() => {
        if (
          document.activeElement !== input &&
          !dropdown.contains(document.activeElement)
        ) {
          closeDropdown(dropdown);
        }
      }, 80);
    });

    form.addEventListener("submit", () => {
      closeDropdown(dropdown);
    });
  }

  function initAllSearchForms() {
    injectAutocompleteStyles();
    document.querySelectorAll("[data-search-form], form.search-box").forEach(bindSearchForm);
  }

  document.addEventListener("DOMContentLoaded", initAllSearchForms);
  window.addEventListener("pageshow", initAllSearchForms);
  window.addEventListener("an:products-loaded", () => {
    document.querySelectorAll("[data-search-form], form.search-box").forEach((form) => {
      const input = form.querySelector(
        "input[name='q'], input[type='search'], input[type='text']"
      );
      const dropdown = form.querySelector("." + DROPDOWN_CLASS);
      if (
        input &&
        dropdown &&
        document.activeElement === input &&
        String(input.value || "").trim()
      ) {
        renderSuggestions(form, input, dropdown);
      }
    });
  });
})();
