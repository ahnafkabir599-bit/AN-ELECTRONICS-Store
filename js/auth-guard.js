// AN ELECTRONICS — Client-side Account & Security Utilities
// Note: Static/client-side storage is used for frontend continuity;
// production deployments should pair this with server-side TLS, rate limiting,
// and cryptographic password hashing (Argon2id / bcrypt).

const AN_AUTH_KEYS = {
  users: "anRegisteredUsers",
  profile: "anStoreProfile",
  session: "anStoreSession",
  returnTo: "anReturnAfterAuth",
  resetSuccess: "anPasswordResetSuccess",
  resetAccount: "anResetAccount",
  resetVerified: "anEmailVerifiedForReset"
};

/**
 * Escapes HTML special characters to prevent XSS when rendering user strings.
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Safely parses JSON from localStorage or sessionStorage.
 * @param {Storage} storage
 * @param {string} key
 * @param {unknown} fallback
 */
function safeReadJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn("Storage read error for key:", key, err);
    return fallback;
  }
}

/**
 * Safely writes JSON to storage with basic try/catch protection.
 * @param {Storage} storage
 * @param {string} key
 * @param {unknown} value
 */
function safeWriteJson(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn("Storage write error for key:", key, err);
    return false;
  }
}

/**
 * Generates a lightweight salted hash digest using SHA-256 when available,
 * with a deterministic fallback for non-secure contexts.
 * @param {string} password
 * @param {string} salt
 * @returns {Promise<string>}
 */
async function hashPasswordWithSalt(password, salt = "an_elec_salt_v1") {
  const input = `${salt}:${String(password)}`;
  try {
    if (window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const buffer = await window.crypto.subtle.digest("SHA-256", encoder.encode(input));
      const bytes = Array.from(new Uint8Array(buffer));
      return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch (err) {
    console.warn("WebCrypto unavailable, using fallback digest:", err);
  }

  // Fallback digest if crypto.subtle is restricted
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fb_${(hash >>> 0).toString(16)}`;
}

/**
 * Returns all registered user accounts from localStorage.
 * @returns {Array<Object>}
 */
function getRegisteredAccounts() {
  const list = safeReadJson(localStorage, AN_AUTH_KEYS.users, []);
  return Array.isArray(list) ? list : [];
}

/**
 * Checks if at least one user account has been registered on this browser/device.
 * @returns {boolean}
 */
function hasRegisteredAccount() {
  return getRegisteredAccounts().length > 0;
}

/**
 * Returns the active signed-in session or null if not signed in.
 * @returns {Object|null}
 */
function getCurrentSession() {
  const session = safeReadJson(localStorage, AN_AUTH_KEYS.session, null);
  if (!session || typeof session !== "object" || !session.signedIn || !session.email) {
    return null;
  }
  return session;
}

/**
 * Resolves where the Profile menu button should navigate:
 * - Signed in -> profile.html
 * - Registered account exists -> signin-account.html
 * - Brand-new user (no account registered yet) -> signup-account.html
 * @returns {string}
 */
function getProfileEntryTarget() {
  if (getCurrentSession()) {
    return "profile.html";
  }
  if (hasRegisteredAccount()) {
    return "signin-account.html";
  }
  return "signup-account.html";
}

/**
 * Verifies sign-in credentials against registered accounts.
 * Returns { ok: boolean, reason?: 'not_found' | 'bad_password' | 'invalid_input', user?: Object }
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>}
 */
async function authenticateUserCredentials(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!normalizedEmail || !rawPassword) {
    return { ok: false, reason: "invalid_input" };
  }

  const accounts = getRegisteredAccounts();
  const user = accounts.find(
    (acc) => acc && typeof acc.email === "string" && acc.email.trim().toLowerCase() === normalizedEmail
  );

  if (!user) {
    return { ok: false, reason: "not_found" };
  }

  const computedHash = await hashPasswordWithSalt(rawPassword, user.salt || "an_elec_salt_v1");
  const matchesHash = Boolean(user.passwordHash && user.passwordHash === computedHash);
  const matchesLegacyPlain = Boolean(user.password && user.password === rawPassword);

  if (!matchesHash && !matchesLegacyPlain) {
    return { ok: false, reason: "bad_password" };
  }

  // Upgrade legacy plain-text record if present
  if (!user.passwordHash && matchesLegacyPlain) {
    const salt = user.salt || "an_elec_salt_v1";
    user.salt = salt;
    user.passwordHash = await hashPasswordWithSalt(rawPassword, salt);
    delete user.password;
    const updated = accounts.map((acc) =>
      acc && acc.email && acc.email.trim().toLowerCase() === normalizedEmail ? user : acc
    );
    safeWriteJson(localStorage, AN_AUTH_KEYS.users, updated);
  }

  const sessionRecord = {
    signedIn: true,
    name: user.name || "Customer",
    email: user.email,
    phone: user.phone || "",
    address: user.address || "",
    signedInAt: new Date().toISOString()
  };

  safeWriteJson(localStorage, AN_AUTH_KEYS.session, sessionRecord);
  safeWriteJson(localStorage, AN_AUTH_KEYS.profile, {
    name: sessionRecord.name,
    email: sessionRecord.email,
    phone: sessionRecord.phone,
    address: sessionRecord.address
  });

  return { ok: true, user: sessionRecord };
}

/**
 * Signs out the active user session while preserving registered accounts.
 * @param {string} redirectTo
 */
function signOutCurrentUser(redirectTo = "signin-account.html") {
  try {
    localStorage.removeItem(AN_AUTH_KEYS.session);
  } catch (err) {
    console.warn("Failed to clear session:", err);
  }
  window.location.replace(redirectTo);
    }
