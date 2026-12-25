/**
 * Clinic Network — Patient portal, bookings & EHR (Phase 3)
 * Client-side prototype data lives in localStorage. In production these
 * operations are performed by authenticated backend endpoints.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const AUTH = window.ClinicAuth;
  if (!D || !AUTH) return;

  const esc = D.escapeHtml;
  const BOOKINGS_KEY = "clinic_bookings_v1";
  const EXPLANATIONS_KEY = "clinic_explanations_v1";
  const NO_SHOW_THRESHOLD = 2; // demo system setting: suspended when count > threshold

  const IMG = {
    lab: "assets/img/health/laboratory-3.webp",
    cardio: "assets/img/health/cardiology-2.webp",
    neuro: "assets/img/health/neurology-3.webp",
    ortho: "assets/img/health/orthopedics-1.webp",
    derm: "assets/img/health/dermatology-1.webp",
  };

  /* ------------------------------------------------------------------
     Small helpers
  ------------------------------------------------------------------ */
  function toDateKey(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function daysAgo(days, hours, minutes) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hours || 0, minutes || 0, 0, 0);
    return d;
  }

  function getInitials(name) {
    return String(name || "")
      .replace(/^Dr\.?\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
  }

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
      /* ignore */
    }
  }

  const STATUS_LABELS = { BOOKED: "Reserved", CONFIRMED: "Confirmed", NO_SHOW: "No-Show", CANCELLED: "Cancelled" };
  function statusBadge(status) {
    const map = {
      BOOKED: "info",
      CONFIRMED: "success",
      NO_SHOW: "warning",
      CANCELLED: "neutral",
    };
    const cls = map[status] || "neutral";
    return '<span class="ui-badge ui-badge-' + cls + '"><span class="ui-dot"></span>' + esc(STATUS_LABELS[status] || status) + "</span>";
  }

  function alertBox(type, message) {
    const icons = {
      info: "bi-info-circle",
      success: "bi-check-circle",
      warning: "bi-exclamation-triangle",
      danger: "bi-x-circle",
      emergency: "bi-exclamation-octagon",
    };
    const kind = icons[type] ? type : "info";
    return (
      '<div class="ui-alert ui-alert-' +
      kind +
      '" role="alert"><i class="bi ' +
      icons[kind] +
      '"></i><div>' +
      message +
      "</div></div>"
    );
  }

  /* ------------------------------------------------------------------
     Seed bookings (demo patients)
  ------------------------------------------------------------------ */
  function ensureSeedData() {
    let raw = null;
    try {
      raw = localStorage.getItem(BOOKINGS_KEY);
    } catch (err) {
      raw = null;
    }

    const list = [];
    const mk = (data) =>
      Object.assign(
        {
          id: "seed-" + Math.random().toString(36).slice(2, 8),
          bookingNo: "BK-10000",
          patientId: "",
          patientName: "",
          doctorId: "",
          hospitalId: "",
          dateKey: "",
          minutes: 0,
          timeLabel: "",
          dayLabel: "",
          status: "BOOKED",
          channel: "online",
          createdAt: new Date().toISOString(),
        },
        data
      );

    // Upcoming booking for Sara, picked from the real availability of a doctor.
    const doc = D.getDoctor("d-tarek-fouad");
    const avail = D.getDoctorAvailability(doc, 7);
    if (avail.length) {
      const day = avail[0];
      const slot = day.slots[day.slots.length - 1];
      list.push(
        mk({
          id: "seed-bk-upcoming",
          bookingNo: "BK-10001",
          patientId: "u-patient-sara",
          patientName: "Sara Ahmed",
          doctorId: doc.id,
          hospitalId: doc.hospitalId,
          dateKey: day.dateKey,
          minutes: slot.minutes,
          timeLabel: slot.label,
          dayLabel: (day.isToday ? "Day" : day.weekday + " " + day.dayNumber + " " + day.month),
          status: "BOOKED",
          channel: "online",
          createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        })
      );
    }

    // Past bookings for Sara
    const pastSara = [
      { id: "seed-bk-visit-1", bookingNo: "BK-10002", doctorId: "d-karim-adel", hospitalId: "nile-care", date: daysAgo(12, 10, 0), minutes: 600, status: "CONFIRMED" },
      { id: "seed-bk-cancelled", bookingNo: "BK-10003", doctorId: "d-mariam-hassan", hospitalId: "al-shifa", date: daysAgo(21, 11, 0), minutes: 660, status: "CANCELLED", releasedToOffline: false },
      { id: "seed-bk-noshow", bookingNo: "BK-10004", doctorId: "d-yasmin-nabil", hospitalId: "al-shifa", date: daysAgo(30, 12, 0), minutes: 720, status: "NO_SHOW" },
    ];
    pastSara.forEach((item, idx) => {
      const docInfo = D.getDoctor(item.doctorId);
      list.push(
        mk({
          id: item.id,
          bookingNo: item.bookingNo,
          patientId: "u-patient-sara",
          patientName: "Sara Ahmed",
          doctorId: item.doctorId,
          hospitalId: item.hospitalId,
          dateKey: toDateKey(item.date),
          minutes: item.minutes,
          timeLabel: D.formatMinutes(item.minutes),
          dayLabel: D.formatDateLong(item.date),
          status: item.status,
          channel: "online",
          releasedToOffline: item.releasedToOffline,
          createdAt: new Date(item.date.getTime() - 86400000 * (idx + 1)).toISOString(),
          ...(docInfo ? {} : {}),
        })
      );
    });

    // Mariam: three past NO_SHOW records -> online booking suspended (threshold 2)
    const pastMariam = [
      { days: 6, doctorId: "d-karim-adel", hospitalId: "nile-care", minutes: 620, no: "BK-10011" },
      { days: 19, doctorId: "d-tarek-fouad", hospitalId: "al-shifa", minutes: 600, no: "BK-10012" },
      { days: 41, doctorId: "d-laila-omar", hospitalId: "city-general", minutes: 660, no: "BK-10013" },
    ];
    pastMariam.forEach((item) => {
      const dt = daysAgo(item.days, 10, 0);
      list.push(
        mk({
          id: "seed-mariam-" + item.days,
          bookingNo: item.no,
          patientId: "u-patient-mariam",
          patientName: "Mariam Adel",
          doctorId: item.doctorId,
          hospitalId: item.hospitalId,
          dateKey: toDateKey(dt),
          minutes: item.minutes,
          timeLabel: D.formatMinutes(item.minutes),
          dayLabel: D.formatDateLong(dt),
          status: "NO_SHOW",
          channel: "online",
          createdAt: new Date(dt.getTime() - 86400000).toISOString(),
        })
      );
    });

    // Merge seed records that are not present yet (other modules may have seeded the same storage key first).
    let existing = [];
    if (raw !== null) {
      try { existing = JSON.parse(raw) || []; } catch (err) { existing = []; }
      if (!Array.isArray(existing)) existing = [];
    }
    const existingIds = new Set(existing.map((b) => b.id));
    list.forEach((b) => { if (!existingIds.has(b.id)) { existing.push(b); existingIds.add(b.id); } });
    writeJSON(BOOKINGS_KEY, existing);
  }

  /* ------------------------------------------------------------------
     Bookings logic
  ------------------------------------------------------------------ */
  function getBookings(patientId) {
    ensureSeedData();
    const list = readJSON(BOOKINGS_KEY, []);
    return (Array.isArray(list) ? list : [])
      .filter((b) => b.patientId === patientId)
      .sort((a, b) => D.slotDateTime(a.dateKey, a.minutes) - D.slotDateTime(b.dateKey, b.minutes));
  }

  function getBookingById(id) {
    ensureSeedData();
    const list = readJSON(BOOKINGS_KEY, []);
    return (Array.isArray(list) ? list : []).find((b) => b.id === id) || null;
  }

  function isUpcomingBooking(b) {
    const appt = D.slotDateTime(b.dateKey, b.minutes);
    const future = appt.getTime() >= Date.now();
    return future && (b.status === "BOOKED" || b.status === "CONFIRMED");
  }

  function getNoShowResetAt(patientId) {
    const resets = readJSON("clinic_noshow_resets_v1", {});
    return resets && resets[patientId] ? Number(resets[patientId]) : 0;
  }

  function getNoShowCount(patientId) {
    const resetAt = getNoShowResetAt(patientId);
    return getBookings(patientId).filter((b) => {
      if (b.status !== "NO_SHOW") return false;
      const appt = D.slotDateTime(b.dateKey, b.minutes).getTime();
      return appt > resetAt;
    }).length;
  }

  function isOnlineBookingSuspended(patientId) {
    return getNoShowCount(patientId) > NO_SHOW_THRESHOLD;
  }

  function getCancelInfo(booking) {
    const appt = D.slotDateTime(booking.dateKey, booking.minutes);
    const hospital = D.getHospital(booking.hospitalId);
    const settings = hospital && hospital.settings ? hospital.settings : { tCloseHours: 0, tCancelHours: 0 };
    const hours = (appt.getTime() - Date.now()) / 3600000;
    if (booking.status !== "BOOKED") {
      return {
        allowed: false,
        reason:
          booking.status === "CANCELLED"
            ? "This booking is already cancelled."
            : "Only bookings waiting for arrival can be cancelled online.",
        cancelHours: settings.tCancelHours,
      };
    }
    if (hours < settings.tCancelHours) {
      return {
        allowed: false,
        reason:
          "The cancellation deadline has passed. Online cancellation closes " +
          settings.tCancelHours +
          " hour" +
          (settings.tCancelHours === 1 ? "" : "s") +
          " before the appointment.",
        cancelHours: settings.tCancelHours,
      };
    }
    return {
      allowed: true,
      cancelHours: settings.tCancelHours,
      willConvertOffline: hours < settings.tCloseHours,
      tCloseHours: settings.tCloseHours,
    };
  }

  function createBooking(payload) {
    ensureSeedData();
    const doc = D.getDoctor(payload.doctorId);
    if (!doc || doc.active === false) return { ok: false, error: "not_found" };
    const hospital = D.getHospital(doc.hospitalId);
    const count = getNoShowCount(payload.patientId);
    if (count > NO_SHOW_THRESHOLD) {
      return { ok: false, error: "suspended", count: count, threshold: NO_SHOW_THRESHOLD };
    }

    const list = readJSON(BOOKINGS_KEY, []);
    const appointments = Array.isArray(list) ? list : [];
    const sameSlot = appointments.filter(
      (b) => b.doctorId === doc.id && b.dateKey === payload.dateKey && b.minutes === payload.minutes
    );
    const blocked = sameSlot.some(
      (b) =>
        b.status === "BOOKED" ||
        b.status === "CONFIRMED" ||
        b.status === "NO_SHOW" ||
        (b.status === "CANCELLED" && b.releasedToOffline === true)
    );
    if (blocked) return { ok: false, error: "conflict" };

    const avail = D.getDoctorAvailability(doc, 7);
    const day = avail.find((d) => d.dateKey === payload.dateKey);
    const slot = day && day.slots.find((s) => s.minutes === payload.minutes);
    if (!slot) return { ok: false, error: "unavailable" };

    let counter = 20001 + appointments.length;
    while (appointments.some((b) => b.bookingNo === "BK-" + counter)) counter++;

    const booking = {
      id: "bk-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      bookingNo: "BK-" + counter,
      patientId: payload.patientId,
      patientName: payload.patientName || "",
      doctorId: doc.id,
      hospitalId: doc.hospitalId,
      dateKey: payload.dateKey,
      minutes: payload.minutes,
      timeLabel: D.formatMinutes(payload.minutes),
      dayLabel: D.formatDateLong(D.slotDateTime(payload.dateKey, payload.minutes)),
      status: "BOOKED",
      channel: "online",
      createdAt: new Date().toISOString(),
    };
    appointments.push(booking);
    writeJSON(BOOKINGS_KEY, appointments);
    return { ok: true, booking: booking, hospital: hospital };
  }

  function cancelBooking(bookingId, patientId) {
    ensureSeedData();
    const list = readJSON(BOOKINGS_KEY, []);
    const appointments = Array.isArray(list) ? list : [];
    const booking = appointments.find((b) => b.id === bookingId && b.patientId === patientId);
    if (!booking) return { ok: false, error: "not_found" };
    const info = getCancelInfo(booking);
    if (!info.allowed) return { ok: false, error: "too_late", message: info.reason };

    booking.status = "CANCELLED";
    booking.cancelledAt = new Date().toISOString();
    booking.releasedToOffline = !!info.willConvertOffline;
    writeJSON(BOOKINGS_KEY, appointments);
    return { ok: true, booking: booking, releasedToOffline: !!info.willConvertOffline };
  }

  /* ------------------------------------------------------------------
     EHR seed visits (for demo patient Sara) + saved AI explanations
  ------------------------------------------------------------------ */
  function buildSeedVisits() {
    const v1 = daysAgo(12, 10, 30);
    const v2 = daysAgo(35, 11, 0);
    const v3 = daysAgo(60, 12, 0);
    return [
      {
        id: "visit-1001",
        patientId: "u-patient-sara",
        hospitalId: "nile-care",
        doctorId: "d-karim-adel",
        visitDate: v1.toISOString(),
        status: "CONFIRMED",
        summary:
          "Follow-up visit for elevated blood pressure. Blood pressure was mildly elevated at the clinic; medication was continued and a complete blood count was ordered.",
        prescriptions: [
          { name: "Amlodipine 5 mg", dose: "1 tablet", instructions: "Once daily in the morning for 30 days" },
          { name: "Low-salt diet advice", dose: "—", instructions: "Reduce salt and follow up in 4 weeks" },
        ],
        labs: [
          {
            name: "Complete blood count (CBC)",
            date: v1.toISOString(),
            summary: "White blood cells slightly above the reference range; other values within range.",
            image: IMG.lab,
          },
        ],
        radiology: [
          {
            name: "Chest X-ray",
            date: v1.toISOString(),
            summary: "No active pulmonary infiltrates. Normal heart size.",
            image: IMG.cardio,
          },
        ],
        attachments: [{ title: "Clinic visit summary", image: IMG.lab }],
      },
      {
        id: "visit-1002",
        patientId: "u-patient-sara",
        hospitalId: "al-shifa",
        doctorId: "d-tarek-fouad",
        visitDate: v2.toISOString(),
        status: "CONFIRMED",
        summary:
          "Knee pain after physical activity. Examination showed mild swelling; an X-ray was requested and physiotherapy exercises were explained.",
        prescriptions: [{ name: "Topical diclofenac gel", dose: "Thin layer", instructions: "Twice daily for 10 days" }],
        labs: [],
        radiology: [
          {
            name: "Right knee X-ray",
            date: v2.toISOString(),
            summary: "No fracture or dislocation. Mild joint space narrowing.",
            image: IMG.ortho,
          },
        ],
        attachments: [{ title: "Physiotherapy exercise sheet", image: IMG.ortho }],
      },
      {
        id: "visit-1003",
        patientId: "u-patient-sara",
        hospitalId: "city-general",
        doctorId: "d-laila-omar",
        visitDate: v3.toISOString(),
        status: "CONFIRMED",
        summary:
          "Recurrent dry skin patches on both hands. Eczema was explained and a short course of topical treatment was prescribed.",
        prescriptions: [{ name: "Hydrocortisone 1% cream", dose: "Thin layer", instructions: "Twice daily for 7 days" }],
        labs: [],
        radiology: [],
        attachments: [{ title: "Skin care instructions", image: IMG.derm }],
      },
    ];
  }

  function getVisits(patientId) {
    const user = AUTH && AUTH.findUserById ? AUTH.findUserById(patientId) : null;
    const stored = readJSON("clinic_visits_v1", []);
    const extra = (Array.isArray(stored) ? stored : []).filter((v) => {
      if (v.patientId && v.patientId === patientId) return true;
      if (!user) return false;
      if (v.patientMobile && user.mobile && v.patientMobile === user.mobile) return true;
      if (v.patientNationalId && user.nationalId && v.patientNationalId === user.nationalId) return true;
      return false;
    });
    const seed = buildSeedVisits().filter((v) => v.patientId === patientId);
    const byId = new Map();
    seed.forEach((v) => byId.set(v.id, v));
    extra.forEach((v) => byId.set(v.id, v)); // stored copy overrides seed (updated by nurse uploads)
    return Array.from(byId.values()).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  }

  function getSavedExplanations(patientId) {
    const list = readJSON(EXPLANATIONS_KEY, []);
    return (Array.isArray(list) ? list : [])
      .filter((x) => x.patientId === patientId)
      .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  }

  function saveExplanation(patientId, explanation) {
    const list = readJSON(EXPLANATIONS_KEY, []);
    const arr = Array.isArray(list) ? list : [];
    const entry = Object.assign(
      {
        id: "exp-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        patientId: patientId,
        savedAt: new Date().toISOString(),
      },
      explanation
    );
    arr.push(entry);
    writeJSON(EXPLANATIONS_KEY, arr);
    try {
      if (window.ClinicAudit && window.ClinicAudit.log) {
        const patientUser = AUTH && AUTH.findUserById ? AUTH.findUserById(patientId) : null;
        window.ClinicAudit.log(
          "SAVE_PATIENT_EXPLANATION",
          "Patient: " + (patientUser ? patientUser.name : patientId),
          "Saved an AI report explanation to the medical record.",
          patientUser ? { userId: patientUser.id, userName: patientUser.name, role: "patient", hospitalId: null } : undefined
        );
      }
    } catch (err) { /* audit must never block saving */ }
    return entry;
  }

  /* ------------------------------------------------------------------
     Patient portal shell (sidebar + topbar)
  ------------------------------------------------------------------ */
  function navItem(href, icon, label, active, badge) {
    return (
      '<a class="app-nav-link' +
      (active ? " active" : "") +
      '" href="' +
      esc(href) +
      '"' +
      (active ? ' aria-current="page"' : "") +
      '><i class="bi ' +
      icon +
      '" aria-hidden="true"></i><span>' +
      esc(label) +
      "</span>" +
      (badge ? '<span class="ui-badge ui-badge-sm ui-badge-' + badge.variant + '">' + esc(badge.text) + "</span>" : "") +
      "</a>"
    );
  }

  function renderPatientShell(session, active, title, subtitle) {
    const shell = document.getElementById("appShell");
    if (!shell) return;
    const user = AUTH.getCurrentUser() || { name: session.name };
    const bookings = getBookings(session.userId);
    const upcomingCount = bookings.filter(isUpcomingBooking).length;
    const explanationsCount = getSavedExplanations(session.userId).length;
    const PN = window.ClinicPatientNotifications;
    const unreadNotifications = PN ? PN.unreadCount(session.userId) : 0;
    const notificationBadge = unreadNotifications ? { text: unreadNotifications > 9 ? "9+" : String(unreadNotifications), variant: "danger" } : null;

    const sidebar = document.getElementById("patientSidebar");
    if (sidebar) {
      sidebar.innerHTML =
        '<a href="index.html" class="app-brand"><span class="brand-mark"><i class="bi bi-hospital" aria-hidden="true"></i></span><span class="brand-text">Clinic<small>Patient Portal</small></span></a>' +
        '<nav class="app-nav" aria-label="Patient portal navigation">' +
        '<div class="app-nav-section">Care</div>' +
        navItem("patient-dashboard.html", "bi-grid-1x2", "Overview", active === "dashboard") +
        navItem("search.html", "bi-search", "Find Care", active === "find") +
        navItem("patient-bookings.html", "bi-calendar2-check", "My Bookings", active === "bookings", upcomingCount ? { text: String(upcomingCount), variant: "info" } : null) +
        navItem("assistant.html", "bi-stars", "AI Assistant", active === "assistant") +
        navItem("patient-notifications.html", "bi-bell", "Notifications", active === "notifications", notificationBadge) +
        '<div class="app-nav-section">Health</div>' +
        navItem("patient-record.html", "bi-file-medical", "Medical Record", active === "record", explanationsCount ? { text: String(explanationsCount), variant: "neutral" } : null) +
        navItem("patient-profile.html", "bi-person", "Profile & Security", active === "profile") +
        "</nav>" +
        '<div class="app-sidebar-footer">Signed in as <strong id="patientSidebarName">' +
        esc(user.name) +
        "</strong></div>";
    }

    const topbar = document.getElementById("patientTopbar");
    if (topbar) {
      topbar.innerHTML =
        '<button class="app-menu-btn" type="button" aria-label="Toggle navigation" aria-expanded="false" aria-controls="patientSidebar"><i class="bi bi-list" aria-hidden="true"></i></button>' +
        '<div class="app-topbar-title"><h1>' +
        esc(title) +
        "</h1><small>" +
        esc(subtitle) +
        "</small></div>" +
        '<div class="app-topbar-spacer"></div>' +
        '<span class="app-context"><i class="bi bi-person-heart" aria-hidden="true"></i><span>Patient Account</span></span>' +
        '<a class="icon-btn" href="patient-notifications.html" aria-label="Notifications' + (unreadNotifications ? " (" + unreadNotifications + " unread)" : "") + '"' + (active === "notifications" ? ' aria-current="page"' : "") + '><i class="bi bi-bell" aria-hidden="true"></i>' + (unreadNotifications ? '<span class="icon-count" aria-hidden="true">' + (unreadNotifications > 99 ? "99+" : unreadNotifications) + "</span>" : "") + "</a>" +
        '<div class="user-menu">' +
        '<button class="user-menu-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="user-avatar" id="patientUserAvatar" aria-hidden="true">' +
        esc(getInitials(user.name)) +
        "</span>" +
        '<span class="user-meta"><strong id="patientUserName">' +
        esc(user.name) +
        '</strong><small id="patientUserRole">Patient</small></span>' +
        '<i class="bi bi-chevron-down" aria-hidden="true"></i>' +
        "</button>" +
        '<div class="user-menu-list" role="menu">' +
        '<a href="patient-dashboard.html" role="menuitem"><i class="bi bi-grid-1x2" aria-hidden="true"></i> Overview</a>' +
        '<a href="patient-record.html" role="menuitem"><i class="bi bi-file-medical" aria-hidden="true"></i> Medical Record</a>' +
        '<a href="assistant.html" role="menuitem"><i class="bi bi-stars" aria-hidden="true"></i> AI Assistant</a>' +
        '<a href="patient-notifications.html" role="menuitem"><i class="bi bi-bell" aria-hidden="true"></i> Notifications' + (unreadNotifications ? " (" + unreadNotifications + ")" : "") + "</a>" +
        '<a href="index.html" role="menuitem"><i class="bi bi-house" aria-hidden="true"></i> Public site</a>' +
        '<div class="divider" role="separator"></div>' +
        '<button type="button" role="menuitem" data-logout><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Sign Out</button>' +
        "</div></div>";
    }

    // Shell interactions (menu button / sidebar / user menu / logout) are attached after dynamic render.
    const menuBtn = shell.querySelector(".app-menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        const open = shell.classList.toggle("sidebar-open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      shell.querySelectorAll("[data-sidebar-close]").forEach((el) => {
        el.addEventListener("click", () => {
          shell.classList.remove("sidebar-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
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
    document.addEventListener("click", () => {
      shell.querySelectorAll(".user-menu.open").forEach((m) => m.classList.remove("open"));
    });
    shell.querySelectorAll("[data-logout]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        AUTH.logout();
        window.location.href = "index.html";
      });
    });
  }

  function updateShellUserName(name) {
    const el = document.getElementById("patientUserName");
    if (el) el.textContent = name;
    const av = document.getElementById("patientUserAvatar");
    if (av) av.textContent = getInitials(name);
    const sb = document.getElementById("patientSidebarName");
    if (sb) sb.textContent = name;
  }

  /* ------------------------------------------------------------------
     Dashboard
  ------------------------------------------------------------------ */
  function initDashboard() {
    const root = document.getElementById("dashboardRoot");
    if (!root) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "dashboard", "Overview", "Your care at a glance");

    const user = AUTH.getCurrentUser() || { name: session.name };
    const bookings = getBookings(session.userId);
    const upcoming = bookings.filter(isUpcomingBooking);
    const visits = getVisits(session.userId);
    if (visits.length && window.ClinicAudit) {
      window.ClinicAudit.log(
        "VIEW_VISIT_SUMMARY",
        "Visit: " + visits[0].id + " · Patient: " + session.name,
        "Viewed the most recent visit summary on the patient dashboard.",
        { userId: session.userId, userName: session.name, role: "patient", hospitalId: null }
      );
    }
    const noShowCount = getNoShowCount(session.userId);
    const suspended = noShowCount > NO_SHOW_THRESHOLD;
    const firstName = String(user.name || "").trim().split(/\s+/)[0] || "there";

    let html = "";
    if (suspended) {
      html +=
        '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px" role="alert"><i class="bi bi-exclamation-triangle"></i><div><strong>Online booking is paused.</strong> Your account has ' +
        noShowCount +
        " no-show records (limit: " +
        NO_SHOW_THRESHOLD +
        "). Hospital reception can book an offline appointment for you and reactivate online booking after in-person verification.</div></div>";
    }

    html +=
      '<div class="app-page-head"><div><h2>Welcome back, ' +
      esc(firstName) +
      "</h2><p>Here is a summary of your bookings, visits and health record across the network.</p></div>" +
      '<div class="ds-row"><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html"><i class="bi bi-search"></i> Find Care</a>' +
      '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="assistant.html"><i class="bi bi-stars"></i> AI Assistant</a></div></div>';

    html +=
      '<div class="app-grid app-grid-4" style="margin-bottom:18px">' +
      '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon"><i class="bi bi-calendar2-check"></i></div><div><p class="ui-stat-label">Upcoming bookings</p><p class="ui-stat-value">' +
      upcoming.length +
      '</p><div class="ui-stat-note">Online appointments</div></div></div></div>' +
      '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-success"><i class="bi bi-file-medical"></i></div><div><p class="ui-stat-label">Hospital visits</p><p class="ui-stat-value">' +
      visits.length +
      '</p><div class="ui-stat-note">Across all hospitals</div></div></div></div>' +
      '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon' +
      (noShowCount > 0 ? " is-warning" : "") +
      '"><i class="bi bi-person-x"></i></div><div><p class="ui-stat-label">No-show records</p><p class="ui-stat-value">' +
      noShowCount +
      '</p><div class="ui-stat-note">Limit before pause: ' +
      NO_SHOW_THRESHOLD +
      "</div></div></div></div>" +
      '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon' +
      (suspended ? " is-danger" : " is-success") +
      '"><i class="bi bi-' +
      (suspended ? "pause-circle" : "check-circle") +
      '"></i></div><div><p class="ui-stat-label">Online Booking</p><p class="ui-stat-value" style="font-size:20px">' +
      (suspended ? "Paused" : "Active") +
      '</p><div class="ui-stat-note">' +
      (suspended ? "Visit reception to reactivate" : "You can book online slots") +
      "</div></div></div></div>" +
      "</div>";

    // Next appointment + recent visit
    html += '<div class="app-grid app-grid-2" style="margin-bottom:18px">';
    if (upcoming.length) {
      const b = upcoming[0];
      const doc = D.getDoctor(b.doctorId);
      const h = D.getHospital(b.hospitalId);
      const appt = D.slotDateTime(b.dateKey, b.minutes);
      html +=
        '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Next appointment</h3><p class="ui-card-subtitle">' +
        esc(b.bookingNo) +
        "</p></div>" +
        statusBadge(b.status) +
        '</div><div class="ui-card-body">' +
        '<div class="next-appointment">' +
        '<img src="' +
        esc(doc.image) +
        '" alt="" class="next-appointment-photo">' +
        '<div><h4>' +
        esc(doc.name) +
        '</h4><p class="ui-muted" style="margin:2px 0 8px;font-size:13px">' +
        esc(D.specialtyName(doc.specialtyId)) +
        " · " +
        esc(doc.clinic) +
        "</p>" +
        '<div class="appointment-when"><i class="bi bi-calendar-event"></i><span>' +
        esc(D.formatDateLong(appt)) +
        '</span><i class="bi bi-clock"></i><span>' +
        esc(D.formatMinutes(b.minutes)) +
        "</span></div>" +
        '<div class="result-location" style="margin-top:8px"><i class="bi bi-hospital"></i> ' +
        esc(h.name) +
        " · " +
        esc(D.areaName(h.areaId)) +
        "</div></div></div>" +
        '</div><div class="ui-card-footer"><a class="ui-btn ui-btn-secondary ui-btn-sm" href="patient-bookings.html">Manage booking</a></div></div>';
    } else {
      html +=
        '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Next appointment</h3></div></div>' +
        '<div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar-plus"></i></div><h4>No upcoming appointments</h4><p>Find a doctor and book an available online slot at any hospital in the network.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html">Find Care</a></div></div>';
    }

    if (visits.length) {
      const v = visits[0];
      const vh = D.getHospital(v.hospitalId);
      const vd = D.getDoctor(v.doctorId);
      html +=
        '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Most recent visit</h3><p class="ui-card-subtitle">' +
        esc(D.formatDateLong(new Date(v.visitDate))) +
        "</p></div>" +
        '<span class="ui-badge ui-badge-success"><span class="ui-dot"></span>CONFIRMED</span></div>' +
        '<div class="ui-card-body">' +
        '<div class="next-appointment"><img src="' +
        esc(vd.image) +
        '" alt="" class="next-appointment-photo"><div><h4>' +
        esc(vh.name) +
        '</h4><p class="ui-muted" style="margin:2px 0 8px;font-size:13px">' +
        esc(vd.name) +
        " · " +
        esc(D.specialtyName(vd.specialtyId)) +
        "</p><p class=\"detail-text\" style=\"margin:0;font-size:13.5px\">" +
        esc(v.summary) +
        "</p></div></div></div>" +
        '<div class="ui-card-footer"><a class="ui-btn ui-btn-secondary ui-btn-sm" href="patient-record.html">Open medical record</a></div></div>';
    } else {
      html +=
        '<div class="ui-card"><div class="ui-card-header"><div><h3 class="ui-card-title">Most recent visit</h3></div></div>' +
        '<div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-file-medical"></i></div><h4>No visits yet</h4><p>A visit is created automatically when hospital reception confirms your arrival for a booking.</p><a class="ui-btn ui-btn-secondary ui-btn-sm" href="patient-record.html">Open medical record</a></div></div>';
    }
    html += "</div>";

    // Quick links
    html +=
      '<div class="app-grid app-grid-3">' +
      quickCard("search.html", "bi-search", "Find Care", "Search hospitals and doctors by specialty, name or area, then book an online slot.") +
      quickCard("patient-bookings.html", "bi-calendar2-check", "My Bookings", upcoming.length ? upcoming.length + " upcoming appointment" + (upcoming.length === 1 ? "" : "s") + " administration." : "View past and upcoming appointments.") +
      quickCard("assistant.html", "bi-stars", "AI Assistant", "Ask for a doctor in everyday language, or upload a medical report for a plain explanation.") +
      "</div>";

    root.innerHTML = html;

    if (new URLSearchParams(window.location.search).get("welcome") === "1") {
      window.setTimeout(function () {
        if (window.UI && window.UI.toast) {
          window.UI.toast("Your patient account is ready.", "success", "Welcome to Clinic Network");
        }
      }, 350);
    }
  }

  function quickCard(href, icon, title, text) {
    return (
      '<a class="portal-card" href="' +
      href +
      '"><div class="portal-icon"><i class="bi ' +
      icon +
      '"></i></div><h3>' +
      esc(title) +
      "</h3><p>" +
      esc(text) +
      '</p><span class="portal-link">Open <i class="bi bi-arrow-right"></i></span></a>'
    );
  }

  /* ------------------------------------------------------------------
     My bookings
  ------------------------------------------------------------------ */
  function renderBookingCard(b) {
    const doc = D.getDoctor(b.doctorId);
    const h = D.getHospital(b.hospitalId);
    const appt = D.slotDateTime(b.dateKey, b.minutes);
    const cancelInfo = getCancelInfo(b);
    const upcoming = isUpcomingBooking(b);
    const dateBadge =
      '<div class="booking-date"><span class="booking-date-day">' +
      appt.getDate() +
      '</span><span class="booking-date-month">' +
      appt.toLocaleString("en-US", { month: "short" }) +
      "</span></div>";

    let actionHtml = '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="doctor.html?id=' + encodeURIComponent(doc.id) + '">View doctor</a>';
    if (upcoming) {
      if (cancelInfo.allowed) {
        actionHtml +=
          '<button type="button" class="ui-btn ui-btn-danger ui-btn-sm" data-cancel-booking="' +
          esc(b.id) +
          '"><i class="bi bi-x-circle"></i> Cancel booking</button>';
      } else if (b.status === "BOOKED") {
        actionHtml += '<span class="booking-disabled-note"><i class="bi bi-lock"></i> ' + esc(cancelInfo.reason) + "</span>";
      }
    }
    if (b.status === "CONFIRMED") {
      actionHtml += '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="patient-record.html"><i class="bi bi-file-medical"></i> Open visit</a>';
    }

    let note = "";
    if (b.status === "CANCELLED") {
      note = b.releasedToOffline
        ? "Cancelled. The slot was converted to offline booking and will not return online."
        : "Cancelled. The slot returned to online booking.";
    } else if (b.status === "NO_SHOW") {
      note = "Marked as NO_SHOW after the grace period without a confirmed arrival.";
    } else if (b.status === "BOOKED") {
      note =
        "Online cancellation is allowed until " +
        D.formatDateLong(new Date(appt.getTime() - (h.settings.tCancelHours || 0) * 3600000)) +
        " (" +
        h.settings.tCancelHours +
        "h before).";
    }

    return (
      '<article class="booking-card' +
      (upcoming ? "" : " is-past") +
      '">' +
      dateBadge +
      '<div class="booking-card-body">' +
      '<div class="booking-card-head"><div><h3 class="booking-card-title">' +
      esc(doc.name) +
      '</h3><p class="booking-card-sub">' +
      esc(D.specialtyName(doc.specialtyId)) +
      " · " +
      esc(doc.clinic) +
      "</p></div>" +
      statusBadge(b.status) +
      "</div>" +
      '<div class="booking-meta-grid">' +
      '<span><i class="bi bi-hospital"></i> ' +
      esc(h.name) +
      " · " +
      esc(D.areaName(h.areaId)) +
      "</span>" +
      '<span><i class="bi bi-calendar-event"></i> ' +
      esc(D.formatDateLong(appt)) +
      "</span>" +
      '<span><i class="bi bi-clock"></i> ' +
      esc(D.formatMinutes(b.minutes)) +
      "</span>" +
      '<span><i class="bi bi-hash"></i> ' +
      esc(b.bookingNo) +
      "</span>" +
      '<span><i class="bi bi-globe2"></i> Online Booking</span>' +
      "</div>" +
      (note ? '<p class="booking-note">' + esc(note) + "</p>" : "") +
      '<div class="booking-actions">' +
      actionHtml +
      "</div>" +
      "</div></article>"
    );
  }

  function initBookingsPage() {
    const root = document.getElementById("bookingsRoot");
    if (!root) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "bookings", "My Bookings", "Manage upcoming appointments and review past bookings");

    const modal = document.getElementById("cancelBookingModal");
    const modalSummary = document.getElementById("cancelModalSummary");
    const modalNote = document.getElementById("cancelModalNote");
    const confirmBtn = document.getElementById("confirmCancelBtn");
    let activeTab = "upcoming";
    let pendingBookingId = null;

    function openCancelModal(bookingId) {
      const b = getBookingById(bookingId);
      if (!b || b.patientId !== session.userId) return;
      const info = getCancelInfo(b);
      if (!info.allowed) {
        if (window.UI && window.UI.toast) window.UI.toast(info.reason, "warning", "Cannot cancel");
        return;
      }
      const doc = D.getDoctor(b.doctorId);
      pendingBookingId = bookingId;
      if (modalSummary) {
        modalSummary.innerHTML =
          "<strong>" +
          esc(doc.name) +
          "</strong> · " +
          esc(D.formatDateLong(D.slotDateTime(b.dateKey, b.minutes))) +
          " at " +
          esc(D.formatMinutes(b.minutes)) +
          "<br><span class=\"ui-muted\" style=\"font-size:12.5px\">Booking " +
          esc(b.bookingNo) +
          "</span>";
      }
      if (modalNote) {
        modalNote.textContent = info.willConvertOffline
          ? "This appointment is already inside the hospital's online booking cutoff (" +
            info.tCloseHours +
            "h). Cancelling now converts the slot to offline booking so it will not return online."
          : "The slot will return to online booking and become available to other patients.";
      }
      if (modal) {
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        if (confirmBtn) confirmBtn.focus();
      }
    }

    function render() {
      const all = getBookings(session.userId);
      const upcoming = all.filter(isUpcomingBooking).reverse();
      const past = all.filter((b) => !isUpcomingBooking(b)).reverse();
      const noShowCount = all.filter((b) => b.status === "NO_SHOW").length;
      const suspended = noShowCount > NO_SHOW_THRESHOLD;
      const list = activeTab === "upcoming" ? upcoming : past;

      let html = "";
      if (suspended) {
        html +=
          '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px" role="alert"><i class="bi bi-exclamation-triangle"></i><div><strong>Online booking is paused.</strong> You have ' +
          noShowCount +
          " no-show records (limit: " +
          NO_SHOW_THRESHOLD +
          "). Hospital reception can book an offline appointment for you and reactivate online booking after in-person verification.</div></div>";
      }
      html +=
        '<div class="app-page-head"><div><h2>My Bookings</h2><p>Book new online appointments or manage your existing ones.</p></div>' +
        '<a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html"><i class="bi bi-plus-lg"></i> Book a new appointment</a></div>';

      html +=
        '<div class="portal-tabs" role="tablist" aria-label="Booking lists">' +
        '<button type="button" class="portal-tab' +
        (activeTab === "upcoming" ? " active" : "") +
        '" role="tab" aria-selected="' +
        (activeTab === "upcoming" ? "true" : "false") +
        '" data-booking-tab="upcoming">Upcoming <span class="ui-badge ui-badge-neutral ui-badge-sm">' +
        upcoming.length +
        "</span></button>" +
        '<button type="button" class="portal-tab' +
        (activeTab === "past" ? " active" : "") +
        '" role="tab" aria-selected="' +
        (activeTab === "past" ? "true" : "false") +
        '" data-booking-tab="past">Past <span class="ui-badge ui-badge-neutral ui-badge-sm">' +
        past.length +
        "</span></button>" +
        "</div>";

      if (list.length) {
        html += '<div class="booking-list">' + list.map(renderBookingCard).join("") + "</div>";
      } else {
        html +=
          '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar2-x"></i></div><h4>' +
          (activeTab === "upcoming" ? "No upcoming bookings" : "No past bookings") +
          "</h4><p>" +
          (activeTab === "upcoming"
            ? "Find a doctor and book an available online slot at any network hospital."
            : "Your completed, cancelled and no-show bookings will appear here.") +
          '</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html">' +
          (activeTab === "upcoming" ? "Find Care" : "Book an appointment") +
          "</a></div></div>";
      }

      html +=
        '<div class="ui-alert ui-alert-info" style="margin-top:18px"><i class="bi bi-info-circle"></i><div>' +
        "<strong>No-show policy:</strong> if you miss an appointment without confirming arrival during the grace period, it is marked as NO_SHOW. " +
        "Online booking pauses when your no-show count exceeds " +
        NO_SHOW_THRESHOLD +
        ". Offline bookings made by reception are not affected.</div></div>";

      root.innerHTML = html;

      root.querySelectorAll("[data-booking-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTab = btn.getAttribute("data-booking-tab");
          render();
        });
      });
      root.querySelectorAll("[data-cancel-booking]").forEach((btn) => {
        btn.addEventListener("click", () => openCancelModal(btn.getAttribute("data-cancel-booking")));
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener("click", () => {
        if (!pendingBookingId) return;
        const result = cancelBooking(pendingBookingId, session.userId);
        if (modal) {
          modal.classList.remove("open");
          modal.setAttribute("aria-hidden", "true");
          document.body.style.overflow = "";
        }
        pendingBookingId = null;
        if (!result.ok) {
          if (window.UI && window.UI.toast) {
            window.UI.toast(result.message || "Could not cancel this booking.", "danger", "Cancellation failed");
          }
          return;
        }
        if (window.UI && window.UI.toast) {
          window.UI.toast(
            result.releasedToOffline
              ? "The slot was converted to offline booking and will not return online."
              : "The slot returned to online booking and is available to other patients.",
            "success",
            "Booking cancelled"
          );
        }
        render();
      });
    }

    render();
  }

  /* ------------------------------------------------------------------
     Medical record (EHR)
  ------------------------------------------------------------------ */
  function renderVisitDetail(visit) {
    const hospital = D.getHospital(visit.hospitalId);
    const doctor = D.getDoctor(visit.doctorId);
    const date = new Date(visit.visitDate);

    let html =
      '<div class="ui-card"><div class="ui-card-body">' +
      '<div class="record-visit-head"><div><span class="ui-badge ui-badge-success"><span class="ui-dot"></span>CONFIRMED</span>' +
      '<h3 class="detail-block-title" style="margin-top:10px">' +
      esc(hospital.name) +
      "</h3>" +
      '<p class="ui-muted" style="margin:0;font-size:13.5px">' +
      esc(doctor.name) +
      " · " +
      esc(D.specialtyName(doctor.specialtyId)) +
      " · " +
      esc(D.formatDateLong(date)) +
      "</p></div>" +
      '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="doctor.html?id=' +
      encodeURIComponent(doctor.id) +
      '">View doctor</a></div>' +
      '<p class="detail-text" style="margin-top:14px">' +
      esc(visit.summary) +
      "</p>" +
      "</div></div>";

    if (visit.prescriptions && visit.prescriptions.length) {
      html +=
        '<div class="ui-card"><div class="ui-card-body"><h4 class="record-section-title"><i class="bi bi-capsule"></i> Prescriptions</h4>' +
        '<div class="record-item-list">' +
        visit.prescriptions
          .map(
            (p) =>
              '<div class="record-item"><div><strong>' +
              esc(p.name) +
              "</strong><span>" +
              esc(p.dose) +
              " · " +
              esc(p.instructions) +
              "</span></div></div>"
          )
          .join("") +
        "</div></div></div>";
    }

    if (visit.labs && visit.labs.length) {
      html +=
        '<div class="ui-card"><div class="ui-card-body"><h4 class="record-section-title"><i class="bi bi-clipboard2-pulse"></i> Lab results</h4>' +
        '<div class="record-doc-grid">' +
        visit.labs
          .map(
            (lab) =>
              '<div class="record-doc-card"><div class="record-doc-icon"><i class="bi bi-file-medical"></i></div><div><strong>' +
              esc(lab.name) +
              "</strong><span>" +
              esc(lab.summary) +
              "</span>" +
              (lab.image
                ? '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-view-image="' +
                  esc(lab.image) +
                  '" data-view-title="' +
                  esc(lab.name) +
                  '"><i class="bi bi-eye"></i> View report</button>'
                : "") +
              "</div></div>"
          )
          .join("") +
        "</div></div></div>";
    }

    if (visit.radiology && visit.radiology.length) {
      html +=
        '<div class="ui-card"><div class="ui-card-body"><h4 class="record-section-title"><i class="bi bi-radioactive"></i> Radiology reports</h4>' +
        '<div class="record-doc-grid">' +
        visit.radiology
          .map(
            (r) =>
              '<div class="record-doc-card"><div class="record-doc-icon"><i class="bi bi-image"></i></div><div><strong>' +
              esc(r.name) +
              "</strong><span>" +
              esc(r.summary) +
              "</span>" +
              (r.image
                ? '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-view-image="' +
                  esc(r.image) +
                  '" data-view-title="' +
                  esc(r.name) +
                  '"><i class="bi bi-eye"></i> View report</button>'
                : "") +
              "</div></div>"
          )
          .join("") +
        "</div></div></div>";
    }

    if (visit.attachments && visit.attachments.length) {
      html +=
        '<div class="ui-card"><div class="ui-card-body"><h4 class="record-section-title"><i class="bi bi-paperclip"></i> Attachments</h4>' +
        '<div class="record-item-list">' +
        visit.attachments
          .map(
            (a) =>
              '<div class="record-item"><div><strong>' +
              esc(a.title) +
              "</strong></div>" +
              (a.image
                ? '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-view-image="' +
                  esc(a.image) +
                  '" data-view-title="' +
                  esc(a.title) +
                  '"><i class="bi bi-eye"></i> View</button>'
                : "") +
              "</div>"
          )
          .join("") +
        "</div></div></div>";
    }

    return html;
  }

  function renderSavedExplanationCard(exp) {
    const date = new Date(exp.savedAt);
    let valuesHtml = "";
    if (exp.values && exp.values.length) {
      const isArabic = exp.values.some((v) => v.testAr);
      valuesHtml =
        '<div class="ui-table-wrap" style="margin-top:10px;box-shadow:none"><div class="ui-table-scroll"><table class="ui-table" style="min-width:460px"' + (isArabic ? ' dir="rtl"' : "") + ">" +
        (isArabic
          ? "<thead><tr><th>Test</th><th>Result</th><th>Reference</th><th>Status</th></tr></thead><tbody>"
          : "<thead><tr><th>Test</th><th>Result</th><th>Reference</th><th>Status</th></tr></thead><tbody>") +
        exp.values
          .map((v) => {
            const cls = v.flag === "high" || v.flag === "low" ? "danger" : "success";
            const label = isArabic
              ? (v.flag === "high" ? "Above range" : v.flag === "low" ? "Below range" : "Within range")
              : (v.flag === "high" ? "Above range" : v.flag === "low" ? "Below range" : "Within range");
            return (
              "<tr><td>" +
              esc(v.testAr || v.test) +
              "</td><td><strong>" +
              esc(v.value) +
              "</strong></td><td>" +
              esc(v.reference) +
              '</td><td><span class="ui-badge ui-badge-' +
              cls +
              ' ui-badge-sm">' +
              label +
              "</span></td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div></div>";
    }
    return (
      '<div class="ui-card saved-explanation"><div class="ui-card-body">' +
      '<div class="saved-explanation-head"><div><span class="ui-badge ui-badge-info ui-badge-sm">AI report explanation</span>' +
      '<h4 class="record-section-title" style="margin:8px 0 2px">' +
      esc(exp.fileName || "Uploaded report") +
      '</h4><span class="ui-muted" style="font-size:12px">Saved ' +
      esc(D.formatDateLong(date)) +
      (exp.providerLabel ? " · Provider: " + esc(exp.providerLabel) : "") +
      "</span></div></div>" +
      valuesHtml +
      '<p class="detail-text" dir="rtl" lang="ar" style="margin:12px 0 0;text-align:right;line-height:1.85">' +
      esc(exp.explanation || "") +
      "</p>" +
      '<div class="ui-alert ui-alert-warning" style="margin-top:12px"><i class="bi bi-exclamation-triangle"></i><div>This explanation is for understanding only and is not a medical diagnosis. Please consult your doctor.</div></div>' +
      "</div></div>"
    );
  }

  function initRecordPage() {
    const root = document.getElementById("recordRoot");
    if (!root) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "record", "Medical Record", "Your visits, prescriptions, results and reports across all hospitals");
    if (window.ClinicAudit) {
      window.ClinicAudit.log("VIEW_MEDICAL_RECORD", "Patient: " + session.name, "Viewed full medical record across all hospitals.");
    }

    const visits = getVisits(session.userId);
    const explanations = getSavedExplanations(session.userId);
    let selectedId = visits.length ? visits[0].id : null;

    const viewer = document.getElementById("imageViewerModal");
    const viewerImg = document.getElementById("viewerImage");
    const viewerTitle = document.getElementById("viewerTitle");
    const viewerDownload = document.getElementById("viewerDownload");

    function render() {
      let html =
        '<div class="app-page-head"><div><h2>Medical Record</h2><p>Your complete record across every hospital in the network.</p></div>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="assistant.html"><i class="bi bi-stars"></i> Explain a report</a></div>';

      html +=
        '<div class="ui-alert ui-alert-info" style="margin-bottom:18px"><i class="bi bi-info-circle"></i><div><strong>No record sharing between hospitals.</strong> Each hospital only sees visits that happened at its own facility. Show this record to any hospital from your phone when needed.</div></div>';

      if (!visits.length) {
        html +=
          '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-file-medical"></i></div><h4>No visits yet</h4><p>A visit is created automatically when hospital reception confirms your arrival for a booking.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html">Find Care</a></div></div>';
      } else {
        const selected = visits.find((v) => v.id === selectedId) || visits[0];
        html +=
          '<div class="record-layout">' +
          '<aside class="record-timeline" aria-label="Visits timeline">' +
          '<h3 class="record-section-title" style="margin:0 0 12px"><i class="bi bi-clock-history"></i> Visits timeline</h3>' +
          '<div class="ui-timeline">' +
          visits
            .map((v) => {
              const vh = D.getHospital(v.hospitalId);
              const vd = D.getDoctor(v.doctorId);
              const date = new Date(v.visitDate);
              return (
                '<button type="button" class="record-visit-item' +
                (v.id === selected.id ? " active" : "") +
                '" data-visit-id="' +
                esc(v.id) +
                '"><span class="record-visit-dot"></span><span class="record-visit-date">' +
                esc(D.formatDateLong(date)) +
                "</span><strong>" +
                esc(vh.name) +
                "</strong><small>" +
                esc(vd.name) +
                " · " +
                esc(D.specialtyName(vd.specialtyId)) +
                "</small></button>"
              );
            })
            .join("") +
          "</div></aside>" +
          '<div class="record-detail" id="visitDetail">' +
          renderVisitDetail(selected) +
          "</div></div>";
      }

      html +=
        '<section class="record-explanations"><div class="detail-block-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><div><h3 class="detail-block-title" style="margin-bottom:2px">Saved AI explanations</h3><p class="ui-muted" style="margin:0;font-size:13.5px">Report explanations you saved from the AI Assistant.</p></div></div>' +
        (explanations.length
          ? '<div class="saved-explanation-list">' + explanations.map(renderSavedExplanationCard).join("") + "</div>"
          : '<div class="ui-card"><div class="ui-empty" style="padding:26px 20px"><div class="ui-empty-icon"><i class="bi bi-stars"></i></div><h4>No saved explanations yet</h4><p>Upload a lab result or written radiology report in the AI Assistant to get a simplified explanation saved here.</p><a class="ui-btn ui-btn-secondary ui-btn-sm" href="assistant.html"><i class="bi bi-stars"></i> Open AI Assistant</a></div></div>') +
        "</section>";

      root.innerHTML = html;

      root.querySelectorAll("[data-visit-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedId = btn.getAttribute("data-visit-id");
          render();
        });
      });
      root.querySelectorAll("[data-view-image]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const src = btn.getAttribute("data-view-image");
          const title = btn.getAttribute("data-view-title") || "Report";
          if (window.ClinicAudit) {
            window.ClinicAudit.log(
              "VIEW_RECORD_DOCUMENT",
              "Patient: " + session.name + " · Record document",
              "Viewed document: " + title + ".",
              { userId: session.userId, userName: session.name, role: "patient", hospitalId: null }
            );
          }
          if (viewerImg) viewerImg.src = src;
          if (viewerTitle) viewerTitle.textContent = title;
          if (viewerDownload) viewerDownload.setAttribute("href", src);
          if (viewer) {
            viewer.classList.add("open");
            viewer.setAttribute("aria-hidden", "false");
            document.body.style.overflow = "hidden";
          }
        });
      });
    }

    render();
  }

  /* ------------------------------------------------------------------
     Profile & security
  ------------------------------------------------------------------ */
  function initProfilePage() {
    const form = document.getElementById("profileForm");
    if (!form) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "profile", "Profile & Security", "Manage your personal details, identifiers and password");

    let user = AUTH.getCurrentUser();
    if (!user) return;

    const fields = {
      name: document.getElementById("profileName"),
      mobile: document.getElementById("profileMobile"),
      nationalId: document.getElementById("profileNationalId"),
    };
    const errors = {
      name: document.getElementById("profileNameError"),
      mobile: document.getElementById("profileMobileError"),
      nationalId: document.getElementById("profileNationalIdError"),
    };
    const alertEl = document.getElementById("profileAlert");
    const saveBtn = document.getElementById("profileSaveBtn");
    fields.name.value = user.name || "";
    fields.mobile.value = user.mobile || "";
    fields.nationalId.value = user.nationalId || "";

    // password toggles
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-toggle-password"));
        if (!target) return;
        const show = target.type === "password";
        target.type = show ? "text" : "password";
        const icon = btn.querySelector("i");
        if (icon) icon.className = "bi " + (show ? "bi-eye-slash" : "bi-eye");
      });
    });

    function clearErrors() {
      Object.keys(fields).forEach((k) => {
        fields[k].classList.remove("is-invalid");
        if (errors[k]) errors[k].textContent = "";
      });
      if (alertEl) alertEl.innerHTML = "";
    }
    function setError(key, msg) {
      if (fields[key]) fields[key].classList.add("is-invalid");
      if (errors[key]) errors[key].textContent = msg;
    }

    function openOtpModal(targetLabel, code, onVerified) {
      const backdrop = document.createElement("div");
      backdrop.className = "ui-modal-backdrop open";
      backdrop.setAttribute("aria-hidden", "false");
      backdrop.innerHTML =
        '<div class="ui-modal" role="dialog" aria-modal="true" aria-labelledby="otpModalTitle">' +
        '<div class="ui-modal-header"><h3 class="ui-modal-title" id="otpModalTitle">Verify identifier change</h3><button class="ui-close" type="button" data-otp-close aria-label="Close"><i class="bi bi-x-lg"></i></button></div>' +
        '<div class="ui-modal-body">' +
        '<p style="margin-top:0">To change your sign-in identifier we need to verify ownership of <strong>' + esc(targetLabel) + "</strong>. Enter the 6-digit verification code.</p>" +
        '<div class="ui-alert ui-alert-info"><i class="bi bi-info-circle"></i><div><strong>Prototype demo:</strong> no SMS is sent. Use code <strong>' + esc(code) + "</strong>.</div></div>" +
        '<div class="ui-field" style="margin-top:12px"><label class="ui-label" for="profileOtpInput">Verification code</label><input class="ui-input" id="profileOtpInput" type="text" inputmode="numeric" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code"></div>' +
        '<div id="profileOtpAlert" aria-live="polite"></div></div>' +
        '<div class="ui-modal-footer"><button class="ui-btn ui-btn-secondary" type="button" data-otp-close>Cancel</button><button class="ui-btn ui-btn-primary" type="button" id="profileOtpVerifyBtn"><i class="bi bi-shield-check"></i> Verify &amp; save</button></div></div>';
      function close() { backdrop.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); }
      function onKey(e) { if (e.key === "Escape") close(); }
      backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
      backdrop.querySelectorAll("[data-otp-close]").forEach((b) => b.addEventListener("click", close));
      document.addEventListener("keydown", onKey);
      document.body.appendChild(backdrop);
      document.body.style.overflow = "hidden";
      const codeInput = backdrop.querySelector("#profileOtpInput");
      const otpAlert = backdrop.querySelector("#profileOtpAlert");
      if (codeInput) codeInput.focus();
      const verify = () => {
        const value = codeInput.value.replace(/\D/g, "");
        if (value !== code) {
          otpAlert.innerHTML = alertBox("danger", "Incorrect verification code. Check the demo code above and try again.");
          return;
        }
        close();
        onVerified();
      };
      backdrop.querySelector("#profileOtpVerifyBtn").addEventListener("click", verify);
      codeInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); verify(); } });
    }

    function handleProfileSave(e) {
      if (e) e.preventDefault();
      clearErrors();
      const values = {
        name: fields.name.value.trim(),
        mobile: fields.mobile.value.replace(/\D/g, ""),
        nationalId: fields.nationalId.value.replace(/\D/g, ""),
      };

      // Lightweight pre-validation before deciding whether identifier verification is needed.
      let hasError = false;
      if (values.name.length < 3) { setError("name", "Enter your full name (at least 3 characters)."); hasError = true; }
      if (!values.mobile && !values.nationalId) {
        setError("mobile", "Keep at least one identifier: a mobile number or a national ID.");
        hasError = true;
      }
      if (values.mobile && !/^01[0125][0-9]{8}$/.test(values.mobile)) { setError("mobile", "Enter a valid 11-digit Egyptian mobile number."); hasError = true; }
      if (values.nationalId && !/^[23][0-9]{13}$/.test(values.nationalId)) { setError("nationalId", "Enter a valid 14-digit national ID."); hasError = true; }
      if (values.mobile) {
        const foundMobile = AUTH.findUserByIdentifier(values.mobile);
        if (foundMobile && foundMobile.id !== session.userId) { setError("mobile", "This mobile number is already registered to another account."); hasError = true; }
      }
      if (values.nationalId) {
        const foundNid = AUTH.findUserByIdentifier(values.nationalId);
        if (foundNid && foundNid.id !== session.userId) { setError("nationalId", "This national ID is already registered to another account."); hasError = true; }
      }
      if (hasError) {
        if (alertEl) alertEl.innerHTML = alertBox("danger", "Please fix the highlighted fields.");
        return;
      }

      const currentMobile = (user.mobile || "").replace(/\D/g, "");
      const currentNid = (user.nationalId || "").replace(/\D/g, "");
      const identifierChanged = values.mobile !== currentMobile || values.nationalId !== currentNid;

      function performSave() {
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.classList.add("is-loading");
        }
        const result = AUTH.updateProfile(session.userId, values);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.classList.remove("is-loading");
        }
        if (!result.ok) {
          Object.keys(result.errors || {}).forEach((key) => {
            if (key === "identifier") {
              setError("mobile", result.errors[key]);
            } else if (fields[key]) {
              setError(key, result.errors[key]);
            }
          });
          if (alertEl) alertEl.innerHTML = alertBox("danger", "Please fix the highlighted fields.");
          return;
        }
        if (alertEl) {
          alertEl.innerHTML = alertBox(
            "success",
            "<strong>Profile updated.</strong> Use your updated identifier the next time you sign in."
          );
        }
        if (result.user) {
          user = AUTH.getCurrentUser() || user;
          fields.mobile.value = result.user.mobile || "";
          fields.nationalId.value = result.user.nationalId || "";
          fields.name.value = result.user.name || "";
          updateShellUserName(result.user.name);
        }
        if (window.UI && window.UI.toast) window.UI.toast("Your profile has been updated.", "success", "Saved");
      }

      if (identifierChanged) {
        // D3 (SRS open question): changing a sign-in identifier requires ownership verification.
        // OTP is sent to the mobile number; national-ID-only accounts must verify in person at reception.
        if (!values.mobile) {
          if (alertEl) {
            alertEl.innerHTML = alertBox(
              "warning",
              "<strong>Reception verification required.</strong> Changing the national ID without a mobile number on file needs in-person verification at hospital reception. Nothing was saved."
            );
          }
          return;
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        const targetLabel = "Mobile number " + values.mobile + (values.nationalId !== currentNid ? " and national ID " + values.nationalId : "");
        openOtpModal(targetLabel, code, performSave);
        return;
      }

      performSave();
    }

    form.addEventListener("submit", handleProfileSave);
    if (saveBtn) {
      saveBtn.addEventListener("click", (e) => {
        e.preventDefault();
        handleProfileSave();
      });
    }

    // Password change
    const pwForm = document.getElementById("passwordForm");
    const pwAlert = document.getElementById("passwordAlert");
    const curEl = document.getElementById("profileCurrentPassword");
    const newEl = document.getElementById("profileNewPassword");
    const confirmEl = document.getElementById("profileConfirmPassword");
    const curErr = document.getElementById("profileCurrentError");
    const newErr = document.getElementById("profileNewError");
    const confirmErr = document.getElementById("profileConfirmError");
    const pwBtn = document.getElementById("passwordSaveBtn");

    function clearPwErrors() {
      [curEl, newEl, confirmEl].forEach((el) => el.classList.remove("is-invalid"));
      curErr.textContent = "";
      newErr.textContent = "";
      confirmErr.textContent = "";
      if (pwAlert) pwAlert.innerHTML = "";
    }

    function handlePasswordSave(e) {
      if (e) e.preventDefault();
      clearPwErrors();
      const current = curEl.value;
      const next = newEl.value;
      const confirm = confirmEl.value;
      let hasError = false;
      if (!current) {
        curEl.classList.add("is-invalid");
        curErr.textContent = "Enter your current password.";
        hasError = true;
      }
      if (!next) {
        newEl.classList.add("is-invalid");
        newErr.textContent = "Enter a new password.";
        hasError = true;
      }
      if (next !== confirm) {
        confirmEl.classList.add("is-invalid");
        confirmErr.textContent = "Passwords do not match.";
        hasError = true;
      }
      if (hasError) {
        if (pwAlert) pwAlert.innerHTML = alertBox("danger", "Please fix the highlighted fields.");
        return;
      }
      const result = AUTH.changePassword(session.userId, current, next);
      if (!result.ok) {
        if (result.errors.current) {
          curEl.classList.add("is-invalid");
          curErr.textContent = result.errors.current;
        }
        if (result.errors.next) {
          newEl.classList.add("is-invalid");
          newErr.textContent = result.errors.next;
        }
        if (pwAlert) pwAlert.innerHTML = alertBox("danger", "We couldn't update your password. Please check the highlighted fields.");
        return;
      }
      pwForm.reset();
      if (pwAlert) pwAlert.innerHTML = alertBox("success", "<strong>Password updated.</strong> Use your new password next time you sign in.");
      if (window.UI && window.UI.toast) window.UI.toast("Your password has been changed.", "success", "Password updated");
    }

    pwForm.addEventListener("submit", handlePasswordSave);
    if (pwBtn) {
      pwBtn.addEventListener("click", (e) => {
        e.preventDefault();
        handlePasswordSave();
      });
    }
  }

  /* ------------------------------------------------------------------
     Notifications
  ------------------------------------------------------------------ */
  function initPatientNotificationsPage() {
    const root = document.getElementById("notificationsRoot");
    if (!root) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "notifications", "Notifications", "Updates about your bookings, visits and saved reports");
    const PN = window.ClinicPatientNotifications;
    if (!PN) {
      root.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-bell"></i></div><h4>Notifications are unavailable</h4><p>Please reload the page and try again.</p></div></div>';
      return;
    }

    let filter = "all";
    const icons = {
      booking_created: "bi-calendar2-check",
      booking_cancelled: "bi-calendar-x",
      visit_created: "bi-file-medical",
      no_show: "bi-person-x",
      explanation_saved: "bi-stars",
    };

    function whenText(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    }

    function updateShellBadge(unread) {
      const navLink = document.querySelector('#patientSidebar a[href="patient-notifications.html"]');
      if (navLink) {
        let badge = navLink.querySelector(".ui-badge");
        if (!unread) {
          if (badge) badge.remove();
        } else {
          if (!badge) {
            badge = document.createElement("span");
            badge.className = "ui-badge ui-badge-sm ui-badge-danger";
            navLink.appendChild(badge);
          }
          badge.textContent = unread > 9 ? "9+" : String(unread);
        }
      }
      const bell = document.querySelector('#patientTopbar a[href="patient-notifications.html"]');
      if (bell) {
        let count = bell.querySelector(".icon-count");
        if (!unread) {
          if (count) count.remove();
          bell.setAttribute("aria-label", "Notifications");
        } else {
          if (!count) {
            count = document.createElement("span");
            count.className = "icon-count";
            count.setAttribute("aria-hidden", "true");
            bell.appendChild(count);
          }
          count.textContent = unread > 99 ? "99+" : String(unread);
          bell.setAttribute("aria-label", "Notifications (" + unread + " unread)");
        }
      }
    }

    function render() {
      const all = PN.list(session.userId);
      const unread = all.filter((n) => !n.read).length;
      const list = filter === "unread" ? all.filter((n) => !n.read) : all;

      let html =
        '<div class="app-page-head"><div><h2>Notifications</h2><p>Your bookings, visits and saved report explanations · ' + unread + " Unread</p></div>" +
        '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" id="patientMarkAllReadBtn"' + (unread ? "" : " disabled") + '><i class="bi bi-check2-all"></i> Mark all as read</button></div>' +
        '<div class="portal-tabs" role="tablist"><button type="button" class="portal-tab' + (filter === "all" ? " active" : "") + '" data-notif-filter="all">All <span class="ui-badge ui-badge-neutral ui-badge-sm">' + all.length + '</span></button>' +
        '<button type="button" class="portal-tab' + (filter === "unread" ? " active" : "") + '" data-notif-filter="unread">Unread <span class="ui-badge ui-badge-neutral ui-badge-sm">' + unread + "</span></button></div>";

      if (!list.length) {
        html +=
          '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-bell"></i></div><h4>' +
          (filter === "unread" ? "You are all caught up" : "No notifications yet") +
          "</h4><p>" +
          (filter === "unread"
            ? "There are no unread notifications right now."
            : "Updates about your bookings, hospital visits, missed appointments and saved report explanations will appear here.") +
          '</p><div class="ds-row" style="justify-content:center;margin-top:10px"><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html"><i class="bi bi-search"></i> Find Care</a><a class="ui-btn ui-btn-secondary ui-btn-sm" href="patient-bookings.html"><i class="bi bi-calendar2-check"></i> My bookings</a></div></div></div>';
      } else {
        html +=
          '<div class="notification-list">' +
          list
            .map((n) => {
              const warn = n.urgency === "warning";
              const badge = warn
                ? '<span class="ui-badge ui-badge-warning ui-badge-sm"><i class="bi bi-exclamation-triangle"></i> NO-SHOW</span>'
                : n.type === "visit_created"
                ? '<span class="ui-badge ui-badge-success ui-badge-sm">VISIT</span>'
                : n.type === "explanation_saved"
                ? '<span class="ui-badge ui-badge-info ui-badge-sm">REPORT</span>'
                : "";
              return (
                '<article class="notification-item' + (n.read ? "" : " is-unread") + (warn ? " is-warning" : "") + '" data-notif-id="' + esc(n.id) + '">' +
                '<div class="notification-icon"><i class="bi ' + esc(icons[n.type] || "bi-bell") + '"></i></div>' +
                '<div class="notification-main"><div class="notification-top"><strong>' + esc(n.title) + "</strong>" +
                '<div class="ds-row">' + badge + (n.read ? "" : '<span class="ui-badge ui-badge-info ui-badge-sm">New</span>') + "</div></div>" +
                "<p>" + esc(n.text) + "</p>" +
                '<div class="notification-meta"><span><i class="bi bi-clock"></i> ' + esc(whenText(n.createdAt)) + "</span>" +
                '<div class="ds-row">' +
                (n.read ? "" : '<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" data-notif-read="' + esc(n.id) + '"><i class="bi bi-check2"></i> Mark read</button>') +
                '<a class="ui-link" href="' + esc(n.href || "patient-notifications.html") + '" data-notif-open="' + esc(n.id) + '">Open <i class="bi bi-arrow-right"></i></a>' +
                "</div></div></div></article>"
              );
            })
            .join("") +
          "</div>";
      }

      root.innerHTML = html;
      updateShellBadge(unread);

      root.querySelectorAll("[data-notif-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          filter = btn.getAttribute("data-notif-filter");
          render();
        });
      });
      const markAllBtn = document.getElementById("patientMarkAllReadBtn");
      if (markAllBtn) {
        markAllBtn.addEventListener("click", () => {
          PN.markAllRead(session.userId);
          render();
          if (window.UI && window.UI.toast) window.UI.toast("All notifications marked as read.", "success", "Done");
        });
      }
      root.querySelectorAll("[data-notif-read]").forEach((btn) => {
        btn.addEventListener("click", () => {
          PN.markRead(session.userId, btn.getAttribute("data-notif-read"));
          render();
        });
      });
      root.querySelectorAll("[data-notif-open]").forEach((link) => {
        link.addEventListener("click", () => {
          PN.markRead(session.userId, link.getAttribute("data-notif-open"));
        });
      });
    }

    render();
  }

  /* ------------------------------------------------------------------
     Booking confirmation page
  ------------------------------------------------------------------ */
  function initBookPage() {
    const root = document.getElementById("bookRoot");
    if (!root) return;
    const session = AUTH.requireRole("patient");
    if (!session) return;
    renderPatientShell(session, "find", "Confirm Booking", "Review your appointment and confirm your online slot");

    const doctorId = new URLSearchParams(window.location.search).get("doctor") || "";
    const dateKey = new URLSearchParams(window.location.search).get("date") || "";
    const minutes = parseInt(new URLSearchParams(window.location.search).get("minutes") || "", 10);
    const doc = D.getDoctor(doctorId);

    if (!doc || !dateKey || !Number.isFinite(minutes)) {
      root.innerHTML =
        '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar-x"></i></div><h4>Appointment details are missing</h4><p>Choose a doctor and an available online slot to continue.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="search.html">Find Care</a></div></div>';
      return;
    }

    const hospital = D.getHospital(doc.hospitalId);
    const appt = D.slotDateTime(dateKey, minutes);
    const timeLabel = D.formatMinutes(minutes);
    const settings = hospital.settings || { tCloseHours: 0, tCancelHours: 0, graceMinutes: 15 };
    const user = AUTH.getCurrentUser() || { name: session.name };

    function summaryCard() {
      return (
        '<div class="book-layout">' +
        '<div class="ui-card"><div class="ui-card-body">' +
        '<div class="book-doctor"><img src="' +
        esc(doc.image) +
        '" alt="' +
        esc(doc.name) +
        '"><div><span class="ui-badge ui-badge-info ui-badge-sm">' +
        esc(D.specialtyName(doc.specialtyId)) +
        "</span><h3 class=\"detail-block-title\" style=\"margin:8px 0 2px\">" +
        esc(doc.name) +
        '</h3><p class="ui-muted" style="margin:0;font-size:13px">' +
        esc(doc.title) +
        " · " +
        esc(doc.clinic) +
        "</p></div></div>" +
        '<div class="book-facts">' +
        '<div class="book-fact"><i class="bi bi-hospital"></i><div><span>Hospital</span><strong>' +
        esc(hospital.name) +
        "</strong><small>" +
        esc(D.areaName(hospital.areaId)) +
        ", Cairo</small></div></div>" +
        '<div class="book-fact"><i class="bi bi-calendar-event"></i><div><span>Date</span><strong>' +
        esc(D.formatDateLong(appt)) +
        "</strong></div></div>" +
        '<div class="book-fact"><i class="bi bi-clock"></i><div><span>Time</span><strong>' +
        esc(timeLabel) +
        "</strong><small>" +
        doc.schedule.slotMinutes +
        "  minute slot</small></div></div>" +
        '<div class="book-fact"><i class="bi bi-cash-coin"></i><div><span>Consultation fee</span><strong>' +
        esc(D.formatPrice(doc.price)) +
        '</strong><small>Display only · no online payment</small></div></div>' +
        "</div></div></div>" +
        '<aside class="ui-card detail-side-card"><div class="ui-card-body">' +
        '<h3 class="detail-block-title">Booking policy</h3>' +
        '<ul class="book-policy">' +
        "<li><i class=\"bi bi-calendar-x\"></i><span>Free online cancellation until <strong>" +
        settings.tCancelHours +
        " hour" +
        (settings.tCancelHours === 1 ? "" : "s") +
        "</strong> before the appointment.</span></li>" +
        "<li><i class=\"bi bi-clock-history\"></i><span>Online booking closes <strong>" +
        settings.tCloseHours +
        " hour" +
        (settings.tCloseHours === 1 ? "" : "s") +
        "</strong> before the appointment.</span></li>" +
        "<li><i class=\"bi bi-person-check\"></i><span>Reception confirms your arrival when you arrive. The visit is then added to your medical record.</span></li>" +
        "<li><i class=\"bi bi-exclamation-triangle\"></i><span>If you do not arrive within " +
        settings.graceMinutes +
        " minutes, the booking becomes <strong>NO_SHOW</strong>.</span></li>" +
        "</ul>" +
        '<div id="bookAlert" style="margin-bottom:12px"></div>' +
        '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="confirmBookingBtn"><i class="bi bi-check2-circle"></i> Confirm Booking</button>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-block" style="margin-top:8px" href="doctor.html?id=' +
        encodeURIComponent(doc.id) +
        '">Back to doctor profile</a>' +
        "</div></aside>" +
        "</div>"
      );
    }

    function renderUnavailable(message) {
      root.innerHTML =
        '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar-x"></i></div><h4>This slot is no longer available</h4><p>' +
        esc(message) +
        '</p><div class="ds-row" style="justify-content:center"><a class="ui-btn ui-btn-primary ui-btn-sm" href="doctor.html?id=' +
        encodeURIComponent(doc.id) +
        '">Choose another time</a><a class="ui-btn ui-btn-secondary ui-btn-sm" href="search.html">Find another doctor</a></div></div></div>';
    }

    // Suspension check
    const noShowCount = getNoShowCount(session.userId);
    if (noShowCount > NO_SHOW_THRESHOLD) {
      root.innerHTML =
        '<div class="ui-alert ui-alert-warning" style="margin-bottom:18px" role="alert"><i class="bi bi-exclamation-triangle"></i><div><strong>Online booking is paused.</strong> Your account has ' +
        noShowCount +
        " no-show records (limit: " +
        NO_SHOW_THRESHOLD +
        "). Hospital reception can still make an offline booking for you and reactivate online booking after verifying your identity in person.</div></div>" +
        summaryCard();
      const alertSlot = document.getElementById("bookAlert");
      if (alertSlot) alertSlot.innerHTML = alertBox("warning", "<strong>Booking paused:</strong> online booking is not available for this account.");
      const btn = document.getElementById("confirmBookingBtn");
      if (btn) {
        btn.disabled = true;
        btn.classList.add("is-disabled");
      }
      return;
    }

    // Availability check (handles conflict / cutoff / offline slots)
    const avail = D.getDoctorAvailability(doc, 7);
    const day = avail.find((d) => d.dateKey === dateKey);
    const slot = day && day.slots.find((s) => s.minutes === minutes);
    if (!slot) {
      renderUnavailable(
        "It may have just been booked by another patient, or it is within the hospital's online booking cutoff."
      );
      return;
    }

    root.innerHTML = summaryCard();
    const alertSlot = document.getElementById("bookAlert");
    const confirmBtn = document.getElementById("confirmBookingBtn");

    confirmBtn.addEventListener("click", () => {
      confirmBtn.disabled = true;
      confirmBtn.classList.add("is-loading");
      confirmBtn.innerHTML = "Confirming…";
      window.setTimeout(() => {
        const result = createBooking({
          patientId: session.userId,
          patientName: user.name,
          doctorId: doc.id,
          dateKey: dateKey,
          minutes: minutes,
        });
        if (!result.ok) {
          confirmBtn.disabled = false;
          confirmBtn.classList.remove("is-loading");
          confirmBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Confirm Booking';
          if (result.error === "suspended") {
            if (alertSlot) alertSlot.innerHTML = alertBox("warning", "<strong>Booking paused:</strong> online booking is not available for this account. Contact reception for an offline booking.");
          } else if (result.error === "conflict") {
            if (alertSlot) alertSlot.innerHTML = alertBox("danger", "<strong>This slot was just booked.</strong> Please choose another available time.");
          } else {
            if (alertSlot) alertSlot.innerHTML = alertBox("danger", "<strong>This slot is no longer available.</strong> Please choose another available time.");
          }
          if (window.UI && window.UI.toast) {
            window.UI.toast("The slot could not be booked. Please choose another time.", "danger", "Booking failed");
          }
          return;
        }

        const b = result.booking;
        const cancelDeadline = new Date(appt.getTime() - settings.tCancelHours * 3600000);
        root.innerHTML =
          '<div class="booking-success ui-card"><div class="ui-card-body">' +
          '<div class="booking-success-icon"><i class="bi bi-check-lg"></i></div>' +
          '<h2>Booking confirmed</h2>' +
          '<p class="ui-muted">Your online appointment has been reserved. Keep your booking number for reference.</p>' +
          '<div class="booking-number"><span>Booking number</span><strong>' +
          esc(b.bookingNo) +
          "</strong></div>" +
          '<div class="booking-success-grid">' +
          '<div><span>Doctor</span><strong>' +
          esc(doc.name) +
          "</strong><small>" +
          esc(D.specialtyName(doc.specialtyId)) +
          "</small></div>" +
          '<div><span>Hospital</span><strong>' +
          esc(hospital.name) +
          "</strong><small>" +
          esc(D.areaName(hospital.areaId)) +
          ", Cairo</small></div>" +
          '<div><span>Date</span><strong>' +
          esc(D.formatDateLong(appt)) +
          "</strong></div>" +
          '<div><span>Time</span><strong>' +
          esc(timeLabel) +
          "</strong></div>" +
          "</div>" +
          '<div class="ui-alert ui-alert-info" style="margin-top:16px"><i class="bi bi-info-circle"></i><div>You can cancel online until <strong>' +
          esc(D.formatDateLong(cancelDeadline)) +
          "</strong> (" +
          settings.tCancelHours +
          "h before). After that the option closes. Arrive on time so reception can confirm your visit.</div></div>" +
          '<div class="ds-row" style="justify-content:center;margin-top:18px">' +
          '<a class="ui-btn ui-btn-primary" href="patient-bookings.html"><i class="bi bi-calendar2-check"></i> View my bookings</a>' +
          '<a class="ui-btn ui-btn-secondary" href="search.html"><i class="bi bi-search"></i> Book another</a>' +
          "</div></div></div>";
        if (window.UI && window.UI.toast) {
          window.UI.toast("Booking created " + b.bookingNo + ".", "success", "Booking confirmed");
        }
      }, 400);
    });
  }

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.getAttribute("data-page");
    if (page === "patient-dashboard") initDashboard();
    else if (page === "patient-bookings") initBookingsPage();
    else if (page === "patient-record") initRecordPage();
    else if (page === "patient-profile") initProfilePage();
    else if (page === "patient-notifications") initPatientNotificationsPage();
    else if (page === "book") initBookPage();
  });

  window.ClinicPatient = {
    NO_SHOW_THRESHOLD: NO_SHOW_THRESHOLD,
    getBookings: getBookings,
    getBookingById: getBookingById,
    createBooking: createBooking,
    cancelBooking: cancelBooking,
    getCancelInfo: getCancelInfo,
    getNoShowCount: getNoShowCount,
    isOnlineBookingSuspended: isOnlineBookingSuspended,
    isUpcomingBooking: isUpcomingBooking,
    getVisits: getVisits,
    getAllSeedVisits: buildSeedVisits,
    getSavedExplanations: getSavedExplanations,
    saveExplanation: saveExplanation,
  };
})();
