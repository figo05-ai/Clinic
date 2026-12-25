/**
 * Clinic Network — Shared resource inventory store (prototype)
 * Used by reception matching (available stock) and the Admin resource dashboard.
 */
(function () {
  "use strict";

  const KEY = "clinic_resources_v1";
  const STALE_HOURS = 24;

  function getStaleHours() {
    try {
      const settings = JSON.parse(localStorage.getItem("clinic_system_settings_v1") || "{}") || {};
      const value = Number(settings.staleHours);
      return Number.isFinite(value) && value > 0 ? value : STALE_HOURS;
    } catch (err) {
      return STALE_HOURS;
    }
  }

  const TYPES = [
    { id: "bed", name: "الأسرّة", icon: "bi-hospital", categories: [
      { id: "standard", name: "أسرّة عادية" },
      { id: "icu", name: "أسرّة عناية مركزة" },
      { id: "emergency", name: "أسرّة طوارئ" },
    ]},
    { id: "blood", name: "الدم", icon: "bi-droplet", categories: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => ({ id: g, name: g })) },
    { id: "platelets", name: "الصفائح", icon: "bi-capsule", categories: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => ({ id: g, name: g })) },
  ];

  const INITIAL_STOCK = {
    "nile-care": {
      bed: { standard: 24, icu: 4, emergency: 6 },
      blood: { "A+": 10, "A-": 4, "B+": 8, "B-": 2, "AB+": 3, "AB-": 1, "O+": 12, "O-": 3 },
      platelets: { "A+": 5, "A-": 2, "B+": 4, "B-": 1, "AB+": 2, "AB-": 0, "O+": 6, "O-": 2 },
    },
    "al-shifa": {
      bed: { standard: 18, icu: 0, emergency: 4 },
      blood: { "A+": 6, "A-": 2, "B+": 10, "B-": 3, "AB+": 2, "AB-": 0, "O+": 8, "O-": 4 },
      platelets: { "A+": 3, "A-": 1, "B+": 5, "B-": 1, "AB+": 1, "AB-": 0, "O+": 4, "O-": 1 },
    },
    "city-general": {
      bed: { standard: 30, icu: 6, emergency: 8 },
      blood: { "A+": 12, "A-": 5, "B+": 4, "B-": 1, "AB+": 4, "AB-": 2, "O+": 9, "O-": 2 },
      platelets: { "A+": 6, "A-": 2, "B+": 2, "B-": 1, "AB+": 2, "AB-": 1, "O+": 8, "O-": 3 },
    },
  };

  // Demo stale cells (> 24h without an update)
  const STALE_OFFSETS = {
    "nile-care|blood|AB-": 30,
    "city-general|platelets|AB-": 36,
    "al-shifa|bed|emergency": 28,
  };

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && data.hospitals ? data : null;
    } catch (err) {
      return null;
    }
  }

  function seed() {
    const now = Date.now();
    const state = { hospitals: {}, history: [] };
    Object.keys(INITIAL_STOCK).forEach((hid) => {
      state.hospitals[hid] = {};
      Object.keys(INITIAL_STOCK[hid]).forEach((type) => {
        state.hospitals[hid][type] = {};
        Object.keys(INITIAL_STOCK[hid][type]).forEach((cat) => {
          const staleH = STALE_OFFSETS[hid + "|" + type + "|" + cat];
          const hoursAgo = staleH || (1 + ((cat.length + type.length + hid.length) % 7));
          state.hospitals[hid][type][cat] = {
            total: INITIAL_STOCK[hid][type][cat],
            lastUpdated: new Date(now - hoursAgo * 3600000).toISOString(),
          };
        });
      });
    });
    write(state);
    return state;
  }

  function write(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  }

  function load() {
    return read() || seed();
  }

  function getTotal(hospitalId, type, category) {
    const state = load();
    const cell = state.hospitals[hospitalId] && state.hospitals[hospitalId][type] && state.hospitals[hospitalId][type][category];
    return cell ? Number(cell.total) || 0 : 0;
  }

  function getCell(hospitalId, type, category) {
    const state = load();
    const cell = state.hospitals[hospitalId] && state.hospitals[hospitalId][type] && state.hospitals[hospitalId][type][category];
    return cell ? { total: Number(cell.total) || 0, lastUpdated: cell.lastUpdated } : { total: 0, lastUpdated: null };
  }

  function isStale(hospitalId, type, category, thresholdHours) {
    const cell = getCell(hospitalId, type, category);
    if (!cell.lastUpdated) return true;
    const limit = (thresholdHours || getStaleHours()) * 3600000;
    return Date.now() - new Date(cell.lastUpdated).getTime() > limit;
  }

  function getStaleList(hospitalId) {
    const out = [];
    TYPES.forEach((t) => {
      t.categories.forEach((c) => {
        if (isStale(hospitalId, t.id, c.id)) {
          const cell = getCell(hospitalId, t.id, c.id);
          out.push({
            type: t.id, typeName: t.name, category: c.id, categoryName: c.name,
            total: cell.total, lastUpdated: cell.lastUpdated,
            hoursAgo: cell.lastUpdated ? Math.floor((Date.now() - new Date(cell.lastUpdated).getTime()) / 3600000) : null,
          });
        }
      });
    });
    return out;
  }

  function setTotal(hospitalId, type, category, total, actorName) {
    const value = Math.max(0, Math.round(Number(total)));
    if (!Number.isFinite(value)) return { ok: false, error: "invalid" };
    const state = load();
    if (!state.hospitals[hospitalId] || !state.hospitals[hospitalId][type] || !state.hospitals[hospitalId][type][category]) return { ok: false, error: "not_found" };
    const cell = state.hospitals[hospitalId][type][category];
    const oldTotal = Number(cell.total) || 0;
    if (oldTotal === value) return { ok: true, unchanged: true, cell: cell };
    cell.total = value;
    cell.lastUpdated = new Date().toISOString();
    state.history = state.history || [];
    state.history.push({
      id: "rh-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      at: cell.lastUpdated,
      hospitalId: hospitalId,
      type: type,
      category: category,
      oldTotal: oldTotal,
      newTotal: value,
      actor: actorName || "الإدارة",
    });
    write(state);
    return { ok: true, cell: cell };
  }

  function getHistory(hospitalId, limit) {
    const state = load();
    const list = (state.history || []).filter((h) => h.hospitalId === hospitalId).sort((a, b) => new Date(b.at) - new Date(a.at));
    return limit ? list.slice(0, limit) : list;
  }

  function typeName(typeId) {
    const t = TYPES.find((x) => x.id === typeId);
    return t ? t.name : typeId;
  }

  function categoryName(typeId, categoryId) {
    const t = TYPES.find((x) => x.id === typeId);
    const c = t && t.categories.find((x) => x.id === categoryId);
    return c ? c.name : categoryId;
  }

  window.ClinicResources = {
    STALE_HOURS: STALE_HOURS,
    getStaleHours: getStaleHours,
    TYPES: TYPES,
    getTotal: getTotal,
    getCell: getCell,
    isStale: isStale,
    getStaleList: getStaleList,
    setTotal: setTotal,
    getHistory: getHistory,
    typeName: typeName,
    categoryName: categoryName,
  };
})();
