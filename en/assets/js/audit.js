/**
 * Clinic Network — Audit log prototype
 * Records access/modification events on patient records and request attachments.
 */
(function () {
  "use strict";

  const KEY = "clinic_audit_v1";

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return null;
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (err) {
      return [];
    }
  }

  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-500))); } catch (err) { /* ignore */ }
  }

  function seedIfNeeded() {
    if (read() !== null) return;
    const now = Date.now();
    const entries = [
      { id: "aud-seed-1", at: new Date(now - 52 * 60000).toISOString(), userId: "u-reception-mona", userName: "Mona Hassan", role: "reception", hospitalId: "nile-care", action: "VIEW_PATIENT_FILE", target: "Patient: Sara Ahmed", details: "Opened patient personal data and visit list (no medical content)." },
      { id: "aud-seed-2", at: new Date(now - 35 * 60000).toISOString(), userId: "u-nurse-omar", userName: "Omar Khaled", role: "nurse", hospitalId: "nile-care", action: "UPLOAD_DOCUMENT", target: "Visit: visit-1001 · Patient: Sara Ahmed", details: "Uploaded a lab result document to the visit." },
      { id: "aud-seed-3", at: new Date(now - 20 * 60000).toISOString(), userId: "u-patient-sara", userName: "Sara Ahmed", role: "patient", hospitalId: null, action: "VIEW_MEDICAL_RECORD", target: "Patient: Sara Ahmed", details: "Viewed full medical record across all hospitals." },
      { id: "aud-seed-4", at: new Date(now - 12 * 60000).toISOString(), userId: "u-reception-shifa", userName: "Huda Samir", role: "reception", hospitalId: "al-shifa", action: "UPLOAD_REQUEST_ATTACHMENT", target: "Request: REQ-20007", details: "Attached a document to the resource request." },
    ];
    write(entries);
  }

  function currentActor() {
    try {
      if (window.ClinicAuth && window.ClinicAuth.getSession) {
        const s = window.ClinicAuth.getSession();
        if (s) return { userId: s.userId, userName: s.name, role: s.role, hospitalId: s.hospitalId || null };
      }
    } catch (err) { /* ignore */ }
    return { userId: null, userName: "System", role: "system", hospitalId: null };
  }

  function log(action, target, details, actorOverride) {
    seedIfNeeded();
    const list = read() || [];
    const actor = actorOverride || currentActor();
    list.push(Object.assign({
      id: "aud-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      at: new Date().toISOString(),
      action: action,
      target: target || "",
      details: details || "",
    }, actor));
    write(list);
  }

  function categoryOf(action) {
    const a = String(action || "");
    if (a.indexOf("ATTACHMENT") !== -1) return "attachment";
    if (a.indexOf("REQUEST") !== -1) return "request";
    if (a.indexOf("PATIENT") !== -1 || a.indexOf("VISIT") !== -1 || a.indexOf("RECORD") !== -1 || a.indexOf("DOCUMENT") !== -1) return "record";
    return "other";
  }

  function list() {
    seedIfNeeded();
    return (read() || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at));
  }

  function listForHospital(hospitalId) {
    return list().filter((e) => e.hospitalId === hospitalId);
  }

  window.ClinicAudit = {
    ensureSeed: seedIfNeeded,
    log: log,
    list: list,
    listForHospital: listForHospital,
    categoryOf: categoryOf,
  };
  seedIfNeeded();
})();
