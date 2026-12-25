/**
 * Clinic Network — one-command prototype seed
 * Run from the browser console:  ClinicSeed.run()
 * or open _dev/seed.html and press "Reset & seed all data".
 */
(function () {
  "use strict";

  const PREFIX = "clinic_";

  function clearPrototypeData() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(PREFIX) === 0) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    return keys.length;
  }

  function counts() {
    const read = (k) => {
      try {
        const v = JSON.parse(localStorage.getItem(k) || "[]");
        return Array.isArray(v) ? v.length : 0;
      } catch (err) { return 0; }
    };
    const res = (() => {
      try { return JSON.parse(localStorage.getItem("clinic_resources_v1") || "{}"); } catch (err) { return {}; }
    })();
    let resourceCells = 0;
    Object.keys(res.hospitals || {}).forEach((hid) => {
      Object.keys(res.hospitals[hid]).forEach((type) => {
        resourceCells += Object.keys(res.hospitals[hid][type] || {}).length;
      });
    });
    let visits = read("clinic_visits_v1");
    if (window.ClinicPatient && window.ClinicPatient.getVisits) {
      try { visits = window.ClinicPatient.getVisits("u-patient-sara").length; } catch (err) { /* keep stored count */ }
    }
    return {
      users: read("clinic_users_v1"),
      bookings: read("clinic_bookings_v1"),
      visits: visits,
      requests: read("clinic_requests_v1"),
      notifications: read("clinic_notifications_v1"),
      patients: read("clinic_patients_v1"),
      auditEvents: read("clinic_audit_v1"),
      resourceCells: resourceCells,
      botLogs: read("clinic_bot_logs_v1"),
    };
  }

  /**
   * Clears all clinic_* localStorage keys and re-seeds everything.
   * Requires data.js, auth.js, patient.js, resources.js, audit.js and reception.js to be loaded.
   */
  function run(options) {
    const opts = options || {};
    const removed = clearPrototypeData();

    // 1) auth seed users
    if (window.ClinicAuth && window.ClinicAuth.findUserByIdentifier) {
      window.ClinicAuth.findUserByIdentifier("01000000001");
    }
    // 2) resource stock
    if (window.ClinicResources && window.ClinicResources.getTotal) {
      window.ClinicResources.getTotal("nile-care", "bed", "standard");
    }
    // 3) reception seed (board bookings, patients, requests, notifications) + patient seed merge
    if (window.ClinicReception && window.ClinicReception.ensureReceptionSeed) {
      window.ClinicReception.ensureReceptionSeed();
    }
    // 4) patient seed merge (if reception module was not loaded)
    if (window.ClinicPatient && window.ClinicPatient.getBookings) {
      window.ClinicPatient.getBookings("u-patient-sara");
    }
    // 5) audit seed
    if (window.ClinicAudit && window.ClinicAudit.ensureSeed) {
      window.ClinicAudit.ensureSeed();
    }

    const summary = { removedKeys: removed, seeded: counts() };
    if (opts.reload) {
      window.location.reload();
    }
    return summary;
  }

  window.ClinicSeed = { run: run, clearPrototypeData: clearPrototypeData, counts: counts };
})();
