/**
 * Clinic Network — Reception portal, bookings board, patients, suspended list,
 * resource requests lifecycle and notifications (Phase 4).
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const AUTH = window.ClinicAuth;
  const P = window.ClinicPatient;
  if (!D || !AUTH) return;

  const esc = D.escapeHtml;
  const KEYS = {
    bookings: "clinic_bookings_v1",
    requests: "clinic_requests_v1",
    notifications: "clinic_notifications_v1",
    patients: "clinic_patients_v1",
    visits: "clinic_visits_v1",
    resets: "clinic_noshow_resets_v1",
    boardSeed: "clinic_reception_board_seed_v1",
    patientsSeed: "clinic_reception_patients_seed_v1",
    requestsSeed: "clinic_reception_requests_seed_v1",
  };

  const HOLD_MINUTES = 10;
  const HOLD_WARN_SECONDS = 300;
  const DEFAULT_VALIDITY_MINUTES = { normal: 30, emergency: 15 };
  const ATTACH_RETENTION_DAYS = 7;
  const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

  function validityMinutes(urgency) {
    const key = urgency === "emergency" ? "emergency" : "normal";
    const settings = D.getSystemSettings ? D.getSystemSettings() : null;
    const configured = settings && settings.requestValidity ? Number(settings.requestValidity[key]) : NaN;
    return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_VALIDITY_MINUTES[key];
  }

  function validityMinutesForRequest(r) {
    const ms = new Date(r.expiresAt).getTime() - new Date(r.createdAt).getTime();
    if (Number.isFinite(ms) && ms > 0) return Math.max(1, Math.round(ms / 60000));
    return validityMinutes(r.urgency);
  }

  const RESOURCE_TYPES = [
    { id: "bed", name: "سرير", icon: "bi-hospital", categories: [
      { id: "standard", name: "سرير عادي" },
      { id: "icu", name: "سرير عناية مركزة" },
      { id: "emergency", name: "سرير طوارئ" },
    ]},
    { id: "blood", name: "الدم", icon: "bi-droplet", categories: BLOOD_GROUPS.map((g) => ({ id: g, name: g })) },
    { id: "platelets", name: "الصفائح", icon: "bi-capsule", categories: BLOOD_GROUPS.map((g) => ({ id: g, name: g })) },
  ];

  // Demo stock (Phase 5 will replace this with the admin-managed inventory UI).
  const STOCK = {
    "nile-care": {
      bed: { standard: 24, icu: 4, emergency: 6 },
      blood: { "A+": 10, "A-": 4, "B+": 8, "B-": 2, "AB+": 3, "AB-": 1, "O+": 12, "O-": 3 },
      platelets: { "A+": 5, "A-": 2, "B+": 4, "B-": 1, "AB+": 2, "AB-": 0, "O+": 6, "O-": 2 },
    },
    "al-shifa": {
      bed: { standard: 18, icu: 2, emergency: 4 },
      blood: { "A+": 6, "A-": 2, "B+": 10, "B-": 3, "AB+": 2, "AB-": 0, "O+": 8, "O-": 4 },
      platelets: { "A+": 3, "A-": 1, "B+": 5, "B-": 1, "AB+": 1, "AB-": 0, "O+": 4, "O-": 1 },
    },
    "city-general": {
      bed: { standard: 30, icu: 6, emergency: 8 },
      blood: { "A+": 12, "A-": 5, "B+": 4, "B-": 1, "AB+": 4, "AB-": 2, "O+": 9, "O-": 2 },
      platelets: { "A+": 6, "A-": 2, "B+": 2, "B-": 1, "AB+": 2, "AB-": 1, "O+": 8, "O-": 3 },
    },
  };

  /* ------------------------------------------------------------------
     Basic helpers
  ------------------------------------------------------------------ */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* ignore */ }
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function dateKeyOf(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }
  function todayKey() { return dateKeyOf(new Date()); }
  function formatDateTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }) + " · " +
      d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });
  }
  function formatTimeShort(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });
  }
  function formatDateTimeLong(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "short", day: "numeric", month: "short" }) + " · " +
      d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });
  }
  function minutesToLabel(min) { return D.formatMinutes(min); }
  function moneyLabel() { return ""; }
  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }
  function alertBox(type, message) {
    const icons = { info: "bi-info-circle", success: "bi-check-circle", warning: "bi-exclamation-triangle", danger: "bi-x-circle", emergency: "bi-exclamation-octagon" };
    const kind = icons[type] ? type : "info";
    return '<div class="ui-alert ui-alert-' + kind + '" role="alert"><i class="bi ' + icons[kind] + '"></i><div>' + message + "</div></div>";
  }
  function toast(message, variant, title) {
    if (window.UI && window.UI.toast) window.UI.toast(message, variant || "info", title);
  }
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }
  function resourceTypeMeta(typeId) {
    return RESOURCE_TYPES.find((t) => t.id === typeId) || RESOURCE_TYPES[0];
  }
  function categoryLabel(typeId, category) {
    const t = resourceTypeMeta(typeId);
    const c = t.categories.find((x) => x.id === category);
    return c ? c.name : category;
  }
  function resourceLabel(typeId, category) {
    return resourceTypeMeta(typeId).name + " · " + categoryLabel(typeId, category);
  }
  function urgencyBadge(urgency) {
    return urgency === "emergency"
      ? '<span class="ui-badge ui-badge-emergency"><i class="bi bi-exclamation-octagon"></i> طوارئ</span>'
      : '<span class="ui-badge ui-badge-neutral">عادي</span>';
  }
  const STATUS_CLASS = {
    BOOKED: "info", CONFIRMED: "success", NO_SHOW: "warning", CANCELLED: "neutral",
    PENDING: "neutral", AWAITING_CONFIRMATION: "info", REJECTED: "danger", EXPIRED: "neutral",
    OFFERED: "info", ON_HOLD: "warning", UNAVAILABLE: "emergency", RELEASED: "neutral", CLOSED: "neutral",
  };
  const STATUS_LABELS = {
    BOOKED: "محجوز", CONFIRMED: "مؤكد", NO_SHOW: "عدم حضور", CANCELLED: "ملغي",
    PENDING: "قيد الانتظار", AWAITING_CONFIRMATION: "بانتظار التأكيد", REJECTED: "مرفوض", EXPIRED: "منتهي",
    OFFERED: "عرض مقدم", ON_HOLD: "مجمّد", UNAVAILABLE: "غير متاح", RELEASED: "تم تحريره", CLOSED: "مغلق",
    ACTIVE: "نشط", SUSPENDED: "موقوف", INACTIVE: "غير نشط",
  };
  function statusBadge(status, labelOverride) {
    const cls = STATUS_CLASS[status] || "neutral";
    const icon = status === "OFFERED" ? '<span class="ui-dot"></span>' :
      status === "emergency" ? '<i class="bi bi-exclamation-octagon"></i>' : '<span class="ui-dot"></span>';
    return '<span class="ui-badge ui-badge-' + cls + '">' + icon + esc(labelOverride || STATUS_LABELS[status] || status) + "</span>";
  }
  function hospitalName(id) {
    const h = D.getHospital(id);
    return h ? h.name : id;
  }
  function getHospitalOrFallback(id) {
    return D.getHospital(id) || D.HOSPITALS[0];
  }

  /* ------------------------------------------------------------------
     Generic modal helper (dynamic, no static markup required)
  ------------------------------------------------------------------ */
  function openModal(opts) {
    const backdrop = document.createElement("div");
    backdrop.className = "ui-modal-backdrop open";
    backdrop.setAttribute("aria-hidden", "false");
    backdrop.innerHTML =
      '<div class="ui-modal' + (opts.large ? " ui-modal-lg" : "") + '" role="dialog" aria-modal="true" aria-labelledby="rModalTitle">' +
      '<div class="ui-modal-header"><h3 class="ui-modal-title" id="rModalTitle">' + (opts.title || "") + "</h3>" +
      '<button class="ui-close" type="button" data-rclose aria-label="إغلاق النافذة"><i class="bi bi-x-lg"></i></button></div>' +
      '<div class="ui-modal-body">' + (opts.body || "") + "</div>" +
      (opts.footer ? '<div class="ui-modal-footer">' + opts.footer + "</div>" : "") +
      "</div>";
    function close() {
      backdrop.remove();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelectorAll("[data-rclose]").forEach((b) => b.addEventListener("click", close));
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
    document.body.style.overflow = "hidden";
    const focusable = backdrop.querySelector("button, a, input, select, textarea");
    if (focusable) focusable.focus();
    return {
      backdrop: backdrop,
      close: close,
      $: (sel) => backdrop.querySelector(sel),
      $$: (sel) => Array.from(backdrop.querySelectorAll(sel)),
    };
  }

  /* ------------------------------------------------------------------
     Reception portal shell
  ------------------------------------------------------------------ */
  function navItem(href, icon, label, active, badge) {
    return (
      '<a class="app-nav-link' + (active ? " active" : "") + '" href="' + esc(href) + '"' + (active ? ' aria-current="page"' : "") + '>' +
      '<i class="bi ' + icon + '" aria-hidden="true"></i><span>' + esc(label) + "</span>" +
      (badge && badge.text ? '<span class="ui-badge ui-badge-sm ui-badge-' + badge.variant + '">' + esc(String(badge.text)) + "</span>" : "") +
      "</a>"
    );
  }

  function renderReceptionShell(session, active, title, subtitle) {
    const shell = document.getElementById("appShell");
    if (!shell) return;
    const hospital = getHospitalOrFallback(session.hospitalId);
    const user = AUTH.getCurrentUser() || { name: session.name };
    const unread = getNotifications(session.hospitalId).filter((n) => !n.read).length;
    const requests = loadRequests();
    const activeIncoming = requests.reduce((count, r) => {
      const copy = r.copies.find((c) => c.hospitalId === hospital.id);
      return count + (copy && copy.status === "PENDING" ? 1 : 0);
    }, 0);

    const sidebar = document.getElementById("receptionSidebar");
    if (sidebar) {
      sidebar.innerHTML =
        '<a href="index.html" class="app-brand"><span class="brand-mark"><i class="bi bi-hospital" aria-hidden="true"></i></span>' +
        '<span class="brand-text">كلينك<small>بوابة الاستقبال</small></span></a>' +
        '<div class="app-role-preview" style="padding-bottom:8px"><span class="ui-label">المستشفى</span>' +
        '<div class="app-context" style="width:100%;justify-content:flex-start;white-space:normal"><i class="bi bi-buildings"></i><span>' + esc(hospital.name) + "</span></div></div>" +
        '<nav class="app-nav" aria-label="تنقل بوابة الاستقبال">' +
        '<div class="app-nav-section">الاستقبال</div>' +
        navItem("reception-dashboard.html", "bi-kanban", "لوحة اليوم", active === "dashboard") +
        navItem("reception-search.html", "bi-search", "البحث عن حجز", active === "search") +
        navItem("reception-offline-booking.html", "bi-calendar-plus", "حجز أوفلاين", active === "offline") +
        navItem("reception-patients.html", "bi-people", "المرضى", active === "patients") +
        navItem("reception-suspended.html", "bi-person-dash", "قائمة الموقوفين", active === "suspended") +
        '<div class="app-nav-section">الموارد</div>' +
        navItem("reception-requests.html", "bi-box-seam", "طلبات الموارد", active === "requests") +
        navItem("reception-inbox.html", "bi-inbox", "صندوق الوارد", active === "inbox", activeIncoming ? { text: activeIncoming, variant: "info" } : null) +
        navItem("reception-notifications.html", "bi-bell", "الإشعارات", active === "notifications", unread ? { text: unread, variant: "danger" } : null) +
        "</nav>" +
        '<div class="app-sidebar-footer">مسجل الدخول باسم <strong id="receptionSidebarName">' + esc(user.name) + "</strong></div>";
    }

    const topbar = document.getElementById("receptionTopbar");
    if (topbar) {
      topbar.innerHTML =
        '<button class="app-menu-btn" type="button" aria-label="تبديل القائمة" aria-expanded="false" aria-controls="receptionSidebar"><i class="bi bi-list" aria-hidden="true"></i></button>' +
        '<div class="app-topbar-title"><h1>' + esc(title) + "</h1><small>" + esc(subtitle) + "</small></div>" +
        '<div class="app-topbar-spacer"></div>' +
        '<span class="app-context"><i class="bi bi-hospital" aria-hidden="true"></i><span>' + esc(hospital.name) + "</span></span>" +
        '<a class="icon-btn" href="reception-notifications.html" aria-label="الإشعارات' + (unread ? " (" + unread + " غير مقروء)" : "") + '"><i class="bi bi-bell" aria-hidden="true"></i>' + (unread ? '<span class="icon-count" aria-hidden="true">' + unread + "</span>" : "") + "</a>" +
        '<div class="user-menu">' +
        '<button class="user-menu-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="user-avatar" aria-hidden="true">' + esc(initials(user.name)) + "</span>" +
        '<span class="user-meta"><strong>' + esc(user.name) + "</strong><small>الاستقبال</small></span>" +
        '<i class="bi bi-chevron-down" aria-hidden="true"></i></button>' +
        '<div class="user-menu-list" role="menu">' +
        '<a href="reception-dashboard.html" role="menuitem"><i class="bi bi-kanban" aria-hidden="true"></i> لوحة اليوم</a>' +
        '<a href="reception-notifications.html" role="menuitem"><i class="bi bi-bell" aria-hidden="true"></i> الإشعارات' + (unread ? " (" + unread + ")" : "") + "</a>" +
        '<a href="index.html" role="menuitem"><i class="bi bi-house" aria-hidden="true"></i> الموقع العام</a>' +
        '<div class="divider" role="separator"></div>' +
        '<button type="button" role="menuitem" data-logout><i class="bi bi-box-arrow-right" aria-hidden="true"></i> تسجيل الخروج</button>' +
        "</div></div>";
    }

    const menuBtn = shell.querySelector(".app-menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        const open = shell.classList.toggle("sidebar-open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      shell.querySelectorAll("[data-sidebar-close]").forEach((el) => el.addEventListener("click", () => {
        shell.classList.remove("sidebar-open");
        menuBtn.setAttribute("aria-expanded", "false");
      }));
    }
    shell.querySelectorAll(".user-menu").forEach((menu) => {
      const btn = menu.querySelector(".user-menu-btn");
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      menu.addEventListener("click", (e) => e.stopPropagation());
    });
    document.addEventListener("click", () => shell.querySelectorAll(".user-menu.open").forEach((m) => m.classList.remove("open")));
    shell.querySelectorAll("[data-logout]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.preventDefault();
      AUTH.logout();
      window.location.href = "index.html";
    }));
  }

  function initials(name) {
    return String(name || "").replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  }

  /* ------------------------------------------------------------------
     Bookings & storage helpers
  ------------------------------------------------------------------ */
  function loadBookings() {
    const list = readJSON(KEYS.bookings, []);
    return Array.isArray(list) ? list : [];
  }
  function saveBookings(list) { writeJSON(KEYS.bookings, list); }
  function loadRequests() {
    const list = readJSON(KEYS.requests, []);
    return Array.isArray(list) ? list : [];
  }
  function saveRequests(list) { writeJSON(KEYS.requests, list); }
  function getNotifications(hospitalId) {
    const list = readJSON(KEYS.notifications, []);
    return (Array.isArray(list) ? list : []).filter((n) => n.hospitalId === hospitalId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  function saveNotifications(list) { writeJSON(KEYS.notifications, list); }
  function addNotification(hospitalId, data) {
    const list = readJSON(KEYS.notifications, []);
    const arr = Array.isArray(list) ? list : [];
    arr.push(Object.assign({
      id: "ntf-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      hospitalId: hospitalId,
      type: "info",
      urgency: "normal",
      title: "إشعار",
      text: "",
      requestId: null,
      createdAt: new Date().toISOString(),
      read: false,
    }, data));
    saveNotifications(arr);
  }
  function loadPatients() {
    const list = readJSON(KEYS.patients, []);
    return Array.isArray(list) ? list : [];
  }
  function savePatients(list) { writeJSON(KEYS.patients, list); }
  function loadVisitsStored() {
    const list = readJSON(KEYS.visits, []);
    return Array.isArray(list) ? list : [];
  }
  function saveVisitsStored(list) { writeJSON(KEYS.visits, list); }

  /* ------------------------------------------------------------------
     Seeding for demo hospital data
  ------------------------------------------------------------------ */
  function ensureReceptionSeed() {
    ensureBoardSeed();
    ensurePatientsSeed();
    ensureRequestsSeed();
    // Make sure the patient demo records (e.g. Mariam's No-Show history) are merged into the shared bookings store.
    if (P && P.getBookings) P.getBookings("__seed_merge__");
  }

  function ensureBoardSeed() {
    if (readJSON(KEYS.boardSeed, false)) return;
    const bookings = loadBookings();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const futureMin = (offset) => Math.min(1439, nowMin + offset);
    const pastMin = (offset) => Math.max(0, nowMin - offset);
    const key = todayKey();
    const mk = (data) => Object.assign({
      id: "rseed-" + Math.random().toString(36).slice(2, 8),
      patientId: null,
      patientName: "",
      patientMobile: "",
      patientNationalId: "",
      dateKey: key,
      timeLabel: D.formatMinutes(data.minutes || 0),
      dayLabel: D.formatDateLong(D.parseDateKey(key)),
      channel: "offline",
      status: "BOOKED",
      createdAt: new Date(now.getTime() - 3600000).toISOString(),
    }, data);
    const seeds = [
      mk({ id: "rseed-nc-1", bookingNo: "BK-30001", patientId: "u-patient-sara", patientName: "سارة أحمد", patientMobile: "01000000001", patientNationalId: "29801011234567", doctorId: "d-karim-adel", hospitalId: "nile-care", minutes: futureMin(40), status: "BOOKED", channel: "online" }),
      mk({ id: "rseed-nc-2", bookingNo: "BK-30002", patientName: "حسن محمود", patientMobile: "01234567890", doctorId: "d-nadia-sami", hospitalId: "nile-care", minutes: pastMin(25), status: "CONFIRMED", channel: "offline", confirmedAt: new Date(now.getTime() - 30 * 60000).toISOString() }),
      mk({ id: "rseed-nc-3", bookingNo: "BK-30003", patientName: "منى علي", patientMobile: "01111111111", doctorId: "d-hana-fouad", hospitalId: "nile-care", minutes: pastMin(55), status: "NO_SHOW", channel: "online" }),
      mk({ id: "rseed-nc-4", bookingNo: "BK-30004", patientName: "يوسف تامر", patientMobile: "01555555555", doctorId: "d-karim-adel", hospitalId: "nile-care", minutes: pastMin(80), status: "CANCELLED", channel: "offline", cancelledAt: new Date(now.getTime() - 100 * 60000).toISOString() }),
      mk({ id: "rseed-nc-5", bookingNo: "BK-30005", patientName: "ليلى إبراهيم", patientMobile: "01022222222", doctorId: "d-nadia-sami", hospitalId: "nile-care", minutes: futureMin(75), status: "BOOKED", channel: "online" }),
      mk({ id: "rseed-as-1", bookingNo: "BK-30011", patientName: "كريم مصطفى", patientMobile: "01288887777", doctorId: "d-tarek-fouad", hospitalId: "al-shifa", minutes: futureMin(30), status: "BOOKED", channel: "offline" }),
      mk({ id: "rseed-as-2", bookingNo: "BK-30012", patientName: "سلمى أشرف", patientMobile: "01033334444", doctorId: "d-mariam-hassan", hospitalId: "al-shifa", minutes: pastMin(20), status: "CONFIRMED", channel: "offline", confirmedAt: new Date(now.getTime() - 25 * 60000).toISOString() }),
      mk({ id: "rseed-as-3", bookingNo: "BK-30013", patientName: "عادل سامي", patientMobile: "01277776666", doctorId: "d-yasmin-nabil", hospitalId: "al-shifa", minutes: pastMin(60), status: "NO_SHOW", channel: "online" }),
      mk({ id: "rseed-cg-1", bookingNo: "BK-30021", patientName: "فريدة علي", patientMobile: "01044445555", doctorId: "d-sherif-amin", hospitalId: "city-general", minutes: futureMin(35), status: "BOOKED", channel: "online" }),
      mk({ id: "rseed-cg-2", bookingNo: "BK-30022", patientName: "محمود عيد", patientMobile: "01166667777", doctorId: "d-laila-omar", hospitalId: "city-general", minutes: pastMin(30), status: "CONFIRMED", channel: "offline", confirmedAt: new Date(now.getTime() - 35 * 60000).toISOString() }),
      mk({ id: "rseed-cg-3", bookingNo: "BK-30023", patientName: "نهى طارق", patientMobile: "01055556666", doctorId: "d-ahmed-salem", hospitalId: "city-general", minutes: pastMin(70), status: "CANCELLED", channel: "online", cancelledAt: new Date(now.getTime() - 90 * 60000).toISOString() }),
    ];
    const existingIds = new Set(bookings.map((b) => b.id));
    seeds.forEach((b) => { if (!existingIds.has(b.id)) bookings.push(b); });
    saveBookings(bookings);
    writeJSON(KEYS.boardSeed, true);
  }

  function ensurePatientsSeed() {
    if (readJSON(KEYS.patientsSeed, false)) return;
    const list = loadPatients();
    const nowIso = new Date().toISOString();
    const seeds = [
      { id: "pat-1", hospitalId: "nile-care", name: "سارة أحمد", mobile: "01000000001", nationalId: "29801011234567", linkedUserId: "u-patient-sara", createdAt: nowIso },
      { id: "pat-2", hospitalId: "nile-care", name: "مريم عادل", mobile: "01000000002", nationalId: "29905051234567", linkedUserId: "u-patient-mariam", createdAt: nowIso },
      { id: "pat-3", hospitalId: "nile-care", name: "حسن محمود", mobile: "01234567890", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-4", hospitalId: "nile-care", name: "منى علي", mobile: "01111111111", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-5", hospitalId: "nile-care", name: "ليلى إبراهيم", mobile: "01022222222", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-6", hospitalId: "al-shifa", name: "كريم مصطفى", mobile: "01288887777", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-7", hospitalId: "al-shifa", name: "سلمى أشرف", mobile: "01033334444", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-8", hospitalId: "city-general", name: "فريدة علي", mobile: "01044445555", nationalId: "", linkedUserId: "", createdAt: nowIso },
      { id: "pat-9", hospitalId: "city-general", name: "محمود عيد", mobile: "01166667777", nationalId: "", linkedUserId: "", createdAt: nowIso },
    ];
    const ids = new Set(list.map((p) => p.id));
    seeds.forEach((p) => { if (!ids.has(p.id)) list.push(p); });
    savePatients(list);
    writeJSON(KEYS.patientsSeed, true);
  }

  function ensureRequestsSeed() {
    if (readJSON(KEYS.requestsSeed, false)) return;
    const now = Date.now();
    const iso = (offsetMs) => new Date(now + offsetMs).toISOString();
    const M = 60000;
    const reqs = [
      {
        id: "req-1001", requestNo: "REQ-20001", requesterHospitalId: "nile-care", createdByUserId: "u-reception-mona", createdByName: "منى حسن",
        resourceType: "blood", category: "O-", quantity: 2, urgency: "normal",
        description: "وحدتان دم O- لعملية جراحية روتينية.",
        attachments: [{ name: "blood-request-form.pdf", type: "application/pdf", size: 184320 }],
        createdAt: iso(-4 * M), expiresAt: iso(26 * M), status: "PENDING", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 20, areaId: "", order: "nearest", requestedN: 2, sentCopyIds: ["req-1001-c1", "req-1001-c2"], createdAt: iso(-4 * M) }],
        copies: [
          { id: "req-1001-c1", hospitalId: "al-shifa", status: "PENDING", updatedAt: iso(-4 * M) },
          { id: "req-1001-c2", hospitalId: "city-general", status: "PENDING", updatedAt: iso(-4 * M) },
        ],
        history: [
          { at: iso(-4 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-4 * M), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأقرب، خلال 20 كم)." },
        ],
      },
      {
        id: "req-1002", requestNo: "REQ-20002", requesterHospitalId: "al-shifa", createdByUserId: "u-reception-shifa", createdByName: "هدى سمير",
        resourceType: "bed", category: "icu", quantity: 2, urgency: "emergency",
        description: "سريرا عناية مركزة للمتابعة العاجلة بعد العملية.",
        attachments: [{ name: "icu-admission-note.jpg", type: "image/jpeg", size: 412000 }],
        createdAt: iso(-9 * M), expiresAt: iso(6 * M), status: "AWAITING_CONFIRMATION", acceptedCopyId: "req-1002-c1", confirmedCopyId: null, offerExpiresAt: iso(4 * M), holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 25, areaId: "", order: "nearest", requestedN: 2, sentCopyIds: ["req-1002-c1", "req-1002-c2"], createdAt: iso(-9 * M) }],
        copies: [
          { id: "req-1002-c1", hospitalId: "nile-care", status: "OFFERED", updatedAt: iso(-6 * M), acceptedAt: iso(-6 * M), holdEndsAt: iso(4 * M) },
          { id: "req-1002-c2", hospitalId: "city-general", status: "ON_HOLD", updatedAt: iso(-6 * M) },
        ],
        history: [
          { at: iso(-9 * M), text: "تم إنشاء الطلب بأولوية طوارئ. صالح لمدة 15 دقيقة." },
          { at: iso(-9 * M), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأقرب، خلال 25 كم)." },
          { at: iso(-6 * M), text: "قبل مستشفى النيل كير الطلب مبدئيًا. بدأت مهلة الحجز (10 دقائق)." },
        ],
      },
      {
        id: "req-1003", requestNo: "REQ-20003", requesterHospitalId: "city-general", createdByUserId: "u-reception-city", createdByName: "رامي نبيل",
        resourceType: "blood", category: "A+", quantity: 4, urgency: "normal",
        description: "أربع وحدات دم A+ لمريض أورام نهاري.",
        attachments: [],
        createdAt: iso(-2 * 86400000), expiresAt: iso(-2 * 86400000 + 30 * M), status: "CONFIRMED", acceptedCopyId: "req-1003-c1", confirmedCopyId: "req-1003-c1", offerExpiresAt: null, holdWarned: false, confirmedAt: iso(-2 * 86400000 + 12 * M),
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 30, areaId: "", order: "availability", requestedN: 2, sentCopyIds: ["req-1003-c1", "req-1003-c2"], createdAt: iso(-2 * 86400000) }],
        copies: [
          { id: "req-1003-c1", hospitalId: "nile-care", status: "OFFERED", updatedAt: iso(-2 * 86400000 + 12 * M), acceptedAt: iso(-2 * 86400000 + 4 * M) },
          { id: "req-1003-c2", hospitalId: "al-shifa", status: "CLOSED", updatedAt: iso(-2 * 86400000 + 12 * M) },
        ],
        history: [
          { at: iso(-2 * 86400000), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-2 * 86400000), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأكثر توفرًا، خلال 30 كم)." },
          { at: iso(-2 * 86400000 + 4 * M), text: "قبل مستشفى النيل كير الطلب مبدئيًا. بدأت مهلة الحجز (10 دقائق)." },
          { at: iso(-2 * 86400000 + 12 * M), text: "تم تأكيد الطلب مع مستشفى النيل كير. الحجز أصبح نهائيًا." },
        ],
      },
      {
        id: "req-1004", requestNo: "REQ-20004", requesterHospitalId: "nile-care", createdByUserId: "u-reception-mona", createdByName: "منى حسن",
        resourceType: "platelets", category: "O+", quantity: 3, urgency: "normal",
        description: "ثلاث وحدات صفائح O+ لمريض دم.",
        attachments: [{ name: "platelet-order.pdf", type: "application/pdf", size: 96000 }],
        createdAt: iso(-26 * 3600000), expiresAt: iso(-25 * 3600000), status: "REJECTED", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false, endedAt: iso(-25 * 3600000),
        waves: [{ number: 1, scopeMode: "area", radiusKm: null, areaId: "nasr-city", order: "availability", requestedN: 2, sentCopyIds: ["req-1004-c1", "req-1004-c2"], createdAt: iso(-26 * 3600000) }],
        copies: [
          { id: "req-1004-c1", hospitalId: "al-shifa", status: "REJECTED", rejectReason: "لا توجد صفائح متاحة بعد استخدام طارئ.", updatedAt: iso(-25.3 * 3600000) },
          { id: "req-1004-c2", hospitalId: "city-general", status: "REJECTED", rejectReason: "محجوز لمريض آخر.", updatedAt: iso(-25.1 * 3600000) },
        ],
        history: [
          { at: iso(-26 * 3600000), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-26 * 3600000), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأكثر توفرًا، نطاق منطقة)." },
          { at: iso(-25.3 * 3600000), text: "مستشفى مستقبلة رفضت الطلب." },
          { at: iso(-25.1 * 3600000), text: "كل المستشفيات المستقبلة رفضت أو أصبحت غير متاحة. الطلب اتحول إلى مرفوض." },
        ],
      },
      {
        id: "req-1005", requestNo: "REQ-20005", requesterHospitalId: "nile-care", createdByUserId: "u-reception-mona", createdByName: "منى حسن",
        resourceType: "blood", category: "B-", quantity: 2, urgency: "emergency",
        description: "وحدتان دم B- مطلوبتان بشكل عاجل في قسم الطوارئ.",
        attachments: [],
        createdAt: iso(-45 * M), expiresAt: iso(-30 * M), status: "EXPIRED", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false, endedAt: iso(-30 * M),
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 50, areaId: "", order: "nearest", requestedN: 2, sentCopyIds: ["req-1005-c1"], createdAt: iso(-45 * M) }],
        copies: [{ id: "req-1005-c1", hospitalId: "al-shifa", status: "CLOSED", updatedAt: iso(-30 * M) }],
        history: [
          { at: iso(-45 * M), text: "تم إنشاء الطلب بأولوية طوارئ. صالح لمدة 15 دقيقة." },
          { at: iso(-45 * M), text: "الموجة 1 اتبعتت لمستشفى مؤهل واحد (الأقرب، خلال 50 كم)." },
          { at: iso(-30 * M), text: "انتهت صلاحية الطلب بدون تأكيد." },
        ],
      },
      {
        id: "req-1006", requestNo: "REQ-20006", requesterHospitalId: "nile-care", createdByUserId: "u-reception-mona", createdByName: "منى حسن",
        resourceType: "bed", category: "standard", quantity: 1, urgency: "normal",
        description: "سرير عادي لمريض ملاحظة ليلة واحدة.",
        attachments: [],
        createdAt: iso(-120 * M), expiresAt: iso(-90 * M), status: "CANCELLED", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false, cancelledAt: iso(-95 * M), endedAt: iso(-95 * M),
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 20, areaId: "", order: "nearest", requestedN: 1, sentCopyIds: ["req-1006-c1"], createdAt: iso(-120 * M) }],
        copies: [{ id: "req-1006-c1", hospitalId: "al-shifa", status: "CLOSED", updatedAt: iso(-95 * M) }],
        history: [
          { at: iso(-120 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-120 * M), text: "الموجة 1 اتبعتت لمستشفى مؤهل واحد (الأقرب، خلال 20 كم)." },
          { at: iso(-95 * M), text: "تم إلغاء الطلب بواسطة مستشفى النيل كير. أي حجز مؤقت تم تحريره والنسخ المرسلة اتقفلت." },
        ],
      },
      {
        id: "req-1007", requestNo: "REQ-20007", requesterHospitalId: "al-shifa", createdByUserId: "u-reception-shifa", createdByName: "هدى سمير",
        resourceType: "bed", category: "standard", quantity: 2, urgency: "normal",
        description: "سريران عاديان لمرضى محولين من قسم الطوارئ.",
        attachments: [{ name: "bed-request-note.jpg", type: "image/jpeg", size: 268000 }],
        createdAt: iso(-2 * M), expiresAt: iso(28 * M), status: "PENDING", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 25, areaId: "", order: "nearest", requestedN: 2, sentCopyIds: ["req-1007-c1", "req-1007-c2"], createdAt: iso(-2 * M) }],
        copies: [
          { id: "req-1007-c1", hospitalId: "nile-care", status: "PENDING", updatedAt: iso(-2 * M) },
          { id: "req-1007-c2", hospitalId: "city-general", status: "PENDING", updatedAt: iso(-2 * M) },
        ],
        history: [
          { at: iso(-2 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-2 * M), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأقرب، خلال 25 كم)." },
        ],
      },
      {
        id: "req-1008", requestNo: "REQ-20008", requesterHospitalId: "city-general", createdByUserId: "u-reception-city", createdByName: "رامي نبيل",
        resourceType: "bed", category: "standard", quantity: 1, urgency: "normal",
        description: "سرير عادي لمريض إقامة قصيرة.",
        attachments: [],
        createdAt: iso(-1 * M), expiresAt: iso(29 * M), status: "PENDING", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 20, areaId: "", order: "nearest", requestedN: 1, sentCopyIds: ["req-1008-c1"], createdAt: iso(-1 * M) }],
        copies: [{ id: "req-1008-c1", hospitalId: "nile-care", status: "PENDING", updatedAt: iso(-1 * M) }],
        history: [
          { at: iso(-1 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-1 * M), text: "الموجة 1 اتبعتت لمستشفى مؤهل واحد (الأقرب، خلال 20 كم)." },
        ],
      },
      // Seed scenario: availability dropped because another request holds the hospital's stock (FR-REQ-19)
      {
        id: "req-1009", requestNo: "REQ-20009", requesterHospitalId: "nile-care", createdByUserId: "u-reception-mona", createdByName: "منى حسن",
        resourceType: "platelets", category: "B+", quantity: 2, urgency: "normal",
        description: "وحدتان صفائح B+ لمريض دم.",
        attachments: [],
        createdAt: iso(-3 * M), expiresAt: iso(27 * M), status: "PENDING", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 30, areaId: "", order: "nearest", requestedN: 2, sentCopyIds: ["req-1009-c1", "req-1009-c2"], createdAt: iso(-3 * M) }],
        copies: [
          { id: "req-1009-c1", hospitalId: "al-shifa", status: "PENDING", updatedAt: iso(-3 * M) },
          {
            id: "req-1009-c2", hospitalId: "city-general", status: "UNAVAILABLE", updatedAt: iso(-2 * M),
            reason: "الكمية المتاحة (0) لم تعد تكفي للطلب ده (مطلوب 2).",
            attachmentsRevoked: true, attachmentsRevokedAt: iso(-2 * M),
          },
        ],
        history: [
          { at: iso(-3 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-3 * M), text: "الموجة 1 اتبعتت لمستشفيين مؤهلين (الأقرب، خلال 30 كم)." },
          { at: iso(-2 * M), text: "نسخة مستشفى مستقبلة بقت غير متاحة: الكمية المتاحة لم تعد تكفي للكمية المطلوبة." },
        ],
      },
      // Competing request holding city-general's B+ platelets (makes req-1009's city-general copy UNAVAILABLE)
      {
        id: "req-1010", requestNo: "REQ-20010", requesterHospitalId: "al-shifa", createdByUserId: "u-reception-shifa", createdByName: "هدى سمير",
        resourceType: "platelets", category: "B+", quantity: 2, urgency: "normal",
        description: "وحدتان صفائح B+ محجوزتان لنقل دم عاجل.",
        attachments: [],
        createdAt: iso(-5 * M), expiresAt: iso(25 * M), status: "AWAITING_CONFIRMATION", acceptedCopyId: "req-1010-c1", confirmedCopyId: null, offerExpiresAt: iso(7 * M), holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 30, areaId: "", order: "availability", requestedN: 1, sentCopyIds: ["req-1010-c1"], createdAt: iso(-5 * M) }],
        copies: [
          { id: "req-1010-c1", hospitalId: "city-general", status: "OFFERED", updatedAt: iso(-2 * M), acceptedAt: iso(-2 * M), holdEndsAt: iso(7 * M) },
        ],
        history: [
          { at: iso(-5 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-5 * M), text: "الموجة 1 اتبعتت لمستشفى مؤهل واحد (الأكثر توفرًا، خلال 30 كم)." },
          { at: iso(-2 * M), text: "قبل مستشفى المدينة العام الطلب مبدئيًا. بدأت مهلة الحجز (10 دقائق)." },
        ],
      },
      // Seed scenario (FR-SEED-04 / FR-REQ-14): insufficient quantity at acceptance.
      // City General's copy at Al Shifa is still PENDING, but Al Shifa's A- stock is now 2
      // (the request needs 3). Accepting this copy fails and turns it UNAVAILABLE.
      {
        id: "req-1011", requestNo: "REQ-20011", requesterHospitalId: "city-general", createdByUserId: "u-reception-city", createdByName: "رامي نبيل",
        resourceType: "blood", category: "A-", quantity: 3, urgency: "normal",
        description: "ثلاث وحدات دم A- لمريض صدمة.",
        attachments: [], createdAt: iso(-4 * M), expiresAt: iso(26 * M), status: "PENDING", acceptedCopyId: null, confirmedCopyId: null, offerExpiresAt: null, holdWarned: false,
        waves: [{ number: 1, scopeMode: "distance", radiusKm: 30, areaId: "", order: "availability", requestedN: 1, sentCopyIds: ["req-1011-c1"], createdAt: iso(-4 * M) }],
        copies: [
          { id: "req-1011-c1", hospitalId: "al-shifa", status: "PENDING", updatedAt: iso(-4 * M) },
        ],
        history: [
          { at: iso(-4 * M), text: "تم إنشاء الطلب بأولوية عادية. صالح لمدة 30 دقيقة." },
          { at: iso(-4 * M), text: "الموجة 1 اتبعتت لمستشفى مؤهل واحد (الأكثر توفرًا، خلال 30 كم)." },
          { at: iso(-1 * M), text: "مخزون A- في الشفاء اتحدث لوحدتين بعد إرسال الطلب؛ النسخة لسه قيد الانتظار وهتتفحص عند القبول." },
        ],
      },
    ];

    const existing = loadRequests();
    const existingIds = new Set(existing.map((r) => r.id));
    reqs.forEach((r) => { if (!existingIds.has(r.id)) existing.push(r); });
    saveRequests(existing);

    // Seed notifications
    const notifSeed = [
      { hospitalId: "nile-care", type: "new_request", urgency: "normal", title: "طلب موارد جديد", text: "طلب جديد (REQ-20007) في انتظار مراجعتك.", requestId: "req-1007", read: false, createdAt: iso(-2 * M) },
      { hospitalId: "nile-care", type: "new_request", urgency: "normal", title: "طلب موارد جديد", text: "طلب جديد (REQ-20008) في انتظار مراجعتك.", requestId: "req-1008", read: false, createdAt: iso(-1 * M) },
      { hospitalId: "nile-care", type: "rejected_closed", urgency: "normal", title: "تم رفض الطلب", text: "الطلب REQ-20004 اترفض من كل المستشفيات المستقبلة.", requestId: "req-1004", read: true, createdAt: iso(-25 * 3600000) },
      { hospitalId: "al-shifa", type: "new_request", urgency: "normal", title: "طلب موارد جديد", text: "طلب جديد (REQ-20001) في انتظار مراجعتك.", requestId: "req-1001", read: false, createdAt: iso(-4 * M) },
      { hospitalId: "al-shifa", type: "prelim_accept", urgency: "emergency", title: "تم استلام قبول مبدئي", text: "مستشفى النيل كير قبل الطلب REQ-20002. أكّد أو ارفض العرض خلال 10 دقائق.", requestId: "req-1002", read: false, createdAt: iso(-6 * M) },
      { hospitalId: "al-shifa", type: "prelim_accept", urgency: "normal", title: "تم استلام قبول مبدئي", text: "مستشفى المدينة العام قبل الطلب REQ-20010. أكّد أو ارفض العرض خلال 10 دقائق.", requestId: "req-1010", read: false, createdAt: iso(-2 * M) },
      { hospitalId: "city-general", type: "new_request", urgency: "normal", title: "طلب موارد جديد", text: "طلب جديد (REQ-20001) في انتظار مراجعتك.", requestId: "req-1001", read: false, createdAt: iso(-4 * M) },
      { hospitalId: "nile-care", type: "rejected_closed", urgency: "normal", title: "مستشفى بقت غير متاحة", text: "مستشفى لم تعد قادرة تغطي الطلب REQ-20009؛ نسختها بقت غير متاحة.", requestId: "req-1009", read: false, createdAt: iso(-2 * M) },
      { hospitalId: "al-shifa", type: "new_request", urgency: "normal", title: "طلب موارد جديد", text: "طلب جديد (REQ-20011) في انتظار مراجعتك.", requestId: "req-1011", read: false, createdAt: iso(-4 * M) },
    ];
    const allNotifs = readJSON(KEYS.notifications, []);
    const arr = Array.isArray(allNotifs) ? allNotifs : [];
    const existingN = new Set(arr.map((n) => n.id));
    notifSeed.forEach((n, i) => {
      const id = "ntf-seed-" + (i + 1);
      if (!existingN.has(id)) {
        arr.push(Object.assign({ id: id, createdAt: iso(0) }, n));
      }
    });
    saveNotifications(arr);
    writeJSON(KEYS.requestsSeed, true);
  }

  /* ------------------------------------------------------------------
     Resource stock & eligibility
  ------------------------------------------------------------------ */
  function baseStock(hospitalId, type, category) {
    if (window.ClinicResources) return window.ClinicResources.getTotal(hospitalId, type, category);
    const h = STOCK[hospitalId];
    if (!h || !h[type]) return 0;
    return h[type][category] || 0;
  }

  function reservedQty(hospitalId, type, category, requests) {
    let reserved = 0;
    requests.forEach((r) => {
      if (r.resourceType !== type || r.category !== category) return;
      if (r.status === "CONFIRMED" && r.confirmedCopyId) {
        const c = r.copies.find((x) => x.id === r.confirmedCopyId && x.hospitalId === hospitalId);
        if (c) reserved += r.quantity;
      } else if (r.status === "AWAITING_CONFIRMATION" && r.acceptedCopyId) {
        const c = r.copies.find((x) => x.id === r.acceptedCopyId && x.hospitalId === hospitalId && x.status === "OFFERED");
        if (c) reserved += r.quantity;
      }
    });
    return reserved;
  }

  function availableQty(hospitalId, type, category, requests) {
    return Math.max(0, baseStock(hospitalId, type, category) - reservedQty(hospitalId, type, category, requests || loadRequests()));
  }

  function scopeMatches(hospital, requesterHospital, scopeMode, radiusKm, areaId) {
    if (scopeMode === "area") return hospital.areaId === areaId;
    const km = D.haversineKm({ lat: requesterHospital.lat, lng: requesterHospital.lng }, { lat: hospital.lat, lng: hospital.lng });
    return km <= Number(radiusKm || 0);
  }

  function distanceBetween(h1, h2) {
    return D.haversineKm({ lat: h1.lat, lng: h1.lng }, { lat: h2.lat, lng: h2.lng });
  }

  function getEligibleHospitals(params, requests) {
    const reqs = requests || loadRequests();
    const requester = getHospitalOrFallback(params.requesterHospitalId);
    const exclude = new Set(params.excludeHospitalIds || []);
    exclude.add(requester.id);
    const list = D.HOSPITALS.filter((h) => {
      if (exclude.has(h.id)) return false;
      if (baseStock(h.id, params.resourceType, params.category) <= 0) return false;
      if (availableQty(h.id, params.resourceType, params.category, reqs) < params.quantity) return false;
      if (params.scopeMode) return scopeMatches(h, requester, params.scopeMode, params.radiusKm, params.areaId);
      return true;
    }).map((h) => ({
      hospital: h,
      available: availableQty(h.id, params.resourceType, params.category, reqs),
      distance: distanceBetween(requester, h),
    }));
    const order = params.order === "availability" ? "availability" : "nearest";
    list.sort((a, b) => (order === "availability" ? b.available - a.available || a.distance - b.distance : a.distance - b.distance || b.available - a.available));
    return list;
  }

  /* ------------------------------------------------------------------
     Resource request lifecycle
  ------------------------------------------------------------------ */
  function findRequest(list, id) { return list.find((r) => r.id === id) || null; }

  function addHistory(r, text, at) {
    r.history = r.history || [];
    r.history.push({ at: new Date(at || Date.now()).toISOString(), text: text });
  }

  function coveredByAllDeclined(r) {
    return r.copies.length > 0 && r.copies.every((c) => c.status === "REJECTED" || c.status === "UNAVAILABLE" || c.status === "CLOSED");
  }

  function applyAllDeclined(r, now) {
    if (r.status !== "PENDING") return false;
    // A copy that was released (offer rejected/expired) will not respond on this request,
    // so it counts as a terminal outcome alongside REJECTED / UNAVAILABLE.
    const terminal = ["REJECTED", "UNAVAILABLE", "RELEASED", "CLOSED"];
    if (!r.copies.every((c) => terminal.includes(c.status))) return false;
    if (!r.copies.some((c) => c.status === "REJECTED" || c.status === "UNAVAILABLE")) return false;
    r.status = "REJECTED";
    r.endedAt = new Date(now).toISOString();
    addHistory(r, "كل المستشفيات المستقبلة رفضت أو أصبحت غير متاحة. الطلب اتحول إلى مرفوض.", now);
    addNotification(r.requesterHospitalId, {
      type: "rejected_closed",
      urgency: r.urgency,
      title: "تم رفض الطلب",
      text: "الطلب " + r.requestNo + " اترفض من كل المستشفيات المستقبلة.",
      requestId: r.id,
      createdAt: new Date(now).toISOString(),
    });
    return true;
  }

  function refreshAvailabilityUnavailable(requests, now) {
    let changed = false;
    requests.forEach((r) => {
      if (r.status !== "PENDING" && r.status !== "AWAITING_CONFIRMATION") return;
      r.copies.forEach((copy) => {
        if (copy.status !== "PENDING" && copy.status !== "ON_HOLD") return;
        const avail = availableQty(copy.hospitalId, r.resourceType, r.category, requests);
        if (avail < r.quantity) {
          copy.status = "UNAVAILABLE";
          copy.reason = "الكمية المتاحة (" + avail + ") لم تعد تكفي لهذا الطلب (" + r.quantity + " مطلوبة).";
          copy.updatedAt = new Date(now).toISOString();
          revokeCopyAttachments(copy, now);
          addHistory(r, "نسخة مستشفى مستقبلة بقت غير متاحة: الكمية المتاحة لم تعد تكفي للكمية المطلوبة.", now);
          addNotification(r.requesterHospitalId, {
            type: "rejected_closed",
            urgency: r.urgency,
            title: "مستشفى بقت غير متاحة",
            text: "مستشفى لم تعد قادرة تغطي الطلب " + r.requestNo + "؛ نسختها بقت غير متاحة.",
            requestId: r.id,
            createdAt: new Date(now).toISOString(),
          });
          changed = true;
        }
      });
      if (r.status === "PENDING" && applyAllDeclined(r, now)) changed = true;
    });
    return changed;
  }

  function revokeCopyAttachments(copy, now) {
    if (!copy) return;
    copy.attachmentsRevoked = true;
    copy.attachmentsRevokedAt = new Date(now).toISOString();
  }

  function releaseOffer(r, reason, now) {
    const offered = r.copies.find((c) => c.status === "OFFERED");
    r.copies.forEach((c) => {
      if (c.status === "ON_HOLD") {
        c.status = "PENDING";
        c.updatedAt = new Date(now).toISOString();
      }
    });
    r.acceptedCopyId = null;
    r.offerExpiresAt = null;
    r.holdWarned = false;
    if (now < new Date(r.expiresAt).getTime()) {
      // D2 (SRS open-question recommendation): the offering hospital may respond again
      // while the request is still valid, so its copy returns to PENDING.
      if (offered) {
        offered.status = "PENDING";
        offered.acceptedAt = null;
        offered.holdEndsAt = null;
        offered.updatedAt = new Date(now).toISOString();
      }
      r.status = "PENDING";
      addHistory(r, "تم تحرير العرض: " + reason + " رجع الطلب قيد الانتظار؛ المستشفى اللي قدم العرض تقدر ترد تاني طالما الطلب لسه ساري.", now);
    } else {
      if (offered) {
        offered.status = "RELEASED";
        offered.updatedAt = new Date(now).toISOString();
        revokeCopyAttachments(offered, now);
      }
      r.copies.forEach((c) => {
        if (["PENDING", "ON_HOLD", "OFFERED"].includes(c.status)) {
          c.status = "CLOSED";
          c.updatedAt = new Date(now).toISOString();
          revokeCopyAttachments(c, now);
        }
      });
      r.status = "EXPIRED";
      r.endedAt = new Date(now).toISOString();
      addHistory(r, "تم تحرير العرض وانتهت صلاحية الطلب.", now);
      addNotification(r.requesterHospitalId, {
        type: "expired_cancelled",
        urgency: r.urgency,
        title: "انتهت صلاحية الطلب",
        text: "انتهت صلاحية الطلب " + r.requestNo + " بدون عرض مؤكد.",
        requestId: r.id,
        createdAt: new Date(now).toISOString(),
      });
    }
  }

  function expireStaleRequests() {
    const requests = loadRequests();
    const now = Date.now();
    let changed = false;

    requests.forEach((r) => {
      // 1) hold window expiry (before request validity)
      if (r.status === "AWAITING_CONFIRMATION" && r.offerExpiresAt && now >= new Date(r.offerExpiresAt).getTime()) {
        const offeredCopy = r.copies.find((c) => c.status === "OFFERED");
        releaseOffer(r, "انتهت مهلة الحجز بدون تأكيد.", now);
        if (offeredCopy) {
          addNotification(offeredCopy.hospitalId, {
            type: "rejected_closed",
            urgency: r.urgency,
            title: "تم تحرير العرض",
            text: "الطلب " + r.requestNo + ": انتهت مهلة الحجز بدون تأكيد. حجزك المؤقت تم تحريره.",
            requestId: r.id,
            createdAt: new Date(now).toISOString(),
          });
        }
        changed = true;
        return;
      }

      // 2) hold warning
      if (r.status === "AWAITING_CONFIRMATION" && r.offerExpiresAt && !r.holdWarned) {
        const remainingSec = (new Date(r.offerExpiresAt).getTime() - now) / 1000;
        if (remainingSec > 0 && remainingSec <= HOLD_WARN_SECONDS) {
          r.holdWarned = true;
          addNotification(r.requesterHospitalId, {
            type: "hold_expiring",
            urgency: r.urgency,
            title: "مهلة الحجز على وشك الانتهاء",
            text: "أكّد أو ارفض العرض الخاص بـ " + r.requestNo + " قبل انتهاء مهلة الحجز.",
            requestId: r.id,
            createdAt: new Date(now).toISOString(),
          });
          changed = true;
        }
      }

      // 3) request validity expiry
      if ((r.status === "PENDING" || r.status === "AWAITING_CONFIRMATION") && now >= new Date(r.expiresAt).getTime()) {
        // If a hold is active and has not ended yet, the hold ends first.
        if (r.status === "AWAITING_CONFIRMATION" && r.offerExpiresAt && now < new Date(r.offerExpiresAt).getTime()) return;
        const involved = [];
        r.copies.forEach((c) => {
          if (["PENDING", "ON_HOLD", "OFFERED"].includes(c.status)) {
            c.status = "CLOSED";
            c.updatedAt = new Date(now).toISOString();
            revokeCopyAttachments(c, now);
            involved.push(c.hospitalId);
          }
        });
        r.status = "EXPIRED";
        r.offerExpiresAt = null;
        r.acceptedCopyId = null;
        r.endedAt = new Date(now).toISOString();
        addHistory(r, "انتهت صلاحية الطلب بدون عرض مؤكد.", now);
        addNotification(r.requesterHospitalId, {
          type: "expired_cancelled",
          urgency: r.urgency,
          title: "انتهت صلاحية الطلب",
          text: "انتهت صلاحية الطلب " + r.requestNo + " بدون عرض مؤكد.",
          requestId: r.id,
          createdAt: new Date(now).toISOString(),
        });
        involved.forEach((hid) => {
          if (hid === r.requesterHospitalId) return;
          addNotification(hid, {
            type: "expired_cancelled",
            urgency: r.urgency,
            title: "انتهت صلاحية الطلب",
            text: "الطلب " + r.requestNo + " من " + hospitalName(r.requesterHospitalId) + " انتهت صلاحيته. نسختك اتقفلت.",
            requestId: r.id,
            createdAt: new Date(now).toISOString(),
          });
        });
        changed = true;
      }

      // 4) auto-delete attachments after retention period for unsuccessful requests
      if (["REJECTED", "EXPIRED", "CANCELLED"].includes(r.status) && r.attachments && r.attachments.length) {
        const ended = new Date(r.endedAt || r.cancelledAt || r.createdAt).getTime();
        if (now - ended > ATTACH_RETENTION_DAYS * 86400000) {
          const count = r.attachments.length;
          r.attachments = [];
          r.attachmentsAutoDeletedAt = new Date(now).toISOString();
          if (window.ClinicAudit) {
            window.ClinicAudit.log(
              "DELETE_REQUEST_ATTACHMENT",
              "الطلب: " + r.requestNo,
              count + " مرفق (مرفقات) اتحذفت تلقائيًا بعد " + ATTACH_RETENTION_DAYS + "أيام فترة الاحتفاظ.",
              { userId: null, userName: "النظام", role: "system", hospitalId: r.requesterHospitalId }
            );
          }
          changed = true;
        }
      }
    });

    if (changed) saveRequests(requests);
    return changed;
  }

  function getRequestsForHospital(hospitalId) {
    return loadRequests().filter((r) => r.requesterHospitalId === hospitalId || r.copies.some((c) => c.hospitalId === hospitalId));
  }

  function nextRequestNo(requests) {
    let n = 20001;
    while (requests.some((r) => r.requestNo === "REQ-" + n)) n++;
    return "REQ-" + n;
  }

  function buildScopeLabel(wave) {
    const scope = wave.scopeMode === "area" ? "منطقة: " + D.areaName(wave.areaId) : "خلال " + wave.radiusKm + " كم";
    const order = wave.order === "availability" ? "الأكثر توفرًا" : "الأقرب";
    return scope + "، " + order;
  }

  function createRequestFromPayload(payload, session) {
    expireStaleRequests();
    const requests = loadRequests();
    const user = AUTH.getCurrentUser() || { name: session.name };
    const baseParams = {
      requesterHospitalId: session.hospitalId,
      resourceType: payload.resourceType,
      category: payload.category,
      quantity: Number(payload.quantity),
      scopeMode: payload.scopeMode,
      radiusKm: payload.scopeMode === "distance" ? Number(payload.radiusKm) : null,
      areaId: payload.scopeMode === "area" ? payload.areaId : "",
      order: payload.order,
      excludeHospitalIds: payload.excludeHospitalIds || [],
    };
    const eligible = getEligibleHospitals(baseParams, requests);
    if (!eligible.length) return { ok: false, error: "no_eligible" };
    const n = Math.max(1, Math.min(Number(payload.N) || 1, eligible.length));
    const selected = eligible.slice(0, n);
    const now = Date.now();
    const reqUrgency = payload.urgency === "emergency" ? "emergency" : "normal";
    const reqValidityMinutes = validityMinutes(reqUrgency);
    const req = {
      id: "req-" + now.toString(36) + Math.random().toString(36).slice(2, 6),
      requestNo: nextRequestNo(requests),
      requesterHospitalId: session.hospitalId,
      createdByUserId: session.userId,
      createdByName: user.name,
      resourceType: payload.resourceType,
      category: payload.category,
      quantity: Number(payload.quantity),
      urgency: reqUrgency,
      description: payload.description || "",
      attachments: payload.attachments || [],
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + reqValidityMinutes * 60000).toISOString(),
      status: "PENDING",
      acceptedCopyId: null,
      confirmedCopyId: null,
      offerExpiresAt: null,
      holdWarned: false,
      parentRequestId: payload.parentRequestId || null,
      waves: [],
      copies: [],
      history: [],
    };
    const copies = selected.map((e, i) => ({
      id: req.id + "-c" + (i + 1),
      hospitalId: e.hospital.id,
      status: "PENDING",
      updatedAt: new Date(now).toISOString(),
    }));
    req.copies = copies;
    req.waves.push({
      number: 1,
      scopeMode: baseParams.scopeMode,
      radiusKm: baseParams.radiusKm,
      areaId: baseParams.areaId,
      order: baseParams.order,
      requestedN: n,
      sentCopyIds: copies.map((c) => c.id),
      createdAt: new Date(now).toISOString(),
    });
    addHistory(req, "تم إنشاء الطلب بأولوية " + (req.urgency === "emergency" ? "طوارئ" : "عادي") + "، وصالح لمدة " + reqValidityMinutes + " دقيقة.", now);
    addHistory(req, "الموجة 1 اتبعتت لـ " + n + " مستشفى مؤهل (" + buildScopeLabel(req.waves[0]) + ").", now);
    requests.push(req);
    refreshAvailabilityUnavailable(requests, now);
    saveRequests(requests);
    copies.forEach((c) => {
      addNotification(c.hospitalId, {
        type: "new_request",
        urgency: req.urgency,
        title: req.urgency === "emergency" ? "طلب موارد عاجل جديد" : "طلب موارد جديد",
        text: hospitalName(req.requesterHospitalId) + " أرسل الطلب " + req.requestNo + " (" + resourceLabel(req.resourceType, req.category) + " × " + req.quantity + ").",
        requestId: req.id,
        createdAt: new Date(now).toISOString(),
      });
    });
    if (window.ClinicAudit && req.attachments && req.attachments.length) {
      window.ClinicAudit.log("UPLOAD_REQUEST_ATTACHMENT", "الطلب: " + req.requestNo, "Attached " + req.attachments.length + " مستندًا لطلب الموارد.");
    }
    return { ok: true, request: req, sentCount: n, eligibleCount: eligible.length, eligible: eligible };
  }

  function acceptCopy(requestId, hospitalId, userName) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    const copy = r.copies.find((c) => c.hospitalId === hospitalId);
    if (!copy) return { ok: false, error: "no_copy" };
    const now = Date.now();
    if (copy.status !== "PENDING" || r.status !== "PENDING") return { ok: false, error: "invalid_state" };
    if (now >= new Date(r.expiresAt).getTime()) {
      expireStaleRequests();
      return { ok: false, error: "invalid_state" };
    }
    const hospital = getHospitalOrFallback(hospitalId);
    const avail = availableQty(hospitalId, r.resourceType, r.category, requests);
    if (avail < r.quantity) {
      copy.status = "UNAVAILABLE";
      copy.reason = "الكمية المتاحة (" + avail + ") غير كافية للكمية المطلوبة " + r.quantity + ".";
      copy.updatedAt = new Date(now).toISOString();
      revokeCopyAttachments(copy, now);
      addHistory(r, "مستشفى لم تقدر تقبل: الكمية المتاحة لم تعد كافية. نسختها بقت غير متاحة.", now);
      addNotification(r.requesterHospitalId, {
        type: "rejected_closed", urgency: r.urgency, title: "مستشفى بقت غير متاحة",
        text: "مستشفى لم تقدر تغطي الطلب " + r.requestNo + "؛ نسختها بقت غير متاحة.",
        requestId: r.id, createdAt: new Date(now).toISOString(),
      });
      refreshAvailabilityUnavailable(requests, now);
      applyAllDeclined(r, now);
      saveRequests(requests);
      return { ok: true, unavailable: true, message: "متاح quantity (" + avail + ") غير كافية للكمية المطلوبة " + r.quantity + ". النسخة بقت غير متاحة الآن." };
    }
    // Preliminary acceptance
    copy.status = "OFFERED";
    copy.acceptedAt = new Date(now).toISOString();
    copy.holdEndsAt = new Date(now + HOLD_MINUTES * 60000).toISOString();
    copy.updatedAt = new Date(now).toISOString();
    r.status = "AWAITING_CONFIRMATION";
    r.acceptedCopyId = copy.id;
    r.offerExpiresAt = copy.holdEndsAt;
    r.holdWarned = false;
    r.copies.forEach((c) => {
      if (c.id !== copy.id && c.status === "PENDING") {
        c.status = "ON_HOLD";
        c.updatedAt = new Date(now).toISOString();
      }
    });
    addHistory(r, hospital.name + " قبل الطلب مبدئيًا. بدأت مهلة الحجز (" + HOLD_MINUTES + " دقيقة).", now);
    addNotification(r.requesterHospitalId, {
      type: "prelim_accept", urgency: r.urgency, title: "تم استلام قبول مبدئي",
      text: hospital.name + " قبل الطلب " + r.requestNo + ". أكّد أو ارفض العرض خلال " + HOLD_MINUTES + " دقيقة.",
      requestId: r.id, createdAt: new Date(now).toISOString(),
    });
    refreshAvailabilityUnavailable(requests, now);
    saveRequests(requests);
    return { ok: true, request: r, accepted: true };
  }

  function rejectCopy(requestId, hospitalId, reason) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    const copy = r.copies.find((c) => c.hospitalId === hospitalId);
    if (!copy) return { ok: false, error: "no_copy" };
    if (copy.status !== "PENDING" || r.status !== "PENDING") return { ok: false, error: "invalid_state" };
    const now = Date.now();
    copy.status = "REJECTED";
    copy.rejectReason = (reason || "").trim();
    copy.updatedAt = new Date(now).toISOString();
    revokeCopyAttachments(copy, now);
    addHistory(r, "مستشفى مستقبلة رفضت الطلب.", now);
    addNotification(r.requesterHospitalId, {
      type: "rejected_closed", urgency: r.urgency, title: "مستشفى رفضت الطلب",
      text: "مستشفى مستقبلة رفضت الطلب " + r.requestNo + ".", requestId: r.id, createdAt: new Date(now).toISOString(),
    });
    applyAllDeclined(r, now);
    refreshAvailabilityUnavailable(requests, now);
    saveRequests(requests);
    return { ok: true, request: r };
  }

  function confirmOffer(requestId, hospitalId) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    if (r.requesterHospitalId !== hospitalId) return { ok: false, error: "forbidden" };
    if (r.status !== "AWAITING_CONFIRMATION") return { ok: false, error: "invalid_state" };
    const copy = r.copies.find((c) => c.status === "OFFERED");
    if (!copy) return { ok: false, error: "invalid_state" };
    const now = Date.now();
    const winner = getHospitalOrFallback(copy.hospitalId);
    r.status = "CONFIRMED";
    r.confirmedCopyId = copy.id;
    r.acceptedCopyId = copy.id;
    r.confirmedAt = new Date(now).toISOString();
    r.offerExpiresAt = null;
    copy.updatedAt = new Date(now).toISOString();
    const otherHospitals = [];
    r.copies.forEach((c) => {
      if (c.id !== copy.id && ["ON_HOLD", "PENDING", "OFFERED"].includes(c.status)) {
        c.status = "CLOSED";
        c.updatedAt = new Date(now).toISOString();
        revokeCopyAttachments(c, now);
        otherHospitals.push(c.hospitalId);
      }
    });
    addHistory(r, "تم تأكيد الطلب مع " + winner.name + ". الحجز أصبح نهائيًا.", now);
    // Attachments are deleted from both sides on CONFIRMED (FR-REQ-28).
    const hadAttachments = r.attachments && r.attachments.length;
    r.attachments = [];
    if (hadAttachments) {
      r.attachmentsRemovedAt = new Date(now).toISOString();
      if (window.ClinicAudit) {
        window.ClinicAudit.log("DELETE_REQUEST_ATTACHMENT", "الطلب: " + r.requestNo, "تم حذف المرفقات من الطرفين عند تأكيد الطلب.");
      }
    }
    addNotification(copy.hospitalId, {
      type: "confirmed", urgency: r.urgency, title: "تم تأكيد الطلب",
      text: "تم تأكيد الطلب " + r.requestNo + " مع مستشفاك. الحجز أصبح نهائيًا.",
      requestId: r.id, createdAt: new Date(now).toISOString(),
    });
    otherHospitals.forEach((hid) => addNotification(hid, {
      type: "rejected_closed", urgency: r.urgency, title: "تم إغلاق الطلب",
      text: "تم تأكيد الطلب " + r.requestNo + " مع مستشفى أخرى. نسختك اتقفلت.",
      requestId: r.id, createdAt: new Date(now).toISOString(),
    }));
    saveRequests(requests);
    return { ok: true, request: r };
  }

  function rejectOffer(requestId, hospitalId) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    if (r.requesterHospitalId !== hospitalId) return { ok: false, error: "forbidden" };
    if (r.status !== "AWAITING_CONFIRMATION") return { ok: false, error: "invalid_state" };
    const now = Date.now();
    const offeredCopy = r.copies.find((c) => c.status === "OFFERED");
    const offeredHospital = offeredCopy ? offeredCopy.hospitalId : null;
    releaseOffer(r, "تم رفض العرض بواسطة الطالبة.", now);
    if (offeredHospital) {
      addNotification(offeredHospital, {
        type: "rejected_closed", urgency: r.urgency, title: "تم تحرير العرض",
        text: "الطلب " + r.requestNo + ": المستشفى الطالبة رفضت عرضك. الحجز المؤقت تم تحريره.",
        requestId: r.id, createdAt: new Date(now).toISOString(),
      });
    }
    refreshAvailabilityUnavailable(requests, now);
    saveRequests(requests);
    return { ok: true, request: r };
  }

  function cancelRequest(requestId, hospitalId, userName) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    if (r.requesterHospitalId !== hospitalId) return { ok: false, error: "forbidden" };
    if (r.status !== "PENDING" && r.status !== "AWAITING_CONFIRMATION") return { ok: false, error: "invalid_state" };
    const now = Date.now();
    const involved = [];
    r.copies.forEach((c) => {
      if (["PENDING", "ON_HOLD", "OFFERED"].includes(c.status)) {
        c.status = "CLOSED";
        c.updatedAt = new Date(now).toISOString();
        revokeCopyAttachments(c, now);
        involved.push(c.hospitalId);
      }
    });
    r.status = "CANCELLED";
    r.cancelledAt = new Date(now).toISOString();
    r.endedAt = new Date(now).toISOString();
    r.offerExpiresAt = null;
    r.acceptedCopyId = null;
    r.holdWarned = false;
    addHistory(r, "تم إلغاء الطلب بواسطة " + hospitalName(hospitalId) + ". أي حجز مؤقت تم تحريره والنسخ المرسلة اتقفلت.", now);
    involved.forEach((hid) => {
      if (hid === hospitalId) return;
      addNotification(hid, {
        type: "expired_cancelled", urgency: r.urgency, title: "تم إلغاء الطلب",
        text: "تم إلغاء الطلب " + r.requestNo + " من " + hospitalName(r.requesterHospitalId) + ". نسختك اتقفلت.",
        requestId: r.id, createdAt: new Date(now).toISOString(),
      });
    });
    saveRequests(requests);
    return { ok: true, request: r };
  }

  function addWave(requestId, hospitalId, filters, userName) {
    expireStaleRequests();
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    if (r.requesterHospitalId !== hospitalId) return { ok: false, error: "forbidden" };
    if (r.status !== "PENDING") return { ok: false, error: "invalid_state" };
    const now = Date.now();
    if (now >= new Date(r.expiresAt).getTime()) {
      expireStaleRequests();
      return { ok: false, error: "expired" };
    }
    const already = r.copies.map((c) => c.hospitalId);
    const eligible = getEligibleHospitals({
      requesterHospitalId: r.requesterHospitalId,
      resourceType: r.resourceType,
      category: r.category,
      quantity: r.quantity,
      scopeMode: filters.scopeMode,
      radiusKm: filters.radiusKm,
      areaId: filters.areaId,
      order: filters.order,
      excludeHospitalIds: already,
    }, requests);
    if (!eligible.length) return { ok: false, error: "no_eligible", eligibleCount: 0 };
    const n = Math.max(1, Math.min(Number(filters.N) || 1, eligible.length));
    const selected = eligible.slice(0, n);
    const waveNo = r.waves.length + 1;
    const copies = selected.map((e, i) => ({
      id: r.id + "-w" + waveNo + "-c" + (i + 1),
      hospitalId: e.hospital.id,
      status: "PENDING",
      updatedAt: new Date(now).toISOString(),
    }));
    copies.forEach((c) => r.copies.push(c));
    const wave = {
      number: waveNo,
      scopeMode: filters.scopeMode,
      radiusKm: filters.scopeMode === "distance" ? Number(filters.radiusKm) : null,
      areaId: filters.scopeMode === "area" ? filters.areaId : "",
      order: filters.order,
      requestedN: n,
      sentCopyIds: copies.map((c) => c.id),
      createdAt: new Date(now).toISOString(),
    };
    r.waves.push(wave);
    addHistory(r, "الموجة " + waveNo + " أُرسلت إلى " + n + " مستشفى مؤهل جديد (" + buildScopeLabel(wave) + ").", now);
    refreshAvailabilityUnavailable(requests, now);
    saveRequests(requests);
    copies.forEach((c) => addNotification(c.hospitalId, {
      type: "new_request", urgency: r.urgency, title: r.urgency === "emergency" ? "طلب موارد عاجل جديد" : "طلب موارد جديد",
      text: hospitalName(r.requesterHospitalId) + " أرسل الطلب " + r.requestNo + " (" + resourceLabel(r.resourceType, r.category) + " × " + r.quantity + ").",
      requestId: r.id, createdAt: new Date(now).toISOString(),
    }));
    return { ok: true, request: r, sentCount: n, eligibleCount: eligible.length };
  }

  function resendRequest(oldId, session, filters) {
    expireStaleRequests();
    const requests = loadRequests();
    const old = findRequest(requests, oldId);
    if (!old) return { ok: false, error: "not_found" };
    if (old.requesterHospitalId !== session.hospitalId) return { ok: false, error: "forbidden" };
    if (old.status !== "REJECTED" && old.status !== "EXPIRED") return { ok: false, error: "invalid_state" };
    const rejectedHospitals = old.copies.filter((c) => c.status === "REJECTED").map((c) => c.hospitalId);
    const payload = {
      resourceType: old.resourceType,
      category: old.category,
      quantity: old.quantity,
      urgency: old.urgency,
      description: old.description,
      attachments: old.attachments || [],
      scopeMode: filters.scopeMode,
      radiusKm: filters.radiusKm,
      areaId: filters.areaId,
      order: filters.order,
      N: filters.N,
      excludeHospitalIds: rejectedHospitals,
      parentRequestId: old.id,
    };
    const result = createRequestFromPayload(payload, session);
    if (result.ok) {
      const updated = loadRequests();
      const oldFresh = findRequest(updated, oldId);
      if (oldFresh) {
        addHistory(oldFresh, "أُعيد إرساله بفلاتر جديدة كـ " + result.request.requestNo + ".", Date.now());
        saveRequests(updated);
      }
    }
    return result;
  }

  function deleteAttachment(requestId, hospitalId, index) {
    const requests = loadRequests();
    const r = findRequest(requests, requestId);
    if (!r) return { ok: false, error: "not_found" };
    if (r.requesterHospitalId !== hospitalId) return { ok: false, error: "forbidden" };
    if (!r.attachments || !r.attachments[index]) return { ok: false, error: "not_found" };
    r.attachments.splice(index, 1);
    addHistory(r, "الطالبة حذفت مرفقًا.");
    if (window.ClinicAudit) window.ClinicAudit.log("DELETE_REQUEST_ATTACHMENT", "الطلب: " + r.requestNo, "تم حذف مرفق من الطلب.");
    saveRequests(requests);
    return { ok: true, request: r };
  }

  /* ------------------------------------------------------------------
     Booking helpers for reception
  ------------------------------------------------------------------ */
  function autoMarkNoShows() {
    if (D.sweepNoShows) return D.sweepNoShows();
    return false;
  }

  function createVisitFromBooking(booking, hospitalId) {
    const visits = loadVisitsStored();
    const exists = visits.some((v) => v.bookingId === booking.id || (v.bookingNo && v.bookingNo === booking.bookingNo));
    if (exists) return { ok: true, already: true };
    const doc = D.getDoctor(booking.doctorId);
    const appt = D.slotDateTime(booking.dateKey, booking.minutes);
    const visit = {
      id: "visit-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      patientId: booking.patientId || null,
      patientName: booking.patientName || "",
      patientMobile: booking.patientMobile || "",
      patientNationalId: booking.patientNationalId || "",
      hospitalId: hospitalId || booking.hospitalId,
      doctorId: booking.doctorId,
      visitDate: new Date().toISOString(),
      appointmentAt: appt.toISOString(),
      status: "CONFIRMED",
      bookingId: booking.id,
      bookingNo: booking.bookingNo,
      summary: "تم تأكيد زيارة في الاستقبال لـ " + (doc ? doc.name : "الدكتور") + " (" + (doc ? D.specialtyName(doc.specialtyId) : "") + "). الملاحظات السريرية والروشتات والنتائج يمكن للممرض إضافتها.",
      prescriptions: [],
      labs: [],
      radiology: [],
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    visits.push(visit);
    saveVisitsStored(visits);
    return { ok: true, visit: visit };
  }

  function confirmArrival(bookingId, session) {
    const bookings = loadBookings();
    const b = bookings.find((x) => x.id === bookingId && x.hospitalId === session.hospitalId);
    if (!b) return { ok: false, error: "not_found" };
    if (b.status !== "BOOKED") return { ok: false, error: "invalid_state", message: "الحجوزات بحالة BOOKED فقط يمكن تأكيد حضورها." };
    b.status = "CONFIRMED";
    b.confirmedAt = new Date().toISOString();
    b.confirmedBy = session.name;
    saveBookings(bookings);
    const visitResult = createVisitFromBooking(b, session.hospitalId);
    if (window.ClinicAudit) {
      window.ClinicAudit.log("CREATE_VISIT", "المريض: " + (b.patientName || "المريض") + " · حجز: " + b.bookingNo, "أكد الاستقبال الحضور وأنشأ زيارة في السجل الطبي للمستشفى.");
    }
    return { ok: true, booking: b, visit: visitResult.visit };
  }

  function cancelBookingByReception(bookingId, session) {
    const bookings = loadBookings();
    const b = bookings.find((x) => x.id === bookingId && x.hospitalId === session.hospitalId);
    if (!b) return { ok: false, error: "not_found" };
    if (b.status === "CANCELLED") return { ok: false, error: "invalid_state", message: "هذا الحجز ملغي بالفعل." };
    const hospital = getHospitalOrFallback(session.hospitalId);
    const now = Date.now();
    const appt = D.slotDateTime(b.dateKey, b.minutes).getTime();
    const hoursLeft = (appt - now) / 3600000;
    const tClose = (hospital.settings && hospital.settings.tCloseHours) || 0;
    if (b.status === "CONFIRMED" || b.status === "NO_SHOW") {
      // Reception can still cancel, but there is already a visit / history.
    }
    b.status = "CANCELLED";
    b.cancelledAt = new Date(now).toISOString();
    b.cancelledBy = "reception";
    b.cancelledByUserId = session.userId;
    if (b.channel === "online") {
      b.releasedToOffline = hoursLeft < tClose;
    } else {
      b.releasedToOffline = true; // offline slots stay offline forever
    }
    saveBookings(bookings);
    return { ok: true, booking: b };
  }

  /* ------------------------------------------------------------------
     Offline slot availability (shared schedule, separate channel)
  ------------------------------------------------------------------ */
  function getOfflineAvailability(doctor, days) {
    days = days || 7;
    if (!doctor || !doctor.schedule) return [];
    const now = new Date();
    const nowMs = now.getTime();
    const hospital = getHospitalOrFallback(doctor.hospitalId);
    const tClose = (hospital.settings && hospital.settings.tCloseHours) || 0;
    const onlineCutoff = new Date(nowMs + tClose * 3600000);
    const bookings = loadBookings();
    const result = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (!doctor.schedule.days.includes(date.getDay())) continue;
      const key = dateKeyOf(date);
      const end = D.parseMinutes(doctor.schedule.end);
      const template = D.getDayTemplate ? D.getDayTemplate(doctor, date) : [];
      // End of the doctor's session for this day (FR-APT-10: NO_SHOW slot stays offline-bookable until session end)
      const sessionEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(end / 60), end % 60);
      const slots = [];
      template.forEach((slot) => {
        const t = slot.minutes;
        const slotDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(t / 60), t % 60);
        const slotMs = slotDate.getTime();
        const slotBookings = bookings.filter((b) => b.doctorId === doctor.id && b.dateKey === key && b.minutes === t);
        const blocked = slotBookings.some((b) => b.status === "BOOKED" || b.status === "CONFIRMED");
        if (blocked) return;

        let offlineCandidate = false;
        let noShowSlot = false;
        const hasNoShow = slotBookings.some((b) => b.status === "NO_SHOW");
        const hasCancelledOffline = slotBookings.some((b) => b.status === "CANCELLED" && b.releasedToOffline);

        // NO_SHOW slots: available for offline booking only, until the end of today's doctor session.
        if (hasNoShow && key === todayKey() && nowMs < sessionEnd.getTime()) {
          offlineCandidate = true;
          noShowSlot = true;
        }

        if (!offlineCandidate) {
          if (slotMs < nowMs) return;
          if (slotMs - nowMs < 10 * 60000) return; // too close to book
          if (hasCancelledOffline) {
            offlineCandidate = true;
          } else if (slot.channel === "offline") {
            offlineCandidate = true; // offline quota slot
          } else if (slotDate < onlineCutoff) {
            offlineCandidate = true; // online slot converted to offline at T_close
          }
        }
        if (!offlineCandidate) return;
        slots.push({ minutes: t, label: D.formatMinutes(t) + (noShowSlot ? " · موعد عدم حضور" : ""), isNoShowSlot: noShowSlot });
      });
      if (slots.length) {
        result.push({
          dateKey: key,
          date: date,
          weekday: D.DAY_NAMES[date.getDay()],
          weekdayLong: D.DAY_NAMES_LONG[date.getDay()],
          dayNumber: date.getDate(),
          month: date.toLocaleString("ar-EG-u-nu-latn", { month: "short" }),
          isToday: key === todayKey(),
          slots: slots,
        });
      }
    }
    return result;
  }

  /* ------------------------------------------------------------------
     Shared booking card renderer (dashboard + search)
  ------------------------------------------------------------------ */
  function renderBookingCard(b, options) {
    const doc = D.getDoctor(b.doctorId);
    const appt = D.slotDateTime(b.dateKey, b.minutes);
    const hospital = getHospitalOrFallback(b.hospitalId);
    const dateBlock =
      '<div class="booking-date"><span class="booking-date-day">' + appt.getDate() + '</span><span class="booking-date-month">' +
      appt.toLocaleString("ar-EG-u-nu-latn", { month: "short" }) + "</span></div>";
    let actions = "";
    if (b.status === "BOOKED") {
      actions += '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" data-confirm-arrival="' + esc(b.id) + '"><i class="bi bi-person-check"></i> تأكيد الحضور</button>';
    }
    if (b.status === "BOOKED" || b.status === "CONFIRMED" || b.status === "NO_SHOW") {
      actions += '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-reception-cancel="' + esc(b.id) + '"><i class="bi bi-x-circle"></i> إلغاء الحجز</button>';
    }
    if (b.status === "CONFIRMED" || b.status === "CANCELLED" || b.status === "NO_SHOW") {
      actions += '<a class="ui-btn ui-btn-ghost ui-btn-sm" href="reception-patients.html?search=' + encodeURIComponent(b.patientMobile || b.patientName || "") + '"><i class="bi bi-person"></i> ملف المريض</a>';
    }
    return (
      '<article class="booking-card" data-booking-id="' + esc(b.id) + '">' +
      dateBlock +
      '<div class="booking-card-body">' +
      '<div class="booking-card-head"><div><h3 class="booking-card-title">' + esc(b.patientName || "المريض") + "</h3>" +
      '<p class="booking-card-sub">' + esc(b.patientMobile || "لا يوجد موبايل") + (b.patientId ? ' · <span class="ui-badge ui-badge-success ui-badge-sm">مرتبط بحساب</span>' : ' · <span class="ui-badge ui-badge-neutral ui-badge-sm">زائر</span>') + "</p></div>" +
      statusBadge(b.status) + "</div>" +
      '<div class="booking-meta-grid">' +
      '<span><i class="bi bi-person-badge"></i> ' + esc(doc ? doc.name : b.doctorId) + " · " + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</span>" +
      '<span><i class="bi bi-clock"></i> ' + esc(D.formatMinutes(b.minutes)) + " · " + esc(D.formatDateLong(appt)) + "</span>" +
      '<span><i class="bi bi-' + (b.channel === "online" ? "globe2" : "calendar-plus") + '"></i> ' + (b.channel === "online" ? "حجز أونلاين" : "حجز أوفلاين") + "</span>" +
      '<span><i class="bi bi-hash"></i> ' + esc(b.bookingNo) + "</span>" +
      (options && options.showHospital ? '<span><i class="bi bi-hospital"></i> ' + esc(hospital.name) + "</span>" : "") +
      "</div>" +
      '<div class="booking-actions">' + (actions || '<span class="ui-muted" style="font-size:12.5px">لا توجد إجراءات متاحة لهذا الحجز.</span>') + "</div>" +
      "</div></article>"
    );
  }

  /* ------------------------------------------------------------------
     Page: Today's Board
  ------------------------------------------------------------------ */
  function initDashboard() {
    const root = document.getElementById("dashboardRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    autoMarkNoShows(session.hospitalId);
    renderReceptionShell(session, "dashboard", "لوحة اليوم", "أكّد الحضور، ألغِ الحجوزات، وتابع حالات اليوم");

    const hospital = getHospitalOrFallback(session.hospitalId);
    let statusFilter = "ALL";
    let doctorFilter = "ALL";
    const doctors = D.doctorsByHospital(hospital.id);

    function render() {
      autoMarkNoShows(session.hospitalId);
      const now = new Date();
      const key = todayKey();
      const all = loadBookings()
        .filter((b) => b.hospitalId === hospital.id && b.dateKey === key)
        .sort((a, b) => a.minutes - b.minutes);
      const counts = {
        ALL: all.length,
        BOOKED: all.filter((b) => b.status === "BOOKED").length,
        CONFIRMED: all.filter((b) => b.status === "CONFIRMED").length,
        NO_SHOW: all.filter((b) => b.status === "NO_SHOW").length,
        CANCELLED: all.filter((b) => b.status === "CANCELLED").length,
      };
      const filtered = all.filter((b) => (statusFilter === "ALL" || b.status === statusFilter) && (doctorFilter === "ALL" || b.doctorId === doctorFilter));

      let html =
        '<div class="app-page-head"><div><h2>لوحة اليوم</h2><p>' + esc(hospital.name) + " · " + esc(D.formatDateLong(now)) +
        '</p></div><div class="ds-row"><a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-search.html"><i class="bi bi-search"></i> البحث عن حجز</a>' +
        '<a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-offline-booking.html"><i class="bi bi-calendar-plus"></i> حجز أوفلاين جديد</a></div></div>';

      html +=
        '<div class="app-grid app-grid-4" style="margin-bottom:18px">' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon"><i class="bi bi-calendar2-week"></i></div><div><p class="ui-stat-label">مواعيد اليوم</p><p class="ui-stat-value">' + counts.ALL + '</p><div class="ui-stat-note">كل القنوات</div></div></div></div>' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-warning"><i class="bi bi-hourglass-split"></i></div><div><p class="ui-stat-label">في الانتظار</p><p class="ui-stat-value">' + counts.BOOKED + '</p><div class="ui-stat-note">لم يتم التأكيد بعد</div></div></div></div>' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-success"><i class="bi bi-person-check"></i></div><div><p class="ui-stat-label">الحضور المؤكد</p><p class="ui-stat-value">' + counts.CONFIRMED + '</p><div class="ui-stat-note">الزيارات المنشأة</div></div></div></div>' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-danger"><i class="bi bi-exclamation-triangle"></i></div><div><p class="ui-stat-label">عدم الحضور</p><p class="ui-stat-value">' + counts.NO_SHOW + '</p><div class="ui-stat-note">بعد فترة السماح</div></div></div></div>' +
        "</div>";

      html +=
        '<div class="board-toolbar">' +
        '<div class="portal-tabs" style="margin:0" role="tablist" aria-label="تصفية حسب الحالة">' +
        ["ALL", "BOOKED", "CONFIRMED", "NO_SHOW", "CANCELLED"].map((s) =>
          '<button type="button" class="portal-tab' + (statusFilter === s ? " active" : "") + '" data-status-filter="' + s + '">' +
          (s === "ALL" ? "الكل" : (STATUS_LABELS[s] || s)) + ' <span class="ui-badge ui-badge-neutral ui-badge-sm">' + counts[s] + "</span></button>"
        ).join("") +
        "</div>" +
        '<div class="ui-field" style="min-width:210px"><label class="ui-label" for="boardDoctor">الدكتور</label>' +
        '<select class="ui-select" id="boardDoctor"><option value="ALL">كل الدكاترة</option>' +
        doctors.map((d) => '<option value="' + esc(d.id) + '"' + (doctorFilter === d.id ? " selected" : "") + ">" + esc(d.name) + " · " + esc(D.specialtyName(d.specialtyId)) + "</option>").join("") +
        "</select></div></div>";

      if (filtered.length) {
        html += '<div class="booking-list">' + filtered.map((b) => renderBookingCard(b, { showHospital: false })).join("") + "</div>";
      } else {
        html +=
          '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar2-x"></i></div>' +
          "<h4>لا توجد مواعيد مطابقة للعرض ده</h4><p>جرّب فلتر حالة أو دكتور مختلف، أو أنشئ حجز أوفلاين لمريض.</p>" +
          '<a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-offline-booking.html">إنشاء حجز أوفلاين</a></div></div>';
      }

      root.innerHTML = html;

      root.querySelectorAll("[data-status-filter]").forEach((btn) => btn.addEventListener("click", () => {
        statusFilter = btn.getAttribute("data-status-filter");
        render();
      }));
      const docSelect = document.getElementById("boardDoctor");
      if (docSelect) docSelect.addEventListener("change", () => { doctorFilter = docSelect.value; render(); });
      root.querySelectorAll("[data-confirm-arrival]").forEach((btn) => btn.addEventListener("click", () => {
        const res = confirmArrival(btn.getAttribute("data-confirm-arrival"), session);
        if (!res.ok) { toast(res.message || "مقدرناش نأكد الحضور.", "danger", "فشل الإجراء"); return; }
        toast("تم تأكيد الحضور وإنشاء زيارة في السجل الطبي.", "success", "تم تأكيد المريض");
        render();
      }));
      root.querySelectorAll("[data-reception-cancel]").forEach((btn) => btn.addEventListener("click", () => {
        const b = loadBookings().find((x) => x.id === btn.getAttribute("data-reception-cancel"));
        if (!b) return;
        const doc = D.getDoctor(b.doctorId);
        const hospitalInfo = getHospitalOrFallback(b.hospitalId);
        const m = openModal({
          title: "إلغاء هذا الحجز؟",
          body:
            '<p style="margin-top:0"><strong>' + esc(b.patientName) + "</strong> · " + esc(doc ? doc.name : "") + " · " +
            esc(D.formatDateLong(D.slotDateTime(b.dateKey, b.minutes))) + " الساعة " + esc(D.formatMinutes(b.minutes)) +
            "</p>" +
            '<div class="ui-alert ui-alert-warning" style="margin-bottom:0"><i class="bi bi-info-circle"></i><div>الاستقبال يقدر يلغي أي حجز بدون مهلة الإلغاء الأونلاين. ' +
            "الحجوزات الأونلاين اللي تُلغى بعد T_close (" + hospitalInfo.settings.tCloseHours + "ساعة) تحوّل الموعد لأوفلاين؛ الإلغاء الأبكر يرجعه أونلاين.</div></div>",
          footer:
            '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>احتفظ بالحجز</button>' +
            '<button class="ui-btn ui-btn-danger" type="button" id="receptionCancelConfirm">نعم، إلغاء الحجز</button>',
        });
        m.$("#receptionCancelConfirm").addEventListener("click", () => {
          const res = cancelBookingByReception(b.id, session);
          m.close();
          if (!res.ok) { toast(res.message || "مقدرناش نلغي الحجز.", "danger", "فشل الإجراء"); return; }
          toast(
            res.booking.channel === "online"
              ? res.booking.releasedToOffline
                ? "تم إلغاء الحجز. تم تحويل الموعد إلى حجز أوفلاين."
                : "تم إلغاء الحجز. رجع الموعد متاحًا للحجز الأونلاين."
              : "حجز أوفلاين cancelled.",
            "success", "تم إلغاء الحجز"
          );
          render();
        });
      }));
    }

    render();

    // Auto NO_SHOW sweep (FR-APT-10) runs globally; refresh the board when it changes a booking.
    window.addEventListener("clinic:bookings-changed", (e) => {
      if (e.detail && e.detail.reason === "noshow" && !document.querySelector(".ui-modal-backdrop")) render();
    });
  }

  /* ------------------------------------------------------------------
     Page: Booking Search
  ------------------------------------------------------------------ */
  function initSearchPage() {
    const root = document.getElementById("searchRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    autoMarkNoShows(session.hospitalId);
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "search", "البحث عن حجز", "ابحث عن حجز برقم الحجز أو اسم المريض أو رقم الموبايل");

    function render() {
      autoMarkNoShows(session.hospitalId);
      root.innerHTML =
        '<div class="app-page-head"><div><h2>البحث عن حجز</h2><p>' + esc(hospital.name) +
        '</p></div><a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-dashboard.html"><i class="bi bi-kanban"></i> لوحة اليوم</a></div>' +
        '<div class="ui-card" style="margin-bottom:18px"><div class="ui-card-body">' +
        '<form class="booking-search-form" id="bookingSearchForm" role="search">' +
        '<div class="ui-field" style="flex:1;min-width:240px"><label class="ui-label" for="bookingQuery">رقم الحجز، اسم المريض أو الموبايل</label>' +
        '<input class="ui-input" id="bookingQuery" type="search" placeholder="مثال: BK-30001، سارة أحمد أو 01000000001" autocomplete="off"></div>' +
        '<button class="ui-btn ui-btn-primary" type="button" id="bookingSearchBtn"><i class="bi bi-search"></i> بحث</button>' +
        "</form></div></div>" +
        '<div id="bookingSearchResults"></div>';
      const input = document.getElementById("bookingQuery");
      const results = document.getElementById("bookingSearchResults");
      function doSearch() {
        const q = input.value.trim().toLowerCase();
        if (!q) {
          results.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-search"></i></div><h4>ابحث عن حجز</h4><p>أدخل رقم الحجز أو اسم المريض أو رقم الموبايل لعرض الحجوزات المطابقة في مستشفاك.</p></div></div>';
          return;
        }
        const matches = loadBookings()
          .filter((b) => b.hospitalId === session.hospitalId)
          .filter((b) => (b.bookingNo || "").toLowerCase().includes(q) || (b.patientName || "").toLowerCase().includes(q) || (b.patientMobile || "").includes(q))
          .sort((a, b) => new Date(b.dateKey + "T00:00:00") - new Date(a.dateKey + "T00:00:00") || b.minutes - a.minutes);
        if (!matches.length) {
          results.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-inbox"></i></div><h4>لا توجد حجوزات</h4><p>No booking في this hospital matches "' + esc(input.value.trim()) + '". راجع الرقم أو جرّب رقم موبايل المريض.</p></div></div>';
          return;
        }
        results.innerHTML = '<p class="ui-muted" style="font-size:13.5px;margin-bottom:12px">' + matches.length + " booking" + (matches.length === 1 ? "" : "s") + " found</p>" +
          '<div class="booking-list">' + matches.map((b) => renderBookingCard(b, { showHospital: false })).join("") + "</div>";
        results.querySelectorAll("[data-confirm-arrival]").forEach((btn) => btn.addEventListener("click", () => {
          const res = confirmArrival(btn.getAttribute("data-confirm-arrival"), session);
          if (!res.ok) { toast(res.message || "مقدرناش نأكد الحضور.", "danger", "فشل الإجراء"); return; }
          toast("تم تأكيد الحضور وإنشاء زيارة في السجل الطبي.", "success", "تم تأكيد المريض");
          doSearch();
        }));
        results.querySelectorAll("[data-reception-cancel]").forEach((btn) => btn.addEventListener("click", () => {
          const b = loadBookings().find((x) => x.id === btn.getAttribute("data-reception-cancel"));
          if (!b) return;
          const m = openModal({
            title: "إلغاء هذا الحجز؟",
            body: '<p style="margin-top:0"><strong>' + esc(b.patientName) + "</strong> · " + esc(b.bookingNo) + " · " +
              esc(D.formatDateLong(D.slotDateTime(b.dateKey, b.minutes))) + " في " + esc(D.formatMinutes(b.minutes)) + "</p>" +
              '<div class="ui-alert ui-alert-warning" style="margin-bottom:0"><i class="bi bi-info-circle"></i><div>إلغاء الاستقبال لا يخضع لمهلة T_cancel الأونلاين.</div></div>',
            footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>احتفظ بالحجز</button><button class="ui-btn ui-btn-danger" type="button" id="searchCancelConfirm">نعم، إلغاء الحجز</button>',
          });
          m.$("#searchCancelConfirm").addEventListener("click", () => {
            const res = cancelBookingByReception(b.id, session);
            m.close();
            if (!res.ok) { toast(res.message || "مقدرناش نلغي الحجز.", "danger", "فشل الإجراء"); return; }
            toast("تم إلغاء الحجز.", "success", "ملغي");
            doSearch();
          });
        }));
      }
      const form = document.getElementById("bookingSearchForm");
      form.addEventListener("submit", (e) => { e.preventDefault(); doSearch(); });
      const btn = document.getElementById("bookingSearchBtn");
      btn.addEventListener("click", (e) => { e.preventDefault(); doSearch(); });
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); doSearch(); } });
      const urlQ = new URLSearchParams(window.location.search).get("q");
      if (urlQ) { input.value = urlQ; doSearch(); } else doSearch();
    }
    render();
  }

  /* ------------------------------------------------------------------
     Page: Offline booking
  ------------------------------------------------------------------ */
  function initOfflinePage() {
    const root = document.getElementById("offlineRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    const hospital = getHospitalOrFallback(session.hospitalId);
    const doctors = D.doctorsByHospital(hospital.id);
    renderReceptionShell(session, "offline", "حجز أوفلاين", "أنشئ حجزًا نيابة عن مريض باستخدام مواعيد الأوفلاين فقط");

    function renderSuccess(booking) {
      const doc = D.getDoctor(booking.doctorId);
      const appt = D.slotDateTime(booking.dateKey, booking.minutes);
      root.innerHTML =
        '<div class="booking-success ui-card"><div class="ui-card-body">' +
        '<div class="booking-success-icon"><i class="bi bi-check-lg"></i></div>' +
        "<h2>تم إنشاء حجز أوفلاين</h2>" +
        '<p class="ui-muted">المريض محجوز في موعد أوفلاين. الاستقبال يقدر يأكد الحضور لما المريض يوصل.</p>' +
        '<div class="booking-number"><span>رقم الحجز</span><strong>' + esc(booking.bookingNo) + "</strong></div>" +
        '<div class="booking-success-grid">' +
        "<div><span>المريض</span><strong>" + esc(booking.patientName) + "</strong><small>" + esc(booking.patientMobile) + (booking.patientId ? " · حساب مرتبط" : " · زائر") + "</small></div>" +
        "<div><span>الدكتور</span><strong>" + esc(doc.name) + "</strong><small>" + esc(D.specialtyName(doc.specialtyId)) + " · " + esc(doc.clinic) + "</small></div>" +
        "<div><span>التاريخ</span><strong>" + esc(D.formatDateLong(appt)) + "</strong></div>" +
        "<div><span>الوقت</span><strong>" + esc(D.formatMinutes(booking.minutes)) + "</strong><small>قناة أوفلاين</small></div>" +
        "</div>" +
        '<div class="ds-row" style="justify-content:center;margin-top:18px">' +
        '<a class="ui-btn ui-btn-primary" href="reception-dashboard.html"><i class="bi bi-kanban"></i> اذهب للوحة اليوم</a>' +
        '<button class="ui-btn ui-btn-secondary" type="button" id="offlineAnotherBtn"><i class="bi bi-plus-lg"></i> احجز موعدًا لمريض آخر</button>' +
        "</div></div></div>";
      const another = document.getElementById("offlineAnotherBtn");
      if (another) another.addEventListener("click", renderForm);
    }

    function renderForm() {
      root.innerHTML =
        '<div class="app-page-head"><div><h2>حجز أوفلاين جديد</h2><p>' + esc(hospital.name) + " · مواعيد أوفلاين فقط</p></div>" +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-dashboard.html"><i class="bi bi-kanban"></i> لوحة اليوم</a></div>' +
        '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-info-circle"></i><div>الحجوزات الأوفلاين بيعملها الاستقبال داخل المستشفى. المرضى لا يحتاجون حسابًا؛ لو رقم الموبايل أو الرقم القومي مطابق لحساب موجود، الحجز يتربط تلقائيًا.</div></div>' +
        '<div class="ui-card"><div class="ui-card-body">' +
        '<form id="offlineForm" novalidate>' +
        '<div class="form-section-title">المريض</div>' +
        '<div class="ui-form-grid">' +
        '<div class="ui-field"><label class="ui-label" for="offName">الاسم الكامل</label><input class="ui-input" id="offName" type="text" autocomplete="off" placeholder="الاسم الكامل للمريض"><span class="ui-error" id="offNameError"></span></div>' +
        '<div class="ui-field"><label class="ui-label" for="offMobile">رقم الموبايل</label><input class="ui-input" id="offMobile" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx"><span class="ui-error" id="offMobileError"></span></div>' +
        '<div class="ui-field"><label class="ui-label" for="offNationalId">الرقم القومي <span class="ui-اختياري">(اختياري)</span></label><input class="ui-input" id="offNationalId" type="text" inputmode="numeric" placeholder="الرقم القومي (14 رقمًا)"><span class="ui-error" id="offNationalIdError"></span></div>' +
        '<div class="ui-field"><span class="ui-label">ربط الحساب</span><div id="offAccountLink" class="account-link-box"><span class="ui-muted" style="font-size:12.5px">أدخل رقم موبايل أو رقمًا قوميًا للتحقق من وجود حساب مريض.</span></div></div>' +
        "</div>" +
        '<div class="form-section-title" style="margin-top:20px">الموعد (أوفلاين)</div>' +
        '<div class="ui-form-grid">' +
        '<div class="ui-field"><label class="ui-label" for="offDoctor">الدكتور</label><select class="ui-select" id="offDoctor">' +
        doctors.map((d) => '<option value="' + esc(d.id) + '">' + esc(d.name) + " · " + esc(D.specialtyName(d.specialtyId)) + " · " + esc(d.clinic) + "</option>").join("") +
        '</select><span class="ui-error" id="offDoctorError"></span></div>' +
        '<div class="ui-field"><label class="ui-label" for="offDate">اليوم</label><select class="ui-select" id="offDate"></select></div>' +
        '<div class="ui-field ui-col-span-2"><label class="ui-label" for="offTime">الوقت المتاح أوفلاين</label><select class="ui-select" id="offTime"></select><span class="ui-help" id="offSlotHint"></span></div>' +
        "</div>" +
        '<div id="offlineAlert" style="margin-top:16px"></div>' +
        '<div class="ds-row" style="margin-top:18px">' +
        '<button type="button" class="ui-btn ui-btn-primary" id="offlineSubmitBtn"><i class="bi bi-calendar-plus"></i> إنشاء حجز أوفلاين</button>' +
        '<a class="ui-btn ui-btn-secondary" href="reception-dashboard.html">إلغاء</a>' +
        "</div></form></div></div>";

      const doctorSelect = document.getElementById("offDoctor");
      const dateSelect = document.getElementById("offDate");
      const timeSelect = document.getElementById("offTime");
      const linkBox = document.getElementById("offAccountLink");
      const mobileInput = document.getElementById("offMobile");
      const nidInput = document.getElementById("offNationalId");
      const nameInput = document.getElementById("offName");
      let availCache = [];

      function updateLink() {
        const mobile = mobileInput.value.replace(/\D/g, "");
        const nid = nidInput.value.replace(/\D/g, "");
        const found = (mobile && AUTH.findUserByIdentifier(mobile)) || (nid && AUTH.findUserByIdentifier(nid));
        if (found && found.role === "patient") {
          linkBox.innerHTML = '<span class="ui-badge ui-badge-success ui-badge-sm"><i class="bi bi-link-45deg"></i> Linked to account: ' + esc(found.name) + "</span>";
          if (!nameInput.value.trim()) nameInput.value = found.name;
        } else if (mobile || nid) {
          linkBox.innerHTML = '<span class="ui-badge ui-badge-neutral ui-badge-sm">لا يوجد حساب بعد — سيتربط تلقائيًا عند تسجيل المريض</span>';
        } else {
          linkBox.innerHTML = '<span class="ui-muted" style="font-size:12.5px">أدخل رقم موبايل أو رقمًا قوميًا للتحقق من وجود حساب مريض.</span>';
        }
      }
      [mobileInput, nidInput].forEach((el) => el.addEventListener("input", updateLink));

      function refreshDates() {
        const doc = D.getDoctor(doctorSelect.value);
        availCache = getOfflineAvailability(doc, 7);
        dateSelect.innerHTML = "";
        if (!availCache.length) {
          dateSelect.innerHTML = "<option value=\"\">لا توجد أيام أوفلاين متاحة</option>";
          timeSelect.innerHTML = "<option value=\"\">لا توجد مواعيد أوفلاين</option>";
          document.getElementById("offSlotHint").textContent = "لا توجد مواعيد أوفلاين متاحة للدكتور خلال 7 أيام.";
          return;
        }
        availCache.forEach((day, idx) => {
          const opt = document.createElement("option");
          opt.value = String(idx);
          opt.textContent = (day.isToday ? "اليوم" : day.weekdayLong) + " " + day.dayNumber + " " + day.month + " " + day.month === day.month ? "" : "";
          opt.textContent = (day.isToday ? "اليوم · " : day.weekdayLong + " · ") + day.dayNumber + " " + day.month;
          dateSelect.appendChild(opt);
        });
        refreshTimes();
      }
      function refreshTimes() {
        const day = availCache[parseInt(dateSelect.value, 10)];
        timeSelect.innerHTML = "";
        if (!day || !day.slots.length) {
          timeSelect.innerHTML = "<option value=\"\">لا توجد مواعيد أوفلاين</option>";
          return;
        }
        day.slots.forEach((s) => {
          const opt = document.createElement("option");
          opt.value = String(s.minutes);
          opt.textContent = s.label;
          timeSelect.appendChild(opt);
        });
        document.getElementById("offSlotHint").textContent = "دي مواعيد قناة الأوفلاين (حصة أوفلاين أو مواعيد اتحولت عند T_close). منفصلة عن مواعيد الحجز الأونلاين.";
      }
      doctorSelect.addEventListener("change", refreshDates);
      dateSelect.addEventListener("change", refreshTimes);
      refreshDates();

      const submitBtn = document.getElementById("offlineSubmitBtn");
      submitBtn.addEventListener("click", () => {
        const alertEl = document.getElementById("offlineAlert");
        ["offName", "offMobile", "offNationalId"].forEach((id) => {
          document.getElementById(id).classList.remove("is-invalid");
          const err = document.getElementById(id + "Error");
          if (err) err.textContent = "";
        });
        const name = nameInput.value.trim();
        const mobile = mobileInput.value.replace(/\D/g, "");
        const nid = nidInput.value.replace(/\D/g, "");
        let hasError = false;
        if (name.length < 3) { nameInput.classList.add("is-invalid"); document.getElementById("offNameError").textContent = "اكتب الاسم الكامل للمريض."; hasError = true; }
        if (!/^01[0125][0-9]{8}$/.test(mobile)) { mobileInput.classList.add("is-invalid"); document.getElementById("offMobileError").textContent = "أدخل رقم موبايل صحيح مكوّن من 11 رقمًا."; hasError = true; }
        if (nid && !/^[23][0-9]{13}$/.test(nid)) { nidInput.classList.add("is-invalid"); document.getElementById("offNationalIdError").textContent = "أدخل رقمًا قوميًا صحيحًا مكوّنًا من 14 رقمًا."; hasError = true; }
        if (hasError) { alertEl.innerHTML = alertBox("danger", "صحّح الحقول المميزة بالأسفل."); return; }
        const dateIdx = parseInt(dateSelect.value, 10);
        const day = availCache[dateIdx];
        const minutes = parseInt(timeSelect.value, 10);
        if (!day || !Number.isFinite(minutes)) { alertEl.innerHTML = alertBox("danger", "اختر يومًا ووقتًا متاحًا أوفلاين."); return; }
        // Re-check slot availability to avoid double booking
        const freshAvail = getOfflineAvailability(D.getDoctor(doctorSelect.value), 7);
        const freshDay = freshAvail.find((d) => d.dateKey === day.dateKey);
        const freshSlot = freshDay && freshDay.slots.find((s) => s.minutes === minutes);
        if (!freshSlot) {
          alertEl.innerHTML = alertBox("danger", "الموعد ده اتحجز للتو أو لم يعد متاحًا. اختر وقتًا آخر.");
          refreshDates();
          return;
        }
        const bookings = loadBookings();
        // Shared schedule guard: no booking may exist for same doctor/date/time (except cancelled returning online)
        // Shared schedule guard: only an active booking blocks the slot. NO_SHOW and
        // online-cancelled slots converted to offline can be re-booked offline (FR-APT-10 / FR-APT-18).
        const clash = bookings.some((b) => b.doctorId === doctorSelect.value && b.dateKey === day.dateKey && b.minutes === minutes &&
          (b.status === "BOOKED" || b.status === "CONFIRMED"));
        if (clash) {
          alertEl.innerHTML = alertBox("danger", "الموعد ده محجوز بالفعل. اختر وقتًا آخر.");
          refreshDates();
          return;
        }
        const matchUser = AUTH.findUserByIdentifier(mobile) || (nid ? AUTH.findUserByIdentifier(nid) : null);
        const patientAccount = matchUser && matchUser.role === "patient" ? matchUser : null;
        let no = 40001 + bookings.length;
        while (bookings.some((b) => b.bookingNo === "BK-" + no)) no++;
        const newBooking = {
          id: "bk-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          bookingNo: "BK-" + no,
          patientId: patientAccount ? patientAccount.id : null,
          patientName: name,
          patientMobile: mobile,
          patientNationalId: nid,
          doctorId: doctorSelect.value,
          hospitalId: hospital.id,
          dateKey: day.dateKey,
          minutes: minutes,
          timeLabel: D.formatMinutes(minutes),
          dayLabel: D.formatDateLong(D.slotDateTime(day.dateKey, minutes)),
          status: "BOOKED",
          channel: "offline",
          createdByUserId: session.userId,
          createdAt: new Date().toISOString(),
        };
        bookings.push(newBooking);
        saveBookings(bookings);
        // Link/create patient record in this hospital's patient index if not present
        const patients = loadPatients();
        const digits = (v) => String(v || "").replace(/\D/g, "");
        const exists = patients.some((p) => p.hospitalId === hospital.id && ((mobile && digits(p.mobile) === mobile) || (nid && digits(p.nationalId) === nid)));
        if (!exists) {
          patients.push({
            id: "pat-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            hospitalId: hospital.id, name: name, mobile: mobile, nationalId: nid,
            linkedUserId: patientAccount ? patientAccount.id : "", createdAt: new Date().toISOString(),
          });
          savePatients(patients);
        }
        toast("تم إنشاء حجز أوفلاين لـ " + name + ".", "success", "تم إنشاء الحجز");
        renderSuccess(newBooking);
      });
    }
    renderForm();
  }

  /* ------------------------------------------------------------------
     Page: Patients (registration + limited file)
  ------------------------------------------------------------------ */
  function resolveLinkedUser(patient) {
    if (patient.linkedUserId) {
      const u = AUTH.findUserById(patient.linkedUserId);
      if (u && u.role === "patient") return u;
    }
    const byMobile = patient.mobile ? AUTH.findUserByIdentifier(patient.mobile) : null;
    if (byMobile && byMobile.role === "patient") return byMobile;
    const byNid = patient.nationalId ? AUTH.findUserByIdentifier(patient.nationalId) : null;
    if (byNid && byNid.role === "patient") return byNid;
    return null;
  }

  function getPatientHospitalVisits(patient, linkedUser, hospitalId) {
    const digits = (v) => String(v || "").replace(/\D/g, "");
    const visits = [];
    if (linkedUser && window.ClinicPatient) {
      try {
        window.ClinicPatient.getVisits(linkedUser.id).forEach((v) => {
          if (v.hospitalId === hospitalId) visits.push(v);
        });
      } catch (err) { /* ignore */ }
    }
    loadVisitsStored().forEach((v) => {
      if (v.hospitalId !== hospitalId) return;
      if (visits.some((x) => x.id === v.id)) return;
      const matches =
        (linkedUser && v.patientId === linkedUser.id) ||
        (patient.mobile && digits(v.patientMobile) === digits(patient.mobile)) ||
        (patient.nationalId && digits(v.patientNationalId) === digits(patient.nationalId));
      if (matches) visits.push(v);
    });
    return visits.sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  }

  function initPatientsPage() {
    const root = document.getElementById("patientsRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "patients", "المرضى", "سجّل مرضى جدد وافتح ملفهم في المستشفى (البيانات الشخصية وقائمة الزيارات فقط)");
    let query = new URLSearchParams(window.location.search).get("search") || "";

    function openPatientFile(patient) {
      if (window.ClinicAudit) {
        window.ClinicAudit.log("VIEW_PATIENT_FILE", "المريض: " + patient.name, "فتح البيانات الشخصية وقائمة الزيارات (بدون محتوى طبي).");
      }
      const linked = resolveLinkedUser(patient);
      const visits = getPatientHospitalVisits(patient, linked, hospital.id);
      const body =
        '<div class="patient-file-head"><div class="user-avatar" style="width:48px;height:48px;font-size:16px">' + esc(initials(patient.name)) + "</div>" +
        "<div><h3 class=\"detail-block-title\" style=\"margin:0 0 2px;font-size:17px\">" + esc(patient.name) + "</h3>" +
        '<p class="ui-muted" style="margin:0;font-size:12.5px">' + (linked ? "حساب مريض مرتبط · " + esc(linked.name) : "لا يوجد حساب مريض") + "</p></div></div>" +
        '<div class="patient-facts">' +
        '<div><span>الموبايل</span><strong>' + esc(patient.mobile || "—") + "</strong></div>" +
        '<div><span>الرقم القومي</span><strong>' + esc(patient.nationalId || "—") + "</strong></div>" +
        '<div><span>المستشفى</span><strong>' + esc(hospital.name) + "</strong></div>" +
        "</div>" +
        '<h4 class="record-section-title" style="margin-top:18px"><i class="bi bi-calendar-week"></i> زيارات المستشفى</h4>' +
        (visits.length
          ? '<div class="ui-table-wrap" style="box-shadow:none"><div class="ui-table-scroll"><table class="ui-table" style="min-width:460px"><thead><tr><th>التاريخ</th><th>الدكتور</th><th>الحالة</th></tr></thead><tbody>' +
            visits.map((v) => {
              const doc = D.getDoctor(v.doctorId);
              return "<tr><td>" + esc(D.formatDateLong(new Date(v.visitDate))) + "</td><td>" + esc(doc ? doc.name : "—") + "<span class=\"ui-cell-sub\">" + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</span></td><td>" + statusBadge(v.status || "CONFIRMED") + "</td></tr>";
            }).join("") +
            "</tbody></table></div></div>"
          : '<div class="ui-empty" style="padding:18px 10px"><div class="ui-empty-icon"><i class="bi bi-calendar-x"></i></div><h4>لسه مفيش زيارات في المستشفى ده</h4><p>الزيارات بتتعمل تلقائيًا لما الاستقبال يأكد حضور المريض.</p></div>') +
        '<p class="ui-help" style="margin-top:12px"><i class="bi bi-shield-lock"></i> الاستقبال يشوف البيانات الشخصية وقائمة الزيارات فقط — بدون روشتات أو تحاليل أو محتوى طبي.</p>';
      openModal({ title: "ملف المريض", body: body, large: true, footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إغلاق</button>' });
    }

    function openRegisterModal(onSaved) {
      const m = openModal({
        title: "تسجيل مريض جديد",
        body:
          '<div class="ui-alert ui-alert-info" style="margin-bottom:14px"><i class="bi bi-info-circle"></i><div>سجّل مريضًا سواء عنده حساب أو لا. السجل يتربط تلقائيًا برقم الموبايل أو الرقم القومي لو الحساب موجود أو اتعمل بعدين.</div></div>' +
          '<form id="registerPatientForm" novalidate>' +
          '<div class="ui-field"><label class="ui-label" for="rpName">الاسم الكامل</label><input class="ui-input" id="rpName" type="text" placeholder="الاسم الكامل للمريض"><span class="ui-error" id="rpNameError"></span></div>' +
          '<div class="ui-field"><label class="ui-label" for="rpMobile">رقم الموبايل</label><input class="ui-input" id="rpMobile" type="tel" inputmode="numeric" placeholder="01xxxxxxxxx"><span class="ui-error" id="rpMobileError"></span></div>' +
          '<div class="ui-field"><label class="ui-label" for="rpNid">الرقم القومي <span class="ui-اختياري">(اختياري)</span></label><input class="ui-input" id="rpNid" type="text" inputmode="numeric" placeholder="الرقم القومي (14 رقمًا)"><span class="ui-error" id="rpNidError"></span></div>' +
          '<div class="ui-field"><span class="ui-label">ربط الحساب</span><div id="rpLink" class="account-link-box"><span class="ui-muted" style="font-size:12.5px">أدخل رقم موبايل أو رقمًا قوميًا للتحقق من وجود حساب مريض.</span></div></div>' +
          '<div id="rpAlert" style="margin-top:10px"></div></form>',
        footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إلغاء</button><button class="ui-btn ui-btn-primary" type="button" id="rpSaveBtn"><i class="bi bi-person-plus"></i> تسجيل المريض</button>',
      });
      const nameEl = m.$("#rpName"), mobileEl = m.$("#rpMobile"), nidEl = m.$("#rpNid"), linkEl = m.$("#rpLink"), alertEl = m.$("#rpAlert");
      function updateLink() {
        const mobile = mobileEl.value.replace(/\D/g, ""), nid = nidEl.value.replace(/\D/g, "");
        const found = (mobile && AUTH.findUserByIdentifier(mobile)) || (nid && AUTH.findUserByIdentifier(nid));
        if (found && found.role === "patient") {
          linkEl.innerHTML = '<span class="ui-badge ui-badge-success ui-badge-sm"><i class="bi bi-link-45deg"></i> Linked to account: ' + esc(found.name) + "</span>";
          if (!nameEl.value.trim()) nameEl.value = found.name;
        } else if (mobile || nid) {
          linkEl.innerHTML = '<span class="ui-badge ui-badge-neutral ui-badge-sm">لا يوجد حساب بعد — يتربط تلقائيًا عند تسجيل المريض</span>';
        } else {
          linkEl.innerHTML = '<span class="ui-muted" style="font-size:12.5px">أدخل رقم موبايل أو رقمًا قوميًا للتحقق من وجود حساب مريض.</span>';
        }
      }
      [mobileEl, nidEl].forEach((el) => el.addEventListener("input", updateLink));
      m.$("#rpSaveBtn").addEventListener("click", () => {
        [nameEl, mobileEl, nidEl].forEach((el) => el.classList.remove("is-invalid"));
        ["rpNameError", "rpMobileError", "rpNidError"].forEach((id) => (m.$("#" + id).textContent = ""));
        alertEl.innerHTML = "";
        const name = nameEl.value.trim(), mobile = mobileEl.value.replace(/\D/g, ""), nid = nidEl.value.replace(/\D/g, "");
        let hasError = false;
        if (name.length < 3) { nameEl.classList.add("is-invalid"); m.$("#rpNameError").textContent = "اكتب الاسم الكامل للمريض."; hasError = true; }
        if (!/^01[0125][0-9]{8}$/.test(mobile)) { mobileEl.classList.add("is-invalid"); m.$("#rpMobileError").textContent = "أدخل رقم موبايل صحيح مكوّن من 11 رقمًا."; hasError = true; }
        if (nid && !/^[23][0-9]{13}$/.test(nid)) { nidEl.classList.add("is-invalid"); m.$("#rpNidError").textContent = "أدخل رقمًا قوميًا صحيحًا مكوّنًا من 14 رقمًا."; hasError = true; }
        const patients = loadPatients();
        const dup = patients.some((p) => p.hospitalId === hospital.id && ((mobile && String(p.mobile || "").replace(/\D/g, "") === mobile) || (nid && String(p.nationalId || "").replace(/\D/g, "") === nid)));
        if (dup) { alertEl.innerHTML = alertBox("danger", "مريض بنفس رقم الموبايل أو الرقم القومي مسجل بالفعل في المستشفى ده."); hasError = true; }
        if (hasError) { if (!alertEl.innerHTML) alertEl.innerHTML = alertBox("danger", "صحّح الحقول المميزة بالأسفل."); return; }
        const linked = AUTH.findUserByIdentifier(mobile) || (nid ? AUTH.findUserByIdentifier(nid) : null);
        patients.push({
          id: "pat-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          hospitalId: hospital.id, name: name, mobile: mobile, nationalId: nid,
          linkedUserId: linked && linked.role === "patient" ? linked.id : "",
          createdAt: new Date().toISOString(),
        });
        savePatients(patients);
        if (window.ClinicAudit) {
          window.ClinicAudit.log("CREATE_PATIENT", "المريض: " + name, "تم تسجيل ملف مريض جديد" + (linked && linked.role === "patient" ? " وتم ربطه بحساب مريض موجود." : "."));
        }
        m.close();
        toast("تم تسجيل ملف المريض" + (linked && linked.role === "patient" ? " وتم ربطه بالحساب الموجود." : "."), "success", "المريض registered");
        if (onSaved) onSaved();
      });
    }

    function render() {
      const patients = loadPatients().filter((p) => p.hospitalId === hospital.id);
      const q = query.trim().toLowerCase();
      const filtered = patients.filter((p) => !q || (p.name || "").toLowerCase().includes(q) || (p.mobile || "").includes(q) || (p.nationalId || "").includes(q));
      let html =
        '<div class="app-page-head"><div><h2>المرضى</h2><p>' + esc(hospital.name) + " · سجّل المرضى وافتح ملفهم في المستشفى</p></div>" +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" id="registerPatientBtn"><i class="bi bi-person-plus"></i> تسجيل مريض جديد</button></div>' +
        '<div class="ui-card" style="margin-bottom:18px"><div class="ui-card-body"><div class="ui-field"><label class="ui-label" for="patientSearch">بحث المرضى</label>' +
        '<input class="ui-input" id="patientSearch" type="search" placeholder="بحث بالاسم أو الموبايل أو الرقم القومي" value="' + esc(query) + '"></div></div></div>';

      if (filtered.length) {
        html +=
          '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>المريض</th><th>الموبايل</th><th>الرقم القومي</th><th>الحساب</th><th style="text-align:right">الإجراء</th></tr></thead><tbody>' +
          filtered.map((p) => {
            const linked = resolveLinkedUser(p);
            return "<tr><td><span class=\"ui-cell-strong\">" + esc(p.name) + "</span></td><td>" + esc(p.mobile || "—") + "</td><td>" + esc(p.nationalId || "—") +
              "</td><td>" + (linked ? '<span class="ui-badge ui-badge-success ui-badge-sm"><i class="bi bi-link-45deg"></i> حساب مرتبط</span>' : '<span class="ui-badge ui-badge-neutral ui-badge-sm">لا يوجد حساب</span>') +
              '</td><td style="text-align:right"><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-open-patient="' + esc(p.id) + '"><i class="bi bi-folder2-open"></i> فتح الملف</button></td></tr>';
          }).join("") +
          "</tbody></table></div></div>";
      } else {
        html +=
          '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-people"></i></div><h4>' + (q ? "لا يوجد مرضى مطابقون لبحثك" : "لسه مفيش مرضى مسجلين") +
          "</h4><p>" + (q ? "جرّب اسمًا أو رقم موبايل أو رقمًا قوميًا مختلفًا." : "سجّل أول مريض في المستشفى ده.") + "</p>" +
          '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" id="registerPatientEmptyBtn"><i class="bi bi-person-plus"></i> تسجيل مريض جديد</button></div></div>';
      }
      root.innerHTML = html;

      const searchInput = document.getElementById("patientSearch");
      searchInput.addEventListener("input", debounce(() => { query = searchInput.value; render(); const el = document.getElementById("patientSearch"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250));
      const openReg = () => openRegisterModal(render);
      const regBtn = document.getElementById("registerPatientBtn");
      if (regBtn) regBtn.addEventListener("click", openReg);
      const regEmpty = document.getElementById("registerPatientEmptyBtn");
      if (regEmpty) regEmpty.addEventListener("click", openReg);
      root.querySelectorAll("[data-open-patient]").forEach((btn) => btn.addEventListener("click", () => {
        const p = loadPatients().find((x) => x.id === btn.getAttribute("data-open-patient"));
        if (p) openPatientFile(p);
      }));
    }
    render();
  }

  function debounce(fn, wait) {
    let t;
    return function () { const args = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(this, args), wait || 200); };
  }

  /* ------------------------------------------------------------------
     Page: Suspended patients (No-Show reactivation)
  ------------------------------------------------------------------ */
  function initSuspendedPage() {
    const root = document.getElementById("suspendedRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "suspended", "قائمة الموقوفين", "المرضى اللي عندهم سجلات عدم حضور في مستشفاك — تحقق من الهوية قبل إعادة التفعيل");

    function getCandidates() {
      const bookings = loadBookings().filter((b) => b.hospitalId === hospital.id && b.status === "NO_SHOW" && b.patientId);
      const map = new Map();
      bookings.forEach((b) => {
        if (!map.has(b.patientId)) {
          map.set(b.patientId, { patientId: b.patientId, name: b.patientName || "", records: [] });
        }
        map.get(b.patientId).records.push(b);
      });
      return Array.from(map.values()).map((c) => {
        const user = AUTH.findUserById(c.patientId);
        const total = P ? P.getNoShowCount(c.patientId) : c.records.length;
        const suspended = total > (P ? P.NO_SHOW_THRESHOLD : 2);
        return Object.assign({}, c, {
          name: user ? user.name : c.name,
          mobile: user ? user.mobile : (c.records[0] && c.records[0].patientMobile) || "",
          totalActive: total,
          threshold: P ? P.NO_SHOW_THRESHOLD : 2,
          suspended: suspended,
        });
      }).sort((a, b) => Number(b.suspended) - Number(a.suspended));
    }

    function reactivate(candidate, verified) {
      const resets = readJSON(KEYS.resets, {});
      resets[candidate.patientId] = Date.now();
      writeJSON(KEYS.resets, resets);
      toast("تمت إعادة تفعيل الحجز الأونلاين لـ " + candidate.name + ". تم تصفير العداد مع الاحتفاظ بسجل عدم الحضور.", "success", "المريض reactivated");
    }

    function render() {
      const allCandidates = getCandidates();
      const list = allCandidates.filter((c) => c.suspended);
      const historyList = allCandidates.filter((c) => !c.suspended);
      const resets = readJSON(KEYS.resets, {});
      let html =
        '<div class="app-page-head"><div><h2>المرضى الموقوفون</h2><p>' + esc(hospital.name) + " · الحسابات الموقوفة حاليًا فقط — تحقق من المريض شخصيًا قبل إعادة التفعيل</p></div></div>" +
        '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-info-circle"></i><div><strong>طريقة العمل:</strong> عداد عدم الحضور على مستوى النظام كله في كل المستشفيات. إعادة التفعيل تصفّر العداد للحجز الأونلاين لكن التاريخ بيفضل محفوظ. الاستقبال لسه يقدر ينشئ حجوزات أوفلاين للمرضى الموقوفين.</div></div>';
      if (!list.length) {
        html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-person-check"></i></div><h4>لا يوجد مرضى موقوفون حاليًا</h4><p>المرضى اللي عدّاد عدم الحضور النشط بتاعهم فوق الحد في ' + esc(hospital.name) + " هيظهروا هنا.</p></div></div>";
      } else {
        html += '<div class="booking-list">' + list.map((c) => {
          const dates = c.records.map((r) => D.formatDateLong(D.slotDateTime(r.dateKey, r.minutes))).join(", ");
          return '<article class="booking-card"><div class="booking-card-body">' +
            '<div class="booking-card-head"><div><h3 class="booking-card-title">' + esc(c.name) + "</h3>" +
            '<p class="booking-card-sub">' + esc(c.mobile || "لا يوجد موبايل") + " · " + c.records.length + " سجلات عدم الحضور في المستشفى ده</p></div>" +
            statusBadge("SUSPENDED") + "</div>" +
            '<div class="booking-meta-grid">' +
            '<span><i class="bi bi-person-x"></i> سجلات عدم الحضور هنا: <strong>' + c.records.length + "</strong></span>" +
            '<span><i class="bi bi-globe2"></i> العداد النشط (كل المستشفيات): <strong>' + c.totalActive + "</strong> / الحد " + c.threshold + "</span>" +
            '<span><i class="bi bi-calendar-x"></i> آخر السجلات: ' + esc(dates) + "</span>" +
            "</div>" +
            '<div class="booking-actions">' +
            '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" data-reactivate="' + esc(c.patientId) + '"><i class="bi bi-arrow-clockwise"></i> إعادة تفعيل الحجز الأونلاين</button>' +
            "</div></div></article>";
        }).join("") + "</div>";
      }

      if (historyList.length) {
        html += '<div class="ui-card" style="margin-top:20px"><div class="ui-card-header"><div><h3 class="ui-card-title">سجل إعادة التفعيل</h3><p class="ui-card-subtitle">المرضى اللي عندهم سجلات عدم حضور في المستشفى ده وحسابهم غير موقوف حاليًا</p></div></div><div class="ui-card-body">' +
          '<div class="ui-table-wrap" style="box-shadow:none"><div class="ui-table-scroll"><table class="ui-table" style="min-width:620px"><thead><tr><th>المريض</th><th>السجلات هنا</th><th>العداد النشط</th><th>الحالة</th><th>أُعيد التفعيل في</th></tr></thead><tbody>' +
          historyList.map((c) => {
            const resetAt = resets && resets[c.patientId] ? Number(resets[c.patientId]) : 0;
            return '<tr><td><span class="ui-cell-strong">' + esc(c.name) + '</span><span class="ui-cell-sub">' + esc(c.mobile || "") + "</span></td><td>" + c.records.length + "</td><td>" + c.totalActive + " / " + c.threshold + "</td><td>" + statusBadge("ACTIVE") + "</td><td>" + (resetAt ? formatDateTime(new Date(resetAt).toISOString()) : "تحت الحد — لا حاجة لإعادة التفعيل") + "</td></tr>";
          }).join("") +
          "</tbody></table></div></div></div></div>";
      }

      root.innerHTML = html;

      root.querySelectorAll("[data-reactivate]").forEach((btn) => btn.addEventListener("click", () => {
        const c = getCandidates().find((x) => x.patientId === btn.getAttribute("data-reactivate"));
        if (!c) return;
        const m = openModal({
          title: "إعادة تفعيل الحجز الأونلاين؟",
          body:
            '<p style="margin-top:0"><strong>' + esc(c.name) + "</strong> · " + esc(c.mobile || "") + "</p>" +
            '<div class="ui-alert ui-alert-warning"><i class="bi bi-exclamation-triangle"></i><div>المريض لديه <strong>' + c.totalActive + "</strong> سجلات عدم حضور نشطة (الحد " + c.threshold + "). " +
            "أكّد أنك تحققت من هوية المريض شخصيًا. إعادة التفعيل تصفّر العداد وسجل عدم الحضور يفضل محفوظًا.</div></div>" +
            '<label class="ui-check" style="margin-top:12px"><input type="checkbox" id="reactivateVerify"> تحققت من هوية المريض شخصيًا</label>',
          footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إلغاء</button><button class="ui-btn ui-btn-primary" type="button" id="reactivateConfirmBtn" disabled><i class="bi bi-arrow-clockwise"></i> إعادة تفعيل</button>',
        });
        const check = m.$("#reactivateVerify");
        const confirm = m.$("#reactivateConfirmBtn");
        check.addEventListener("change", () => { confirm.disabled = !check.checked; });
        confirm.addEventListener("click", () => {
          if (!check.checked) return;
          m.close();
          reactivate(c, true);
          render();
        });
      }));
    }
    render();
  }

  /* ------------------------------------------------------------------
     Resource request UI helpers
  ------------------------------------------------------------------ */
  function requestTypeIcon(type) {
    return resourceTypeMeta(type).icon;
  }
  function formatRemaining(ms) {
    if (ms <= 0) return "00:00";
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return pad2(m) + ":" + pad2(s);
  }
  function countdownHtml(deadlineIso, prefixIcon) {
    return '<span class="ui-countdown" data-req-deadline="' + esc(deadlineIso) + '"><i class="bi ' + (prefixIcon || "bi-clock") + '"></i><span data-req-countdown-text>--:--</span></span>';
  }
  function updateCountdowns() {
    const now = Date.now();
    document.querySelectorAll("[data-req-deadline]").forEach((el) => {
      const deadline = new Date(el.getAttribute("data-req-deadline")).getTime();
      const remaining = deadline - now;
      const textEl = el.querySelector("[data-req-countdown-text]") || el;
      textEl.textContent = formatRemaining(remaining);
      el.classList.toggle("is-warning", remaining > 0 && remaining <= HOLD_WARN_SECONDS * 1000);
      el.classList.toggle("is-danger", remaining <= 0 || remaining <= 60000);
    });
  }

  function scopeSummary(r) {
    if (!r.waves || !r.waves.length) return "—";
    return r.waves.map((w) => "الموجة " + w.number + ": " + buildScopeLabel(w) + " · N=" + w.requestedN).join(" · ");
  }

  /* ------------------------------------------------------------------
     Page: Resource requests (outgoing list)
  ------------------------------------------------------------------ */
  function initRequestsPage() {
    const root = document.getElementById("requestsRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "requests", "طلبات الموارد", "أنشئ وتابع طلبات الأسرّة والدم والصفائح");
    let tab = "active";

    function render() {
      expireStaleRequests();
      const all = loadRequests().filter((r) => r.requesterHospitalId === hospital.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const active = all.filter((r) => r.status === "PENDING" || r.status === "AWAITING_CONFIRMATION");
      const closed = all.filter((r) => !(r.status === "PENDING" || r.status === "AWAITING_CONFIRMATION"));
      const list = tab === "active" ? active : closed;

      let html =
        '<div class="app-page-head"><div><h2>طلبات الموارد</h2><p>' + esc(hospital.name) + " · الطلبات الصادرة</p></div>" +
        '<div class="ds-row"><a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-inbox.html"><i class="bi bi-inbox"></i> صندوق الوارد للطلبات</a>' +
        '<a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-request-new.html"><i class="bi bi-plus-lg"></i> طلب جديد</a></div></div>' +
        '<div class="portal-tabs" role="tablist"><button type="button" class="portal-tab' + (tab === "active" ? " active" : "") + '" data-req-tab="active">نشط <span class="ui-badge ui-badge-neutral ui-badge-sm">' + active.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (tab === "closed" ? " active" : "") + '" data-req-tab="closed">مغلق <span class="ui-badge ui-badge-neutral ui-badge-sm">' + closed.length + "</span></button></div>";

      if (!list.length) {
        html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-box-seam"></i></div><h4>' + (tab === "active" ? "لا توجد طلبات نشطة" : "لا توجد طلبات مغلقة") +
          "</h4><p>" + (tab === "active" ? "أنشئ طلبًا للأسرّة أو الدم أو الصفائح. الشبكة هتطابق المستشفيات اللي عندها مخزون متاح كافي." : "الطلبات المنتهية والمرفوضة والمنتهية صلاحيتها والملغية هتظهر هنا.") + "</p>" +
          (tab === "active" ? '<a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-request-new.html"><i class="bi bi-plus-lg"></i> طلب جديد</a>' : "") + "</div></div>";
      } else {
        html += '<div class="request-list">' + list.map((r) => {
          const activeCopies = r.copies.filter((c) => ["PENDING", "ON_HOLD", "OFFERED"].includes(c.status));
          const deadline = r.status === "AWAITING_CONFIRMATION" && r.offerExpiresAt ? r.offerExpiresAt : r.expiresAt;
          return '<a class="request-card' + (r.urgency === "emergency" ? " is-emergency" : "") + '" href="reception-request-detail.html?id=' + encodeURIComponent(r.id) + '">' +
            '<div class="request-card-icon"><i class="bi ' + requestTypeIcon(r.resourceType) + '"></i></div>' +
            '<div class="request-card-main"><div class="request-card-top"><div><span class="request-no">' + esc(r.requestNo) + "</span>" + urgencyBadge(r.urgency) + "</div>" + statusBadge(r.status) + "</div>" +
            "<h3>" + esc(resourceLabel(r.resourceType, r.category)) + " × " + r.quantity + "</h3>" +
            '<p class="request-desc">' + esc(r.description) + "</p>" +
            '<div class="request-meta"><span><i class="bi bi-send"></i> أُرسل إلى ' + r.copies.length + " مستشفى</span>" +
            "<span><i class=\"bi bi-hourglass-split\"></i> " + (r.status === "AWAITING_CONFIRMATION" ? "تنتهي المهلة: " : r.status === "PENDING" ? "ينتهي: " : "أُنشئ: ") + formatTimeShort(r.status === "AWAITING_CONFIRMATION" ? r.offerExpiresAt : r.status === "PENDING" ? r.expiresAt : r.createdAt) + "</span>" +
            "<span><i class=\"bi bi-calendar-plus\"></i> " + formatDateTime(r.createdAt) + "</span></div>" +
            '<div class="request-card-foot">' +
            (["PENDING", "AWAITING_CONFIRMATION"].includes(r.status) ? countdownHtml(deadline) : "") +
            '<span class="request-open">فتح التفاصيل <i class="bi bi-arrow-right"></i></span></div></div></a>';
        }).join("") + "</div>";
      }
      root.innerHTML = html;
      updateCountdowns();
      root.querySelectorAll("[data-req-tab]").forEach((btn) => btn.addEventListener("click", () => { tab = btn.getAttribute("data-req-tab"); render(); }));
    }
    render();
    window.setInterval(() => { updateCountdowns(); }, 1000);
    window.setInterval(() => { if (expireStaleRequests()) render(); }, 15000);
  }

  /* ------------------------------------------------------------------
     Page: New resource request (wizard) / Resend
  ------------------------------------------------------------------ */
  function initNewRequestPage() {
    const root = document.getElementById("newRequestRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "requests", "طلب موارد جديد", "اطلب أسرّة أو دمًا أو صفائح من المستشفيات المؤهلة في الشبكة");

    const fromId = new URLSearchParams(window.location.search).get("from") || "";
    const oldRequest = fromId ? loadRequests().find((r) => r.id === fromId && r.requesterHospitalId === hospital.id) : null;
    const isResend = !!oldRequest && (oldRequest.status === "REJECTED" || oldRequest.status === "EXPIRED");

    const state = {
      resourceType: oldRequest ? oldRequest.resourceType : "bed",
      category: oldRequest ? oldRequest.category : "standard",
      quantity: oldRequest ? oldRequest.quantity : 1,
      urgency: oldRequest ? oldRequest.urgency : "normal",
      description: oldRequest ? oldRequest.description : "",
      attachments: oldRequest ? JSON.parse(JSON.stringify(oldRequest.attachments || [])) : [],
      scopeMode: "distance",
      radiusKm: 20,
      areaId: "",
      order: "nearest",
      N: 2,
      eligible: [],
      eligibleComputed: false,
    };

    function fillCategories(select, typeId, selected) {
      const t = resourceTypeMeta(typeId);
      select.innerHTML = "";
      t.categories.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = c.name;
        if (c.id === selected) opt.selected = true;
        select.appendChild(opt);
      });
    }

    function render() {
      const types = RESOURCE_TYPES;
      root.innerHTML =
        '<div class="app-page-head"><div><h2>' + (isResend ? "إعادة إرسال الطلب" : "طلب موارد جديد") + "</h2><p>" + esc(hospital.name) + (isResend ? " · نفس البيانات والمرفقات الخاصة بـ " + esc(oldRequest.requestNo) : "") + "</p></div>" +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-requests.html"><i class="bi bi-arrow-left"></i> العودة للطلبات</a></div>' +
        (isResend
          ? '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-info-circle"></i><div>الطلب الجديد بيحتفظ بنفس تفاصيل المورد والوصف والمرفقات الخاصة بـ <strong>' + esc(oldRequest.requestNo) + '</strong>. المستشفيات اللي رفضت الطلب الأصلي مستبعدة. تقدر تعدّل فلاتر الإرسال بالأسفل.</div></div>'
          : "") +
        '<div class="request-form-layout">' +
        '<div class="ui-card"><div class="ui-card-body">' +
        '<div class="form-section-title">تفاصيل الطلب</div>' +
        '<div class="ui-form-grid">' +
        '<div class="ui-field"><label class="ui-label" for="reqType">نوع المورد</label><select class="ui-select" id="reqType"' + (isResend ? " disabled" : "") + ">" +
        types.map((t) => '<option value="' + t.id + '"' + (t.id === state.resourceType ? " selected" : "") + ">" + esc(t.name) + "</option>").join("") + "</select></div>" +
        '<div class="ui-field"><label class="ui-label" for="reqCategory">الفئة</label><select class="ui-select" id="reqCategory"' + (isResend ? " disabled" : "") + "></select></div>" +
        '<div class="ui-field"><label class="ui-label" for="reqQty">الكمية</label><input class="ui-input" id="reqQty" type="number" min="1" step="1" value="' + esc(state.quantity) + '"' + (isResend ? " disabled" : "") + '><span class="ui-help">لا يوجد تلبية جزئية: لازم المستشفى يكون عندها الكمية كاملة.</span></div>' +
        '<div class="ui-field"><label class="ui-label" for="reqUrgency">الاستعجال</label><div class="ds-row" id="reqUrgency">' +
        '<label class="ui-check"><input type="radio" name="reqUrgencyRadio" value="normal"' + (state.urgency === "normal" ? " checked" : "") + (isResend ? " disabled" : "") + "> عادي <span class=\"ui-help\">(" + validityMinutes("normal") + " دقيقة)</span></label>" +
        '<label class="ui-check"><input type="radio" name="reqUrgencyRadio" value="emergency"' + (state.urgency === "emergency" ? " checked" : "") + (isResend ? " disabled" : "") + "> طوارئ <span class=\"ui-help\">(" + validityMinutes("emergency") + " دقيقة)</span></label></div></div>" +
        '<div class="ui-field ui-col-span-2"><label class="ui-label" for="reqDesc">وصف الحالة</label><textarea class="ui-textarea" id="reqDesc" placeholder="اكتب الحالة وسبب الحاجة للمورد"' + (isResend ? " readonly" : "") + ">" + esc(state.description) + "</textarea><span class=\"ui-error\" id=\"reqDescError\"></span></div>" +
        "</div>" +
        '<div class="form-section-title" style="margin-top:20px">المرفقات <span class="ui-muted" style="font-weight:400;text-transform:none;letter-spacing:0">(اختياري · صور أو مستندات)</span></div>' +
        (isResend ? "" : '<label class="ui-upload" id="reqUploadZone"><input type="file" id="reqFiles" multiple accept="image/*,.pdf"><span class="ui-upload-icon"><i class="bi bi-cloud-arrow-up"></i></span><span class="ui-upload-title">اضغط لإرفاق تقارير طبية أو مستندات داعمة</span><span class="ui-upload-hint">تظهر فقط للمستشفيات المستقبلة المؤهلة طالما نسختها نشطة · JPG وPNG وWEBP وPDF حتى 10 ميجابايت لكل ملف</span></label>') +
        '<div class="ui-file-list" id="reqFileList"></div>' +
        '<p class="ui-help" style="margin-top:8px">في الطلبات غير الناجحة، المرفقات تفضل عند المستشفى الطالبة ويمكن حذفها يدويًا أو تُحذف بعد 7 أيام. عند التأكيد تُحذف من الطرفين.</p>' +
        "</div></div>" +

        '<aside class="ui-card detail-side-card"><div class="ui-card-body">' +
        '<div class="form-section-title" style="margin-top:0">فلاتر الإرسال</div>' +
        '<div class="ui-field"><label class="ui-label" for="reqScope">النطاق</label><select class="ui-select" id="reqScope">' +
        '<option value="distance"' + (state.scopeMode === "distance" ? " selected" : "") + ">نصف قطر المسافة</option>" +
        '<option value="area"' + (state.scopeMode === "area" ? " selected" : "") + ">المنطقة</option></select></div>" +
        '<div class="ui-field" id="radiusField"' + (state.scopeMode === "area" ? ' style="display:none"' : "") + '><label class="ui-label" for="reqRadius">نصف القطر (كم)</label><select class="ui-select" id="reqRadius">' +
        [5, 10, 15, 20, 30, 50, 100].map((km) => '<option value="' + km + '"' + (Number(state.radiusKm) === km ? " selected" : "") + ">" + km + " km</option>").join("") + "</select></div>" +
        '<div class="ui-field" id="areaField"' + (state.scopeMode === "distance" ? ' style="display:none"' : "") + '><label class="ui-label" for="reqArea">المنطقة</label><select class="ui-select" id="reqArea"><option value="">اختر منطقة</option>' +
        D.AREAS.map((a) => '<option value="' + esc(a.id) + '"' + (state.areaId === a.id ? " selected" : "") + ">" + esc(a.name) + "</option>").join("") + "</select></div>" +
        '<div class="ui-field"><label class="ui-label" for="reqOrder">ترتيب المستشفيات المؤهلة حسب</label><select class="ui-select" id="reqOrder">' +
        '<option value="nearest"' + (state.order === "nearest" ? " selected" : "") + ">الأقرب (افتراضي)</option>" +
        '<option value="availability"' + (state.order === "availability" ? " selected" : "") + ">الأكثر توفرًا للمورد</option></select></div>" +
        '<div class="ui-field"><label class="ui-label" for="reqN">عدد المستشفيات (N)</label><input class="ui-input" id="reqN" type="number" min="1" step="1" value="' + esc(state.N) + '"><span class="ui-help">الطلب يُرسل لأول N مستشفى مؤهل.</span></div>' +
        '<button type="button" class="ui-btn ui-btn-secondary ui-btn-block" id="previewBtn"><i class="bi bi-search"></i> معاينة المستشفيات المؤهلة</button>' +
        '<div id="previewResult" style="margin-top:12px"></div>' +
        '<div id="sendAlert" style="margin-top:12px"></div>' +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="sendRequestBtn" style="margin-top:10px" disabled><i class="bi bi-send"></i> إرسال الطلب</button>' +
        '<p class="ui-help" style="margin-top:10px">هوية المستشفى الطالبة تظهر للمستشفيات المستقبلة. هويتهم تفضل مخفية عنك لحد ما واحدة تقبل مبدئيًا.</p>' +
        "</div></aside></div>";

      const typeSelect = document.getElementById("reqType");
      const catSelect = document.getElementById("reqCategory");
      const qtyInput = document.getElementById("reqQty");
      const descInput = document.getElementById("reqDesc");
      const scopeSelect = document.getElementById("reqScope");
      const radiusField = document.getElementById("radiusField");
      const areaField = document.getElementById("areaField");
      const radiusSelect = document.getElementById("reqRadius");
      const areaSelect = document.getElementById("reqArea");
      const orderSelect = document.getElementById("reqOrder");
      const nInput = document.getElementById("reqN");
      const previewResult = document.getElementById("previewResult");
      const previewBtn = document.getElementById("previewBtn");
      const sendBtn = document.getElementById("sendRequestBtn");
      const sendAlert = document.getElementById("sendAlert");
      const fileList = document.getElementById("reqFileList");

      fillCategories(catSelect, state.resourceType, state.category);
      if (isResend) { typeSelect.disabled = true; catSelect.disabled = true; qtyInput.disabled = true; }

      function renderAttachments() {
        if (!fileList) return;
        fileList.innerHTML = state.attachments.map((a, idx) =>
          '<div class="ui-file-item"><i class="bi ' + (String(a.type || "").indexOf("image") === 0 ? "bi-file-earmark-image" : "bi-file-earmark-medical") + '"></i>' +
          '<div><div class="ui-file-name">' + esc(a.name) + '</div><div class="ui-file-meta">' + esc(formatBytes(a.size)) + "</div></div>" +
          (isResend ? "" : '<button type="button" class="ui-file-remove" data-remove-attachment="' + idx + '" aria-label="إزالة ' + esc(a.name) + '"><i class="bi bi-x-lg"></i></button>') + "</div>"
        ).join("");
        fileList.querySelectorAll("[data-remove-attachment]").forEach((btn) => btn.addEventListener("click", () => {
          state.attachments.splice(parseInt(btn.getAttribute("data-remove-attachment"), 10), 1);
          renderAttachments();
        }));
      }
      renderAttachments();

      if (!isResend) {
        typeSelect.addEventListener("change", () => { state.resourceType = typeSelect.value; state.category = resourceTypeMeta(state.resourceType).categories[0].id; fillCategories(catSelect, state.resourceType, state.category); invalidatePreview(); });
        catSelect.addEventListener("change", () => { state.category = catSelect.value; invalidatePreview(); });
        qtyInput.addEventListener("input", invalidatePreview);
        document.querySelectorAll('input[name="reqUrgencyRadio"]').forEach((rb) => rb.addEventListener("change", () => { if (rb.checked) state.urgency = rb.value; }));
      }
      descInput.addEventListener("input", () => { state.description = descInput.value; });
      scopeSelect.addEventListener("change", () => {
        state.scopeMode = scopeSelect.value;
        radiusField.style.display = state.scopeMode === "distance" ? "" : "none";
        areaField.style.display = state.scopeMode === "area" ? "" : "none";
        invalidatePreview();
      });
      radiusSelect.addEventListener("change", () => { state.radiusKm = radiusSelect.value; invalidatePreview(); });
      areaSelect.addEventListener("change", () => { state.areaId = areaSelect.value; invalidatePreview(); });
      orderSelect.addEventListener("change", () => { state.order = orderSelect.value; invalidatePreview(); });
      nInput.addEventListener("input", () => { state.N = nInput.value; updateSendButton(); });
      const filesInput = document.getElementById("reqFiles");
      if (filesInput) filesInput.addEventListener("change", () => {
        Array.from(filesInput.files || []).forEach((file) => {
          if (file.size > 10 * 1024 * 1024) { toast("Skipped " + file.name + " (أكبر من 10 ميجابايت).", "warning", "الملف كبير جدًا"); return; }
          const ok = /^image\/(png|jpeg|webp)$/.test(file.type) || file.type === "application/pdf";
          if (!ok) { toast("Skipped " + file.name + " (نوع ملف غير مدعوم).", "warning", "ملف غير مدعوم"); return; }
          state.attachments.push({ name: file.name, type: file.type, size: file.size });
        });
        filesInput.value = "";
        renderAttachments();
      });

      function invalidatePreview() {
        state.eligibleComputed = false;
        state.eligible = [];
        previewResult.innerHTML = "";
        sendAlert.innerHTML = "";
        updateSendButton();
      }
      function updateSendButton() {
        sendBtn.disabled = !(state.eligibleComputed && state.eligible.length > 0);
      }
      function currentFilters() {
        return {
          scopeMode: state.scopeMode,
          radiusKm: Number(radiusSelect.value) || 20,
          areaId: areaSelect.value,
          order: orderSelect.value,
          N: Math.max(1, parseInt(nInput.value, 10) || 1),
        };
      }
      previewBtn.addEventListener("click", () => {
        sendAlert.innerHTML = "";
        previewResult.innerHTML = "";
        // Local validation
        descInput.classList.remove("is-invalid");
        const descError = document.getElementById("reqDescError");
        descError.textContent = "";
        if (!state.description.trim() || state.description.trim().length < 5) {
          descInput.classList.add("is-invalid");
          descError.textContent = "اكتب وصفًا قصيرًا للحالة.";
          return;
        }
        const filters = currentFilters();
        if (filters.scopeMode === "area" && !filters.areaId) {
          previewResult.innerHTML = alertBox("warning", "اختر منطقة لنطاق المنطقة.");
          state.eligibleComputed = false; updateSendButton(); return;
        }
        const exclude = isResend ? oldRequest.copies.filter((c) => c.status === "REJECTED").map((c) => c.hospitalId) : [];
        const eligible = getEligibleHospitals({
          requesterHospitalId: session.hospitalId,
          resourceType: state.resourceType,
          category: state.category,
          quantity: Math.max(1, parseInt(qtyInput.value, 10) || 1),
          scopeMode: filters.scopeMode,
          radiusKm: filters.radiusKm,
          areaId: filters.areaId,
          order: filters.order,
          excludeHospitalIds: exclude,
        });
        state.eligible = eligible;
        state.eligibleComputed = true;
        if (!eligible.length) {
          previewResult.innerHTML = alertBox("warning", "<strong>لا توجد مستشفيات مؤهلة في النطاق ده.</strong> مفيش مستشفى (غير مستشفاك) عندها الكمية الكاملة المطلوبة في النطاق المختار. وسّع النطاق أو غيّر فئة المورد أو قلّل الكمية.");
          updateSendButton();
          return;
        }
        previewResult.innerHTML = alertBox("info", "<strong>" + eligible.length + " مستشفى مؤهل" + (eligible.length === 1 ? "" : "s") + " في النطاق.</strong> " +
          "The request will be أُرسل إلى the first <strong>" + Math.min(filters.N, eligible.length) + "</strong> منهم، مرتبين حسب " +
          (filters.order === "availability" ? "الأكثر توفرًا للمورد" : "nearest") + ". هويتهم تفضل مخفية لحد ما واحدة تقبل مبدئيًا.");
        updateSendButton();
      });

      sendBtn.addEventListener("click", () => {
        if (sendBtn.disabled) return;
        const filters = currentFilters();
        if (filters.scopeMode === "area" && !filters.areaId) return;
        sendBtn.disabled = true;
        sendBtn.classList.add("is-loading");
        sendBtn.innerHTML = "Sending…";
        window.setTimeout(() => {
          let result;
          if (isResend) {
            result = resendRequest(oldRequest.id, session, filters);
          } else {
            result = createRequestFromPayload({
              resourceType: state.resourceType,
              category: state.category,
              quantity: Math.max(1, parseInt(qtyInput.value, 10) || 1),
              urgency: state.urgency,
              description: state.description.trim(),
              attachments: state.attachments,
              scopeMode: filters.scopeMode,
              radiusKm: filters.radiusKm,
              areaId: filters.areaId,
              order: filters.order,
              N: filters.N,
            }, session);
          }
          sendBtn.classList.remove("is-loading");
          sendBtn.innerHTML = '<i class="bi bi-send"></i> إرسال الطلب';
          if (!result.ok) {
            sendBtn.disabled = false;
            sendAlert.innerHTML = alertBox("danger", result.error === "no_eligible"
              ? "لا توجد مستشفيات مؤهلة مطابقة للفلاتر دلوقتي. أعد المعاينة أو عدّل الفلاتر."
              : "مقدرناش نرسل الطلب. حاول تاني.");
            if (result.request) { /* noop */ }
            return;
          }
          toast("تم إرسال الطلب " + result.request.requestNo + " إلى " + result.sentCount + " مستشفى.", "success", isResend ? "تمت إعادة إرسال الطلب" : "تم إرسال الطلب");
          window.location.href = "reception-request-detail.html?id=" + encodeURIComponent(result.request.id);
        }, 350);
      });
    }
    render();
  }

  /* ------------------------------------------------------------------
     Page: Receiving Inbox
  ------------------------------------------------------------------ */
  function initInboxPage() {
    const root = document.getElementById("inboxRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "inbox", "صندوق الوارد", "الطلبات اللي بعتها مستشفيات تانية لمستشفاك في الشبكة");
    let tab = "active";

    function render() {
      expireStaleRequests();
      const all = loadRequests()
        .filter((r) => r.copies.some((c) => c.hospitalId === hospital.id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const activeList = all.filter((r) => {
        const c = r.copies.find((x) => x.hospitalId === hospital.id);
        return c && ["PENDING", "ON_HOLD", "OFFERED"].includes(c.status) && ["PENDING", "AWAITING_CONFIRMATION"].includes(r.status);
      });
      const historyList = all.filter((r) => {
        const c = r.copies.find((x) => x.hospitalId === hospital.id);
        return c && !(activeList.indexOf(r) !== -1);
      });
      // Sort active: emergency first, then oldest creation first (urgency then creation time)
      activeList.sort((a, b) => {
        const ua = a.urgency === "emergency" ? 0 : 1;
        const ub = b.urgency === "emergency" ? 0 : 1;
        return ua - ub || new Date(a.createdAt) - new Date(b.createdAt);
      });
      const list = tab === "active" ? activeList : historyList;

      let html =
        '<div class="app-page-head"><div><h2>صندوق الوارد للطلبات</h2><p>' + esc(hospital.name) + " · راجع الطلبات الواردة من مستشفيات أخرى</p></div>" +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="reception-requests.html"><i class="bi bi-box-seam"></i> طلباتي الصادرة</a></div>' +
        '<div class="portal-tabs" role="tablist"><button type="button" class="portal-tab' + (tab === "active" ? " active" : "") + '" data-inbox-tab="active"><i class="bi bi-inbox"></i> محتاجة انتباه <span class="ui-badge ui-badge-neutral ui-badge-sm">' + activeList.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (tab === "history" ? " active" : "") + '" data-inbox-tab="history">السجل <span class="ui-badge ui-badge-neutral ui-badge-sm">' + historyList.length + "</span></button></div>";

      if (!list.length) {
        html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-inbox"></i></div><h4>' + (tab === "active" ? "لا توجد طلبات محتاجة انتباهك" : "لسه مفيش سجل طلبات") +
          "</h4><p>" + (tab === "active" ? "الطلبات الجديدة اللي هتتبعت لمستشفاك هتظهر هنا." : "الطلبات اللي رديت عليها أو اتقفلت هتظهر هنا.") + "</p></div></div>";
      } else {
        html += '<div class="request-list">' + list.map((r) => {
          const copy = r.copies.find((c) => c.hospitalId === hospital.id);
          const deadline = r.status === "AWAITING_CONFIRMATION" && r.offerExpiresAt ? r.offerExpiresAt : r.expiresAt;
          return '<a class="request-card' + (r.urgency === "emergency" ? " is-emergency" : "") + '" href="reception-request-detail.html?id=' + encodeURIComponent(r.id) + '">' +
            '<div class="request-card-icon"><i class="bi ' + requestTypeIcon(r.resourceType) + '"></i></div>' +
            '<div class="request-card-main"><div class="request-card-top"><div><span class="request-no">' + esc(r.requestNo) + "</span>" + urgencyBadge(r.urgency) + "</div>" +
            '<div class="ds-row">' + statusBadge(r.status) + statusBadge(copy.status === "OFFERED" ? "OFFERED" : copy.status, copy.id === r.confirmedCopyId && r.status === "CONFIRMED" ? "CONFIRMED" : null) + "</div></div>" +
            "<h3>" + esc(resourceLabel(r.resourceType, r.category)) + " × " + r.quantity + "</h3>" +
            '<p class="request-desc">' + esc(r.description) + "</p>" +
            '<div class="request-meta"><span><i class="bi bi-hospital"></i> From ' + esc(hospitalName(r.requesterHospitalId)) + "</span>" +
            "<span><i class=\"bi bi-calendar-plus\"></i> " + formatDateTime(r.createdAt) + "</span>" +
            (["PENDING", "AWAITING_CONFIRMATION"].includes(r.status) ? "<span><i class=\"bi bi-hourglass-split\"></i> " + (r.status === "AWAITING_CONFIRMATION" ? "تنتهي المهلة " : "Expires ") + formatTimeShort(deadline) + "</span>" : "") +
            "</div>" +
            '<div class="request-card-foot">' +
            (["PENDING", "AWAITING_CONFIRMATION"].includes(r.status) && ["PENDING", "OFFERED", "ON_HOLD"].includes(copy.status) ? countdownHtml(deadline) : "") +
            '<span class="request-open">فتح الطلب <i class="bi bi-arrow-right"></i></span></div></div></a>';
        }).join("") + "</div>";
      }
      root.innerHTML = html;
      updateCountdowns();
      root.querySelectorAll("[data-inbox-tab]").forEach((btn) => btn.addEventListener("click", () => { tab = btn.getAttribute("data-inbox-tab"); render(); }));
    }
    render();
    window.setInterval(() => updateCountdowns(), 1000);
    window.setInterval(() => { if (expireStaleRequests()) render(); }, 15000);
  }

  /* ------------------------------------------------------------------
     Page: Request detail (requester view + receiving view)
  ------------------------------------------------------------------ */
  function initRequestDetailPage() {
    const root = document.getElementById("requestDetailRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    const hospital = getHospitalOrFallback(session.hospitalId);
    renderReceptionShell(session, "requests", "تفاصيل الطلب", "تابع دورة حياة طلب الموارد كاملة");

    const requestId = new URLSearchParams(window.location.search).get("id") || "";
    let refreshTimer = null;
    let renderInProgress = false;

    function render() {
      if (renderInProgress) return;
      renderInProgress = true;
      expireStaleRequests();
      const requests = loadRequests();
      const r = requests.find((x) => x.id === requestId);
      if (!r) {
        root.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-search"></i></div><h4>الطلب غير موجود</h4><p>الطلب ده غير موجود أو غير متاح.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-requests.html">العودة للطلبات</a></div></div>';
        renderInProgress = false;
        return;
      }
      const isRequester = r.requesterHospitalId === hospital.id;
      const myCopy = r.copies.find((c) => c.hospitalId === hospital.id);

      if (!isRequester && !myCopy) {
        root.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-shield-lock"></i></div><h4>الطلب ده غير متاح لمستشفاك</h4><p>فقط المستشفى الطالبة والمستشفيات اللي استلمت نسخة يمكنهم فتح الطلب.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="reception-inbox.html">رجوع للوارد</a></div></div>';
        renderInProgress = false;
        return;
      }

      if (isRequester) renderRequesterView(r);
      else renderReceivingView(r, myCopy);
      renderInProgress = false;
      updateCountdowns();
    }

    function renderRequesterView(r) {
      const requesterHospital = getHospitalOrFallback(r.requesterHospitalId);
      const created = new Date(r.createdAt);
      const isActive = r.status === "PENDING" || r.status === "AWAITING_CONFIRMATION";
      const offeredCopy = r.copies.find((c) => c.status === "OFFERED" && r.status === "AWAITING_CONFIRMATION");
      const acceptedHospital = r.acceptedCopyId ? r.copies.find((c) => c.id === r.acceptedCopyId) : null;
      const confirmedCopy = r.confirmedCopyId ? r.copies.find((c) => c.id === r.confirmedCopyId) : null;
      const visibleHospitalId = confirmedCopy ? confirmedCopy.hospitalId : offeredCopy ? offeredCopy.hospitalId : null;

      let html =
        '<div class="app-page-head"><div><div class="ds-row" style="margin-bottom:4px"><a href="reception-requests.html" class="ui-link"><i class="bi bi-arrow-left"></i> طلبات الموارد</a></div>' +
        "<h2>" + esc(r.requestNo) + " · " + esc(resourceLabel(r.resourceType, r.category)) + " × " + r.quantity + "</h2>" +
        "<p>أُنشئ " + formatDateTime(r.createdAt) + " بواسطة " + esc(r.createdByName || "") + "</p></div>" +
        '<div class="ds-row">' + urgencyBadge(r.urgency) + statusBadge(r.status) + "</div></div>";

      if (r.status === "AWAITING_CONFIRMATION" && offeredCopy) {
        const oh = getHospitalOrFallback(offeredCopy.hospitalId);
        html +=
          '<div class="offer-panel' + (r.urgency === "emergency" ? " is-emergency" : "") + '">' +
          '<div class="offer-head"><div><span class="ui-kicker">عرض في انتظار تأكيدك</span><h3>' + esc(oh.name) + "</h3>" +
          '<p class="ui-muted" style="margin:2px 0 0;font-size:13px">' + esc(D.areaName(oh.areaId)) + ", القاهرة · " + esc(oh.address) + "</p></div>" +
          '<div class="offer-timer">' + countdownHtml(r.offerExpiresAt, "bi-hourglass-split") + '<small>المتبقي من مهلة الحجز</small></div></div>' +
          '<div class="offer-body">' +
          '<div class="offer-contact"><span><i class="bi bi-telephone"></i> <a href="tel:' + esc(oh.phone.replace(/\s+/g, "")) + '">' + esc(oh.phone) + "</a></span>" +
          '<span><i class="bi bi-geo-alt"></i> ' + esc(oh.address) + "</span>" +
          '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(oh.lat + "," + oh.lng) + '" target="_blank" rel="noopener" class="ui-link"><i class="bi bi-map"></i> فتح الموقع</a></div>' +
          '<div class="ui-alert ui-alert-warning" style="margin:12px 0"><i class="bi bi-info-circle"></i><div>المورد محجوز لك مؤقتًا لحد ما مهلة الحجز تنتهي. أكّد لجعل الحجز نهائيًا، أو ارفض العرض لمواصلة الانتظار مع مستشفيات أخرى. لو لم تتصرف، العرض بيتحرر تلقائيًا.</div></div>' +
          '<div class="ds-row"><button type="button" class="ui-btn ui-btn-primary" id="confirmOfferBtn"><i class="bi bi-check2-circle"></i> تأكيد الطلب</button>' +
          '<button type="button" class="ui-btn ui-btn-secondary" id="rejectOfferBtn"><i class="bi bi-x-circle"></i> رفض العرض</button></div>' +
          "</div></div>";
      }

      if (r.status === "CONFIRMED" && confirmedCopy) {
        const ch = getHospitalOrFallback(confirmedCopy.hospitalId);
        html += '<div class="ui-alert ui-alert-success" style="margin-bottom:18px"><i class="bi bi-check-circle"></i><div><strong>تم تأكيد الطلب مع ' + esc(ch.name) + '.</strong> الحجز أصبح نهائيًا وكل نسخ المستشفيات التانية اتقفلت. ' +
          "تم حذف المرفقات من الطرفين. تواصل: " + esc(ch.phone) + " · " + esc(ch.address) + ".</div></div>";
      }

      if (r.status === "PENDING") {
        html += '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-broadcast"></i><div><strong>في انتظار ردود المستشفيات.</strong> النسخ قيد الانتظار في ' + r.copies.filter((c) => c.status === "PENDING").length +
          " مستشفى. تقدر ترسل موجة إضافية للوصول لمستشفيات أكثر طالما الطلب لسه قيد الانتظار.</div></div>";
      }
      if (r.status === "REJECTED") {
        html += '<div class="ui-alert ui-alert-danger" style="margin-bottom:18px"><i class="bi bi-x-circle"></i><div><strong>تم رفض الطلب.</strong> كل المستشفيات المستقبلة رفضت أو بقت غير متاحة. تقدر تعيد إرسال نفس الطلب بفلاتر جديدة؛ المستشفيات اللي رفضت هتستبعد.</div></div>';
      }
      if (r.status === "EXPIRED") {
        html += '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px"><i class="bi bi-clock-history"></i><div><strong>انتهت صلاحية الطلب.</strong> لم يتم تأكيد أي عرض قبل انتهاء صلاحية الطلب. تقدر تعيد إرسال نفس الطلب بفلاتر جديدة.</div></div>';
      }
      if (r.status === "CANCELLED") {
        html += '<div class="ui-alert ui-alert-neutral" style="margin-bottom:18px"><i class="bi bi-slash-circle"></i><div><strong>تم إلغاء الطلب.</strong> تم تحرير أي حجز مؤقت وكل النسخ المرسلة اتقفلت.</div></div>';
      }

      html += '<div class="detail-section-grid" style="grid-template-columns:minmax(0,1fr) 340px">' +
        '<div class="detail-main">' +
        // Overview card
        '<div class="ui-card"><div class="ui-card-body">' +
        '<h3 class="record-section-title"><i class="bi ' + requestTypeIcon(r.resourceType) + '"></i> نظرة عامة على الطلب</h3>' +
        '<div class="patient-facts">' +
        '<div><span>المورد</span><strong>' + esc(resourceLabel(r.resourceType, r.category)) + "</strong></div>" +
        '<div><span>الكمية</span><strong>' + r.quantity + " وحدة (الكمية كاملة فقط)</strong></div>" +
        '<div><span>الاستعجال</span><strong>' + (r.urgency === "emergency" ? "طوارئ" : "عادي") + " · صالح " + validityMinutesForRequest(r) + " دقيقة</strong></div>" +
        "</div>" +
        '<p class="detail-text" style="margin-top:14px">' + esc(r.description) + "</p>" +
        '<div class="request-timers">' +
        (isActive ? "<span><i class=\"bi bi-hourglass-split\"></i> " + (r.status === "AWAITING_CONFIRMATION" ? "مهلة الحجز: " : "صلاحية الطلب: ") + " " + countdownHtml(r.status === "AWAITING_CONFIRMATION" ? r.offerExpiresAt : r.expiresAt) + "</span>" : "") +
        '<span><i class="bi bi-calendar-plus"></i> أُنشئ ' + formatDateTime(r.createdAt) + "</span>" +
        (r.status !== "PENDING" && r.status !== "AWAITING_CONFIRMATION" ? '<span><i class="bi bi-flag"></i> انتهت الصلاحية ' + formatDateTime(r.expiresAt) + "</span>" : "") +
        "</div>" +
        (r.parentRequestId ? '<p class="ui-help" style="margin-top:10px">أُعيد إرساله من طلب سابق. <a href="reception-request-detail.html?id=' + encodeURIComponent(r.parentRequestId) + '">فتح الطلب الأصلي</a></p>' : "") +
        "</div></div>" +
        // Attachments
        renderRequesterAttachments(r) +
        // Hospitals / copies
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-hospital"></i> المستشفيات التي تم التواصل معها (' + r.copies.length + ")</h3>" +
        '<div class="hosp-copy-list">' + r.copies.map((c, idx) => {
          const reveal = c.hospitalId === visibleHospitalId;
          const h = D.getHospital(c.hospitalId);
          const label = reveal && h ? h.name : "المستشفى المستقبلة #" + (idx + 1);
          const statusLabel = r.status === "CONFIRMED" && c.id === r.confirmedCopyId ? "CONFIRMED" : c.status;
          const sub = reveal && h ? D.areaName(h.areaId) + ", القاهرة · " + h.phone : "الهوية مخفية حتى القبول المبدئي";
          return '<div class="hosp-copy ' + (reveal ? "is-revealed" : "") + '"><div class="hosp-copy-icon"><i class="bi ' + (reveal ? "bi-hospital" : "bi-incognito") + '"></i></div>' +
            '<div class="hosp-copy-main"><strong>' + esc(label) + "</strong><span>" + esc(sub) + "</span>" + (c.rejectReason ? '<span class="hosp-copy-reason">السبب: ' + esc(c.rejectReason) + "</span>" : "") +
            (c.reason ? '<span class="hosp-copy-reason">' + esc(c.reason) + "</span>" : "") + "</div>" +
            statusBadge(statusLabel) + "</div>";
        }).join("") + "</div>" +
        (r.copies.length === 0 ? '<p class="ui-muted" style="font-size:13px;margin:0">لا توجد نسخ للمستشفيات.</p>' : "") +
        '<p class="ui-help" style="margin-top:10px">هويات المستشفيات تفضل مخفية لحد ما مستشفى تقبل مبدئيًا. الرفض والإغلاق لا يكشفان اسم المستشفى.</p>' +
        "</div></div>" +
        // Waves
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-broadcast"></i> الموجات</h3>' +
        '<div class="wave-list">' + r.waves.map((w) => '<div class="wave-item"><span class="ui-badge ui-badge-info ui-badge-sm">الموجة ' + w.number + "</span>" +
          "<div><strong>" + esc(buildScopeLabel(w)) + "</strong><span>" + w.sentCopyIds.length + " مستشفى · N=" + w.requestedN + " · " + formatDateTime(w.createdAt) + "</span></div></div>").join("") + "</div>" +
        (r.status === "PENDING" ? '<div id="wavePanel"></div><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" id="addWaveBtn" style="margin-top:12px"><i class="bi bi-plus-circle"></i> إرسال موجة إضافية</button>' : "") +
        "</div></div>" +
        // History
        renderHistory(r.history) +
        "</div>" +
        // Side actions
        '<aside class="detail-side">' +
        '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
        "<h3 class=\"detail-block-title\">الإجراءات</h3>" +
        (isActive
          ? '<button type="button" class="ui-btn ui-btn-danger ui-btn-block" id="cancelRequestBtn"><i class="bi bi-x-circle"></i> إلغاء الطلب</button><p class="ui-help" style="margin-top:8px">الإلغاء يحرر أي حجز مؤقت ويقفل كل النسخ المرسلة.</p>'
          : "") +
        ((r.status === "REJECTED" || r.status === "EXPIRED")
          ? '<a class="ui-btn ui-btn-primary ui-btn-block" href="reception-request-new.html?from=' + encodeURIComponent(r.id) + '"><i class="bi bi-arrow-repeat"></i> إعادة الإرسال بفلاتر جديدة</a><p class="ui-help" style="margin-top:8px">نفس البيانات والمرفقات، بفلاتر إرسال جديدة. المستشفيات اللي رفضت الطلب القديم مستبعدة.</p>'
          : "") +
        (r.status === "CONFIRMED" ? '<a class="ui-btn ui-btn-secondary ui-btn-block" href="reception-requests.html"><i class="bi bi-arrow-left"></i> العودة للطلبات</a>' : "") +
        "</div></div>" +
        '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
        "<h3 class=\"detail-block-title\">الصلاحية والسياسة</h3>" +
        '<ul class="book-policy">' +
        '<li><i class="bi bi-clock"></i><span>' + (r.urgency === "emergency" ? "طوارئ" : "عادي") + " الطلبات صالحة لمدة " + validityMinutesForRequest(r) + " دقيقة.</span></li>" +
        '<li><i class="bi bi-hourglass-split"></i><span>بعد أول قبول مبدئي، مهلة الحجز بتستمر 10 دقائق ونسخ المستشفيات التانية تتجمد (ON_HOLD).</span></li>' +
        '<li><i class="bi bi-shield-lock"></i><span>تشوف هوية المستشفى المستقبلة فقط بعد قبولها المبدئي.</span></li>' +
        "</ul></div></div>" +
        "</aside></div>";

      root.innerHTML = html;

      const confirmBtn = document.getElementById("confirmOfferBtn");
      if (confirmBtn) confirmBtn.addEventListener("click", () => {
        const res = confirmOffer(r.id, hospital.id);
        if (!res.ok) { toast("العرض لم يعد صالحًا. تم تحديث الصفحة.", "warning", "تعذّر التأكيد"); render(); return; }
        toast("تم تأكيد الطلب مع " + hospitalName(res.request.confirmedCopyId ? res.request.copies.find((c) => c.id === res.request.confirmedCopyId).hospitalId : "") + ".", "success", "تم تأكيد الطلب");
        render();
      });
      const rejectOfferBtn = document.getElementById("rejectOfferBtn");
      if (rejectOfferBtn) rejectOfferBtn.addEventListener("click", () => {
        const m = openModal({
          title: "رفض هذا العرض؟",
          body: '<p style="margin-top:0">رفض العرض بيحرر الحجز المؤقت ويرجع الطلب إلى <strong>قيد الانتظار</strong> علشان المستشفيات التانية تقدر ترد. المستشفى اللي قدم العرض مش هتقدر ترد تاني للطلب ده.</p>',
          footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>الاحتفاظ بالعرض</button><button class="ui-btn ui-btn-danger" type="button" id="rejectOfferConfirm">نعم، رفض العرض</button>',
        });
        m.$("#rejectOfferConfirm").addEventListener("click", () => {
          m.close();
          const res = rejectOffer(r.id, hospital.id);
          if (!res.ok) { toast("العرض لم يعد صالحًا.", "warning", "تعذّر الرفض"); render(); return; }
          toast("تم رفض العرض. الطلب رجع قيد الانتظار.", "success", "تم رفض العرض");
          render();
        });
      });
      const cancelBtn = document.getElementById("cancelRequestBtn");
      if (cancelBtn) cancelBtn.addEventListener("click", () => {
        const isAwaiting = r.status === "AWAITING_CONFIRMATION";
        const m = openModal({
          title: "إلغاء هذا الطلب؟",
          body: '<p style="margin-top:0">الإلغاء <strong>' + esc(r.requestNo) + "</strong> will " +
            (isAwaiting ? "يحرر الحجز المؤقت في المستشفى المقدمة للعرض و " : "") +
            "يقفل كل النسخ المرسلة. لا يمكن التراجع عن ده. ستحتاج لإنشاء طلب جديد للمحاولة مرة أخرى.</p>",
          footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>الاحتفاظ بالطلب</button><button class="ui-btn ui-btn-danger" type="button" id="cancelRequestConfirm">نعم، إلغاء الطلب</button>',
        });
        m.$("#cancelRequestConfirm").addEventListener("click", () => {
          m.close();
          const res = cancelRequest(r.id, hospital.id, session.name);
          if (!res.ok) { toast("الطلب لم يعد قابلًا للإلغاء.", "warning", "تعذّر الإلغاء"); render(); return; }
          toast("تم إلغاء الطلب. كل النسخ النشطة اتقفلت.", "success", "تم إلغاء الطلب");
          render();
        });
      });
      const addWaveBtn = document.getElementById("addWaveBtn");
      if (addWaveBtn) addWaveBtn.addEventListener("click", openAddWaveModal);

      root.querySelectorAll("[data-delete-attachment]").forEach((btn) => btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-delete-attachment"), 10);
        const res = deleteAttachment(r.id, hospital.id, idx);
        if (res.ok) { toast("مرفق removed.", "success", "Removed"); render(); }
      }));

      function openAddWaveModal() {
        const already = r.copies.map((c) => c.hospitalId);
        const m = openModal({
          title: "إرسال موجة إضافية",
          body:
            '<p style="margin-top:0">إرسال نفس الطلب لمستشفيات <strong>لم تستلمه بعد</strong>. صلاحية الطلب ووقت إنشائه لا يتغيران.</p>' +
            '<div class="ui-form-grid">' +
            '<div class="ui-field"><label class="ui-label" for="waveScope">النطاق</label><select class="ui-select" id="waveScope"><option value="distance">نصف قطر المسافة</option><option value="area">المنطقة</option></select></div>' +
            '<div class="ui-field" id="waveRadiusField"><label class="ui-label" for="waveRadius">نصف القطر (كم)</label><select class="ui-select" id="waveRadius">' +
            [5, 10, 15, 20, 30, 50, 100].map((km) => '<option value="' + km + '"' + (km === 20 ? " selected" : "") + ">" + km + " km</option>").join("") + "</select></div>" +
            '<div class="ui-field" id="waveAreaField" style="display:none"><label class="ui-label" for="waveArea">المنطقة</label><select class="ui-select" id="waveArea"><option value="">اختر المنطقة</option>' +
            D.AREAS.map((a) => '<option value="' + esc(a.id) + '">' + esc(a.name) + "</option>").join("") + "</select></div>" +
            '<div class="ui-field"><label class="ui-label" for="waveOrder">الترتيب</label><select class="ui-select" id="waveOrder"><option value="nearest">الأقرب</option><option value="availability">الأكثر توفرًا</option></select></div>' +
            '<div class="ui-field"><label class="ui-label" for="waveN">عدد المستشفيات الجديدة (N)</label><input class="ui-input" id="waveN" type="number" min="1" value="1"></div>' +
            "</div>" +
            '<div id="wavePreview" style="margin-top:12px"></div>',
          footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إلغاء</button><button class="ui-btn ui-btn-primary" type="button" id="wavePreviewBtn"><i class="bi bi-search"></i> معاينة المؤهلين الجدد</button><button class="ui-btn ui-btn-success" type="button" id="waveSendBtn" disabled><i class="bi bi-send"></i> إرسال الموجة</button>',
        });
        const scope = m.$("#waveScope"), radiusFieldW = m.$("#waveRadiusField"), areaFieldW = m.$("#waveAreaField"), radius = m.$("#waveRadius"), area = m.$("#waveArea"), order = m.$("#waveOrder"), nInput = m.$("#waveN"), preview = m.$("#wavePreview"), sendBtn = m.$("#waveSendBtn");
        scope.addEventListener("change", () => { radiusFieldW.style.display = scope.value === "distance" ? "" : "none"; areaFieldW.style.display = scope.value === "area" ? "" : "none"; });
        m.$("#wavePreviewBtn").addEventListener("click", () => {
          if (scope.value === "area" && !area.value) { preview.innerHTML = alertBox("warning", "اختر منطقة."); return; }
          const eligible = getEligibleHospitals({
            requesterHospitalId: r.requesterHospitalId, resourceType: r.resourceType, category: r.category, quantity: r.quantity,
            scopeMode: scope.value, radiusKm: radius.value, areaId: area.value, order: order.value, excludeHospitalIds: already,
          });
          if (!eligible.length) { preview.innerHTML = alertBox("warning", "لا توجد مستشفيات مؤهلة جديدة في النطاق ده. ربما استلمت الطلب بالفعل أو لا تملك كمية متاحة كافية."); sendBtn.disabled = true; return; }
          preview.innerHTML = alertBox("info", "<strong>" + eligible.length + " مستشفى مؤهل جديد" + (eligible.length === 1 ? "" : "s") + " في النطاق.</strong> الموجة هتتبعت لأول " + Math.min(parseInt(nInput.value, 10) || 1, eligible.length) + ".");
          sendBtn.disabled = false;
        });
        sendBtn.addEventListener("click", () => {
          const res = addWave(r.id, hospital.id, { scopeMode: scope.value, radiusKm: radius.value, areaId: area.value, order: order.value, N: nInput.value }, session.name);
          if (!res.ok) {
            if (res.error === "expired") { m.close(); toast("انتهت صلاحية الطلب.", "warning", "منتهي"); render(); return; }
            toast(res.error === "no_eligible" ? "لا توجد مستشفيات مؤهلة جديدة مطابقة للفلاتر." : "تعذّر إرسال الموجة.", "warning", "لم تُرسل الموجة");
            return;
          }
          m.close();
          toast("تم إرسال موجة إضافية إلى " + res.sentCount + " مستشفى جديد" + (res.sentCount === 1 ? "" : "s") + ".", "success", "تم إرسال الموجة");
          render();
        });
      }
    }

    function renderRequesterAttachments(r) {
      if (r.status === "CONFIRMED") {
        return '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-paperclip"></i> المرفقات</h3><p class="ui-muted" style="font-size:13px;margin:0">تم حذف المرفقات من المستشفيين عند تأكيد الطلب.</p></div></div>';
      }
      const atts = r.attachments || [];
      const canDelete = ["PENDING", "AWAITING_CONFIRMATION", "REJECTED", "EXPIRED", "CANCELLED"].includes(r.status);
      return '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-paperclip"></i> المرفقات' + (atts.length ? " (" + atts.length + ")" : "") + "</h3>" +
        (atts.length
          ? '<div class="ui-file-list" style="margin-top:0">' + atts.map((a, idx) =>
            '<div class="ui-file-item"><i class="bi ' + (String(a.type || "").indexOf("image") === 0 ? "bi-file-earmark-image" : "bi-file-earmark-medical") + '"></i>' +
            '<div><div class="ui-file-name">' + esc(a.name) + '</div><div class="ui-file-meta">' + esc(formatBytes(a.size)) + " · ظاهرة فقط للمستشفيات المستقبلة اللي عندها نسخة نشطة</div></div>" +
            (canDelete ? '<button type="button" class="ui-file-remove" data-delete-attachment="' + idx + '" aria-label="حذف المرفق"><i class="bi bi-trash"></i></button>' : "") + "</div>"
          ).join("") + "</div>" +
            (canDelete ? '<p class="ui-help" style="margin-top:8px">الطلبات غير الناجحة بتفضل المرفقات عند المستشفى الطالبة لإعادة الإرسال. تقدر تحذفها يدويًا أو تُحذف تلقائيًا بعد 7 أيام.</p>' : "")
          : '<p class="ui-muted" style="font-size:13px;margin:0">لا توجد مرفقات على الطلب ده.</p>') +
        "</div></div>";
    }

    function renderReceivingView(r, copy) {
      const rh = getHospitalOrFallback(r.requesterHospitalId);
      const activeCopy = ["PENDING", "ON_HOLD", "OFFERED"].includes(copy.status);
      const showAttachment = activeCopy && !copy.attachmentsRevoked && r.status !== "CONFIRMED" && r.attachments && r.attachments.length;
      const isWinner = r.status === "CONFIRMED" && copy.id === r.confirmedCopyId;

      let html =
        '<div class="app-page-head"><div><div class="ds-row" style="margin-bottom:4px"><a href="reception-inbox.html" class="ui-link"><i class="bi bi-arrow-left"></i> صندوق الوارد للطلبات</a></div>' +
        "<h2>" + esc(r.requestNo) + " · " + esc(resourceLabel(r.resourceType, r.category)) + " × " + r.quantity + "</h2>" +
        "<p>Received " + formatDateTime(r.createdAt) + " from " + esc(rh.name) + "</p></div>" +
        '<div class="ds-row">' + urgencyBadge(r.urgency) + statusBadge(r.status) + statusBadge(isWinner ? "CONFIRMED" : copy.status) + "</div></div>";

      if (r.status === "AWAITING_CONFIRMATION" && copy.status === "OFFERED") {
        html += '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-hourglass-split"></i><div><strong>عرضك في انتظار تأكيد المستشفى الطالبة.</strong> كمية المورد محجوزة مؤقتًا للطلب ده. لو المستشفى الطالبة أكدت، الحجز يبقى نهائي؛ ولو رفضت أو انتهت مهلة الحجز، بيتحرر تلقائيًا. تنتهي المهلة خلال ' + countdownHtml(r.offerExpiresAt) + ".</div></div>";
      } else if (copy.status === "ON_HOLD") {
        html += '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px"><i class="bi bi-pause-circle"></i><div><strong>نسختك متجمدة (ON_HOLD).</strong> مستشفى تانية قبلت مبدئيًا والمستشفى الطالبة بتراجع العرض. مش محتاج تتصرف دلوقتي؛ نسختك تتفك تلقائيًا لو العرض اتحرر.</div></div>';
      } else if (copy.status === "REJECTED") {
        html += '<div class="ui-alert ui-alert-neutral" style="margin-bottom:18px"><i class="bi bi-x-circle"></i><div><strong>أنت رفضت الطلب ده.</strong>' + (copy.rejectReason ? " السبب: " + esc(copy.rejectReason) : "") + "</div></div>";
      } else if (copy.status === "UNAVAILABLE") {
        html += '<div class="ui-alert ui-alert-danger" style="margin-bottom:18px"><i class="bi bi-exclamation-octagon"></i><div><strong>النسخة غير متاحة.</strong> ' + esc(copy.reason || "الكمية المتاحة لم تعد كافية للطلب ده.") + "</div></div>";
      } else if (isWinner) {
        html += '<div class="ui-alert ui-alert-success" style="margin-bottom:18px"><i class="bi bi-check-circle"></i><div><strong>تم تأكيد الطلب مع مستشفاك.</strong> الحجز أصبح نهائيًا. تم حذف المرفقات من الطرفين.</div></div>';
      } else if (copy.status === "CLOSED") {
        html += '<div class="ui-alert ui-alert-neutral" style="margin-bottom:18px"><i class="bi bi-slash-circle"></i><div><strong>نسخة الطلب دي مقفولة.</strong> الطلب اتأكد مع مستشفى تانية، أو اتلغى، أو انتهت صلاحيته، أو اتقفل.</div></div>';
      } else if (copy.status === "RELEASED") {
        html += '<div class="ui-alert ui-alert-neutral" style="margin-bottom:18px"><i class="bi bi-arrow-counterclockwise"></i><div><strong>تم تحرير عرضك.</strong> المستشفى الطالبة رفضت العرض أو انتهت مهلة الحجز. النسخة دي مش هتفتح تاني للطلب ده.</div></div>';
      }

      html += '<div class="detail-section-grid" style="grid-template-columns:minmax(0,1fr) 340px">' +
        '<div class="detail-main">' +
        // Requester hospital card
        '<div class="ui-card"><div class="ui-card-body">' +
        '<h3 class="record-section-title"><i class="bi bi-hospital"></i> المستشفى الطالبة</h3>' +
        '<div class="requester-hospital"><div class="user-avatar" style="width:46px;height:46px;border-radius:12px"><i class="bi bi-building"></i></div><div><strong>' + esc(rh.name) + "</strong>" +
        "<span>" + esc(rh.address) + " · " + esc(D.areaName(rh.areaId)) + ", القاهرة</span>" +
        '<span><i class="bi bi-telephone"></i> <a href="tel:' + esc(rh.phone.replace(/\s+/g, "")) + '">' + esc(rh.phone) + "</a> · <i class=\"bi bi-person\"></i> " + esc(r.createdByName || "الاستقبال") + "</span></div></div>" +
        '<p class="ui-help" style="margin-top:10px">هوية المستشفى الطالبة ظاهرة للمستشفيات المستقبلة من أول لحظة.</p>' +
        "</div></div>" +
        // Request details
        '<div class="ui-card"><div class="ui-card-body">' +
        '<h3 class="record-section-title"><i class="bi ' + requestTypeIcon(r.resourceType) + '"></i> تفاصيل الطلب</h3>' +
        '<div class="patient-facts">' +
        '<div><span>المورد</span><strong>' + esc(resourceLabel(r.resourceType, r.category)) + "</strong></div>" +
        '<div><span>الكمية</span><strong>' + r.quantity + " وحدة (الكمية كاملة)</strong></div>" +
        '<div><span>الاستعجال</span><strong>' + (r.urgency === "emergency" ? "طوارئ" : "عادي") + " · صالح " + validityMinutesForRequest(r) + " دقيقة</strong></div>" +
        "</div>" +
        '<p class="detail-text" style="margin-top:14px">' + esc(r.description) + "</p>" +
        '<div class="request-timers">' +
        '<span><i class="bi bi-calendar-plus"></i> أُنشئ ' + formatDateTime(r.createdAt) + "</span>" +
        (["PENDING", "AWAITING_CONFIRMATION"].includes(r.status) ? "<span><i class=\"bi bi-hourglass-split\"></i> " + (r.status === "AWAITING_CONFIRMATION" ? "تنتهي المهلة: " : "ينتهي: ") + " " + countdownHtml(r.status === "AWAITING_CONFIRMATION" ? r.offerExpiresAt : r.expiresAt) + "</span>" : "") +
        "</div></div></div>" +
        // Attachments visible only while copy active
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-paperclip"></i> المرفقات</h3>' +
        (showAttachment
          ? '<div class="ui-file-list" style="margin-top:0">' + r.attachments.map((a) =>
            '<div class="ui-file-item"><i class="bi ' + (String(a.type || "").indexOf("image") === 0 ? "bi-file-earmark-image" : "bi-file-earmark-medical") + '"></i>' +
            '<div><div class="ui-file-name">' + esc(a.name) + '</div><div class="ui-file-meta">' + esc(formatBytes(a.size)) + " · " + esc(a.type || "document") + '</div></div><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-view-attachment="' + esc(a.name) + '"><i class="bi bi-eye"></i> عرض</button></div>'
          ).join("") + "</div>" + '<p class="ui-help" style="margin-top:8px">المرفقات بتتحذف من مستشفاك لما نسختك تترفض أو تبقى غير متاحة أو تتقفل، أو لما الطلب يتأكد مع مستشفى تانية.</p>'
          : '<p class="ui-muted" style="font-size:13px;margin:0">' +
            (r.status === "CONFIRMED" ? "تم حذف المرفقات من المستشفيين عند تأكيد الطلب." : activeCopy ? "لا توجد مرفقات على الطلب ده." : "المرفقات لم تعد متاحة للنسخة دي.") + "</p>") +
        "</div></div>" +
        // History
        renderHistory(r.history) +
        "</div>" +
        '<aside class="detail-side">' +
        // Competing requests
        '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
        '<h3 class="detail-block-title">الطلبات المنافسة</h3>' +
        renderCompetingRequests(r, hospital.id) +
        "</div></div>" +
        // Actions
        '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
        "<h3 class=\"detail-block-title\">الإجراء المتاح</h3>" +
        (copy.status === "PENDING" && r.status === "PENDING"
          ? '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="acceptCopyBtn"><i class="bi bi-check2-circle"></i> قبول (مبدئي)</button>' +
            '<button type="button" class="ui-btn ui-btn-secondary ui-btn-block" id="rejectCopyBtn" style="margin-top:8px"><i class="bi bi-x-circle"></i> رفض الطلب</button>' +
            '<p class="ui-help" style="margin-top:10px">القبول بيعيد التحقق من الكمية المتاحة ويحجزها مؤقتًا. لو الكمية مش كافية، النسخة تبقى غير متاحة بسبب واضح.</p>'
          : '<p class="ui-muted" style="font-size:13px;margin:0">' +
            (copy.status === "OFFERED" ? "في انتظار تأكيد أو رفض المستشفى الطالبة للعرض. تنتهي المهلة خلال " + countdownHtml(r.offerExpiresAt) + "."
              : copy.status === "ON_HOLD" ? "نسختك متجمدة بينما المستشفى الطالبة بتراجع عرض مستشفى تانية."
              : copy.status === "PENDING" && r.status !== "PENDING" ? "الطلب لم يعد قيد الانتظار."
              : "لا يوجد إجراء متاح للنسخة دي.") + "</p>") +
        "</div></div>" +
        "</aside></div>";

      root.innerHTML = html;

      const acceptBtn = document.getElementById("acceptCopyBtn");
      if (acceptBtn) acceptBtn.addEventListener("click", () => {
        const res = acceptCopy(r.id, hospital.id, session.name);
        if (!res.ok) { toast("النسخة دي لم تعد قابلة للمعالجة.", "warning", "فشل الإجراء"); render(); return; }
        if (res.unavailable) {
          toast(res.message, "warning", "الكمية غير كافية");
          render();
          return;
        }
        toast("تم إرسال القبول المبدئي. الكمية محجوزة مؤقتًا لحين تأكيد المستشفى الطالبة.", "success", "تم إرسال العرض");
        render();
      });
      const rejectBtn = document.getElementById("rejectCopyBtn");
      if (rejectBtn) rejectBtn.addEventListener("click", () => {
        const m = openModal({
          title: "رفض هذا الطلب؟",
          body: '<p style="margin-top:0">الرفض بيقفل نسختك للطلب <strong>' + esc(r.requestNo) + "</strong>. المستشفى الطالبة تشوف فقط أن مستشفى رفضت — اسم مستشفاك يفضل مخفي.</p>" +
            '<div class="ui-field"><label class="ui-label" for="rejectReason">سبب الرفض <span class="ui-اختياري">(اختياري)</span></label>' +
            '<textarea class="ui-textarea" id="rejectReason" placeholder="مثال: المخزون محجوز لحالة طوارئ"></textarea></div>',
          footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إلغاء</button><button class="ui-btn ui-btn-danger" type="button" id="rejectCopyConfirm">رفض الطلب</button>',
        });
        m.$("#rejectCopyConfirm").addEventListener("click", () => {
          const reason = m.$("#rejectReason").value;
          m.close();
          const res = rejectCopy(r.id, hospital.id, reason);
          if (!res.ok) { toast("النسخة دي لم تعد قابلة للرفض.", "warning", "فشل الإجراء"); render(); return; }
          toast("تم رفض الطلب. نسختك اتقفلت.", "success", "مرفوض");
          render();
        });
      });

      root.querySelectorAll("[data-view-attachment]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const name = btn.getAttribute("data-view-attachment");
          const att = (r.attachments || []).find((a) => a.name === name);
          if (window.ClinicAudit) {
            window.ClinicAudit.log("VIEW_REQUEST_ATTACHMENT", "الطلب: " + r.requestNo + " · مرفق", "تم عرض مرفق بينما نسخة المستشفى كانت " + copy.status + ".");
          }
          const isImage = att && String(att.type || "").indexOf("image/") === 0;
          openModal({
            title: "مرفق الطلب",
            large: true,
            body: '<div class="ui-alert ui-alert-info" style="margin-bottom:14px"><i class="bi bi-shield-lock"></i><div>المرفق ده ظاهر فقط طالما نسخة مستشفاك قيد الانتظار أو مجمدة أو معروضة. المشاهدة بتتسجل في سجل التدقيق.</div></div>' +
              (isImage
                ? '<div style="text-align:center;background:#f4f8ff;border-radius:12px;padding:12px"><img src="assets/img/health/laboratory-3.webp" alt="معاينة المرفق" style="max-width:100%;height:auto;border-radius:8px"></div><p class="ui-help" style="margin-top:8px">معاينة تجريبية لمرفق ' + esc(name) + ".</p>"
                : '<div class="ui-file-item" style="margin-bottom:8px"><i class="bi bi-file-earmark-medical"></i><div><div class="ui-file-name">' + esc(name) + '</div><div class="ui-file-meta">' + esc(formatBytes(att ? att.size : 0)) + ' · ' + esc(att ? att.type : "document") + "</div></div></div><p class=\"ui-help\">معاينة المستند غير متاحة في نسخة البروتوتايب دي؛ البيانات الوصفية معروضة بالأعلى.</p>"),
            footer: '<button class="ui-btn ui-btn-secondary" type="button" data-rclose>إغلاق</button>',
          });
        });
      });
    }

    function renderHistory(history) {
      return '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-clock-history"></i> سجل الطلب</h3>' +
        '<div class="ui-timeline">' + (history || []).slice().reverse().map((h, i) =>
          '<div class="ui-timeline-item"><span class="ui-timeline-dot ' + (i === 0 ? "" : "is-muted") + '"></span>' +
          '<p class="ui-timeline-title">' + esc(h.text) + '</p><span class="ui-timeline-time">' + formatDateTime(h.at) + "</span></div>"
        ).join("") + "</div>" +
        '<p class="ui-help" style="margin-top:10px">السجل يفضل محفوظًا بعد انتهاء الطلب بدون المرفقات.</p></div></div>';
    }

    function renderCompetingRequests(r, hid) {
      const reqs = loadRequests();
      const now = Date.now();
      const competing = reqs.filter((x) => {
        if (x.id === r.id) return false;
        if (x.resourceType !== r.resourceType || x.category !== r.category) return false;
        const c = x.copies.find((cc) => cc.hospitalId === hid);
        if (!c) return false;
        if (["PENDING", "ON_HOLD", "OFFERED"].includes(c.status) && ["PENDING", "AWAITING_CONFIRMATION"].includes(x.status) && new Date(x.expiresAt).getTime() > now) return true;
        return false;
      });
      competing.sort((a, b) => {
        const ua = a.urgency === "emergency" ? 0 : 1;
        const ub = b.urgency === "emergency" ? 0 : 1;
        return ua - ub || new Date(a.createdAt) - new Date(b.createdAt);
      });
      if (!competing.length) return '<p class="ui-muted" style="font-size:13px;margin:0">لا توجد طلبات نشطة أخرى للمورد ده في مستشفاك حاليًا.</p>';
      return '<div class="competing-list">' + competing.map((x) => {
        const c = x.copies.find((cc) => cc.hospitalId === hid);
        return '<a class="competing-item" href="reception-request-detail.html?id=' + encodeURIComponent(x.id) + '">' +
          '<div class="competing-top"><strong>' + esc(x.requestNo) + "</strong>" + urgencyBadge(x.urgency) + "</div>" +
          "<span>" + esc(hospitalName(x.requesterHospitalId)) + " · " + x.quantity + " وحدة</span>" +
          '<div class="competing-bottom">' + statusBadge(x.status) + statusBadge(c.status) + "<small>" + formatDateTime(x.createdAt) + "</small></div></a>";
      }).join("") + "</div>" +
        '<p class="ui-help" style="margin-top:8px">مرتبة حسب الاستعجال ثم وقت الإنشاء (الأقدم أولًا).</p>';
    }

    render();
    refreshTimer = window.setInterval(() => {
      updateCountdowns();
      const expired = document.querySelectorAll("[data-req-deadline]");
      let due = false;
      expired.forEach((el) => { if (new Date(el.getAttribute("data-req-deadline")).getTime() <= Date.now()) due = true; });
      if (due) render();
    }, 1000);
    window.setInterval(() => { if (!document.querySelector(".ui-modal-backdrop")) render(); }, 10000);
    window.addEventListener("beforeunload", () => { if (refreshTimer) clearInterval(refreshTimer); });
  }

  /* ------------------------------------------------------------------
     Page: Notifications
  ------------------------------------------------------------------ */
  function initNotificationsPage() {
    const root = document.getElementById("notificationsRoot");
    if (!root) return;
    const session = AUTH.requireRole("reception");
    if (!session) return;
    ensureReceptionSeed();
    expireStaleRequests();
    renderReceptionShell(session, "notifications", "الإشعارات", "إشعارات داخل النظام لطلبات الموارد ونسخ المستشفيات");
    let filter = "all";

    function markRead(id) {
      const all = readJSON(KEYS.notifications, []);
      const arr = Array.isArray(all) ? all : [];
      const n = arr.find((x) => x.id === id);
      if (n) { n.read = true; saveNotifications(arr); }
    }
    function markAllRead() {
      const all = readJSON(KEYS.notifications, []);
      const arr = Array.isArray(all) ? all : [];
      arr.forEach((n) => { if (n.hospitalId === session.hospitalId) n.read = true; });
      saveNotifications(arr);
    }

    function notifIcon(type) {
      return {
        new_request: "bi-inbox",
        prelim_accept: "bi-hand-thumbs-up",
        confirmed: "bi-check2-circle",
        rejected_closed: "bi-x-circle",
        hold_expiring: "bi-hourglass-split",
        expired_cancelled: "bi-clock-history",
      }[type] || "bi-bell";
    }

    function render() {
      expireStaleRequests();
      const all = getNotifications(session.hospitalId);
      const unread = all.filter((n) => !n.read).length;
      const list = filter === "unread" ? all.filter((n) => !n.read) : all;
      let html =
        '<div class="app-page-head"><div><h2>الإشعارات</h2><p>' + esc(getHospitalOrFallback(session.hospitalId).name) + " · " + unread + " غير مقروء</p></div>" +
        '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" id="markAllReadBtn"' + (unread ? "" : " disabled") + '><i class="bi bi-check2-all"></i> تعليم الكل كمقروء</button></div>' +
        '<div class="portal-tabs" role="tablist"><button type="button" class="portal-tab' + (filter === "all" ? " active" : "") + '" data-notif-filter="all">الكل <span class="ui-badge ui-badge-neutral ui-badge-sm">' + all.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (filter === "unread" ? " active" : "") + '" data-notif-filter="unread">غير مقروء <span class="ui-badge ui-badge-neutral ui-badge-sm">' + unread + "</span></button></div>";

      if (!list.length) {
        html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-bell"></i></div><h4>' + (filter === "unread" ? "مفيش حاجة جديدة" : "لسه مفيش إشعارات") + "</h4><p>تحديثات الطلبات الجديدة والقبول المبدئي والتأكيد والرفض ومهلات الحجز والانتهاء هتظهر هنا.</p></div></div>";
      } else {
        html += '<div class="notification-list">' + list.map((n) => {
          const emergency = n.urgency === "emergency";
          return '<article class="notification-item' + (n.read ? "" : " is-unread") + (emergency ? " is-emergency" : "") + '" data-notif-id="' + esc(n.id) + '">' +
            '<div class="notification-icon"><i class="bi ' + notifIcon(n.type) + '"></i></div>' +
            '<div class="notification-main"><div class="notification-top"><strong>' + esc(n.title) + "</strong>" +
            '<div class="ds-row">' + (emergency ? '<span class="ui-badge ui-badge-emergency ui-badge-sm"><i class="bi bi-exclamation-octagon"></i> طوارئ</span>' : "") + (n.read ? "" : '<span class="ui-badge ui-badge-info ui-badge-sm">جديد</span>') + "</div></div>" +
            "<p>" + esc(n.text) + "</p>" +
            '<div class="notification-meta"><span><i class="bi bi-clock"></i> ' + formatDateTime(n.createdAt) + "</span>" +
            (n.requestId ? '<a class="ui-link" href="reception-request-detail.html?id=' + encodeURIComponent(n.requestId) + '" data-notif-open="' + esc(n.id) + '">فتح الطلب <i class="bi bi-arrow-right"></i></a>' : "") +
            "</div></div></article>";
        }).join("") + "</div>";
      }
      root.innerHTML = html;
      root.querySelectorAll("[data-notif-filter]").forEach((btn) => btn.addEventListener("click", () => { filter = btn.getAttribute("data-notif-filter"); render(); }));
      const markAllBtn = document.getElementById("markAllReadBtn");
      if (markAllBtn) markAllBtn.addEventListener("click", () => { markAllRead(); toast("تم تعليم كل الإشعارات كمقروءة.", "success", "Done"); render(); });
      root.querySelectorAll("[data-notif-open]").forEach((link) => link.addEventListener("click", () => { markRead(link.getAttribute("data-notif-open")); }));
    }
    render();
    window.setInterval(() => { if (expireStaleRequests()) render(); }, 15000);
  }

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.getAttribute("data-page");
    if (page === "reception-dashboard") initDashboard();
    else if (page === "reception-search") initSearchPage();
    else if (page === "reception-offline") initOfflinePage();
    else if (page === "reception-patients") initPatientsPage();
    else if (page === "reception-suspended") initSuspendedPage();
    else if (page === "reception-requests") initRequestsPage();
    else if (page === "reception-request-new") initNewRequestPage();
    else if (page === "reception-request-detail") initRequestDetailPage();
    else if (page === "reception-inbox") initInboxPage();
    else if (page === "reception-notifications") initNotificationsPage();
  });

  window.ClinicReception = {
    ensureReceptionSeed: ensureReceptionSeed,
    loadRequests: loadRequests,
    saveRequests: saveRequests,
    loadBookings: loadBookings,
    saveBookings: saveBookings,
    getNotifications: getNotifications,
    expireStaleRequests: expireStaleRequests,
    createRequestFromPayload: createRequestFromPayload,
    getEligibleHospitals: getEligibleHospitals,
    availableQty: availableQty,
    reservedQty: reservedQty,
    getRequestsForHospital: getRequestsForHospital,
    confirmArrival: confirmArrival,
    cancelBookingByReception: cancelBookingByReception,
    getOfflineAvailability: getOfflineAvailability,
    acceptCopy: acceptCopy,
    rejectCopy: rejectCopy,
    confirmOffer: confirmOffer,
    rejectOffer: rejectOffer,
    cancelRequest: cancelRequest,
    addWave: addWave,
    resendRequest: resendRequest,
    deleteAttachment: deleteAttachment,
    HOLD_MINUTES: HOLD_MINUTES,
    NO_SHOW_REACTIVATE: function (patientId) {
      const resets = readJSON(KEYS.resets, {});
      resets[patientId] = Date.now();
      writeJSON(KEYS.resets, resets);
    },
  };
})();
