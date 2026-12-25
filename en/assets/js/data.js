/**
 * Clinic Network — Prototype data layer
 * Static demo data for the UI prototype (Phase 2: public site).
 * In production this is replaced by backend APIs.
 */
(function () {
  "use strict";

  const AREAS = [
    { id: "zamalek", name: "Zamalek", city: "Cairo", lat: 30.0618, lng: 31.2205 },
    { id: "nasr-city", name: "Nasr City", city: "Cairo", lat: 30.056, lng: 31.338 },
    { id: "maadi", name: "Maadi", city: "Cairo", lat: 29.9625, lng: 31.26 },
    { id: "downtown", name: "Downtown", city: "Cairo", lat: 30.0444, lng: 31.2357 },
    { id: "heliopolis", name: "Heliopolis", city: "Cairo", lat: 30.0907, lng: 31.3236 },
  ];

  const SPECIALTIES = [
    { id: "cardiology", name: "Cardiology", icon: "bi-heart-pulse" },
    { id: "neurology", name: "Neurology", icon: "bi-brain" },
    { id: "orthopedics", name: "Orthopedics", icon: "bi-bandaid" },
    { id: "pediatrics", name: "Pediatrics", icon: "bi-people" },
    { id: "dermatology", name: "Dermatology", icon: "bi-droplet-half" },
    { id: "ophthalmology", name: "Ophthalmology", icon: "bi-eye" },
    { id: "oncology", name: "Oncology", icon: "bi-activity" },
    { id: "internal", name: "Internal Medicine", icon: "bi-clipboard2-pulse" },
  ];

  const HOSPITALS = [
    {
      id: "nile-care",
      name: "Nile Care Hospital",
      areaId: "zamalek",
      address: "26 July St, Zamalek, Cairo",
      phone: "+20 2 2735 1001",
      lat: 30.0609,
      lng: 31.2197,
      image: "assets/img/health/facilities-9.webp",
      tagline: "Specialised care in cardiology, neurology and internal medicine.",
      settings: { tCloseHours: 6, tCancelHours: 2, graceMinutes: 15 },
      description:
        "A multi-specialty hospital on the Nile corniche offering cardiology diagnostics, neurology clinics and round-the-clock emergency services. Its teams work closely with the network to coordinate beds, blood and platelets for patients who need them.",
      specialties: ["cardiology", "neurology", "internal"],
      services: [
        "24/7 emergency department",
        "Intensive care unit (ICU)",
        "Cardiology diagnostics & echo lab",
        "Neurology Clinic",
        "In-house laboratory & radiology",
        "Inpatient beds (standard, ICU, emergency)",
      ],
    },
    {
      id: "al-shifa",
      name: "Al Shifa Medical Center",
      areaId: "nasr-city",
      address: "12 Abbas El Akkad St, Nasr City, Cairo",
      phone: "+20 2 2402 1002",
      lat: 30.0626,
      lng: 31.3406,
      image: "assets/img/health/facilities-6.webp",
      tagline: "Orthopedics, pediatrics and dermatology for the whole family.",
      settings: { tCloseHours: 12, tCancelHours: 2, graceMinutes: 15 },
      description:
        "A family-focused medical center in Nasr City with dedicated orthopedics, pediatrics and dermatology clinics. It maintains a blood bank and a modern surgical unit, and is an active partner in the inter-hospital resource network.",
      specialties: ["orthopedics", "pediatrics", "dermatology", "ophthalmology"],
      services: [
        "Orthopedic surgery & physiotherapy",
        "Pediatric clinic and vaccination",
        "Dermatology & aesthetic clinic",
        "Ophthalmology Clinic",
        "Day surgery unit",
        "Blood bank (all blood groups)",
        "Pharmacy & laboratory",
      ],
    },
    {
      id: "city-general",
      name: "City General Hospital",
      areaId: "maadi",
      address: "5 Road 9, Maadi, Cairo",
      phone: "+20 2 2358 1003",
      lat: 29.9603,
      lng: 31.2569,
      image: "assets/img/health/cardiology-1.webp",
      tagline: "Comprehensive oncology, dermatology and internal medicine.",
      settings: { tCloseHours: 8, tCancelHours: 3, graceMinutes: 15 },
      description:
        "A general hospital in Maadi providing oncology care, dermatology and internal medicine clinics. Its laboratory and platelet stock support both local patients and requests received from partner hospitals across the network.",
      specialties: ["oncology", "dermatology", "internal"],
      services: [
        "Oncology day-care unit",
        "Dermatology Clinic",
        "Internal Medicine Clinic",
        "Platelet stock & transfusion support",
        "Diagnostic imaging",
        "Outpatient pharmacy",
      ],
    },
  ];

  const DOCTORS = [
    {
      id: "d-karim-adel",
      name: "Dr. Karim Adel",
      title: "Consultant Cardiologist",
      specialtyId: "cardiology",
      hospitalId: "nile-care",
      clinic: "Cardiology Clinic",
      image: "assets/img/health/staff-2.webp",
      price: 450,
      bio: "Consultant cardiologist with a focus on preventive cardiology, echocardiography and long-term hypertension care.",
      schedule: { days: [0, 2, 4], start: "09:00", end: "14:00", slotMinutes: 20 },
    },
    {
      id: "d-nadia-sami",
      name: "Dr. Nadia Sami",
      title: "Neurology Consultant",
      specialtyId: "neurology",
      hospitalId: "nile-care",
      clinic: "Neurology Clinic",
      image: "assets/img/health/staff-6.webp",
      price: 500,
      bio: "Neurology consultant experienced in headache clinics, epilepsy follow-up and post-stroke rehabilitation planning.",
      schedule: { days: [1, 3, 6], start: "10:00", end: "15:00", slotMinutes: 25 },
    },
    {
      id: "d-hana-fouad",
      name: "Dr. Hana Fouad",
      title: "Internal Medicine Specialist",
      specialtyId: "internal",
      hospitalId: "nile-care",
      clinic: "Internal Medicine Clinic",
      image: "assets/img/health/staff-11.webp",
      price: 350,
      bio: "Internal medicine specialist managing chronic conditions, diabetes follow-up and general adult check-ups.",
      schedule: { days: [0, 2], start: "09:00", end: "13:00", slotMinutes: 20 },
    },
    {
      id: "d-tarek-fouad",
      name: "Dr. Tarek Fouad",
      title: "Orthopedic Consultant",
      specialtyId: "orthopedics",
      hospitalId: "al-shifa",
      clinic: "Orthopedics Clinic",
      image: "assets/img/health/staff-4.webp",
      price: 400,
      bio: "Orthopedic consultant specialising in sports injuries, joint replacement assessment and fracture follow-up.",
      schedule: { days: [0, 1, 3], start: "09:00", end: "14:00", slotMinutes: 20 },
    },
    {
      id: "d-mariam-hassan",
      name: "Dr. Mariam Hassan",
      title: "Pediatrics Consultant",
      specialtyId: "pediatrics",
      hospitalId: "al-shifa",
      clinic: "Pediatrics Clinic",
      image: "assets/img/health/staff-1.webp",
      price: 350,
      bio: "Pediatrics consultant providing newborn follow-up, childhood vaccinations and growth monitoring.",
      schedule: { days: [1, 3, 6], start: "10:00", end: "14:00", slotMinutes: 20 },
    },
    {
      id: "d-yasmin-nabil",
      name: "Dr. Yasmin Nabil",
      title: "Dermatology Specialist",
      specialtyId: "dermatology",
      hospitalId: "al-shifa",
      clinic: "Dermatology & aesthetic clinic",
      image: "assets/img/health/staff-5.webp",
      price: 380,
      bio: "Dermatology specialist treating acne, eczema, hair loss and other chronic skin conditions.",
      schedule: { days: [1, 3, 6], start: "12:00", end: "17:00", slotMinutes: 20 },
    },
    {
      id: "d-heba-youssef",
      name: "Dr. Heba Youssef",
      title: "Ophthalmology Consultant",
      specialtyId: "ophthalmology",
      hospitalId: "al-shifa",
      clinic: "Ophthalmology Clinic",
      image: "assets/img/health/staff-10.webp",
      price: 350,
      bio: "Ophthalmology consultant experienced in vision assessment, cataract follow-up and eye allergy clinics.",
      schedule: { days: [0, 2, 4], start: "09:00", end: "13:00", slotMinutes: 20 },
    },
    {
      id: "d-sherif-amin",
      name: "Dr. Sherif Amin",
      title: "Oncology Consultant",
      specialtyId: "oncology",
      hospitalId: "city-general",
      clinic: "Oncology Center",
      image: "assets/img/health/staff-7.webp",
      price: 600,
      bio: "Oncology consultant coordinating chemotherapy plans, follow-up visits and supportive care.",
      schedule: { days: [0, 2, 4], start: "09:00", end: "13:00", slotMinutes: 30 },
    },
    {
      id: "d-laila-omar",
      name: "Dr. Laila Omar",
      title: "Dermatology Consultant",
      specialtyId: "dermatology",
      hospitalId: "city-general",
      clinic: "Dermatology Clinic",
      image: "assets/img/health/staff-14.webp",
      price: 380,
      bio: "Dermatology consultant with a special interest in skin allergy testing and chronic urticaria.",
      schedule: { days: [1, 4], start: "10:00", end: "15:00", slotMinutes: 20 },
    },
    {
      id: "d-ahmed-salem",
      name: "Dr. Ahmed Salem",
      title: "Internal Medicine Consultant",
      specialtyId: "internal",
      hospitalId: "city-general",
      clinic: "Internal Medicine Clinic",
      image: "assets/img/health/staff-8.webp",
      price: 350,
      bio: "Internal medicine consultant focused on hypertension, metabolic health and post-operative follow-up.",
      schedule: { days: [3, 6], start: "09:00", end: "13:00", slotMinutes: 20 },
    },
  ];

  // Phase 5 prototype overlays: admin-managed settings & doctor records saved in this browser.
  try {
    const savedSettings = JSON.parse(localStorage.getItem("clinic_admin_settings_v1") || "{}");
    HOSPITALS.forEach((h) => {
      if (savedSettings && savedSettings[h.id]) h.settings = Object.assign({}, h.settings, savedSettings[h.id]);
    });
    const savedDoctors = JSON.parse(localStorage.getItem("clinic_admin_doctors_v1") || "null");
    if (Array.isArray(savedDoctors) && savedDoctors.length) {
      DOCTORS.length = 0;
      savedDoctors.forEach((d) => DOCTORS.push(d));
    }
    // Admin-managed departments / clinics / specialties
    const deptStore = JSON.parse(localStorage.getItem("clinic_admin_departments_v1") || "null");
    if (deptStore && typeof deptStore === "object") {
      const mentioned = {};
      const active = {};
      Object.keys(deptStore).forEach((hid) => {
        const items = Array.isArray(deptStore[hid]) ? deptStore[hid] : [];
        items.forEach((it) => {
          if (it && it.type === "Specialty" && it.specialtyId) {
            mentioned[it.specialtyId] = true;
            if (it.active !== false) active[it.specialtyId] = true;
            let sp = SPECIALTIES.find((s) => s.id === it.specialtyId);
            if (!sp) {
              SPECIALTIES.push({ id: it.specialtyId, name: it.name || it.specialtyId, icon: "bi-heart-pulse", active: true });
              sp = SPECIALTIES[SPECIALTIES.length - 1];
            }
            if (it.name && it.active !== false) sp.name = it.name;
          }
        });
      });
      SPECIALTIES.forEach((s) => {
        s.active = mentioned[s.id] ? !!active[s.id] : true;
      });
      HOSPITALS.forEach((h) => {
        const items = deptStore[h.id];
        if (!Array.isArray(items)) return;
        const ids = [];
        items.forEach((it) => {
          if (!it || it.active === false) return;
          if ((it.type === "Specialty" || it.type === "Clinic" || it.type === "Department") && it.specialtyId) ids.push(it.specialtyId);
        });
        h.specialties = Array.from(new Set(ids));
      });
    }
  } catch (err) { /* ignore corrupted prototype storage */ }

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAY_NAMES_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const byId = (list) => list.reduce((acc, item) => ((acc[item.id] = item), acc), {});

  const maps = {
    areas: byId(AREAS),
    specialties: byId(SPECIALTIES),
    hospitals: byId(HOSPITALS),
    doctors: byId(DOCTORS),
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function specialtyName(id) {
    return maps.specialties[id] ? maps.specialties[id].name : id;
  }

  function areaName(id) {
    return maps.areas[id] ? maps.areas[id].name : id;
  }

  function getHospital(id) {
    return maps.hospitals[id] || null;
  }

  function getDoctor(id) {
    return maps.doctors[id] || null;
  }

  function getHospitalDepartments(hospitalId) {
    try {
      const store = JSON.parse(localStorage.getItem("clinic_admin_departments_v1") || "null");
      if (store && Array.isArray(store[hospitalId])) {
        return store[hospitalId].filter((it) => it && it.active !== false);
      }
    } catch (err) { /* ignore */ }
    return [];
  }

  function doctorsByHospital(hospitalId) {
    return DOCTORS.filter((d) => d.hospitalId === hospitalId && d.active !== false);
  }

  function doctorsBySpecialty(specialtyId) {
    return DOCTORS.filter((d) => d.specialtyId === specialtyId && d.active !== false);
  }

  function clinicsByHospital(hospitalId) {
    const list = doctorsByHospital(hospitalId);
    const map = new Map();
    list.forEach((doc) => {
      if (!map.has(doc.clinic)) {
        map.set(doc.clinic, { name: doc.clinic, specialtyId: doc.specialtyId, doctors: [] });
      }
      map.get(doc.clinic).doctors.push(doc);
    });
    return Array.from(map.values());
  }

  function haversineKm(a, b) {
    if (!a || !b) return null;
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const SYSTEM_DEFAULTS = {
    rankingWeights: { availability: 0.6, distance: 0.4 },
    staleHours: 24,
    requestValidity: { emergency: 15, normal: 30 },
  };

  function getSystemSettings() {
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem("clinic_system_settings_v1") || "{}") || {};
    } catch (err) {
      stored = {};
    }
    const rawWeights = Object.assign({}, SYSTEM_DEFAULTS.rankingWeights, stored.rankingWeights || {});
    let availability = Number(rawWeights.availability);
    let distance = Number(rawWeights.distance);
    if (!Number.isFinite(availability) || availability < 0) availability = 0;
    if (!Number.isFinite(distance) || distance < 0) distance = 0;
    const total = availability + distance;
    if (total > 0) {
      availability = availability / total;
      distance = distance / total;
    } else {
      availability = SYSTEM_DEFAULTS.rankingWeights.availability;
      distance = SYSTEM_DEFAULTS.rankingWeights.distance;
    }
    const stale = Number(stored.staleHours);
    const allowedProviders = ["local-ocr-llm", "external-ocr-api", "hybrid-local-ocr"];
    const aiProvider = allowedProviders.includes(stored.aiProvider) ? stored.aiProvider : allowedProviders[0];
    const rawValidity = Object.assign({}, SYSTEM_DEFAULTS.requestValidity, stored.requestValidity || {});
    function validityMinutes(value, fallback) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return fallback;
      return Math.min(1440, Math.max(1, Math.round(n)));
    }
    return {
      rankingWeights: { availability: availability, distance: distance },
      staleHours: Number.isFinite(stale) && stale > 0 ? stale : SYSTEM_DEFAULTS.staleHours,
      aiProvider: aiProvider,
      requestValidity: {
        emergency: validityMinutes(rawValidity.emergency, SYSTEM_DEFAULTS.requestValidity.emergency),
        normal: validityMinutes(rawValidity.normal, SYSTEM_DEFAULTS.requestValidity.normal),
      },
    };
  }

  /**
   * Distance used by public search / compare / recommendation.
   * Straight-line Haversine is used in the prototype. Production can register a routing
   * provider (FR-REC-08, Stretch) by defining window.ClinicRoutingProvider(origin, hospital)
   * that returns a distance in km; otherwise the hook falls back to Haversine.
   */
  function getDistanceKm(origin, hospital) {
    if (!origin || !hospital) return null;
    try {
      if (typeof window !== "undefined" && typeof window.ClinicRoutingProvider === "function") {
        const value = window.ClinicRoutingProvider(
          { lat: origin.lat, lng: origin.lng },
          { lat: hospital.lat, lng: hospital.lng }
        );
        if (typeof value === "number" && Number.isFinite(value)) return value;
      }
    } catch (err) { /* ignore provider errors and fall back */ }
    return haversineKm(origin, { lat: hospital.lat, lng: hospital.lng });
  }

  function formatDistance(km) {
    if (km == null || Number.isNaN(km)) return null;
    if (km < 1) return Math.round(km * 1000) + " m";
    return km.toFixed(1) + " km";
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function parseMinutes(hhmm) {
    const parts = hhmm.split(":");
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function formatMinutes(mins) {
    let h = Math.floor(mins / 60);
    const m = mins % 60;
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    return h + ":" + pad2(m) + " " + suffix;
  }

  function dateKey(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  /**
   * Deterministic demo availability for the next `days` days.
   * Only returns days that match the doctor's working days and have available online slots.
   */
  function parseDateKey(key) {
    const parts = String(key || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function slotDateTime(key, minutes) {
    const d = parseDateKey(key);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60);
  }

  function formatDateLong(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  /**
   * System rule FR-APT-10: a BOOKED appointment that passes its time + grace period
   * without a CONFIRMED arrival becomes NO_SHOW automatically.
   * Runs on page load and on a timer (wired in app.js).
   */
  function sweepNoShows() {
    let changed = false;
    try {
      const raw = localStorage.getItem("clinic_bookings_v1");
      if (!raw) return false;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return false;
      const now = Date.now();
      list.forEach((b) => {
        if (!b || b.status !== "BOOKED") return;
        const hospital = maps.hospitals[b.hospitalId];
        const grace = (hospital && hospital.settings && hospital.settings.graceMinutes) || 15;
        const appt = slotDateTime(b.dateKey, b.minutes).getTime();
        if (appt + grace * 60000 < now) {
          b.status = "NO_SHOW";
          b.noShowAt = new Date(now).toISOString();
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem("clinic_bookings_v1", JSON.stringify(list));
        window.dispatchEvent(new CustomEvent("clinic:bookings-changed", { detail: { reason: "noshow" } }));
      }
    } catch (err) {
      return false;
    }
    return changed;
  }

  function getStoredBookings() {
    try {
      const raw = localStorage.getItem("clinic_bookings_v1");
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function isSlotBlockedOnline(doctorId, dateKeyStr, minutes, bookings) {
    return bookings.some(
      (b) =>
        b.doctorId === doctorId &&
        b.dateKey === dateKeyStr &&
        b.minutes === minutes &&
        (b.status === "BOOKED" ||
          b.status === "CONFIRMED" ||
          b.status === "NO_SHOW" ||
          (b.status === "CANCELLED" && b.releasedToOffline === true))
    );
  }

  /**
   * Deterministic demo availability for the next `days` days.
   * Only returns online slots that are:
   *  - within the doctor's working days / hours,
   *  - not inside the hospital's T_close window,
   *  - not already booked, confirmed, no-show, or converted to offline.
   */
  /**
   * Quota-driven slot template for a doctor on a given day (FR-APT-13 / FR-APT-14).
   * Total daily slots = online + offline (admin-managed quotas).
   * Offline slots are distributed evenly across the day's time slots.
   */
  function defaultQuotaForDoctor(doctor) {
    const cap = Math.max(0, Math.floor((parseMinutes(doctor.schedule.end) - parseMinutes(doctor.schedule.start)) / doctor.schedule.slotMinutes));
    const online = Math.ceil(cap / 2);
    return { online: online, offline: cap - online, capacity: cap };
  }

  function getQuotaForDay(doctor, day) {
    const cap = Math.max(0, Math.floor((parseMinutes(doctor.schedule.end) - parseMinutes(doctor.schedule.start)) / doctor.schedule.slotMinutes));
    const q = doctor.quotas && doctor.quotas[day] ? doctor.quotas[day] : null;
    if (!q) {
      const def = defaultQuotaForDoctor(doctor);
      return { online: def.online, offline: def.offline, capacity: cap };
    }
    return {
      online: Math.max(0, Math.round(Number(q.online) || 0)),
      offline: Math.max(0, Math.round(Number(q.offline) || 0)),
      capacity: cap,
    };
  }

  function getDayTemplate(doctor, date) {
    if (!doctor || !doctor.schedule || !doctor.schedule.days.includes(date.getDay())) return [];
    const q = getQuotaForDay(doctor, date.getDay());
    const total = q.online + q.offline;
    if (total <= 0) return [];
    const count = Math.min(total, q.capacity);
    const onlineCount = Math.min(q.online, count);
    const offlineCount = Math.max(0, count - onlineCount);
    const start = parseMinutes(doctor.schedule.start);
    const step = doctor.schedule.slotMinutes;
    const slots = [];
    for (let i = 0; i < count; i++) {
      const minutes = start + i * step;
      // Spread offline slots evenly across the day
      const offline = offlineCount > 0 && Math.floor(((i + 1) * offlineCount) / count) > Math.floor((i * offlineCount) / count);
      slots.push({ minutes: minutes, channel: offline ? "offline" : "online" });
    }
    return slots;
  }

  function getDoctorAvailability(doctor, days) {
    days = days || 7;
    if (!doctor || !doctor.schedule) return [];
    const now = new Date();
    const hospital = maps.hospitals[doctor.hospitalId];
    const tCloseHours = hospital && hospital.settings ? hospital.settings.tCloseHours : 0;
    const minTime = new Date(now.getTime() + tCloseHours * 60 * 60 * 1000);
    const todayKey = dateKey(now);
    const bookings = getStoredBookings();
    const result = [];

    for (let i = 0; i < days; i++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (!doctor.schedule.days.includes(date.getDay())) continue;
      const key = dateKey(date);
      const template = getDayTemplate(doctor, date);
      const slots = [];

      template.forEach((slot) => {
        if (slot.channel !== "online") return; // offline-quota slots are never offered online
        const slotDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(slot.minutes / 60), slot.minutes % 60);
        if (slotDate < minTime) return; // past, or inside T_close window (converted to offline)
        if (isSlotBlockedOnline(doctor.id, key, slot.minutes, bookings)) return;
        slots.push({ minutes: slot.minutes, label: formatMinutes(slot.minutes) });
      });

      if (slots.length) {
        result.push({
          dateKey: key,
          date: date,
          weekday: DAY_NAMES[date.getDay()],
          weekdayLong: DAY_NAMES_LONG[date.getDay()],
          dayNumber: date.getDate(),
          month: date.toLocaleString("en-GB", { month: "short" }),
          isToday: key === todayKey,
          slots: slots,
        });
      }
    }
    return result;
  }

  function getNextAvailableSlot(doctor) {
    const days = getDoctorAvailability(doctor, 7);
    if (!days.length) return null;
    return { date: days[0], slot: days[0].slots[0] };
  }

  function getDoctorSlotsCount(doctor, days) {
    return getDoctorAvailability(doctor, days || 7).reduce((sum, day) => sum + day.slots.length, 0);
  }

  function getHospitalSlotsCount(hospitalId, specialtyId) {
    return doctorsByHospital(hospitalId)
      .filter((d) => !specialtyId || d.specialtyId === specialtyId)
      .reduce((sum, d) => sum + getDoctorSlotsCount(d, 7), 0);
  }

  function formatPrice(value) {
    return Number(value).toLocaleString("en-EG") + " EGP";
  }

  function scheduleSummary(doctor) {
    const names = doctor.schedule.days.map((d) => DAY_NAMES_LONG[d]);
    return names.join(", ");
  }

  window.CLINIC_DATA = {
    AREAS,
    SPECIALTIES,
    HOSPITALS,
    DOCTORS,
    DAY_NAMES,
    DAY_NAMES_LONG,
    maps,
    escapeHtml,
    specialtyName,
    areaName,
    getHospital,
    getDoctor,
    getHospitalDepartments,
    doctorsByHospital,
    doctorsBySpecialty,
    clinicsByHospital,
    haversineKm,
    getSystemSettings,
    getDistanceKm,
    formatDistance,
    parseMinutes,
    formatMinutes,
    parseDateKey,
    slotDateTime,
    formatDateLong,
    sweepNoShows,
    defaultQuotaForDoctor,
    getQuotaForDay,
    getDayTemplate,
    getDoctorAvailability,
    getNextAvailableSlot,
    getDoctorSlotsCount,
    getHospitalSlotsCount,
    formatPrice,
    scheduleSummary,
  };
})();
