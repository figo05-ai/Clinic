/**
 * Clinic Network — Patient notifications (prototype)
 * Derives patient-facing notifications from their own bookings, visits and saved
 * explanations, and keeps read/unread state per patient in localStorage.
 * No hospital-side resource request notifications are exposed here.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const STORE_KEY = "clinic_patient_notifications_v1";
  const BOOKINGS_KEY = "clinic_bookings_v1";
  const EXPLANATIONS_KEY = "clinic_explanations_v1";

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
    } catch (err) { /* ignore */ }
  }

  function doctorName(id) {
    const d = D && D.getDoctor ? D.getDoctor(id) : null;
    return d ? d.name : "الدكتور";
  }

  function hospitalName(id) {
    const h = D && D.getHospital ? D.getHospital(id) : null;
    return h ? h.name : "المستشفى";
  }

  function appointmentDate(b) {
    try {
      if (D && D.slotDateTime && b.dateKey) return D.slotDateTime(b.dateKey, b.minutes || 0);
    } catch (err) { /* ignore */ }
    return null;
  }

  function appointmentLabel(b) {
    const dt = appointmentDate(b);
    if (dt && D && D.formatDateLong) {
      return D.formatDateLong(dt) + (b.timeLabel ? " في " + b.timeLabel : "");
    }
    return [b.dayLabel, b.timeLabel].filter(Boolean).join(" في ") || "موعدك";
  }

  function isoDate(value, fallbackDate) {
    const d = value ? new Date(value) : fallbackDate;
    if (!d || isNaN(d.getTime())) return new Date().toISOString();
    return d.toISOString();
  }

  function buildNotifications(patientId) {
    const items = [];
    const bookings = (readJSON(BOOKINGS_KEY, []) || []).filter((b) => b && b.patientId === patientId);
    bookings.forEach((b) => {
      const doc = doctorName(b.doctorId);
      const hosp = hospitalName(b.hospitalId);
      const when = appointmentLabel(b);
      const appt = appointmentDate(b);
      const base = "موعد مع " + doc + " في " + hosp + " يوم " + when + " (" + (b.bookingNo || "حجز") + ").";

      items.push({
        id: "pn-booking-created-" + b.id,
        patientId: patientId,
        type: "booking_created",
        title: "تم إنشاء الحجز",
        text: base + " احتفظ برقم الحجز عند الوصول.",
        createdAt: isoDate(b.createdAt, appt),
        href: "patient-bookings.html",
        urgency: "normal",
      });

      if (b.status === "CONFIRMED") {
        const confirmedAt = b.confirmedAt || (appt ? new Date(appt.getTime() + 15 * 60000) : null);
        items.push({
          id: "pn-booking-confirmed-" + b.id,
          patientId: patientId,
          type: "visit_created",
          title: "تم تأكيد الزيارة",
          text: hosp + " أكدت حضورك. تمت إضافة زيارة لسجلك الطبي.",
          createdAt: isoDate(confirmedAt, appt),
          href: "patient-record.html",
          urgency: "normal",
        });
      } else if (b.status === "CANCELLED") {
        items.push({
          id: "pn-booking-cancelled-" + b.id,
          patientId: patientId,
          type: "booking_cancelled",
          title: "تم إلغاء الحجز",
          text: base + (b.releasedToOffline ? " تم تحويل الموعد إلى حجز أوفلاين." : " الموعد متاح مرة أخرى."),
          createdAt: isoDate(b.cancelledAt, appt),
          href: "patient-bookings.html",
          urgency: "normal",
        });
      } else if (b.status === "NO_SHOW") {
        const noShowAt = appt ? new Date(appt.getTime() + 15 * 60000) : null;
        items.push({
          id: "pn-booking-noshow-" + b.id,
          patientId: patientId,
          type: "no_show",
          title: "تم تسجيل موعد فائت",
          text: base + " تمت إضافة سجل عدم حضور لحسابك. ده بيتحسب في كل المستشفيات وممكن يوقف الحجز الأونلاين.",
          createdAt: isoDate(b.noShowAt, noShowAt),
          href: "patient-bookings.html",
          urgency: "warning",
        });
      }
    });

    const explanations = (readJSON(EXPLANATIONS_KEY, []) || []).filter((e) => e && e.patientId === patientId);
    explanations.forEach((e) => {
      items.push({
        id: "pn-explanation-" + e.id,
        patientId: patientId,
        type: "explanation_saved",
        title: "تم حفظ شرح التقرير",
        text: "تم حفظ شرح ذكي لـ " + (e.fileName || "تقريرك") + " في سجلك الطبي.",
        createdAt: isoDate(e.savedAt, null),
        href: "patient-record.html",
        urgency: "normal",
      });
    });

    return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * Rebuilds derived notifications for one patient, preserving existing read flags.
   */
  function sync(patientId) {
    const stored = readJSON(STORE_KEY, []);
    const arr = Array.isArray(stored) ? stored : [];
    const readIds = new Set(arr.filter((n) => n.patientId === patientId && n.read).map((n) => n.id));
    const generated = buildNotifications(patientId).map((n) => Object.assign({}, n, { read: readIds.has(n.id) }));
    const others = arr.filter((n) => n.patientId !== patientId);
    writeJSON(STORE_KEY, others.concat(generated).slice(-500));
    return generated;
  }

  function list(patientId) {
    if (!patientId) return [];
    return sync(patientId);
  }

  function unreadCount(patientId) {
    return list(patientId).filter((n) => !n.read).length;
  }

  function markRead(patientId, notificationId) {
    const arr = readJSON(STORE_KEY, []);
    const all = Array.isArray(arr) ? arr : [];
    const n = all.find((x) => x.patientId === patientId && x.id === notificationId);
    if (n) {
      n.read = true;
      n.readAt = new Date().toISOString();
      writeJSON(STORE_KEY, all);
    }
    return !!n;
  }

  function markAllRead(patientId) {
    const all = list(patientId);
    const ids = new Set(all.map((n) => n.id));
    const arr = readJSON(STORE_KEY, []);
    const stored = Array.isArray(arr) ? arr : [];
    const now = new Date().toISOString();
    stored.forEach((n) => {
      if (n.patientId === patientId && ids.has(n.id) && !n.read) {
        n.read = true;
        n.readAt = now;
      }
    });
    // Ensure newly generated entries exist before writing read flags.
    const merged = stored.map((n) => Object.assign({}, n));
    all.forEach((n) => {
      if (!merged.some((x) => x.patientId === patientId && x.id === n.id)) {
        merged.push(Object.assign({}, n, { read: true, readAt: now }));
      }
    });
    writeJSON(STORE_KEY, merged.slice(-500));
  }

  window.ClinicPatientNotifications = {
    KEY: STORE_KEY,
    list: list,
    sync: sync,
    unreadCount: unreadCount,
    markRead: markRead,
    markAllRead: markAllRead,
  };
})();
