/**
 * Clinic Network — Prototype auth (client-side demo only)
 * NOTE: This is a front-end prototype. Passwords are stored as a demo hash in localStorage
 * and must be replaced by real server-side authentication in production.
 */
(function () {
  "use strict";

  const KEYS = {
    users: "clinic_users_v1",
    session: "clinic_session_v1",
    attempts: "clinic_login_attempts_v1",
    flash: "clinic_flash_v1",
  };

  const MAX_ATTEMPTS = 5;
  const LOCK_SECONDS = 60;
  const SESSION_MINUTES = 30;

  // Demo-only deterministic hash (not cryptographically secure).
  function hash(value) {
    let h1 = 0xdeadbeef ^ value.length;
    let h2 = 0x41c6ce57 ^ value.length;
    for (let i = 0; i < value.length; i++) {
      const ch = value.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  const SEED_USERS = [
    {
      id: "u-patient-sara",
      role: "patient",
      name: "Sara Ahmed",
      mobile: "01000000001",
      nationalId: "29801011234567",
      email: "",
      hospitalId: null,
      passwordHash: hash("Patient@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-patient-mariam",
      role: "patient",
      name: "Mariam Adel",
      mobile: "01000000002",
      nationalId: "29905051234567",
      email: "",
      hospitalId: null,
      passwordHash: hash("Patient@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-reception-shifa",
      role: "reception",
      name: "Huda Samir",
      mobile: "01000000021",
      nationalId: "",
      email: "reception@alshifa.test",
      hospitalId: "al-shifa",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-reception-city",
      role: "reception",
      name: "Rami Nabil",
      mobile: "01000000022",
      nationalId: "",
      email: "reception@citygeneral.test",
      hospitalId: "city-general",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-reception-mona",
      role: "reception",
      name: "Mona Hassan",
      mobile: "01000000011",
      nationalId: "",
      email: "reception@nilecare.test",
      hospitalId: "nile-care",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-nurse-omar",
      role: "nurse",
      name: "Omar Khaled",
      mobile: "01000000012",
      nationalId: "",
      email: "nurse@nilecare.test",
      hospitalId: "nile-care",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-admin-karim",
      role: "admin",
      name: "Dr. Karim Adel",
      mobile: "01000000013",
      nationalId: "",
      email: "admin@nilecare.test",
      hospitalId: "nile-care",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-nurse-shifa",
      role: "nurse",
      name: "Nour El Din",
      mobile: "01000000031",
      nationalId: "",
      email: "nurse@alshifa.test",
      hospitalId: "al-shifa",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-admin-shifa",
      role: "admin",
      name: "Dr. Hany Rashad",
      mobile: "01000000032",
      nationalId: "",
      email: "admin@alshifa.test",
      hospitalId: "al-shifa",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-nurse-city",
      role: "nurse",
      name: "Yara Adel",
      mobile: "01000000033",
      nationalId: "",
      email: "nurse@citygeneral.test",
      hospitalId: "city-general",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "u-admin-city",
      role: "admin",
      name: "Dr. Dina Magdy",
      mobile: "01000000034",
      nationalId: "",
      email: "admin@citygeneral.test",
      hospitalId: "city-general",
      passwordHash: hash("Staff@123"),
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  const DEMO_ACCOUNTS = {
    patient: { identifier: "01000000001", password: "Patient@123", label: "Patient · Sara Ahmed" },
    suspended: { identifier: "01000000002", password: "Patient@123", label: "Suspended patient · Mariam Adel" },
    reception: { identifier: "reception@nilecare.test", password: "Staff@123", label: "Reception · Nile Care" },
    nurse: { identifier: "nurse@nilecare.test", password: "Staff@123", label: "Nurse · Nile Care" },
    admin: { identifier: "admin@nilecare.test", password: "Staff@123", label: "Admin · Nile Care" },
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* storage may be unavailable (private mode) */
    }
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      /* ignore */
    }
  }

  function loadUsers() {
    let users = readJSON(KEYS.users, []);
    if (!Array.isArray(users)) users = [];
    let changed = false;
    SEED_USERS.forEach((seed) => {
      if (!users.some((u) => u.id === seed.id)) {
        users.push(Object.assign({}, seed));
        changed = true;
      }
    });
    if (changed) writeJSON(KEYS.users, users);
    return users;
  }

  function saveUsers(users) {
    writeJSON(KEYS.users, users);
  }

  function normalizeDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function normalizeIdentifier(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (raw.includes("@")) return raw.toLowerCase();
    return normalizeDigits(raw) || raw.toLowerCase();
  }

  function findUserByIdentifier(identifier) {
    const norm = normalizeIdentifier(identifier);
    if (!norm) return null;
    return (
      loadUsers().find((u) => {
        if (u.email && u.email.toLowerCase() === norm) return true;
        const digits = normalizeDigits(norm);
        if (!digits) return false;
        const mobile = normalizeDigits(u.mobile);
        const nid = normalizeDigits(u.nationalId);
        return (mobile && mobile === digits) || (nid && nid === digits);
      }) || null
    );
  }

  function publicUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      role: user.role,
      name: user.name,
      mobile: user.mobile || "",
      nationalId: user.nationalId || "",
      email: user.email || "",
      hospitalId: user.hospitalId || null,
    };
  }

  function getAttempts() {
    return readJSON(KEYS.attempts, {});
  }

  function saveAttempts(attempts) {
    writeJSON(KEYS.attempts, attempts);
  }

  function lockRemaining(attemptKey) {
    const attempts = getAttempts();
    const entry = attempts[attemptKey];
    if (!entry || !entry.lockUntil) return 0;
    const remaining = Math.ceil((entry.lockUntil - Date.now()) / 1000);
    if (remaining <= 0) {
      delete attempts[attemptKey];
      saveAttempts(attempts);
      return 0;
    }
    return remaining;
  }

  function registerFailure(attemptKey) {
    const attempts = getAttempts();
    const entry = attempts[attemptKey] || { count: 0, lockUntil: 0 };
    entry.count = (entry.count || 0) + 1;
    let locked = false;
    if (entry.count >= MAX_ATTEMPTS) {
      entry.lockUntil = Date.now() + LOCK_SECONDS * 1000;
      entry.count = 0;
      locked = true;
    }
    attempts[attemptKey] = entry;
    saveAttempts(attempts);
    return { locked: locked };
  }

  function clearFailures(attemptKey) {
    const attempts = getAttempts();
    if (attempts[attemptKey]) {
      delete attempts[attemptKey];
      saveAttempts(attempts);
    }
  }

  function setFlash(type, message) {
    try {
      sessionStorage.setItem(KEYS.flash, JSON.stringify({ type: type, message: message }));
    } catch (err) {
      /* ignore */
    }
  }

  function getFlash() {
    try {
      const raw = sessionStorage.getItem(KEYS.flash);
      if (!raw) return null;
      sessionStorage.removeItem(KEYS.flash);
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  let lastSessionFlashSet = false;

  function getSession() {
    lastSessionFlashSet = false;
    const session = readJSON(KEYS.session, null);
    if (!session) return null;
    const now = Date.now();
    if (!session.expiresAt || session.expiresAt <= now) {
      remove(KEYS.session);
      setFlash("warning", "Your session has expired. Please sign in again.");
      lastSessionFlashSet = true;
      return null;
    }
    const account = loadUsers().find((u) => u.id === session.userId);
    if (!account || account.active === false) {
      remove(KEYS.session);
      setFlash("warning", "This account is no longer active. Please contact your hospital administrator.");
      lastSessionFlashSet = true;
      return null;
    }
    // Sliding inactivity window: refresh expiry after a minute of activity.
    if (!session.lastActivity || now - session.lastActivity > 60 * 1000) {
      session.lastActivity = now;
      session.expiresAt = now + SESSION_MINUTES * 60 * 1000;
      writeJSON(KEYS.session, session);
    }
    return session;
  }

  function createSession(user) {
    const now = Date.now();
    const session = {
      userId: user.id,
      name: user.name,
      role: user.role,
      hospitalId: user.hospitalId || null,
      issuedAt: now,
      lastActivity: now,
      expiresAt: now + SESSION_MINUTES * 60 * 1000,
    };
    writeJSON(KEYS.session, session);
    return session;
  }

  function login(identifier, password) {
    const key = normalizeIdentifier(identifier);
    if (!key || !password) {
      return { ok: false, error: "missing" };
    }
    const remaining = lockRemaining(key);
    if (remaining > 0) {
      return { ok: false, error: "locked", remainingSeconds: remaining };
    }
    const user = findUserByIdentifier(identifier);
    if (!user || user.passwordHash !== hash(password)) {
      const result = registerFailure(key);
      if (result.locked) {
        return { ok: false, error: "locked", remainingSeconds: LOCK_SECONDS };
      }
      return { ok: false, error: "invalid", attemptsLeft: MAX_ATTEMPTS - (getAttempts()[key]?.count || 0) };
    }
    if (user.active === false) {
      return { ok: false, error: "inactive" };
    }
    clearFailures(key);
    const session = createSession(user);
    return { ok: true, user: publicUser(user), session: session };
  }

  function register(payload) {
    const name = String(payload.name || "").trim();
    const mobile = normalizeDigits(payload.mobile);
    const nationalId = normalizeDigits(payload.nationalId);
    const password = String(payload.password || "");
    const errors = {};

    if (name.length < 3) errors.name = "Enter your full name (at least 3 characters).";
    if (!mobile && !nationalId) {
      errors.identifier = "Enter a mobile number or a national ID to create your account.";
    }
    if (mobile && !/^01[0125][0-9]{8}$/.test(mobile)) {
      errors.mobile = "Enter a valid 11-digit Egyptian mobile number.";
    }
    if (nationalId && !/^[23][0-9]{13}$/.test(nationalId)) {
      errors.nationalId = "Enter a valid 14-digit national ID.";
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = "Password must be at least 8 characters and include letters and numbers.";
    }

    const users = loadUsers();
    if (mobile && users.some((u) => normalizeDigits(u.mobile) === mobile)) {
      errors.mobile = "This mobile number is already registered.";
    }
    if (nationalId && users.some((u) => normalizeDigits(u.nationalId) === nationalId)) {
      errors.nationalId = "This national ID is already registered.";
    }
    if (Object.keys(errors).length) return { ok: false, errors: errors };

    const user = {
      id: "u-" + Date.now(),
      role: "patient",
      name: name,
      mobile: mobile,
      nationalId: nationalId,
      email: "",
      hospitalId: null,
      passwordHash: hash(password),
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    const session = createSession(user);
    return { ok: true, user: publicUser(user), session: session };
  }

  function logout() {
    remove(KEYS.session);
  }

  function findUserById(userId) {
    const user = loadUsers().find((u) => u.id === userId);
    return user ? publicUser(user) : null;
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session) return null;
    return findUserById(session.userId);
  }

  function auditPatient(action, details, user) {
    try {
      if (!user || user.role !== "patient") return;
      if (window.ClinicAudit && window.ClinicAudit.log) {
        window.ClinicAudit.log(action, "Patient: " + user.name, details, {
          userId: user.id,
          userName: user.name,
          role: "patient",
          hospitalId: null,
        });
      }
    } catch (err) { /* audit must never block the flow */ }
  }

  function updateProfile(userId, payload) {
    const users = loadUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, errors: { general: "Account not found." } };

    const name = String(payload.name || "").trim();
    const mobile = normalizeDigits(payload.mobile);
    const nationalId = normalizeDigits(payload.nationalId);
    const errors = {};

    if (name.length < 3) errors.name = "Enter your full name (at least 3 characters).";
    if (!mobile && !nationalId) {
      errors.identifier = "Keep at least one identifier: a mobile number or a national ID.";
      errors.mobile = errors.identifier;
    }
    if (mobile && !/^01[0125][0-9]{8}$/.test(mobile)) {
      errors.mobile = "Enter a valid 11-digit Egyptian mobile number.";
    }
    if (nationalId && !/^[23][0-9]{13}$/.test(nationalId)) {
      errors.nationalId = "Enter a valid 14-digit national ID.";
    }
    if (mobile && users.some((u) => u.id !== userId && normalizeDigits(u.mobile) === mobile)) {
      errors.mobile = "This mobile number is already registered to another account.";
    }
    if (nationalId && users.some((u) => u.id !== userId && normalizeDigits(u.nationalId) === nationalId)) {
      errors.nationalId = "This national ID is already registered to another account.";
    }
    if (Object.keys(errors).length) return { ok: false, errors: errors };

    user.name = name;
    user.mobile = mobile;
    user.nationalId = nationalId;
    saveUsers(users);

    const session = readJSON(KEYS.session, null);
    if (session && session.userId === userId) {
      session.name = name;
      writeJSON(KEYS.session, session);
    }
    auditPatient("UPDATE_PATIENT_PROFILE", "Updated personal profile details (name/identifiers) after ownership verification.", user);
    return { ok: true, user: publicUser(user) };
  }

  function changePassword(userId, currentPassword, newPassword) {
    const users = loadUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, errors: { general: "Account not found." } };
    const errors = {};
    if (!currentPassword || user.passwordHash !== hash(currentPassword)) {
      errors.current = "Current password is incorrect.";
    }
    if (!newPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      errors.next = "New password must be at least 8 characters and include letters and numbers.";
    } else if (currentPassword && currentPassword === newPassword) {
      errors.next = "New password must be different from the current password.";
    }
    if (Object.keys(errors).length) return { ok: false, errors: errors };
    user.passwordHash = hash(newPassword);
    saveUsers(users);
    auditPatient("CHANGE_PATIENT_PASSWORD", "Changed account password from Profile & Security.", user);
    return { ok: true };
  }

  function listStaff(hospitalId) {
    return loadUsers()
      .filter((u) => u.hospitalId === hospitalId && (u.role === "reception" || u.role === "nurse"))
      .map((u) => Object.assign(publicUser(u), { active: u.active !== false, createdAt: u.createdAt || null }));
  }

  function createStaff(payload) {
    const users = loadUsers();
    const errors = {};
    const name = String(payload.name || "").trim();
    const email = String(payload.email || "").trim().toLowerCase();
    const mobile = normalizeDigits(payload.mobile);
    const role = payload.role;
    const password = String(payload.password || "");
    const hospitalId = payload.hospitalId;
    if (name.length < 3) errors.name = "Enter the staff member's full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid work email.";
    if (role !== "reception" && role !== "nurse") errors.role = "Role must be Reception or Nurse.";
    if (!hospitalId) errors.role = "Hospital is required.";
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) errors.password = "Password must be at least 8 characters and include letters and numbers.";
    if (email && users.some((u) => (u.email || "").toLowerCase() === email)) errors.email = "This email is already used by another account.";
    if (mobile && users.some((u) => normalizeDigits(u.mobile) === mobile)) errors.mobile = "This mobile number is already used by another account.";
    if (Object.keys(errors).length) return { ok: false, errors: errors };
    const user = {
      id: "u-" + role + "-" + Date.now().toString(36),
      role: role, name: name, mobile: mobile, nationalId: "", email: email, hospitalId: hospitalId,
      passwordHash: hash(password), active: true, createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    return { ok: true, user: Object.assign(publicUser(user), { active: true, createdAt: user.createdAt }) };
  }

  function updateStaff(userId, payload, hospitalId) {
    const users = loadUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, errors: { general: "Account not found." } };
    if (user.hospitalId !== hospitalId || (user.role !== "reception" && user.role !== "nurse")) {
      return { ok: false, errors: { general: "You can only manage Reception and Nurse accounts of your own hospital." } };
    }
    const errors = {};
    const name = String(payload.name != null ? payload.name : user.name).trim();
    const email = String(payload.email != null ? payload.email : user.email || "").trim().toLowerCase();
    const mobile = payload.mobile != null ? normalizeDigits(payload.mobile) : normalizeDigits(user.mobile);
    if (name.length < 3) errors.name = "Enter the staff member's full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid work email.";
    if (email && users.some((u) => u.id !== userId && (u.email || "").toLowerCase() === email)) errors.email = "This email is already used by another account.";
    if (mobile && users.some((u) => u.id !== userId && normalizeDigits(u.mobile) === mobile)) errors.mobile = "This mobile number is already used by another account.";
    if (Object.keys(errors).length) return { ok: false, errors: errors };
    user.name = name;
    user.email = email;
    user.mobile = mobile;
    if (payload.active != null) user.active = !!payload.active;
    saveUsers(users);
    return { ok: true, user: Object.assign(publicUser(user), { active: user.active !== false, createdAt: user.createdAt || null }) };
  }

  function resetPassword(userId, newPassword) {
    const users = loadUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, errors: { general: "Account not found." } };
    if (!newPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return { ok: false, errors: { password: "Password must be at least 8 characters and include letters and numbers." } };
    }
    user.passwordHash = hash(newPassword);
    saveUsers(users);
    const attempts = getAttempts();
    [user.mobile, user.nationalId, user.email].filter(Boolean).forEach((id) => {
      delete attempts[normalizeIdentifier(id)];
    });
    saveAttempts(attempts);
    auditPatient("RESET_PATIENT_PASSWORD", "Reset account password after identifier and verification-code check.", user);
    return { ok: true };
  }

  function requireRole(role) {
    const session = getSession();
    if (!session) {
      if (!lastSessionFlashSet) setFlash("warning", "Please sign in to continue.");
      const next = encodeURIComponent(window.location.pathname.split("/").pop() + window.location.search);
      window.location.replace("login.html?next=" + next);
      return null;
    }
    if (role && session.role !== role) {
      window.location.replace("403.html");
      return null;
    }
    return session;
  }

  function bindLogout() {
    document.querySelectorAll("[data-logout]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        logout();
        window.location.href = "index.html";
      });
    });
  }

  function portalForRole(role) {
    if (role === "patient") return "patient-dashboard.html";
    if (role === "reception") return "reception-dashboard.html";
    if (role === "nurse") return "nurse-dashboard.html";
    if (role === "admin") return "admin-dashboard.html";
    return "index.html";
  }

  function renderAuthNav() {
    const session = getSession();
    const cta = document.querySelector("[data-auth-cta]");
    const registerLink = document.querySelector("[data-auth-register]");

    if (!cta) return;
    if (session) {
      cta.textContent = "Sign Out";
      cta.setAttribute("href", "#!");
      cta.dataset.authBound = "1";
      cta.addEventListener("click", function (e) {
        e.preventDefault();
        logout();
        if (window.UI && window.UI.toast) {
          window.UI.toast("You have been signed out.", "success", "Signed out");
        }
        window.setTimeout(function () {
          window.location.reload();
        }, 450);
      });
      if (registerLink) {
        registerLink.textContent = "My Portal";
        registerLink.setAttribute("href", portalForRole(session.role));
      }
    }
  }

  window.ClinicAuth = {
    MAX_ATTEMPTS: MAX_ATTEMPTS,
    LOCK_SECONDS: LOCK_SECONDS,
    SESSION_MINUTES: SESSION_MINUTES,
    DEMO_ACCOUNTS: DEMO_ACCOUNTS,
    login: login,
    register: register,
    logout: logout,
    getSession: getSession,
    findUserByIdentifier: findUserByIdentifier,
    findUserById: findUserById,
    publicUser: publicUser,
    getCurrentUser: getCurrentUser,
    updateProfile: updateProfile,
    changePassword: changePassword,
    resetPassword: resetPassword,
    listStaff: listStaff,
    createStaff: createStaff,
    updateStaff: updateStaff,
    requireRole: requireRole,
    lockRemaining: lockRemaining,
    setFlash: setFlash,
    getFlash: getFlash,
    portalForRole: portalForRole,
    renderAuthNav: renderAuthNav,
  };

  document.addEventListener("DOMContentLoaded", function () {
    renderAuthNav();
    bindLogout();
  });
})();
