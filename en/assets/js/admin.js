/**
 * Clinic Network — Admin portal (Phase 5)
 * Dashboard, appointments/visits (no medical content), departments, doctors/schedules/quotas,
 * resources, staff accounts, hospital settings, No-Show overview, audit log & request log.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const AUTH = window.ClinicAuth;
  const P = window.ClinicPatient;
  const RES = window.ClinicResources;
  const REC = window.ClinicReception;
  const AU = window.ClinicAudit;
  if (!D || !AUTH) return;

  const esc = D.escapeHtml;
  const KEYS = {
    settings: "clinic_admin_settings_v1",
    doctors: "clinic_admin_doctors_v1",
    departments: "clinic_admin_departments_v1",
    visits: "clinic_visits_v1",
    resets: "clinic_noshow_resets_v1",
  };
  const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

  function readJSON(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
  function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ } }
  function hospitalOf(id) { return D.getHospital(id) || D.HOSPITALS[0]; }
  function toast(msg, variant, title) { if (window.UI && window.UI.toast) window.UI.toast(msg, variant || "info", title); }
  function alertBox(type, message) {
    const icons = { info: "bi-info-circle", success: "bi-check-circle", warning: "bi-exclamation-triangle", danger: "bi-x-circle", emergency: "bi-exclamation-octagon" };
    const k = icons[type] ? type : "info";
    return '<div class="ui-alert ui-alert-' + k + '" role="alert"><i class="bi ' + icons[k] + '"></i><div>' + message + "</div></div>";
  }
  function formatDateTime(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  function formatDate(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
  function initials(name) { return String(name || "").replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join(""); }
  const STATUS_LABELS = {
    BOOKED: "Reserved", CONFIRMED: "Confirmed", NO_SHOW: "No-Show", CANCELLED: "Cancelled",
    PENDING: "Pending", AWAITING_CONFIRMATION: "Awaiting confirmation", REJECTED: "Rejected", EXPIRED: "Expired",
    OFFERED: "Offered", ON_HOLD: "On hold", UNAVAILABLE: "Unavailable", RELEASED: "Released", CLOSED: "Closed",
    active: "Active", suspended: "Inactive", inactive: "Inactive",
  };
  function depTypeLabel(t) { return { Department: "Department", Clinic: "Clinic", Specialty: "Specialty" }[t] || t; }
  function statusBadge(status, labelOverride) {
    const map = { BOOKED: "info", CONFIRMED: "success", NO_SHOW: "warning", CANCELLED: "neutral", active: "success", suspended: "danger", inactive: "neutral" };
    const key = String(status || "").toUpperCase();
    const cls = map[status] || map[key] || "neutral";
    return '<span class="ui-badge ui-badge-' + cls + '"><span class="ui-dot"></span>' + esc(labelOverride || STATUS_LABELS[status] || status) + "</span>";
  }
  function openModal(opts) {
    const backdrop = document.createElement("div");
    backdrop.className = "ui-modal-backdrop open";
    backdrop.innerHTML =
      '<div class="ui-modal' + (opts.large ? " ui-modal-lg" : "") + '" role="dialog" aria-modal="true"><div class="ui-modal-header"><h3 class="ui-modal-title">' + (opts.title || "") + '</h3><button class="ui-close" type="button" data-aclose aria-label="Close"><i class="bi bi-x-lg"></i></button></div><div class="ui-modal-body">' + (opts.body || "") + "</div>" + (opts.footer ? '<div class="ui-modal-footer">' + opts.footer + "</div>" : "") + "</div>";
    function close() { backdrop.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelectorAll("[data-aclose]").forEach((b) => b.addEventListener("click", close));
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
    document.body.style.overflow = "hidden";
    const f = backdrop.querySelector("button, input, select, textarea");
    if (f) f.focus();
    return { backdrop: backdrop, close: close, $: (s) => backdrop.querySelector(s), $$: (s) => Array.from(backdrop.querySelectorAll(s)) };
  }

  /* ------------------------------------------------------------------
     Admin shell
  ------------------------------------------------------------------ */
  function navItem(href, icon, label, active) {
    return '<a class="app-nav-link' + (active ? " active" : "") + '" href="' + esc(href) + '"' + (active ? ' aria-current="page"' : "") + '><i class="bi ' + icon + '" aria-hidden="true"></i><span>' + esc(label) + "</span></a>";
  }

  function renderAdminShell(session, active, title, subtitle) {
    const shell = document.getElementById("appShell");
    if (!shell) return;
    const hospital = hospitalOf(session.hospitalId);
    const user = AUTH.getCurrentUser() || { name: session.name };
    const sidebar = document.getElementById("adminSidebar");
    if (sidebar) {
      sidebar.innerHTML =
        '<a href="index.html" class="app-brand"><span class="brand-mark"><i class="bi bi-hospital" aria-hidden="true"></i></span><span class="brand-text">Clinic<small>Admin Portal</small></span></a>' +
        '<div class="app-role-preview" style="padding-bottom:8px"><span class="ui-label">Hospital</span><div class="app-context" style="width:100%;justify-content:flex-start;white-space:normal"><i class="bi bi-buildings"></i><span>' + esc(hospital.name) + "</span></div></div>" +
        '<nav class="app-nav" aria-label="Admin portal navigation">' +
        '<div class="app-nav-section">Overview</div>' +
        navItem("admin-dashboard.html", "bi-speedometer2", "Dashboard", active === "dashboard") +
        navItem("admin-appointments.html", "bi-calendar-week", "Appointments & Visits", active === "appointments") +
        navItem("admin-noshow.html", "bi-graph-up-arrow", "No-Show Overview", active === "noshow") +
        '<div class="app-nav-section">Hospital Setup</div>' +
        navItem("admin-departments.html", "bi-building", "Departments & clinics", active === "departments") +
        navItem("admin-doctors.html", "bi-person-badge", "Doctors & schedules", active === "doctors") +
        navItem("admin-resources.html", "bi-box-seam", "Resources", active === "resources") +
        navItem("admin-staff.html", "bi-people", "Staff Accounts", active === "staff") +
        navItem("admin-settings.html", "bi-gear", "Hospital Settings", active === "settings") +
        '<div class="app-nav-section">Oversight</div>' +
        navItem("admin-audit.html", "bi-journal-text", "Audit Log", active === "audit") +
        navItem("admin-requests.html", "bi-arrow-left-right", "Request Log", active === "requests") +
        "</nav>" +
        '<div class="app-sidebar-footer">Signed in as <strong>' + esc(user.name) + "</strong><br>Hospital admin · no medical content access</div>";
    }
    const topbar = document.getElementById("adminTopbar");
    if (topbar) {
      topbar.innerHTML =
        '<button class="app-menu-btn" type="button" aria-label="Toggle navigation" aria-expanded="false" aria-controls="adminSidebar"><i class="bi bi-list" aria-hidden="true"></i></button>' +
        '<div class="app-topbar-title"><h1>' + esc(title) + "</h1><small>" + esc(subtitle) + "</small></div>" +
        '<div class="app-topbar-spacer"></div>' +
        '<span class="app-context"><i class="bi bi-hospital" aria-hidden="true"></i><span>' + esc(hospital.name) + "</span></span>" +
        '<div class="user-menu"><button class="user-menu-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="user-avatar" aria-hidden="true">' + esc(initials(user.name)) + "</span>" +
        '<span class="user-meta"><strong>' + esc(user.name) + "</strong><small>Hospital admin</small></span>" +
        '<i class="bi bi-chevron-down" aria-hidden="true"></i></button>' +
        '<div class="user-menu-list" role="menu"><a href="admin-dashboard.html" role="menuitem"><i class="bi bi-speedometer2"></i> Dashboard</a>' +
        '<a href="index.html" role="menuitem"><i class="bi bi-house"></i> Public site</a><div class="divider" role="separator"></div>' +
        '<button type="button" role="menuitem" data-logout><i class="bi bi-box-arrow-right"></i> Sign Out</button></div></div>';
    }
    const menuBtn = shell.querySelector(".app-menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => { const open = shell.classList.toggle("sidebar-open"); menuBtn.setAttribute("aria-expanded", open ? "true" : "false"); });
      shell.querySelectorAll("[data-sidebar-close]").forEach((el) => el.addEventListener("click", () => { shell.classList.remove("sidebar-open"); menuBtn.setAttribute("aria-expanded", "false"); }));
    }
    shell.querySelectorAll(".user-menu").forEach((menu) => {
      const btn = menu.querySelector(".user-menu-btn");
      if (!btn) return;
      btn.addEventListener("click", (e) => { e.stopPropagation(); const open = menu.classList.toggle("open"); btn.setAttribute("aria-expanded", open ? "true" : "false"); });
      menu.addEventListener("click", (e) => e.stopPropagation());
    });
    document.addEventListener("click", () => shell.querySelectorAll(".user-menu.open").forEach((m) => m.classList.remove("open")));
    shell.querySelectorAll("[data-logout]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); AUTH.logout(); window.location.href = "index.html"; }));
  }

  /* ------------------------------------------------------------------
     Data stores
  ------------------------------------------------------------------ */
  function loadBookings() { const list = readJSON("clinic_bookings_v1", []); return Array.isArray(list) ? list : []; }
  function loadVisits() { const list = readJSON(KEYS.visits, []); return Array.isArray(list) ? list : []; }
  function getHospitalVisits(hospitalId) {
    const map = new Map();
    if (P && P.getAllSeedVisits) P.getAllSeedVisits().filter((v) => v.hospitalId === hospitalId).forEach((v) => map.set(v.id, v));
    loadVisits().filter((v) => v.hospitalId === hospitalId).forEach((v) => map.set(v.id, v));
    return Array.from(map.values()).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  }

  function loadSettings(hospitalId) {
    const hospital = hospitalOf(hospitalId);
    const saved = readJSON(KEYS.settings, {});
    const base = Object.assign({ tCloseHours: 6, tCancelHours: 2, graceMinutes: 15 }, hospital.settings || {});
    return Object.assign({}, base, (saved && saved[hospitalId]) || {});
  }
  function saveSettings(hospitalId, values) {
    const saved = readJSON(KEYS.settings, {});
    const next = saved && typeof saved === "object" ? saved : {};
    next[hospitalId] = values;
    writeJSON(KEYS.settings, next);
    const h = hospitalOf(hospitalId);
    h.settings = Object.assign({}, h.settings, values);
  }

  function defaultQuotas(doc) {
    const out = {};
    const total = Math.max(1, Math.floor((D.parseMinutes(doc.schedule.end) - D.parseMinutes(doc.schedule.start)) / doc.schedule.slotMinutes));
    (doc.schedule.days || []).forEach((day) => {
      const online = Math.ceil(total / 2);
      out[day] = { online: online, offline: total - online };
    });
    return out;
  }
  function loadDoctors() {
    const saved = readJSON(KEYS.doctors, null);
    let list = Array.isArray(saved) && saved.length ? saved : D.DOCTORS.map((d) => JSON.parse(JSON.stringify(d)));
    list = list.map((d) => Object.assign({ active: d.active !== false, quotas: d.quotas && Object.keys(d.quotas).length ? d.quotas : defaultQuotas(d) }, d));
    return list;
  }
  function saveDoctors(list) {
    writeJSON(KEYS.doctors, list);
    if (Array.isArray(D.DOCTORS)) {
      D.DOCTORS.length = 0;
      list.forEach((d) => D.DOCTORS.push(d));
    }
  }
  function totalQuota(quota) { return quota ? (Number(quota.online) || 0) + (Number(quota.offline) || 0) : 0; }

  function loadDepartments(hospitalId) {
    const saved = readJSON(KEYS.departments, null);
    if (saved && Array.isArray(saved[hospitalId])) return saved[hospitalId];
    // Seed from hospital specialties + clinics
    const hospital = hospitalOf(hospitalId);
    const items = [];
    (hospital.specialties || []).forEach((sid, i) => {
      items.push({ id: "dep-" + hospitalId + "-s" + i, name: D.specialtyName(sid), type: "Specialty", specialtyId: sid, description: "Specialty department at " + hospital.name, active: true });
    });
    (D.clinicsByHospital(hospitalId) || []).forEach((c, i) => {
      items.push({ id: "dep-" + hospitalId + "-c" + i, name: c.name, type: "Clinic", specialtyId: c.specialtyId, description: "", active: true });
    });
    const all = saved && typeof saved === "object" ? saved : {};
    all[hospitalId] = items;
    writeJSON(KEYS.departments, all);
    return items;
  }
  function saveDepartments(hospitalId, items) {
    const all = readJSON(KEYS.departments, {});
    const next = all && typeof all === "object" ? all : {};
    next[hospitalId] = items;
    writeJSON(KEYS.departments, next);
  }

  /* ------------------------------------------------------------------
     Dashboard
  ------------------------------------------------------------------ */
  function initDashboard() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "dashboard", "Admin Dashboard", "Hospital overview, operations and alerts");
    const today = new Date();
    const key = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
    const bookings = loadBookings().filter((b) => b.hospitalId === hospital.id);
    const todays = bookings.filter((b) => b.dateKey === key);
    const confirmedToday = todays.filter((b) => b.status === "CONFIRMED").length;
    const noShowTotal = bookings.filter((b) => b.status === "NO_SHOW").length;
    const doctors = loadDoctors().filter((d) => d.hospitalId === hospital.id);
    const activeDoctors = doctors.filter((d) => d.active !== false).length;
    const stale = RES ? RES.getStaleList(hospital.id) : [];
    const staff = AUTH.listStaff(hospital.id);
    const visits = getHospitalVisits(hospital.id);

    let html =
      '<div class="app-page-head"><div><h2>Dashboard</h2><p>' + esc(hospital.name) + " · " + formatDate(today.toISOString()) + "</p></div>" +
      '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="admin-appointments.html"><i class="bi bi-calendar-week"></i> Appointments & Visits</a></div>';

    if (stale.length) {
      html += '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px"><i class="bi bi-exclamation-triangle"></i><div><strong>' + stale.length + " resource" + (stale.length === 1 ? "" : "") + " Needs attention:</strong> " +
        stale.slice(0, 4).map((s) => esc(s.typeName + " · " + s.categoryName) + (s.hoursAgo != null ? " (" + s.hoursAgo + "h old)" : "")).join(", ") +
        (stale.length > 4 ? " …" : "") + ' · <a href="admin-resources.html">Review resources</a></div></div>';
    }

    html +=
      '<div class="app-grid app-grid-4" style="margin-bottom:18px">' +
      statCard("bi-calendar2-week", "Today's bookings", todays.length, "Online / Offline", "") +
      statCard("bi-person-check", "Arrived & confirmed Day", confirmedToday, "Arrival confirmed by reception", "is-success") +
      statCard("bi-person-x", "No-Show records", noShowTotal, "All No-Show history at this hospital", "is-warning") +
      statCard("bi-exclamation-triangle", "Stale resource updates", stale.length, "Not updated in over " + (RES.getStaleHours ? RES.getStaleHours() : RES.STALE_HOURS) + " hours", stale.length ? "is-danger" : "is-success") +
      "</div>" +
      '<div class="app-grid app-grid-4" style="margin-bottom:18px">' +
      statCard("bi-person-badge", "Active doctors", activeDoctors, doctors.length + " total doctors", "") +
      statCard("bi-people", "Staff Accounts", staff.length, "Reception and Nurse accounts", "") +
      statCard("bi-clipboard2-pulse", "Hospital visits", visits.length, "Confirmed visits (no medical content)", "is-success") +
      statCard("bi-box-seam", "Resource categories", RES ? RES.TYPES.reduce((s, t) => s + t.categories.length, 0) : 0, "Beds, blood & platelets", "") +
      "</div>";

    html +=
      '<div class="app-grid app-grid-3">' +
      quickCard("admin-resources.html", "bi-box-seam", "Resources", "Update beds, blood and platelets and review occupancy and change history.") +
      quickCard("admin-doctors.html", "bi-person-badge", "Doctors & schedules", "Add doctors, set working days, hours, fees and online/offline quotas.") +
      quickCard("admin-audit.html", "bi-journal-text", "Audit Log", "Review who accessed or modified patient records and request attachments.") +
      "</div>";
    root.innerHTML = html;
  }

  function statCard(icon, label, value, note, variant) {
    return '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon ' + (variant || "") + '"><i class="bi ' + icon + '"></i></div><div><p class="ui-stat-label">' + esc(label) + '</p><p class="ui-stat-value">' + esc(String(value)) + '</p><div class="ui-stat-note">' + esc(note) + "</div></div></div></div>";
  }
  function quickCard(href, icon, title, text) {
    return '<a class="portal-card" href="' + href + '"><div class="portal-icon"><i class="bi ' + icon + '"></i></div><h3>' + esc(title) + "</h3><p>" + esc(text) + '</p><span class="portal-link">Open <i class="bi bi-arrow-right"></i></span></a>';
  }

  /* ------------------------------------------------------------------
     Appointments & Visits (no medical content)
  ------------------------------------------------------------------ */
  function initAppointments() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "appointments", "Appointments & Visits", "All hospital appointments and visits — no medical content");
    let tab = "today";
    let statusFilter = "ALL";
    let doctorFilter = "ALL";
    const doctors = loadDoctors().filter((d) => d.hospitalId === hospital.id);

    function todayKeyOf(d) {
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    function render() {
      const bookings = loadBookings().filter((b) => b.hospitalId === hospital.id).sort((a, b) => new Date(b.dateKey + "T00:00:00") - new Date(a.dateKey + "T00:00:00") || b.minutes - a.minutes);
      const visits = getHospitalVisits(hospital.id);
      const tKey = todayKeyOf(new Date());
      const todayBookings = bookings.filter((b) => b.dateKey === tKey).sort((a, b) => a.minutes - b.minutes);
      const todayCounts = {
        BOOKED: todayBookings.filter((b) => b.status === "BOOKED").length,
        CONFIRMED: todayBookings.filter((b) => b.status === "CONFIRMED").length,
        NO_SHOW: todayBookings.filter((b) => b.status === "NO_SHOW").length,
        CANCELLED: todayBookings.filter((b) => b.status === "CANCELLED").length,
      };
      let html =
        '<div class="app-page-head"><div><h2>Appointments & Visits</h2><p>' + esc(hospital.name) + " · Dates, doctors and statuses only — clinical content is hidden from the admin role.</p></div></div>" +
        '<div class="portal-tabs"><button type="button" class="portal-tab' + (tab === "today" ? " active" : "") + '" data-adm-tab="today"><i class="bi bi-kanban"></i> Today\'s Board <span class="ui-badge ui-badge-neutral ui-badge-sm">' + todayBookings.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (tab === "appointments" ? " active" : "") + '" data-adm-tab="appointments"><i class="bi bi-calendar2-week"></i> Appointments <span class="ui-badge ui-badge-neutral ui-badge-sm">' + bookings.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (tab === "visits" ? " active" : "") + '" data-adm-tab="visits"><i class="bi bi-clipboard2-pulse"></i> Visits <span class="ui-badge ui-badge-neutral ui-badge-sm">' + visits.length + "</span></button></div>";

      if (tab === "today") {
        html += '<div class="app-grid app-grid-4" style="margin-top:14px">' +
          statCard("bi-hourglass-split", "Waiting for arrival", todayCounts.BOOKED, "Waiting for arrival", "is-warning") +
          statCard("bi-person-check", "Confirmed", todayCounts.CONFIRMED, "Arrived & confirmed", "is-success") +
          statCard("bi-person-x", "No-Show", todayCounts.NO_SHOW, "Missed appointments", "is-danger") +
          statCard("bi-slash-circle", "Cancelled", todayCounts.CANCELLED, "Cancelled bookings", "") +
          "</div>";
        if (!todayBookings.length) html += '<div class="ui-card" style="margin-top:16px"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar2-x"></i></div><h4>No appointments today</h4><p>Today\'s bookings in ' + esc(hospital.name) + " will appear here with their statuses.</p></div></div>";
        else {
          html += '<div class="ui-table-wrap" style="margin-top:16px"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Time</th><th>Doctor</th><th>Channel</th><th>Status</th></tr></thead><tbody>' +
            todayBookings.map((b) => {
              const doc = doctors.find((d) => d.id === b.doctorId) || D.getDoctor(b.doctorId);
              return "<tr><td><strong>" + esc(D.formatMinutes(b.minutes)) + "</strong></td><td><span class=\"ui-cell-strong\">" + esc(doc ? doc.name : b.doctorId) + '</span><span class="ui-cell-sub">' + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</span></td><td>" + (b.channel === "online" ? "Online" : "Offline") + "</td><td>" + statusBadge(b.status) + "</td></tr>";
            }).join("") + "</tbody></table></div></div>";
        }
        html += '<p class="ui-help" style="margin-top:10px">Read-only today\'s board for the hospital admin. Reception confirms arrivals and cancels bookings from its own board.</p>';
      } else if (tab === "appointments") {
        const filtered = bookings.filter((b) => (statusFilter === "ALL" || b.status === statusFilter) && (doctorFilter === "ALL" || b.doctorId === doctorFilter));
        html += '<div class="board-toolbar" style="margin-top:14px"><div class="ds-row">' +
          '<select class="ui-select" id="admStatusFilter" style="width:auto"><option value="ALL">All statuses</option>' + ["BOOKED", "CONFIRMED", "NO_SHOW", "CANCELLED"].map((s) => '<option value="' + s + '"' + (statusFilter === s ? " selected" : "") + ">" + (STATUS_LABELS[s] || s) + "</option>").join("") + "</select>" +
          '<select class="ui-select" id="admDoctorFilter" style="width:auto"><option value="ALL">All doctors</option>' + doctors.map((d) => '<option value="' + esc(d.id) + '"' + (doctorFilter === d.id ? " selected" : "") + ">" + esc(d.name) + "</option>").join("") + "</select></div></div>";
        if (!filtered.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar2-x"></i></div><h4>No appointments match these filters</h4></div></div>';
        else {
          html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Channel</th><th>Status</th></tr></thead><tbody>' +
            filtered.map((b) => {
              const doc = doctors.find((d) => d.id === b.doctorId) || D.getDoctor(b.doctorId);
              const dt = D.slotDateTime(b.dateKey, b.minutes);
              return "<tr><td>" + esc(D.formatDateLong(dt)) + "</td><td>" + esc(D.formatMinutes(b.minutes)) + "</td><td><span class=\"ui-cell-strong\">" + esc(doc ? doc.name : b.doctorId) + '</span><span class="ui-cell-sub">' + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</span></td><td>" + (b.channel === "online" ? "Online" : "Offline") + "</td><td>" + statusBadge(b.status) + "</td></tr>";
            }).join("") + "</tbody></table></div></div>";
        }
      } else {
        if (!visits.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-clipboard2-x"></i></div><h4>No visits yet</h4><p>A visit is created when reception confirms a patient arrival.</p></div></div>';
        else {
          html += '<div class="ui-table-wrap" style="margin-top:14px"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Date</th><th>Doctor</th><th>Specialty</th><th>Status</th></tr></thead><tbody>' +
            visits.map((v) => {
              const doc = D.getDoctor(v.doctorId);
              return "<tr><td>" + esc(formatDateTime(v.visitDate)) + "</td><td><span class=\"ui-cell-strong\">" + esc(doc ? doc.name : v.doctorId) + "</span></td><td>" + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</td><td>" + statusBadge(v.status || "CONFIRMED") + "</td></tr>";
            }).join("") + "</tbody></table></div></div>";
        }
        html += '<p class="ui-help" style="margin-top:10px"><i class="bi bi-shield-lock"></i> Visit details contain prescriptions, lab results and radiology reports that are visible only to the treating nurse — not to the hospital admin.</p>';
      }
      root.innerHTML = html;
      root.querySelectorAll("[data-adm-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.getAttribute("data-adm-tab"); render(); }));
      const sf = document.getElementById("admStatusFilter");
      if (sf) sf.addEventListener("change", () => { statusFilter = sf.value; render(); });
      const df = document.getElementById("admDoctorFilter");
      if (df) df.addEventListener("change", () => { doctorFilter = df.value; render(); });
    }
    render();
  }

  /* ------------------------------------------------------------------
     Departments / Clinics / Specialties
  ------------------------------------------------------------------ */
  function initDepartments() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "departments", "Departments & clinics", "Manage departments, clinics and specialties for your hospital");
    let items = loadDepartments(hospital.id);

    function openForm(existing) {
      const isEdit = !!existing;
      const m = openModal({
        title: isEdit ? "Edit department / clinic" : "Add department / clinic",
        body:
          '<form id="depForm" novalidate><div class="ui-field"><label class="ui-label" for="depName">Name</label><input class="ui-input" id="depName" type="text" value="' + esc(existing ? existing.name : "") + '" placeholder="e.g. Cardiology Clinic"><span class="ui-error" id="depNameError"></span></div>' +
          '<div class="ui-form-grid" style="margin-top:12px">' +
          '<div class="ui-field"><label class="ui-label" for="depType">Type</label><select class="ui-select" id="depType">' + ["Department", "Clinic", "Specialty"].map((t) => '<option value="' + t + '"' + (existing && existing.type === t ? " selected" : "") + ">" + depTypeLabel(t) + "</option>").join("") + "</select></div>" +
          '<div class="ui-field"><label class="ui-label" for="depSpecialty">Linked specialty</label><select class="ui-select" id="depSpecialty"><option value="">None</option>' + D.SPECIALTIES.map((s) => '<option value="' + s.id + '"' + (existing && existing.specialtyId === s.id ? " selected" : "") + ">" + esc(s.name) + "</option>").join("") + "</select></div>" +
          "</div>" +
          '<div class="ui-field" style="margin-top:12px"><label class="ui-label" for="depDesc">Description <span class="ui-Optional">(Optional)</span></label><textarea class="ui-textarea" id="depDesc" rows="2">' + esc(existing ? existing.description || "" : "") + "</textarea></div>" +
          '<label class="ui-check" style="margin-top:12px"><input type="checkbox" id="depActive"' + (!existing || existing.active !== false ? " checked" : "") + "> Active (visible on the hospital profile)</label>" +
          '<div id="depAlert" style="margin-top:12px"></div></form>',
        footer: '<button class="ui-btn ui-btn-secondary" type="button" data-aclose>Cancel</button><button class="ui-btn ui-btn-primary" type="button" id="depSaveBtn"><i class="bi bi-check2"></i> ' + (isEdit ? "Save changes" : "Add") + "</button>",
      });
      m.$("#depSaveBtn").addEventListener("click", () => {
        const name = m.$("#depName").value.trim();
        if (name.length < 2) { m.$("#depName").classList.add("is-invalid"); m.$("#depNameError").textContent = "Enter a name (at least 2 characters)."; return; }
        const data = { name: name, type: m.$("#depType").value, specialtyId: m.$("#depSpecialty").value, description: m.$("#depDesc").value.trim(), active: m.$("#depActive").checked };
        if (data.type === "Specialty") {
          const specId = isEdit && existing.specialtyId
            ? existing.specialtyId
            : "spec-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 5);
          data.specialtyId = specId;
          const existingSpec = D.SPECIALTIES.find((s) => s.id === specId);
          if (existingSpec) {
            existingSpec.name = name;
            existingSpec.active = data.active;
          } else {
            D.SPECIALTIES.push({ id: specId, name: name, icon: "bi-heart-pulse", active: data.active });
          }
        }
        if (isEdit) Object.assign(existing, data);
        else items.push(Object.assign({ id: "dep-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }, data));
        saveDepartments(hospital.id, items);
        m.close();
        toast(isEdit ? "Department updated." : "Department added.", "success", "Saved");
        render();
      });
    }

    function render() {
      let html =
        '<div class="app-page-head"><div><h2>Departments, clinics & specialties</h2><p>' + esc(hospital.name) + " · " + items.length + ' items</p></div>' +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" id="addDepBtn"><i class="bi bi-plus-lg"></i> Add department / clinic</button></div>';
      if (!items.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-building"></i></div><h4>No departments or clinics yet</h4><p>Add the first department, clinic or specialty for your hospital.</p></div></div>';
      else {
        html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Name</th><th>Type</th><th>Linked specialty</th><th>Description</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>' +
          items.map((it) => '<tr><td><span class="ui-cell-strong">' + esc(it.name) + '</span></td><td><span class="ui-badge ui-badge-neutral ui-badge-sm">' + esc(depTypeLabel(it.type)) + "</span></td><td>" + esc(it.specialtyId ? D.specialtyName(it.specialtyId) : "—") + "</td><td>" + esc(it.description || "—") + "</td><td>" + statusBadge(it.active === false ? "inactive" : "active") + "</td>" +
            '<td style="text-align:right"><div class="ds-row" style="justify-content:flex-end"><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-edit-dep="' + esc(it.id) + '"><i class="bi bi-pencil"></i> Edit</button>' +
            '<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" data-toggle-dep="' + esc(it.id) + '">' + (it.active === false ? "Activate" : "Suspend") + "</button></div></td></tr>").join("") + "</tbody></table></div></div>";
      }
      root.innerHTML = html;
      const addBtn = document.getElementById("addDepBtn");
      if (addBtn) addBtn.addEventListener("click", () => openForm(null));
      root.querySelectorAll("[data-edit-dep]").forEach((b) => b.addEventListener("click", () => openForm(items.find((x) => x.id === b.getAttribute("data-edit-dep")))));
      root.querySelectorAll("[data-toggle-dep]").forEach((b) => b.addEventListener("click", () => {
        const it = items.find((x) => x.id === b.getAttribute("data-toggle-dep"));
        if (!it) return;
        it.active = it.active === false;
        saveDepartments(hospital.id, items);
        toast(it.name + (it.active ? " activated." : " suspended."), "success", "Updated");
        render();
      }));
    }
    render();
  }

  /* ------------------------------------------------------------------
     Doctors, schedules & quotas
  ------------------------------------------------------------------ */
  function initDoctors() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "doctors", "Doctors & schedules", "Manage doctors, clinic schedules, consultation fees and online/offline quotas");
    let all = loadDoctors();

    function mine() { return all.filter((d) => d.hospitalId === hospital.id); }

    function openForm(existing) {
      const isEdit = !!existing;
      const draft = isEdit ? JSON.parse(JSON.stringify(existing)) : {
        id: "", name: "", title: "Consultant", specialtyId: D.SPECIALTIES[0].id, hospitalId: hospital.id, clinic: "",
        image: "assets/img/health/staff-10.webp", price: 350, active: true, bio: "",
        schedule: { days: [0, 2, 4], start: "09:00", end: "14:00", slotMinutes: 20 }, quotas: {},
      };
      if (isEdit && (!draft.quotas || !Object.keys(draft.quotas).length)) draft.quotas = defaultQuotas(draft);
      const clinicItems = loadDepartments(hospital.id).filter((it) => it.type === "Clinic" && it.active !== false);
      const clinicOptions = clinicItems.map((c) => c.name).filter(Boolean);
      if (draft.clinic && clinicOptions.indexOf(draft.clinic) === -1) clinicOptions.unshift(draft.clinic);
      const activeSpecs = D.SPECIALTIES.filter((s) => s.active !== false);
      if (draft.specialtyId && !activeSpecs.some((s) => s.id === draft.specialtyId)) {
        const curSpec = D.SPECIALTIES.find((s) => s.id === draft.specialtyId);
        if (curSpec) activeSpecs.push(curSpec);
      }
      if (!isEdit && activeSpecs.length) draft.specialtyId = activeSpecs[0].id;

      const body =
        '<form id="docForm" novalidate>' +
        '<div class="form-section-title">Doctor profile</div>' +
        '<div class="ui-form-grid">' +
        '<div class="ui-field"><label class="ui-label" for="docName">Full name</label><input class="ui-input" id="docName" type="text" value="' + esc(draft.name) + '" placeholder="Dr. Full Name"><span class="ui-error" id="docNameError"></span></div>' +
        '<div class="ui-field"><label class="ui-label" for="docTitle">Title</label><input class="ui-input" id="docTitle" type="text" value="' + esc(draft.title) + '" placeholder="Consultant Cardiologist"></div>' +
        '<div class="ui-field"><label class="ui-label" for="docSpecialty">Specialty</label><select class="ui-select" id="docSpecialty">' + activeSpecs.map((s) => '<option value="' + s.id + '"' + (draft.specialtyId === s.id ? " selected" : "") + ">" + esc(s.name) + "</option>").join("") + "</select></div>" +
        '<div class="ui-field"><label class="ui-label" for="docClinic">Clinic</label><select class="ui-select" id="docClinic"><option value="">Select clinic</option>' +
        clinicOptions.map((name) => '<option value="' + esc(name) + '"' + (draft.clinic === name ? " selected" : "") + ">" + esc(name) + "</option>").join("") +
        '</select><span class="ui-error" id="docClinicError"></span><span class="ui-help">Clinics come from <a href="admin-departments.html">Departments & clinics</a>.</span></div>' +
        '<div class="ui-field"><label class="ui-label" for="docPrice">Consultation fee (EGP · display only)</label><input class="ui-input" id="docPrice" type="number" min="0" step="10" value="' + esc(draft.price) + '"></div>' +
        '<div class="ui-field"><span class="ui-label">Account status</span><label class="ui-check" style="margin-top:9px"><input type="checkbox" id="docActive"' + (draft.active !== false ? " checked" : "") + "> Active (visible to patients on the public site)</label></div>" +
        "</div>" +
        '<div class="form-section-title" style="margin-top:18px">Clinic schedule</div>' +
        '<div class="ui-field"><span class="ui-label">Working days</span><div class="ds-row" id="docDays">' +
        ALL_DAYS.map((i) => '<label class="ui-check"><input type="checkbox" value="' + i + '"' + (draft.schedule.days.includes(i) ? " checked" : "") + "> " + D.DAY_NAMES[i] + "</label>").join("") +
        "</div></div>" +
        '<div class="ui-form-grid" style="margin-top:12px">' +
        '<div class="ui-field"><label class="ui-label" for="docStart">Clinic start</label><input class="ui-input" id="docStart" type="time" value="' + esc(draft.schedule.start) + '"></div>' +
        '<div class="ui-field"><label class="ui-label" for="docEnd">Clinic end</label><input class="ui-input" id="docEnd" type="time" value="' + esc(draft.schedule.end) + '"></div>' +
        '<div class="ui-field"><label class="ui-label" for="docSlot">Slot duration (minutes)</label><input class="ui-input" id="docSlot" type="number" min="5" max="120" step="5" value="' + esc(draft.schedule.slotMinutes) + '"></div>' +
        "</div>" +
        '<div class="form-section-title" style="margin-top:18px">Daily slots quota (Online / Offline)</div>' +
        '<p class="ui-help" style="margin:0 0 8px">The total daily slots = online + offline. The schedule is shared between both channels to prevent double booking.</p>' +
        '<div id="quotaWrap"></div>' +
        '<div id="docAlert" style="margin-top:12px"></div>' +
        "</form>";
      const m = openModal({
        title: isEdit ? "Edit doctor" : "Add doctor", large: true, body: body,
        footer: '<button class="ui-btn ui-btn-secondary" type="button" data-aclose>Cancel</button><button class="ui-btn ui-btn-primary" type="button" id="docSaveBtn"><i class="bi bi-check2"></i> ' + (isEdit ? "Save changes" : "Add doctor") + "</button>",
      });

      function renderQuotas() {
        const days = m.$$("#docDays input:checked").map((c) => Number(c.value));
        const wrap = m.$("#quotaWrap");
        if (!days.length) { wrap.innerHTML = '<p class="ui-error">Select at least one working day.</p>'; return; }
        const startVal = m.$("#docStart").value || draft.schedule.start;
        const endVal = m.$("#docEnd").value || draft.schedule.end;
        const slotVal = Number(m.$("#docSlot").value) || draft.schedule.slotMinutes || 20;
        const capacity = Math.max(0, Math.floor((D.parseMinutes(endVal) - D.parseMinutes(startVal)) / slotVal));
        wrap.innerHTML = '<p class="ui-help" style="margin:0 0 8px">Schedule capacity for these hours: <strong>' + capacity + ' slot' + (capacity === 1 ? "" : "s") + '/day</strong>. Online + offline must equal the schedule capacity.</p>' +
          '<div class="quota-table"><div class="quota-head"><span>Day</span><span>Online slots</span><span>Offline slots</span><span>Total</span></div>' +
          days.map((day) => {
            let q = draft.quotas[day];
            if (!q) {
              const on = Math.ceil(capacity / 2);
              q = { online: on, offline: Math.max(0, capacity - on) };
            }
            return '<div class="quota-row" data-quota-day="' + day + '"><strong>' + D.DAY_NAMES_LONG[day] + '</strong><input class="ui-input" type="number" min="0" step="1" data-q-online value="' + (Number(q.online) || 0) + '"><input class="ui-input" type="number" min="0" step="1" data-q-offline value="' + (Number(q.offline) || 0) + '"><span data-q-total>' + (Number(q.online) + Number(q.offline)) + "</span></div>";
          }).join("") + "</div>";
        wrap.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => {
          const row = inp.closest(".quota-row");
          const total = Number(row.querySelector("[data-q-online]").value || 0) + Number(row.querySelector("[data-q-offline]").value || 0);
          row.querySelector("[data-q-total]").textContent = total;
        }));
      }
      renderQuotas();
      m.$("#docDays").addEventListener("change", renderQuotas);

      m.$("#docSaveBtn").addEventListener("click", () => {
        const alertEl = m.$("#docAlert");
        alertEl.innerHTML = "";
        ["docName", "docClinic"].forEach((id) => m.$("#" + id).classList.remove("is-invalid"));
        const name = m.$("#docName").value.trim();
        const title = m.$("#docTitle").value.trim() || "Consultant";
        const clinic = m.$("#docClinic").value.trim();
        const specialtyId = m.$("#docSpecialty").value;
        const price = Math.max(0, Number(m.$("#docPrice").value) || 0);
        const days = m.$$("#docDays input:checked").map((c) => Number(c.value));
        const start = m.$("#docStart").value, end = m.$("#docEnd").value;
        const slotMinutes = Number(m.$("#docSlot").value) || 20;
        let hasError = false;
        if (name.length < 4) { m.$("#docName").classList.add("is-invalid"); m.$("#docNameError").textContent = "Enter the doctor's full name."; hasError = true; }
        if (clinic.length < 2) { m.$("#docClinic").classList.add("is-invalid"); m.$("#docClinicError").textContent = "Select a clinic."; hasError = true; }
        if (!days.length) { alertEl.innerHTML = alertBox("danger", "Select at least one working day."); hasError = true; }
        if (D.parseMinutes(end) <= D.parseMinutes(start)) { alertEl.innerHTML = alertBox("danger", "Clinic end time must be after the start time."); hasError = true; }
        if (slotMinutes < 5 || slotMinutes > 120) { alertEl.innerHTML = alertBox("danger", "Slot duration must be between 5 and 120 minutes."); hasError = true; }
        const capacity = D.parseMinutes(end) > D.parseMinutes(start) ? Math.max(0, Math.floor((D.parseMinutes(end) - D.parseMinutes(start)) / slotMinutes)) : 0;
        if (capacity < 1 && !hasError) { alertEl.innerHTML = alertBox("danger", "The schedule has no slots. Check clinic hours and slot duration."); hasError = true; }
        const quotas = {};
        const invalidQuotaDays = [];
        m.$$(".quota-row").forEach((row) => {
          const day = Number(row.getAttribute("data-quota-day"));
          const online = Math.max(0, Math.round(Number(row.querySelector("[data-q-online]").value) || 0));
          const offline = Math.max(0, Math.round(Number(row.querySelector("[data-q-offline]").value) || 0));
          quotas[day] = { online: online, offline: offline };
          if (online + offline !== capacity) invalidQuotaDays.push(D.DAY_NAMES[day]);
        });
        if (invalidQuotaDays.length) {
          alertEl.innerHTML = alertBox("danger", "Online + offline slots must equal the schedule capacity (<strong>" + capacity + " slot" + (capacity === 1 ? "" : "s") + " per day</strong>). Check: " + invalidQuotaDays.join(", ") + ".");
          hasError = true;
        }
        if (hasError) return;
        const obj = isEdit ? existing : draft;
        Object.assign(obj, {
          name: name, title: title, clinic: clinic, specialtyId: specialtyId, hospitalId: hospital.id, price: price,
          active: m.$("#docActive").checked, schedule: { days: days.sort((a, b) => a - b), start: start, end: end, slotMinutes: slotMinutes }, quotas: quotas,
        });
        if (!isEdit) {
          obj.id = "d-admin-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
          obj.image = "assets/img/health/staff-10.webp";
          obj.bio = "Added by " + hospital.name + " administration.";
          all.push(obj);
        }
        saveDoctors(all);
        m.close();
        toast(isEdit ? "Doctor profile updated." : "Doctor added to the hospital.", "success", "Saved");
        render();
      });
    }

    function render() {
      const list = mine();
      let html =
        '<div class="app-page-head"><div><h2>Doctors & schedules</h2><p>' + esc(hospital.name) + " · " + list.length + ' doctor(s)</p></div>' +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" id="addDocBtn"><i class="bi bi-plus-lg"></i> Add doctor</button></div>';
      if (!list.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-person-badge"></i></div><h4>No doctors yet</h4><p>Add the first doctor and define their clinic schedule and quotas.</p></div></div>';
      else {
        html += '<div class="booking-list">' + list.map((d) => {
          const totalQ = Object.keys(d.quotas || {}).reduce((s, k) => s + totalQuota(d.quotas[k]), 0);
          const quotaSummary = D.DAY_NAMES.filter((n, i) => d.quotas && d.quotas[i]).map((n, idx) => { const i = ALL_DAYS[idx]; return n + ": " + totalQuota(d.quotas[i]); });
          return '<article class="booking-card"><div class="booking-card-body"><div class="booking-card-head"><div class="ds-row" style="align-items:center;gap:12px">' +
            '<img src="' + esc(d.image) + '" alt="" class="next-appointment-photo" style="width:52px;height:52px;border-radius:14px">' +
            '<div><h3 class="booking-card-title">' + esc(d.name) + '</h3><p class="booking-card-sub">' + esc(d.title) + " · " + esc(D.specialtyName(d.specialtyId)) + " · " + esc(d.clinic) + "</p></div></div>" +
            '<div class="ds-row">' + statusBadge(d.active === false ? "inactive" : "active") + "</div></div>" +
            '<div class="booking-meta-grid">' +
            '<span><i class="bi bi-calendar-week"></i> ' + esc(D.scheduleSummary(d)) + "</span>" +
            '<span><i class="bi bi-clock"></i> ' + esc(D.formatMinutes(D.parseMinutes(d.schedule.start))) + " – " + esc(D.formatMinutes(D.parseMinutes(d.schedule.end))) + " · " + d.schedule.slotMinutes + " min slots</span>" +
            '<span><i class="bi bi-cash-coin"></i> ' + esc(D.formatPrice(d.price)) + " · display only</span>" +
            '<span><i class="bi bi-sliders"></i> Daily quota: ' + (quotaSummary.length ? esc(quotaSummary.join(" · ")) : "Not set") + "</span>" +
            "</div>" +
            '<div class="booking-actions"><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-edit-doc="' + esc(d.id) + '"><i class="bi bi-pencil"></i> Edit doctor / schedule / quotas</button>' +
            '<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" data-toggle-doc="' + esc(d.id) + '">' + (d.active === false ? "Activate" : "Suspend") + "</button></div>" +
            "</div></article>";
        }).join("") + "</div>";
      }
      root.innerHTML = html;
      root.querySelector("#addDocBtn").addEventListener("click", () => openForm(null));
      root.querySelectorAll("[data-edit-doc]").forEach((b) => b.addEventListener("click", () => openForm(all.find((d) => d.id === b.getAttribute("data-edit-doc")))));
      root.querySelectorAll("[data-toggle-doc]").forEach((b) => b.addEventListener("click", () => {
        const d = all.find((x) => x.id === b.getAttribute("data-toggle-doc"));
        if (!d) return;
        d.active = d.active === false;
        saveDoctors(all);
        toast(d.name + (d.active ? " activated." : " suspended."), "success", "Updated");
        render();
      }));
    }
    render();
  }

  /* ------------------------------------------------------------------
     Resources
  ------------------------------------------------------------------ */
  function initResources() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "resources", "Resources", "Beds, blood and platelets — totals, reservations, availability and last update");

    function render() {
      const history = RES.getHistory(hospital.id, 30);
      let html =
        '<div class="app-page-head"><div><h2>Resources</h2><p>' + esc(hospital.name) + ' · A resource not updated for over ' + (RES.getStaleHours ? RES.getStaleHours() : RES.STALE_HOURS) + " hours is marked as stale / unconfirmed</p></div></div>" +
        '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-shield-lock"></i><div>Resource quantities are visible only to your hospital\'s admin. Other hospitals and patients never see this data; the matching engine is the only service that reads it across hospitals.</div></div>' +
        '<div class="ui-alert ui-alert-neutral" style="margin-bottom:18px"><i class="bi bi-calculator"></i><div><strong>Calculation:</strong> you edit the <strong>Total</strong> capacity. <strong>Reserved</strong> comes from active temporary holds (OFFERED) and confirmed requests; <strong>Available = Total − Reserved</strong>; <strong>Utilisation = Reserved ÷ Total</strong>.</div></div>';

      RES.TYPES.forEach((type) => {
        const staleCount = type.categories.filter((c) => RES.isStale(hospital.id, type.id, c.id)).length;
        html += '<div class="ui-table-wrap" style="margin-bottom:18px"><div class="ui-table-toolbar"><h3 class="ui-table-toolbar-title"><i class="bi ' + type.icon + '"></i> ' + esc(type.name) + (staleCount ? ' <span class="ui-badge ui-badge-warning ui-badge-sm">' + staleCount + " stale</span>" : "") + "</h3></div>" +
          '<div class="ui-table-scroll"><table class="ui-table" style="min-width:760px"><thead><tr><th>Category</th><th>Total (editable)</th><th>Reserved</th><th>Available (Total − Reserved)</th><th>Utilisation (Reserved ÷ Total)</th><th>Last updated</th><th style="text-align:right">Update total</th></tr></thead><tbody>';
        type.categories.forEach((cat) => {
          const cell = RES.getCell(hospital.id, type.id, cat.id);
          const reserved = REC && REC.reservedQty ? REC.reservedQty(hospital.id, type.id, cat.id, REC.loadRequests()) : 0;
          const available = Math.max(0, cell.total - reserved);
          const pct = cell.total > 0 ? Math.min(100, Math.round((reserved / cell.total) * 100)) : 0;
          const stale = RES.isStale(hospital.id, type.id, cat.id);
          html += '<tr><td><span class="ui-cell-strong">' + esc(cat.name) + "</span></td>" +
            '<td><strong>' + cell.total + "</strong></td>" +
            '<td>' + reserved + "</td>" +
            '<td><strong style="color:' + (available === 0 ? "var(--ui-danger)" : "var(--ui-heading)") + '">' + available + "</strong></td>" +
            '<td><div class="ui-progress" style="min-width:90px"><div class="ui-progress-bar' + (pct >= 80 ? " is-warning" : "") + '" style="--value:' + pct + '%"></div></div><span class="ui-cell-sub">' + pct + "% Reserved</span></td>" +
            '<td>' + (cell.lastUpdated ? formatDateTime(cell.lastUpdated) : "—") + (stale ? ' <span class="ui-badge ui-badge-warning ui-badge-sm"><i class="bi bi-exclamation-triangle"></i> Stale / unconfirmed</span>' : "") + "</td>" +
            '<td style="text-align:right"><div class="ds-row" style="justify-content:flex-end;gap:6px"><input class="ui-input" style="width:78px;padding:8px 10px" type="number" min="' + reserved + '" step="1" value="' + cell.total + '" data-total-input="' + type.id + "|" + cat.id + '">' +
            '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" data-save-resource="' + type.id + "|" + cat.id + '">Save</button></div></td></tr>';
        });
        html += "</tbody></table></div></div>";
      });

      html += '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Change history</h3><p class="ui-card-subtitle">Latest 30 resource updates in ' + esc(hospital.name) + '</p></div></div><div class="ui-card-body">' +
        (history.length ? '<div class="ui-timeline">' + history.map((h) => '<div class="ui-timeline-item"><span class="ui-timeline-dot"></span><p class="ui-timeline-title">' + esc(RES.typeName(h.type) + " · " + RES.categoryName(h.type, h.category)) + ": " + h.oldTotal + " → " + h.newTotal + "</p>" +
          '<span class="ui-timeline-time">' + formatDateTime(h.at) + " · " + esc(h.actor || "Admin") + "</span></div>").join("") + "</div>"
          : '<p class="ui-muted" style="font-size:13px;margin:0">No updates recorded yet.</p>') + "</div></div>";
      root.innerHTML = html;

      root.querySelectorAll("[data-save-resource]").forEach((btn) => btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-save-resource").split("|");
        const type = key[0], cat = key[1];
        const input = root.querySelector('[data-total-input="' + key[0] + "|" + key[1] + '"]');
        const val = Number(input.value);
        if (!Number.isFinite(val) || val < 0) { toast("Enter a valid total quantity.", "danger", "Invalid value"); return; }
        const reserved = REC && REC.reservedQty ? REC.reservedQty(hospital.id, type, cat, REC.loadRequests()) : 0;
        if (val < reserved) { toast("Total cannot be less than the currently reserved quantity (" + reserved + ").", "warning", "Not enough quantity"); return; }
        const res = RES.setTotal(hospital.id, type, cat, val, session.name);
        if (!res.ok) { toast("Could not update this resource.", "danger", "Failed"); return; }
        toast(RES.categoryName(type, cat) + " total updated to " + val + " " + (RES.typeName(type).toLowerCase()) + ".", "success", "Resource updated");
        render();
      }));
    }
    render();
  }

  /* ------------------------------------------------------------------
     Staff accounts
  ------------------------------------------------------------------ */
  function initStaff() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "staff", "Staff Accounts", "Create, edit and suspend Reception and Nurse accounts for your hospital");

    function openForm(existing) {
      const isEdit = !!existing;
      const m = openModal({
        title: isEdit ? "Edit staff account" : "Add staff account",
        body:
          '<form id="staffForm" novalidate><div class="ui-form-grid">' +
          '<div class="ui-field"><label class="ui-label" for="stName">Full name</label><input class="ui-input" id="stName" type="text" value="' + esc(existing ? existing.name : "") + '"><span class="ui-error" id="stNameError"></span></div>' +
          '<div class="ui-field"><label class="ui-label" for="stRole">Role</label><select class="ui-select" id="stRole"' + (isEdit ? " disabled" : "") + '><option value="reception"' + (existing && existing.role === "reception" ? " selected" : "") + '>Reception</option><option value="nurse"' + (existing && existing.role === "nurse" ? " selected" : "") + ">Nurse</option></select></div>" +
          '<div class="ui-field"><label class="ui-label" for="stEmail">Work email</label><input class="ui-input" id="stEmail" type="email" value="' + esc(existing ? existing.email : "") + '" placeholder="name@hospital.test"><span class="ui-error" id="stEmailError"></span></div>' +
          '<div class="ui-field"><label class="ui-label" for="stMobile">Mobile <span class="ui-Optional">(Optional)</span></label><input class="ui-input" id="stMobile" type="tel" inputmode="numeric" value="' + esc(existing ? existing.mobile : "") + '"><span class="ui-error" id="stMobileError"></span></div>' +
          (isEdit ? "" : '<div class="ui-field"><label class="ui-label" for="stPassword">Temporary password</label><input class="ui-input" id="stPassword" type="text" placeholder="At least 8 characters with letters and numbers"><span class="ui-error" id="stPasswordError"></span></div>') +
          '<div class="ui-field"><span class="ui-label">Account status</span><label class="ui-check" style="margin-top:9px"><input type="checkbox" id="stActive"' + (!existing || existing.active ? " checked" : "") + "> Active (can sign in)</label></div>" +
          "</div>" +
          '<p class="ui-help" style="margin-top:10px">Staff members belong to ' + esc(hospital.name) + " only. Admin accounts and accounts of other hospitals cannot be managed here.</p>" +
          '<div id="stAlert" style="margin-top:10px"></div></form>',
        footer: '<button class="ui-btn ui-btn-secondary" type="button" data-aclose>Cancel</button><button class="ui-btn ui-btn-primary" type="button" id="stSaveBtn"><i class="bi bi-check2"></i> ' + (isEdit ? "Save changes" : "Create Account") + "</button>",
      });
      m.$("#stSaveBtn").addEventListener("click", () => {
        m.$("#stAlert").innerHTML = "";
        ["stName", "stEmail", "stMobile", "stPassword"].forEach((id) => { const el = m.$("#" + id); if (el) el.classList.remove("is-invalid"); });
        ["stNameError", "stEmailError", "stMobileError", "stPasswordError"].forEach((id) => { const el = m.$("#" + id); if (el) el.textContent = ""; });
        let result;
        if (isEdit) {
          result = AUTH.updateStaff(existing.id, { name: m.$("#stName").value, email: m.$("#stEmail").value, mobile: m.$("#stMobile").value, active: m.$("#stActive").checked }, hospital.id);
        } else {
          result = AUTH.createStaff({ name: m.$("#stName").value, email: m.$("#stEmail").value, mobile: m.$("#stMobile").value, role: m.$("#stRole").value, password: m.$("#stPassword").value, hospitalId: hospital.id });
        }
        if (!result.ok) {
          const errs = result.errors || {};
          Object.keys(errs).forEach((k) => {
            const map = { name: "stNameError", email: "stEmailError", mobile: "stMobileError", password: "stPasswordError" };
            const inputMap = { name: "stName", email: "stEmail", mobile: "stMobile", password: "stPassword" };
            if (map[k] && m.$("#" + map[k])) m.$("#" + map[k]).textContent = errs[k];
            if (inputMap[k] && m.$("#" + inputMap[k])) m.$("#" + inputMap[k]).classList.add("is-invalid");
          });
          m.$("#stAlert").innerHTML = alertBox("danger", errs.general || "Please fix the highlighted fields.");
          return;
        }
        m.close();
        toast(isEdit ? "Staff account updated." : "Staff account created. Share the temporary password securely.", "success", "Saved");
        render();
      });
    }

    function render() {
      const staff = AUTH.listStaff(hospital.id);
      let html =
        '<div class="app-page-head"><div><h2>Staff Accounts</h2><p>' + esc(hospital.name) + " · Reception and Nurse accounts only</p></div>" +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-sm" id="addStaffBtn"><i class="bi bi-person-plus"></i> Add staff account</button></div>';
      if (!staff.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-people"></i></div><h4>No staff accounts yet</h4><p>Create a Reception or Nurse account for this hospital.</p></div></div>';
      else {
        html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Mobile</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>' +
          staff.map((s) => '<tr><td><span class="ui-cell-strong">' + esc(s.name) + "</span></td><td><span class=\"ui-badge ui-badge-" + (s.role === "nurse" ? "info" : "neutral") + ' ui-badge-sm">' + esc(s.role === "nurse" ? "Nurse" : "Reception") + "</span></td><td>" + esc(s.email || "—") + "</td><td>" + esc(s.mobile || "—") + "</td><td>" + statusBadge(s.active ? "active" : "suspended") + "</td>" +
            '<td style="text-align:right"><div class="ds-row" style="justify-content:flex-end"><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-edit-staff="' + esc(s.id) + '"><i class="bi bi-pencil"></i> Edit</button>' +
            '<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" data-toggle-staff="' + esc(s.id) + '">' + (s.active ? "Suspend" : "Activate") + "</button></div></td></tr>").join("") + "</tbody></table></div></div>";
      }
      root.innerHTML = html;
      root.querySelector("#addStaffBtn").addEventListener("click", () => openForm(null));
      root.querySelectorAll("[data-edit-staff]").forEach((b) => b.addEventListener("click", () => openForm(staff.find((s) => s.id === b.getAttribute("data-edit-staff")))));
      root.querySelectorAll("[data-toggle-staff]").forEach((b) => b.addEventListener("click", () => {
        const s = staff.find((x) => x.id === b.getAttribute("data-toggle-staff"));
        if (!s) return;
        const res = AUTH.updateStaff(s.id, { active: !s.active }, hospital.id);
        if (!res.ok) { toast("Could not update this account.", "danger", "Failed"); return; }
        toast(s.name + (res.user.active ? " activated." : " suspended."), "success", "Updated");
        render();
      }));
    }
    render();
  }

  /* ------------------------------------------------------------------
     Hospital settings
  ------------------------------------------------------------------ */
  function initSettings() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "settings", "Hospital Settings", "Hospital-level booking rules — system-level settings are managed centrally");
    const s = loadSettings(hospital.id);
    root.innerHTML =
      '<div class="app-page-head"><div><h2>Hospital Settings</h2><p>' + esc(hospital.name) + " · Booking window, cancellation deadline and arrival grace period</p></div></div>" +
      '<div class="profile-grid">' +
      '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Booking & cancellation rules</h3><p class="ui-card-subtitle">Applied to online booking and arrival handling for this hospital</p></div></div><div class="ui-card-body">' +
      '<div id="settingsAlert" aria-live="polite"></div>' +
      '<form id="settingsForm" novalidate>' +
      '<div class="ui-field"><label class="ui-label" for="setTclose">T_close — online booking closes (hours before appointment)</label><input class="ui-input" id="setTclose" type="number" min="0" max="72" step="1" value="' + esc(s.tCloseHours) + '"><span class="ui-help">When reached, any unbooked online slot converts to offline. Slots never return to online.</span><span class="ui-error" id="setTcloseError"></span></div>' +
      '<div class="ui-field"><label class="ui-label" for="setTcancel">T_cancel — last patient cancellation deadline (hours before appointment)</label><input class="ui-input" id="setTcancel" type="number" min="0" max="72" step="1" value="' + esc(s.tCancelHours) + '"><span class="ui-help">Independent from T_close. Patients cannot cancel online after this deadline. Reception can still cancel without this limit.</span><span class="ui-error" id="setTcancelError"></span></div>' +
      '<div class="ui-field"><label class="ui-label" for="setGrace">No-Show grace period (minutes after appointment)</label><input class="ui-input" id="setGrace" type="number" min="1" max="240" step="1" value="' + esc(s.graceMinutes) + '"><span class="ui-help">If the patient is not confirmed within this period, the booking becomes NO_SHOW automatically.</span><span class="ui-error" id="setGraceError"></span></div>' +
      '<button type="button" class="ui-btn ui-btn-primary" id="settingsSaveBtn" style="margin-top:8px"><i class="bi bi-check2-circle"></i> Save Hospital Settings</button>' +
      "</form></div></div>" +
      '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">System-level settings</h3><p class="ui-card-subtitle">Central settings — read-only, managed by the development team</p></div></div><div class="ui-card-body">' +
      '<ul class="book-policy">' +
      '<li><i class="bi bi-clock"></i><span>Request validity: <strong>EMERGENCY ' + (D.getSystemSettings ? D.getSystemSettings().requestValidity.emergency : 15) + '  minutes</strong> · <strong>Normal ' + (D.getSystemSettings ? D.getSystemSettings().requestValidity.normal : 30) + '  minutes</strong></span></li>' +
      '<li><i class="bi bi-hourglass-split"></i><span>Hold window after preliminary acceptance: <strong>10 minutes</strong></span></li>' +
      '<li><i class="bi bi-person-x"></i><span>Online-booking suspension threshold: <strong>more than ' + (P ? P.NO_SHOW_THRESHOLD : 2) + " No-Show records</strong></span></li>" +
      '<li><i class="bi bi-paperclip"></i><span>Attachment retention after an unsuccessful request: <strong>7 days</strong></span></li>' +
      '<li><i class="bi bi-box-seam"></i><span>Resource marked stale after: <strong>' + (window.ClinicResources && window.ClinicResources.getStaleHours ? window.ClinicResources.getStaleHours() : 24) + ' hours</strong> without update</span></li>' +
      '<li><i class="bi bi-sort-down"></i><span>Search ranking weights: <strong>Availability ' + Math.round((D.getSystemSettings ? D.getSystemSettings().rankingWeights.availability : 0.6) * 100) + '% · Distance ' + Math.round((D.getSystemSettings ? D.getSystemSettings().rankingWeights.distance : 0.4) * 100) + '%</strong></span></li>' +
      '<li><i class="bi bi-stars"></i><span>AI report explanation provider: <strong>' + esc({ "local-ocr-llm": "Local OCR + local LLM", "external-ocr-api": "External OCR API + external LLM", "hybrid-local-ocr": "hybrid · OCR local, LLM external" }[(D.getSystemSettings ? D.getSystemSettings().aiProvider : "local-ocr-llm")] || "Local OCR + local LLM") + '</strong></span></li>' +
      "</ul>" +
      '<div class="ui-alert ui-alert-info" style="margin-top:14px"><i class="bi bi-info-circle"></i><div>These system-level values are stored in a central settings table and have no admin screen in this phase. Hospital-level quotas are edited from <a href="admin-doctors.html">Doctors & schedules</a>.</div></div>' +
      "</div></div></div>";

    document.getElementById("settingsSaveBtn").addEventListener("click", () => {
      const tClose = Number(document.getElementById("setTclose").value);
      const tCancel = Number(document.getElementById("setTcancel").value);
      const grace = Number(document.getElementById("setGrace").value);
      const alertEl = document.getElementById("settingsAlert");
      alertEl.innerHTML = "";
      ["setTclose", "setTcancel", "setGrace"].forEach((id) => document.getElementById(id).classList.remove("is-invalid"));
      let hasError = false;
      if (!Number.isFinite(tClose) || tClose < 0 || tClose > 72) { document.getElementById("setTclose").classList.add("is-invalid"); document.getElementById("setTcloseError").textContent = "Enter a value between 0 and 72 hours."; hasError = true; }
      if (!Number.isFinite(tCancel) || tCancel < 0 || tCancel > 72) { document.getElementById("setTcancel").classList.add("is-invalid"); document.getElementById("setTcancelError").textContent = "Enter a value between 0 and 72 hours."; hasError = true; }
      if (!Number.isFinite(grace) || grace < 1 || grace > 240) { document.getElementById("setGrace").classList.add("is-invalid"); document.getElementById("setGraceError").textContent = "Enter a value between 1 and 240 minutes."; hasError = true; }
      if (hasError) { alertEl.innerHTML = alertBox("danger", "Please fix the highlighted settings."); return; }
      saveSettings(hospital.id, { tCloseHours: Math.round(tClose), tCancelHours: Math.round(tCancel), graceMinutes: Math.round(grace) });
      alertEl.innerHTML = alertBox("success", "<strong>Settings saved.</strong> New bookings and cancellations will use these values immediately.");
      toast("Hospital settings updated.", "success", "Saved");
    });
  }

  /* ------------------------------------------------------------------
     No-Show overview [T]
  ------------------------------------------------------------------ */
  function initNoShow() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "noshow", "No-Show Overview", "No-Show statistics and suspended patients at your hospital");
    const bookings = loadBookings().filter((b) => b.hospitalId === hospital.id && b.status === "NO_SHOW");
    const resets = readJSON(KEYS.resets, {});
    const byPatient = new Map();
    bookings.forEach((b) => {
      if (!b.patientId) return;
      if (!byPatient.has(b.patientId)) byPatient.set(b.patientId, []);
      byPatient.get(b.patientId).push(b);
    });
    const rows = Array.from(byPatient.entries()).map(([pid, list]) => {
      const u = AUTH.findUserById(pid);
      const activeCount = P ? P.getNoShowCount(pid) : 0;
      const threshold = P ? P.NO_SHOW_THRESHOLD : 2;
      return { pid: pid, name: u ? u.name : list[0].patientName, mobile: u ? u.mobile : list[0].patientMobile, countHere: list.length, activeCount: activeCount, threshold: threshold, suspended: activeCount > threshold, last: list.map((b) => D.slotDateTime(b.dateKey, b.minutes)).sort((a, b) => b - a)[0], resetAt: resets && resets[pid] ? Number(resets[pid]) : 0 };
    }).sort((a, b) => Number(b.suspended) - Number(a.suspended) || b.countHere - a.countHere);
    const suspendedCount = rows.filter((r) => r.suspended).length;
    const resetCount = rows.filter((r) => r.resetAt > 0).length;
    let html =
      '<div class="app-page-head"><div><h2>No-Show Overview</h2><p>' + esc(hospital.name) + " · Read-only statistics. Reactivation is done by reception after in-person verification.</p></div></div>" +
      '<div class="app-grid app-grid-4" style="margin-bottom:18px">' +
      statCard("bi-person-x", "No-Show records here", bookings.length, "All No-Show history at this hospital", "is-warning") +
      statCard("bi-people", "Patients with No-Show history", rows.length, "Linked patient accounts", "") +
      statCard("bi-pause-circle", "Currently suspended", suspendedCount, "Active counter above limit " + (P ? P.NO_SHOW_THRESHOLD : 2), suspendedCount ? "is-danger" : "is-success") +
      statCard("bi-arrow-counterclockwise", "Reactivated patients", resetCount, "Counter reset; history retained", "is-success") +
      "</div>";
    if (!rows.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-person-check"></i></div><h4>No No-Show records for patient accounts at this hospital</h4></div></div>';
    else {
      html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table"><thead><tr><th>Patient</th><th>Records here</th><th>Active counter (all hospitals)</th><th>Status</th><th>Last No-Show</th><th>Reactivation</th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td><span class="ui-cell-strong">' + esc(r.name) + '</span><span class="ui-cell-sub">' + esc(r.mobile || "") + "</span></td><td>" + r.countHere + "</td><td><strong>" + r.activeCount + "</strong> / limit " + r.threshold + "</td><td>" + statusBadge(r.suspended ? "suspended" : "active") + "</td><td>" + formatDate(r.last.toISOString()) + "</td><td>" + (r.resetAt ? "Reactivated " + formatDateTime(r.resetAt) : "—") + "</td></tr>").join("") + "</tbody></table></div></div>";
    }
    root.innerHTML = html;
  }

  /* ------------------------------------------------------------------
     Audit Log [S]
  ------------------------------------------------------------------ */
  function initAudit() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "audit", "Audit Log", "Who accessed or modified patient records and request attachments");
    let fCat = "all", fRole = "all", fQuery = "", fDate = "";

    function render() {
      const all = AU ? (AU.listForHospital ? AU.listForHospital(hospital.id) : AU.list().filter((e) => e.hospitalId === hospital.id)) : [];
      const filtered = all.filter((e) => {
        const cat = AU.categoryOf(e.action);
        if (fCat !== "all" && cat !== fCat) return false;
        if (fRole !== "all" && e.role !== fRole) return false;
        if (fDate && String(e.at || "").slice(0, 10) !== fDate) return false;
        if (fQuery) {
          const hay = [e.userName || "", e.target || "", e.details || "", e.action || ""].join(" ").toLowerCase();
          if (!hay.includes(fQuery.toLowerCase())) return false;
        }
        return true;
      });
      let html =
        '<div class="app-page-head"><div><h2>Audit Log</h2><p>Access and modification events for ' + esc(hospital.name) + ' only — patient-global events are not shown to hospital admins.</p></div></div>' +
        '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-shield-lock"></i><div>The audit log records who accessed or changed a patient record or a request attachment, when and what happened at your hospital — without exposing medical content or attachment det.</div></div>' +
        '<div class="ui-card" style="margin-bottom:18px"><div class="ui-card-body"><div class="booking-search-form">' +
        '<div class="ui-field" style="flex:1;min-width:220px"><label class="ui-label" for="audQuery">Search user, target, action or details</label><input class="ui-input" id="audQuery" type="search" value="' + esc(fQuery) + '" placeholder="e.g. Sara, REQ-20007, VIEW..."></div>' +
        '<div class="ui-field"><label class="ui-label" for="audCat">Category</label><select class="ui-select" id="audCat"><option value="all">All categories</option><option value="record">Patient record / visits</option><option value="attachment">Request attachments</option><option value="request">Requests</option><option value="other">Other</option></select></div>' +
        '<div class="ui-field"><label class="ui-label" for="audRole">Role</label><select class="ui-select" id="audRole"><option value="all">All roles</option><option value="reception">Reception</option><option value="nurse">Nurse</option><option value="admin">Admin</option><option value="system">System</option></select></div>' +
        '<div class="ui-field"><label class="ui-label" for="audDate">Date</label><input class="ui-input" id="audDate" type="date" value="' + esc(fDate) + '"></div>' +
        "</div></div></div>" +
        '<p class="ui-muted" style="font-size:13px;margin-bottom:12px">View ' + filtered.length + " of " + all.length + " event(s)</p>";
      if (!filtered.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-journal-text"></i></div><h4>No audit events match these filters</h4><p>Adjust the category, role, date or search text.</p></div></div>';
      else {
        html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table" style="min-width:860px"><thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>' +
          filtered.map((e) => '<tr><td>' + formatDateTime(e.at) + '</td><td><span class="ui-cell-strong">' + esc(e.userName || "System") + (e.hospitalId ? '<span class="ui-cell-sub">' + esc(hospitalNameOf(e.hospitalId)) + "</span>" : "") + "</span></td><td>" + statusBadge(e.role || "system") + '</td><td><span class="ui-badge ui-badge-neutral ui-badge-sm">' + esc(e.action || "") + "</span></td><td>" + esc(e.target || "—") + "</td><td>" + esc(e.details || "") + "</td></tr>").join("") + "</tbody></table></div></div>";
      }
      root.innerHTML = html;
      const bind = (id, evt, cb) => { const el = document.getElementById(id); if (el) el.addEventListener(evt, () => { cb(el.value); render(); }); };
      bind("audCat", "change", (v) => { fCat = v; });
      bind("audRole", "change", (v) => { fRole = v; });
      bind("audDate", "change", (v) => { fDate = v; });
      const q = document.getElementById("audQuery");
      q.addEventListener("change", () => { fQuery = q.value; render(); });
      q.addEventListener("keydown", (e) => { if (e.key === "Enter") { fQuery = q.value; render(); } });
      const catSel = document.getElementById("audCat"); if (catSel) catSel.value = fCat;
      const roleSel = document.getElementById("audRole"); if (roleSel) roleSel.value = fRole;
    }
    function hospitalNameOf(id) { const h = D.getHospital(id); return h ? h.name : id; }
    render();
  }

  /* ------------------------------------------------------------------
     Request log [T]
  ------------------------------------------------------------------ */
  function initRequestsLog() {
    const root = document.getElementById("adminRoot");
    if (!root) return;
    const session = AUTH.requireRole("admin");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderAdminShell(session, "requests", "Request Log", "Outgoing and incoming resource requests for your hospital (history only)");
    if (REC && REC.expireStaleRequests) REC.expireStaleRequests();
    const reqs = REC ? REC.loadRequests() : [];
    const inv = reqs.filter((r) => r.requesterHospitalId === hospital.id || r.copies.some((c) => c.hospitalId === hospital.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const outgoing = inv.filter((r) => r.requesterHospitalId === hospital.id).length;
    const incoming = inv.length - outgoing;
    let html =
      '<div class="app-page-head"><div><h2>Resource request log</h2><p>' + esc(hospital.name) + " · " + inv.length + " recorded requests</p></div></div>" +
      '<div class="app-grid app-grid-3" style="margin-bottom:18px">' +
      statCard("bi-arrow-up-right", "Outgoing requests", outgoing, "Requested by this hospital", "") +
      statCard("bi-arrow-down-left", "Incoming requests", incoming, "Received from other hospitals", "") +
      statCard("bi-clock-history", "Retained history", inv.length, "Log entries kept after requests end", "is-success") +
      "</div>" +
      '<p class="ui-help" style="margin-bottom:12px"><i class="bi bi-shield-lock"></i> Request history is retained after the request ends without attachments. Attachments are never shown here.</p>';
    if (!inv.length) html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-arrow-left-right"></i></div><h4>No resource requests recorded yet</h4></div></div>';
    else {
      html += '<div class="ui-table-wrap"><div class="ui-table-scroll"><table class="ui-table" style="min-width:900px"><thead><tr><th>Request</th><th>Direction</th><th>Resource</th><th>Qty</th><th>Urgency</th><th>Status</th><th>Created</th><th>Ended</th><th style="text-align:right">History</th></tr></thead><tbody>' +
        inv.map((r) => {
          const dir = r.requesterHospitalId === hospital.id ? "Outgoing" : "Incoming";
          const myCopy = r.copies.find((c) => c.hospitalId === hospital.id);
          const ended = r.endedAt || r.cancelledAt || r.confirmedAt;
          return "<tr><td><span class=\"ui-cell-strong\">" + esc(r.requestNo) + (dir === "Incoming" ? '<span class="ui-cell-sub">Copy: ' + esc(myCopy ? (STATUS_LABELS[myCopy.status] || myCopy.status) : "—") + "</span>" : "") + "</td><td>" + dir + "</td><td>" + esc(({ bed: "Bed", blood: "Blood", platelets: "Platelets" }[r.resourceType] || r.resourceType) + " · " + ({ standard: "Normal", icu: "ICU", emergency: "EMERGENCY" }[r.category] || r.category)) + "</td><td>" + r.quantity + "</td><td>" + (r.urgency === "emergency" ? '<span class="ui-badge ui-badge-emergency ui-badge-sm">EMERGENCY</span>' : '<span class="ui-badge ui-badge-neutral ui-badge-sm">Normal</span>') + "</td><td>" + statusBadge(r.status) + "</td><td>" + formatDateTime(r.createdAt) + "</td><td>" + (ended ? formatDateTime(ended) : "—") + '</td><td style="text-align:right"><button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-req-history="' + esc(r.id) + '"><i class="bi bi-clock-history"></i> History</button></td></tr>';
        }).join("") + "</tbody></table></div></div>";
    }
    root.innerHTML = html;
    root.querySelectorAll("[data-req-history]").forEach((btn) => btn.addEventListener("click", () => {
      const r = inv.find((x) => x.id === btn.getAttribute("data-req-history"));
      if (!r) return;
      openModal({
        title: "Request history — " + esc(r.requestNo), large: true,
        body: '<div class="ui-timeline">' + (r.history || []).slice().reverse().map((h, i) => '<div class="ui-timeline-item"><span class="ui-timeline-dot' + (i === 0 ? "" : " is-muted") + '"></span><p class="ui-timeline-title">' + esc(h.text) + '</p><span class="ui-timeline-time">' + formatDateTime(h.at) + "</span></div>").join("") + '</div><p class="ui-help" style="margin-top:12px">Retained operations only — attachments are not included in the log.</p>',
      });
    }));
  }

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.getAttribute("data-page");
    if (REC && REC.ensureReceptionSeed) REC.ensureReceptionSeed();
    if (REC && REC.expireStaleRequests) REC.expireStaleRequests();
    if (page === "admin-dashboard") initDashboard();
    else if (page === "admin-appointments") initAppointments();
    else if (page === "admin-departments") initDepartments();
    else if (page === "admin-doctors") initDoctors();
    else if (page === "admin-resources") initResources();
    else if (page === "admin-staff") initStaff();
    else if (page === "admin-settings") initSettings();
    else if (page === "admin-noshow") initNoShow();
    else if (page === "admin-audit") initAudit();
    else if (page === "admin-requests") initRequestsLog();
  });
})();
