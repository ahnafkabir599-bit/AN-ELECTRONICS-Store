(function () {
  const THEME_STORAGE_KEY = "anStoreTheme_v1";
  const USERS_STORAGE_KEY = "anRegisteredUsers";
  const SESSION_STORAGE_KEY = "anStoreSession";
  const PROFILE_DETAILS_KEY = "anStoreProfileDetails";
  const LEGACY_PROFILE_KEY = "anStoreProfile";
  const MAX_ADDRESS_WORDS = 100;

  function normalizeUsername(raw) {
    return String(raw || "").trim().toLowerCase();
  }

  function isValidUsernameFormat(raw) {
    const clean = normalizeUsername(raw);
    return /^[a-z0-9._-]{3,24}$/.test(clean);
  }

  function validateMediumStrongPassword(password) {
    const pwd = String(password || "");
    if (pwd.length < 8) {
      return { valid: false, message: "Password must be at least 8 characters long." };
    }
    const hasLetter = /[a-zA-Z]/.test(pwd);
    const hasNumber = /\d/.test(pwd);
    const hasUpperOrSymbol = /[A-Z]/.test(pwd) || /[^a-zA-Z0-9]/.test(pwd);
    if (!hasLetter || !hasNumber || !hasUpperOrSymbol) {
      return {
        valid: false,
        message: "Use a stronger password (8+ chars with letters, numbers, and an uppercase letter or symbol)."
      };
    }
    return { valid: true, message: "" };
  }

  function clampToMaxWords(text, maxWords = MAX_ADDRESS_WORDS) {
    const str = String(text ?? "");
    const matches = str.match(/\S+/g);
    if (!matches || matches.length <= maxWords) return str;

    let wordCount = 0;
    let cutIndex = str.length;
    const tokenRegex = /\S+/g;
    let match;
    while ((match = tokenRegex.exec(str)) !== null) {
      wordCount += 1;
      if (wordCount === maxWords) {
        cutIndex = match.index + match[0].length;
        break;
      }
    }
    return str.slice(0, cutIndex);
  }

  function bindAutoGrowAddressTextarea(textarea) {
    if (!textarea) return;
    textarea.classList.add("an-address-autogrow");
    const resize = () => {
      const clamped = clampToMaxWords(textarea.value, MAX_ADDRESS_WORDS);
      if (clamped !== textarea.value) {
        textarea.value = clamped;
      }
      textarea.style.height = "auto";
      textarea.style.height = Math.max(44, textarea.scrollHeight) + "px";
    };
    textarea.addEventListener("input", resize);
    resize();
  }

  function composeCombinedAddress(fullAddress, area, city) {
    return [fullAddress, area, city]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(", ");
  }

  function getDeliveryTermsForCity(city) {
    const canonical =
      typeof window.anFindExactDistrict === "function"
        ? window.anFindExactDistrict(city)
        : String(city || "").trim();
    const isDhaka = canonical.toLowerCase() === "dhaka";
    return {
      city: canonical || String(city || "").trim(),
      isDhaka,
      charge: isDhaka ? 80 : 130,
      estimateLabel: isDhaka ? "1–3 days delivery" : "2–5 days delivery"
    };
  }

  function readUsers() {
    try {
      const parsed = JSON.parse(localStorage.getItem(USERS_STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeUsers(users) {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(Array.isArray(users) ? users : []));
    } catch {}
  }

  function findUserByUsername(username) {
    const target = normalizeUsername(username);
    if (!target) return null;
    return readUsers().find((u) => u && normalizeUsername(u.username) === target) || null;
  }

  function findUserByIdentifier(identifier) {
    const clean = String(identifier || "").trim().toLowerCase();
    if (!clean) return null;
    return (
      readUsers().find(
        (u) =>
          u &&
          (normalizeUsername(u.username) === clean ||
            String(u.email || "").trim().toLowerCase() === clean)
      ) || null
    );
  }

  function upsertAccountRecord(record) {
    const username = normalizeUsername(record && record.username);
    if (!username) throw new Error("Username is required.");
    const email = String((record && record.email) || "").trim().toLowerCase();
    const fullAddress = clampToMaxWords(record.fullAddress || "", MAX_ADDRESS_WORDS).trim();
    const area = String(record.area || "").trim();
    const city = String(record.city || "").trim();
    const address = composeCombinedAddress(fullAddress, area, city) || String(record.address || "").trim();

    const normalized = {
      uid: username,
      username,
      name: String(record.name || "").trim(),
      email,
      phone: String(record.phone || "").trim(),
      city,
      area,
      fullAddress,
      address,
      password: String(record.password || ""),
      updatedAtMs: Date.now()
    };

    const users = readUsers();
    const idx = users.findIndex((u) => u && normalizeUsername(u.username) === username);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...normalized };
    } else {
      users.push(normalized);
    }
    writeUsers(users);

    let detailsMap = {};
    try {
      detailsMap = JSON.parse(localStorage.getItem(PROFILE_DETAILS_KEY) || "{}");
    } catch {
      detailsMap = {};
    }
    detailsMap[username] = {
      uid: username,
      username,
      name: normalized.name,
      email: normalized.email,
      phone: normalized.phone,
      city: normalized.city,
      area: normalized.area,
      fullAddress: normalized.fullAddress,
      address: normalized.address
    };
    try {
      localStorage.setItem(PROFILE_DETAILS_KEY, JSON.stringify(detailsMap));
      localStorage.setItem(LEGACY_PROFILE_KEY, JSON.stringify(detailsMap[username]));
    } catch {}

    return normalized;
  }

  function deleteAccountByUsername(username) {
    const target = normalizeUsername(username);
    if (!target) return false;
    const users = readUsers().filter((u) => u && normalizeUsername(u.username) !== target);
    writeUsers(users);

    try {
      const detailsMap = JSON.parse(localStorage.getItem(PROFILE_DETAILS_KEY) || "{}");
      if (detailsMap && typeof detailsMap === "object") {
        delete detailsMap[target];
        localStorage.setItem(PROFILE_DETAILS_KEY, JSON.stringify(detailsMap));
      }
    } catch {}

    const encoded = encodeURIComponent(target);
    try {
      localStorage.removeItem("anElectronicsCart_v3__" + encoded);
      localStorage.removeItem("anElectronicsOrders_v3__" + encoded);
      localStorage.removeItem("anElectronicsNotifications_v3__" + encoded);
      localStorage.removeItem("anElectronicsWishlist_v3__" + encoded);
      localStorage.removeItem("anProfileAvatars_v2__" + encoded);
    } catch {}

    try {
      const session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || "null");
      if (session && normalizeUsername(session.username || session.uid) === target) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {}

    return true;
  }

  function getSavedTheme() {
    try {
      const t = localStorage.getItem(THEME_STORAGE_KEY);
      return t === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  }

  function applyTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {}
    window.dispatchEvent(new CustomEvent("an:theme-changed", { detail: { theme: next } }));
    return next;
  }

  function toggleTheme() {
    return applyTheme(getSavedTheme() === "light" ? "dark" : "light");
  }

  function openImageLightbox(src, altText = "Review image") {
    const cleanSrc = String(src || "").trim();
    if (!cleanSrc) return;
    let backdrop = document.getElementById("anImageLightboxBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "anImageLightboxBackdrop";
      backdrop.className = "an-lightbox-backdrop";
      backdrop.innerHTML = '<img id="anImageLightboxImg" alt="" />';
      document.body.appendChild(backdrop);

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          closeImageLightbox();
        }
      });

      window.addEventListener("popstate", () => {
        if (backdrop.classList.contains("open")) {
          backdrop.classList.remove("open");
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && backdrop.classList.contains("open")) {
          closeImageLightbox();
        }
      });
    }

    const img = document.getElementById("anImageLightboxImg");
    if (img) {
      img.src = cleanSrc;
      img.alt = altText;
    }
    backdrop.classList.add("open");
    try {
      history.pushState({ anLightboxOpen: true }, "", window.location.href);
    } catch {}
  }

  function closeImageLightbox() {
    const backdrop = document.getElementById("anImageLightboxBackdrop");
    if (!backdrop || !backdrop.classList.contains("open")) return;
    backdrop.classList.remove("open");
    try {
      if (history.state && history.state.anLightboxOpen) {
        history.back();
      }
    } catch {}
  }

  applyTheme(getSavedTheme());

  window.anNormalizeUsername = normalizeUsername;
  window.anIsValidUsernameFormat = isValidUsernameFormat;
  window.anValidateMediumStrongPassword = validateMediumStrongPassword;
  window.anClampToMaxWords = clampToMaxWords;
  window.anBindAutoGrowAddressTextarea = bindAutoGrowAddressTextarea;
  window.anComposeCombinedAddress = composeCombinedAddress;
  window.anGetDeliveryTermsForCity = getDeliveryTermsForCity;
  window.anFindUserByUsername = findUserByUsername;
  window.anFindUserByIdentifier = findUserByIdentifier;
  window.anUpsertAccountRecord = upsertAccountRecord;
  window.anDeleteAccountByUsername = deleteAccountByUsername;
  window.anGetSavedTheme = getSavedTheme;
  window.anApplyTheme = applyTheme;
  window.anToggleTheme = toggleTheme;
  window.anOpenImageLightbox = openImageLightbox;
  window.anCloseImageLightbox = closeImageLightbox;
})();
  
