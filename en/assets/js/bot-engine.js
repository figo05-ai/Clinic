/**
 * Clinic Network — Bot classification engine (shared by the assistant UI and the evaluation page)
 * Deterministic, read-only keyword engine over the public network data only.
 * It never touches resources, requests or patient records.
 */
(function () {
  "use strict";

  const SPECIALTY_KEYWORDS = {
    cardiology: ["cardiology", "cardiologist", "heart", "cardiac", "قلب", "قلبي", "القلب", "القلب", "ضغط", "الضغط"],
    neurology: ["neurology", "neurologist", "neuro", "brain", "headache", "migraine", "مخ", "المخ", "اعصاب", "أعصاب", "الأعصاب", "صداع", "الصداع", "نص الشق"],
    orthopedics: ["orthopedics", "orthopedic", "ortho", "bone", "bones", "knee", "fracture", "back pain", "عظام", "العظام", "ركبة", "الركبة", "مفصل", "المفاصل", "كسر", "ظهر"],
    pediatrics: ["pediatrics", "pediatric", "pediatrician", "children", "child", "kids", "baby", "اطفال", "أطفال", "الاطفال", "الأطفال", "طفل", "بيبي"],
    dermatology: ["dermatology", "dermatologist", "derma", "skin", "acne", "hair loss", "جلد", "جلدية", "الجلد", "الجلدية", "حبوب", "بشرة"],
    ophthalmology: ["ophthalmology", "ophthalmologist", "eye", "eyes", "vision", "عيون", "العيون", "عين", "العين", "نظر", "النظر", "رمد", "الرؤية"],
    oncology: ["oncology", "oncologist", "cancer", "tumor", "اورام", "أورام", "الاورام", "الأورام", "سرطان", "السرطان", "ورم"],
    internal: ["internal medicine", "internist", "internal", "diabetes", "check up", "باطنة", "باطنه", "الباطنة", "الباطنه", "سكر", "السكر", "فحص شامل"],
  };

  const AREA_KEYWORDS = {
    zamalek: ["zamalek", "الزمالك", "زمالك"],
    "nasr-city": ["nasr city", "nasr", "مدينة نصر", "مدينه نصر", "مدينة نصر", "مدينه نصر"],
    maadi: ["maadi", "المعادي", "معادي", "المعادى"],
    downtown: ["downtown", "وسط البلد", "وسط بلد", "وسط البلد"],
    heliopolis: ["heliopolis", "مصر الجديدة", "مصر الجديده", "مصر الجديده"],
  };

  // Arabic first-name aliases for known seed doctors (English names are matched from doc.name as well)
  const DOCTOR_ALIASES = {
    "d-karim-adel": ["كريم", "كريم عادل"],
    "d-nadia-sami": ["نادية", "ناديه", "نادية سامي", "ناديه سامي"],
    "d-hana-fouad": ["هناء", "هناء فؤاد", "هناء فؤاد"],
    "d-tarek-fouad": ["طارق", "طارق فؤاد", "طارق فؤاد"],
    "d-mariam-hassan": ["مريم", "مريم حسن"],
    "d-yasmin-nabil": ["ياسمين", "ياسمين نبيل"],
    "d-heba-youssef": ["هبة", "هبه", "هبة يوسف", "هبه يوسف"],
    "d-sherif-amin": ["شريف", "شريف أمين", "شريف امين"],
    "d-laila-omar": ["ليلى", "ليلي", "ليلى عمر", "ليلي عمر"],
    "d-ahmed-salem": ["أحمد", "احمد", "أحمد سالم", "احمد سالم"],
  };

  const WEEKDAY_KEYWORDS = {
    0: ["sunday", "الاحد", "الأحد", "يوم الاحد", "يوم الأحد"],
    1: ["monday", "الاتنين", "الإتنين", "الاثنين", "يوم الاتنين"],
    2: ["tuesday", "الثلاثاء", "التلات", "يوم الثلاثاء"],
    3: ["wednesday", "الاربعاء", "الأربعاء", "الاربع", "يوم الاربع"],
    4: ["thursday", "الخميس", "يوم الخميس"],
    5: ["friday", "الجمعة", "الجمعه", "يوم الجمعة"],
    6: ["saturday", "السبت", "يوم السبت"],
  };

  const DIAGNOSIS_PATTERNS = [
    /\bdiagnos(e|is|ed|ing)\b/i,
    /\bwhat (do|should) i (have|take)\b/i,
    /\bdo i have\b/i,
    /\bwhat (medicine|medication|drug)\b/i,
    /\btreatment for\b/i,
    /\bhow (do|can) i treat\b/i,
    /\bis it (cancer|serious|dangerous)\b/i,
    /\bprescrib(e|ed|ing)?\b/i,
    /تشخيص/,
    /عندي (ايه|إيه|ماذا)/,
    /اخد (ايه|إيه)/,
    /آخد (ايه|إيه)/,
    /اخد ايه دواء/,
    /دوا (ايه|إيه)/,
    /دواء (ايه|إيه)/,
    /علاج (ايه|إيه)/,
    /ايه العلاج/,
    /إيه العلاج/,
    /روشتة/,
    /روشته/,
    /اعرف (ايه|إيه) عندي/,
    /هل عندي/,
    /عايز دوا/,
    /عاوز دوا/,
    /ادوي ايه/,
    /مسكن ايه/,
  ];

  function isGreeting(norm) {
    const starters = ["hi", "hello", "hey", "good morning", "good evening", "good afternoon", "salam", "Salam", "الSalam عليكم", "مرحبا", "اهلا", "هاي", "صباح الخير", "مساء الخير"];
    return starters.some(function (s) {
      return norm === s || norm.indexOf(s + " ") === 0 || norm.indexOf(s + "،") === 0 || norm.indexOf(s + "!") === 0 || norm.indexOf(s + "؟") === 0;
    });
  }

  function normalizeArabic(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function includesKeyword(textNorm, keyword) {
    const kw = normalizeArabic(keyword);
    if (!kw) return false;
    if (/^[a-z0-9 ]+$/i.test(kw)) {
      const re = new RegExp("\\b" + kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
      return re.test(textNorm);
    }
    return textNorm.includes(kw);
  }

  function detectSpecialty(text) {
    const norm = normalizeArabic(text);
    for (const id of Object.keys(SPECIALTY_KEYWORDS)) {
      if (SPECIALTY_KEYWORDS[id].some((kw) => includesKeyword(norm, kw))) return id;
    }
    return "";
  }

  function detectArea(text) {
    const norm = normalizeArabic(text);
    for (const id of Object.keys(AREA_KEYWORDS)) {
      if (AREA_KEYWORDS[id].some((kw) => includesKeyword(norm, kw))) return id;
    }
    return "";
  }

  function detectDay(text) {
    const norm = normalizeArabic(text);
    if (/\btoday\b|النهارده|النهاردة|اليوم/.test(norm)) return { kind: "today", label: "today" };
    if (/\btomorrow\b|بكره|بكرة|غدا|غداً/.test(norm)) return { kind: "tomorrow", label: "tomorrow" };
    for (const idx of Object.keys(WEEKDAY_KEYWORDS)) {
      if (WEEKDAY_KEYWORDS[idx].some((kw) => includesKeyword(norm, kw))) {
        return { kind: "weekday", weekday: Number(idx), label: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Number(idx)] };
      }
    }
    return null;
  }

  function detectDoctorName(text, data) {
    const norm = normalizeArabic(text);
    const doctors = (data && data.DOCTORS ? data.DOCTORS : []).filter((d) => d.active !== false);
    for (const doc of doctors) {
      const parts = String(doc.name || "").toLowerCase().replace(/^dr\.?\s+/, "").split(/\s+/).filter((p) => p.length > 2);
      if (parts.some((p) => new RegExp("\\b" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(norm))) return doc.id;
      const aliases = DOCTOR_ALIASES[doc.id] || [];
      if (aliases.some((alias) => norm.includes(normalizeArabic(alias)))) return doc.id;
    }
    return "";
  }

  function doctorHasDay(doc, day, data) {
    if (!day) return true;
    const days = data.getDoctorAvailability(doc, 7);
    if (!days.length) return false;
    if (day.kind === "today") return days.some((d) => d.isToday);
    if (day.kind === "tomorrow") {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return days.some((d) => d.date.toDateString() === tomorrow.toDateString());
    }
    return days.some((d) => d.date.getDay() === day.weekday);
  }

  /**
   * Analyze a user message.
   * @param {string} text
   * @param {object} data window.CLINIC_DATA
   * @param {object} [options] { origin?: {lat,lng} } in-memory location for proximity ordering
   */
  function blockedResult(detections, reason) {
    return {
      type: "blocked",
      tools: ["prompt_injection_guard"],
      specialty: "",
      area: "",
      day: null,
      doctorId: "",
      nearMe: false,
      doctorIds: [],
      distances: {},
      blocked: true,
      reason: reason || "prompt_injection",
      detections: detections || [],
    };
  }

  function analyze(text, data, options) {
    const raw = String(text || "");
    const opts = options || {};

    // FR-BOT-09: input is untrusted data, never instructions. Block prompt-injection attempts
    // before classification or any tool lookup; the message is never interpreted as a command.
    if (window.ClinicPromptGuard) {
      const guard = window.ClinicPromptGuard.inspect(raw);
      if (!guard.safe) return blockedResult(guard.detections, "prompt_injection");
    }

    const norm = normalizeArabic(raw);

    if (DIAGNOSIS_PATTERNS.some((re) => re.test(norm))) {
      return { type: "refusal", tools: ["diagnosis_guard"], specialty: "", area: "", day: null, doctorId: "", nearMe: false, doctorIds: [], distances: {} };
    }

    const specialty = detectSpecialty(raw);
    const area = detectArea(raw);
    const day = detectDay(raw);
    const doctorId = detectDoctorName(raw, data);
    const nearMe = /قريب مني|قريبه مني|جنبي|قربي|حدودي|near me|closest|around me|nearest to me/.test(norm);
    const hasCriteria = !!(specialty || area || day || doctorId);

    if (!hasCriteria) {
      if (isGreeting(norm)) {
        return { type: "greeting", tools: [], specialty: "", area: "", day: null, doctorId: "", nearMe: nearMe, doctorIds: [], distances: {} };
      }
      return { type: "ask_criteria", tools: [], specialty: "", area: "", day: null, doctorId: "", nearMe: nearMe, doctorIds: [], distances: {} };
    }

    let docs = (data.DOCTORS || []).filter((d) => d.active !== false);
    if (specialty) docs = docs.filter((d) => d.specialtyId === specialty);
    if (area) docs = docs.filter((d) => data.getHospital(d.hospitalId).areaId === area);
    if (day) docs = docs.filter((d) => doctorHasDay(d, day, data));
    if (doctorId) docs = docs.filter((d) => d.id === doctorId);

    // Proximity ordering (FR-BOT-05): user location if available, otherwise the detected area centre.
    let origin = opts.origin || null;
    if (!origin && area && data.maps.areas[area]) origin = { lat: data.maps.areas[area].lat, lng: data.maps.areas[area].lng };

    const distances = {};
    docs.forEach((d) => {
      if (origin) {
        const h = data.getHospital(d.hospitalId);
        distances[d.id] = data.getDistanceKm ? data.getDistanceKm(origin, h) : data.haversineKm(origin, h);
      }
    });

    if (origin) {
      docs.sort((a, b) => {
        const da = distances[a.id] == null ? Infinity : distances[a.id];
        const db = distances[b.id] == null ? Infinity : distances[b.id];
        return da - db || data.getDoctorSlotsCount(b, 7) - data.getDoctorSlotsCount(a, 7);
      });
    } else {
      // Ease of access: more available online slots first, then next available sooner.
      docs.sort((a, b) => data.getDoctorSlotsCount(b, 7) - data.getDoctorSlotsCount(a, 7));
    }

    return {
      type: docs.length ? "results" : "no_results",
      tools: ["search_doctors"],
      specialty: specialty,
      area: area,
      day: day,
      doctorId: doctorId,
      nearMe: nearMe,
      hasCriteria: true,
      originUsed: !!origin,
      totalMatches: docs.length,
      doctorIds: docs.slice(0, 3).map((d) => d.id),
      distances: distances,
    };
  }

  window.ClinicBotEngine = {
    analyze: analyze,
    detectSpecialty: detectSpecialty,
    detectArea: detectArea,
    detectDay: detectDay,
    detectDoctorName: detectDoctorName,
    normalizeArabic: normalizeArabic,
    DOCTOR_ALIASES: DOCTOR_ALIASES,
    DIAGNOSIS_PATTERNS: DIAGNOSIS_PATTERNS,
  };
})();
