/**
 * Clinic Network — Nurse portal (Phase 5)
 * Hospital-scoped visits, medical content view and document uploads.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const AUTH = window.ClinicAuth;
  const P = window.ClinicPatient;
  if (!D || !AUTH) return;

  const esc = D.escapeHtml;
  const VISITS_KEY = "clinic_visits_v1";

  function readJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ } }
  function hospitalOf(id) { return D.getHospital(id) || D.HOSPITALS[0]; }
  function formatDate(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
  function formatDateTime(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" }); }
  function formatBytes(bytes) { if (!bytes && bytes !== 0) return "—"; if (bytes < 1024) return bytes + " B"; if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB"; return (bytes / (1024 * 1024)).toFixed(1) + " MB"; }
  function alertBox(type, message) {
    const icons = { info: "bi-info-circle", success: "bi-check-circle", warning: "bi-exclamation-triangle", danger: "bi-x-circle" };
    const k = icons[type] ? type : "info";
    return '<div class="ui-alert ui-alert-' + k + '" role="alert"><i class="bi ' + icons[k] + '"></i><div>' + message + "</div></div>";
  }
  function toast(msg, variant, title) { if (window.UI && window.UI.toast) window.UI.toast(msg, variant || "info", title); }
  function initials(name) { return String(name || "").replace(/^Dr\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join(""); }
  function openModal(opts) {
    const backdrop = document.createElement("div");
    backdrop.className = "ui-modal-backdrop open";
    backdrop.innerHTML =
      '<div class="ui-modal' + (opts.large ? " ui-modal-lg" : "") + '" role="dialog" aria-modal="true"><div class="ui-modal-header"><h3 class="ui-modal-title">' + (opts.title || "") + '</h3><button class="ui-close" type="button" data-nclose aria-label="إغلاق"><i class="bi bi-x-lg"></i></button></div><div class="ui-modal-body">' + (opts.body || "") + '</div><div class="ui-modal-footer"><button class="ui-btn ui-btn-secondary" type="button" data-nclose>إغلاق</button></div></div>';
    function close() { backdrop.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelectorAll("[data-nclose]").forEach((b) => b.addEventListener("click", close));
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
    document.body.style.overflow = "hidden";
    return { close: close, $: (s) => backdrop.querySelector(s) };
  }

  function getHospitalVisits(hospitalId) {
    const map = new Map();
    if (P && P.getAllSeedVisits) {
      P.getAllSeedVisits().filter((v) => v.hospitalId === hospitalId).forEach((v) => {
        const copy = JSON.parse(JSON.stringify(v));
        if (!copy.patientName && copy.patientId) {
          const u = AUTH.findUserById ? AUTH.findUserById(copy.patientId) : null;
          copy.patientName = u ? u.name : "المريض";
          copy.patientMobile = u ? u.mobile : copy.patientMobile || "";
        }
        map.set(copy.id, copy);
      });
    }
    const stored = readJSON(VISITS_KEY, []);
    (Array.isArray(stored) ? stored : []).filter((v) => v.hospitalId === hospitalId).forEach((v) => map.set(v.id, v));
    return Array.from(map.values()).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  }

  function renderNurseShell(session, active, title, subtitle) {
    const shell = document.getElementById("appShell");
    if (!shell) return;
    const hospital = hospitalOf(session.hospitalId);
    const user = AUTH.getCurrentUser() || { name: session.name };
    const sidebar = document.getElementById("nurseSidebar");
    if (sidebar) {
      sidebar.innerHTML =
        '<a href="index.html" class="app-brand"><span class="brand-mark"><i class="bi bi-hospital" aria-hidden="true"></i></span><span class="brand-text">كلينك<small>بوابة التمريض</small></span></a>' +
        '<div class="app-role-preview" style="padding-bottom:8px"><span class="ui-label">المستشفى</span><div class="app-context" style="width:100%;justify-content:flex-start;white-space:normal"><i class="bi bi-buildings"></i><span>' + esc(hospital.name) + "</span></div></div>" +
        '<nav class="app-nav" aria-label="تنقل بوابة التمريض">' +
        '<div class="app-nav-section">الرعاية</div>' +
        '<a class="app-nav-link' + (active === "visits" ? " active" : "") + '" href="nurse-dashboard.html"' + (active === "visits" ? ' aria-current="page"' : "") + '><i class="bi bi-clipboard2-pulse" aria-hidden="true"></i><span>الزيارات</span></a>' +
        "</nav>" +
        '<div class="app-sidebar-footer">مسجل الدخول باسم <strong>' + esc(user.name) + "</strong><br>الوصول لمستشفاك فقط</div>";
    }
    const topbar = document.getElementById("nurseTopbar");
    if (topbar) {
      topbar.innerHTML =
        '<button class="app-menu-btn" type="button" aria-label="تبديل القائمة" aria-expanded="false" aria-controls="nurseSidebar"><i class="bi bi-list" aria-hidden="true"></i></button>' +
        '<div class="app-topbar-title"><h1>' + esc(title) + "</h1><small>" + esc(subtitle) + "</small></div>" +
        '<div class="app-topbar-spacer"></div>' +
        '<span class="app-context"><i class="bi bi-hospital" aria-hidden="true"></i><span>' + esc(hospital.name) + "</span></span>" +
        '<div class="user-menu"><button class="user-menu-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="user-avatar" aria-hidden="true">' + esc(initials(user.name)) + "</span>" +
        '<span class="user-meta"><strong>' + esc(user.name) + "</strong><small>التمريض</small></span>" +
        '<i class="bi bi-chevron-down" aria-hidden="true"></i></button>' +
        '<div class="user-menu-list" role="menu"><a href="nurse-dashboard.html" role="menuitem"><i class="bi bi-clipboard2-pulse"></i> الزيارات</a>' +
        '<a href="index.html" role="menuitem"><i class="bi bi-house"></i> الموقع العام</a><div class="divider" role="separator"></div>' +
        '<button type="button" role="menuitem" data-logout><i class="bi bi-box-arrow-right"></i> تسجيل الخروج</button></div></div>';
    }
    const menuBtn = shell.querySelector(".app-menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        const open = shell.classList.toggle("sidebar-open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      shell.querySelectorAll("[data-sidebar-close]").forEach((el) => el.addEventListener("click", () => {
        shell.classList.remove("sidebar-open"); menuBtn.setAttribute("aria-expanded", "false");
      }));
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

  function documentCounts(v) {
    return {
      prescriptions: (v.prescriptions || []).length,
      labs: (v.labs || []).length,
      radiology: (v.radiology || []).length,
      attachments: (v.attachments || []).length,
    };
  }

  function initVisitsList() {
    const root = document.getElementById("nurseVisitsRoot");
    if (!root) return;
    const session = AUTH.requireRole("nurse");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderNurseShell(session, "visits", "الزيارات", "راجع زيارات مستشفاك وارفع المستندات الطبية");
    let query = "";
    let doctorFilter = "ALL";

    function render() {
      const visits = getHospitalVisits(hospital.id);
      const doctors = D.doctorsByHospital(hospital.id);
      const todayKey = new Date().toDateString();
      const todayCount = visits.filter((v) => new Date(v.visitDate).toDateString() === todayKey).length;
      const q = query.trim().toLowerCase();
      const filtered = visits.filter((v) => {
        const doc = D.getDoctor(v.doctorId);
        if (doctorFilter !== "ALL" && v.doctorId !== doctorFilter) return false;
        if (!q) return true;
        const hay = [v.patientName || "", v.patientMobile || "", v.bookingNo || "", doc ? doc.name : "", doc ? D.specialtyName(doc.specialtyId) : ""].join(" ").toLowerCase();
        return hay.includes(q);
      });

      let html =
        '<div class="app-page-head"><div><h2>الزيارات</h2><p>' + esc(hospital.name) + " · الزيارات الظاهرة هي زيارات مستشفاك فقط</p></div></div>" +
        '<div class="app-grid app-grid-3" style="margin-bottom:18px">' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon"><i class="bi bi-clipboard2-pulse"></i></div><div><p class="ui-stat-label">زيارات المستشفيات</p><p class="ui-stat-value">' + visits.length + '</p><div class="ui-stat-note">الزيارات المؤكدة فقط</div></div></div></div>' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-success"><i class="bi bi-calendar2-check"></i></div><div><p class="ui-stat-label">زيارات اليوم</p><p class="ui-stat-value">' + todayCount + '</p><div class="ui-stat-note">' + esc(new Date().toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" })) + '</div></div></div></div>' +
        '<div class="ui-card"><div class="ui-stat"><div class="ui-stat-icon is-warning"><i class="bi bi-file-earmark-medical"></i></div><div><p class="ui-stat-label">المستندات المرفوعة</p><p class="ui-stat-value">' + visits.reduce((s, v) => { const c = documentCounts(v); return s + c.prescriptions + c.labs + c.radiology + c.attachments; }, 0) + '</p><div class="ui-stat-note">الروشتات والتحاليل والأشعة والمرفقات</div></div></div></div>' +
        "</div>" +
        '<div class="ui-card" style="margin-bottom:18px"><div class="ui-card-body"><div class="booking-search-form">' +
        '<div class="ui-field" style="flex:1;min-width:240px"><label class="ui-label" for="nurseSearch">بحث الزيارات</label><input class="ui-input" id="nurseSearch" type="search" placeholder="اسم المريض، الموبايل، رقم الحجز أو الدكتور" value="' + esc(query) + '"></div>' +
        '<div class="ui-field" style="min-width:210px"><label class="ui-label" for="nurseDoctorFilter">الدكتور</label><select class="ui-select" id="nurseDoctorFilter"><option value="ALL">كل الدكاترة</option>' +
        doctors.map((d) => '<option value="' + esc(d.id) + '"' + (doctorFilter === d.id ? " selected" : "") + ">" + esc(d.name) + " · " + esc(D.specialtyName(d.specialtyId)) + "</option>").join("") +
        "</select></div></div></div></div>";

      if (!filtered.length) {
        html += '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-clipboard2-x"></i></div><h4>لا توجد زيارات</h4><p>الزيارات بتتعمل لما الاستقبال يأكد حضور المريض. جرّب بحث أو فلتر دكتور آخر.</p></div></div>';
      } else {
        html += '<div class="booking-list">' + filtered.map((v) => {
          const doc = D.getDoctor(v.doctorId);
          const d = new Date(v.visitDate);
          const c = documentCounts(v);
          return '<article class="booking-card"><div class="booking-date"><span class="booking-date-day">' + d.getDate() + '</span><span class="booking-date-month">' + d.toLocaleString("ar-EG-u-nu-latn", { month: "short" }) + "</span></div>" +
            '<div class="booking-card-body"><div class="booking-card-head"><div><h3 class="booking-card-title">' + esc(v.patientName || "المريض") + "</h3>" +
            '<p class="booking-card-sub">' + esc(v.patientMobile || "لا يوجد موبايل") + (v.bookingNo ? " · " + esc(v.bookingNo) : "") + " · " + formatDateTime(v.visitDate) + "</p></div>" +
            '<span class="ui-badge ui-badge-success"><span class="ui-dot"></span>مؤكد</span></div>' +
            '<div class="booking-meta-grid"><span><i class="bi bi-person-badge"></i> ' + esc(doc ? doc.name : "—") + " · " + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</span>" +
            '<span><i class="bi bi-capsule"></i> ' + c.prescriptions + " روشتة</span>" +
            '<span><i class="bi bi-clipboard2-pulse"></i> ' + c.labs + " تحليل</span>" +
            '<span><i class="bi bi-radioactive"></i> ' + c.radiology + " أشعة</span>" +
            '<span><i class="bi bi-paperclip"></i> ' + c.attachments + " مرفق</span></div>" +
            '<div class="booking-actions"><a class="ui-btn ui-btn-primary ui-btn-sm" href="nurse-visit.html?id=' + encodeURIComponent(v.id) + '"><i class="bi bi-folder2-open"></i> فتح الزيارة</a></div>' +
            "</div></article>";
        }).join("") + "</div>";
      }
      root.innerHTML = html;

      const search = document.getElementById("nurseSearch");
      search.addEventListener("input", () => {
        query = search.value;
        render();
        const el = document.getElementById("nurseSearch");
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
      const sel = document.getElementById("nurseDoctorFilter");
      sel.addEventListener("change", () => { doctorFilter = sel.value; render(); });
    }
    render();
  }

  function renderUploadForm(visitId, visit) {
    return (
      '<div class="ui-card"><div class="ui-card-body">' +
      '<h3 class="record-section-title"><i class="bi bi-cloud-arrow-up"></i> رفع مستند طبي</h3>' +
      '<p class="ui-muted" style="font-size:13px;margin:0 0 14px">المستند يتم ربطه بالزيارة والمريض، ويظهر في السجل الطبي للمريض في المستشفى ده.</p>' +
      '<form id="nurseUploadForm" novalidate>' +
      '<div class="ui-form-grid">' +
      '<div class="ui-field"><label class="ui-label" for="upType">نوع المستند</label><select class="ui-select" id="upType">' +
      '<option value="prescription">روشتة</option><option value="lab">نتيجة تحليل (صورة)</option><option value="radiology">تقرير أشعة (صورة)</option><option value="attachment">تقرير / مرفق آخر</option></select></div>' +
      '<div class="ui-field"><label class="ui-label" for="upTitle">العنوان / الاسم</label><input class="ui-input" id="upTitle" type="text" placeholder="مثال: صورة دم كاملة (CBC)"></div>' +
      '<div class="ui-field ui-col-span-2"><label class="ui-label" for="upNotes">ملاحظات / تعليمات <span class="ui-اختياري">(اختياري)</span></label><textarea class="ui-textarea" id="upNotes" rows="2" placeholder="الجرعة، التعليمات، ملخص النتائج أو وصف قصير"></textarea></div>' +
      '<div class="ui-field ui-col-span-2"><label class="ui-label" for="upFile">الملف</label><input class="ui-input" id="upFile" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"><span class="ui-help" id="upFileHelp">صور (JPG، PNG، WEBP) أو PDF · حتى 10 ميجابايت · التحاليل والأشعة تقبل صور فقط.</span></div>' +
      "</div>" +
      '<div id="upAlert" style="margin-top:12px"></div>' +
      '<div class="ds-row" style="margin-top:12px"><button type="button" class="ui-btn ui-btn-primary" id="upSaveBtn"><i class="bi bi-upload"></i> رفع مستند</button></div>' +
      "</form></div></div>"
    );
  }

  function initVisitDetail() {
    const root = document.getElementById("nurseVisitRoot");
    if (!root) return;
    const session = AUTH.requireRole("nurse");
    if (!session) return;
    const hospital = hospitalOf(session.hospitalId);
    renderNurseShell(session, "visits", "تفاصيل الزيارة", "المحتوى الطبي لزيارات مستشفاك فقط");
    const visitId = new URLSearchParams(window.location.search).get("id") || "";
    const visit = getHospitalVisits(hospital.id).find((v) => v.id === visitId);
    if (!visit) {
      root.innerHTML = '<div class="ui-card"><div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-shield-lock"></i></div><h4>الزيارة غير موجودة</h4><p>الزيارة دي غير موجودة أو تخص مستشفى تاني. التمريض يقدر يفتح زيارات مستشفاه فقط.</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="nurse-dashboard.html">العودة للزيارات</a></div></div>';
      return;
    }
    if (window.ClinicAudit) window.ClinicAudit.log("VIEW_VISIT", "زيارة: " + visit.id + " · المريض: " + (visit.patientName || "المريض"), "عرض المحتوى الطبي لزيارة في المستشفى.");
    const doc = D.getDoctor(visit.doctorId);

    function imageModal(title, src) {
      if (window.ClinicAudit) window.ClinicAudit.log("VIEW_VISIT_DOCUMENT", "زيارة: " + visit.id + " · المريض: " + (visit.patientName || "المريض"), "عرض المستند: " + title + ".");
      openModal({ title: esc(title), large: true, body: '<div style="text-align:center;background:#f4f8ff;border-radius:12px;padding:12px"><img src="' + esc(src || "assets/img/health/laboratory-3.webp") + '" alt="معاينة المستند" style="max-width:100%;height:auto;border-radius:8px"></div><p class="ui-help" style="margin-top:8px">معاينة بروتوتايب. في الإنتاج الملف الأصلي المرفوع هيظهر من تخزين آمن.</p>' });
    }

    function docCard(item, title, summary, image) {
      return '<div class="record-doc-card"><div class="record-doc-icon"><i class="bi bi-file-medical"></i></div><div><strong>' + esc(title) + "</strong><span>" + esc(summary || "") + "</span>" +
        '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-nurse-view="' + esc(title) + '" data-nurse-img="' + esc(image || "assets/img/health/laboratory-3.webp") + '"><i class="bi bi-eye"></i> عرض</button></div></div>';
    }

    function render() {
      const fresh = getHospitalVisits(hospital.id).find((v) => v.id === visitId) || visit;
      const prescriptions = fresh.prescriptions || [], labs = fresh.labs || [], radiology = fresh.radiology || [], attachments = fresh.attachments || [];
      let html =
        '<div class="app-page-head"><div><div class="ds-row" style="margin-bottom:4px"><a href="nurse-dashboard.html" class="ui-link"><i class="bi bi-arrow-left"></i> الزيارات</a></div>' +
        '<h2>' + esc(fresh.patientName || "المريض") + " · تفاصيل الزيارة</h2>" +
        "<p>" + esc(hospital.name) + " · " + formatDate(fresh.visitDate) + "</p></div>" +
        '<span class="ui-badge ui-badge-success"><span class="ui-dot"></span>مؤكد</span></div>' +
        '<div class="detail-section-grid" style="grid-template-columns:minmax(0,1fr) 360px">' +
        '<div class="detail-main">' +
        // Patient + visit summary
        '<div class="ui-card"><div class="ui-card-body">' +
        '<h3 class="record-section-title"><i class="bi bi-person-vcard"></i> المريض والزيارة</h3>' +
        '<div class="patient-facts">' +
        "<div><span>المريض</span><strong>" + esc(fresh.patientName || "—") + "</strong></div>" +
        "<div><span>الموبايل</span><strong>" + esc(fresh.patientMobile || "—") + "</strong></div>" +
        "<div><span>حجز</span><strong>" + esc(fresh.bookingNo || "—") + "</strong></div>" +
        "<div><span>الدكتور</span><strong>" + esc(doc ? doc.name : "—") + " · " + esc(doc ? D.specialtyName(doc.specialtyId) : "") + "</strong></div>" +
        "<div><span>تاريخ الزيارة</span><strong>" + formatDate(fresh.visitDate) + "</strong></div>" +
        "<div><span>المستشفى</span><strong>" + esc(hospital.name) + "</strong></div>" +
        "</div>" +
        (fresh.summary ? '<p class="detail-text" style="margin-top:14px">' + esc(fresh.summary) + "</p>" : "") +
        "</div></div>" +
        // Prescriptions
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-capsule"></i> الروشتات (' + prescriptions.length + ")</h3>" +
        (prescriptions.length ? '<div class="record-item-list">' + prescriptions.map((p) =>
          '<div class="record-item"><div><strong>' + esc(p.name) + "</strong><span>" + esc((p.dose || "") + (p.instructions ? " · " + p.instructions : "")) + (p.fileName ? " · " + esc(p.fileName) : "") + "</span></div></div>"
        ).join("") + "</div>" : '<p class="ui-muted" style="font-size:13px;margin:0">لسه مفيش روشتات مرفوعة للزيارة دي.</p>') +
        "</div></div>" +
        // Labs
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-clipboard2-pulse"></i> نتائج التحاليل (' + labs.length + ")</h3>" +
        (labs.length ? '<div class="record-doc-grid">' + labs.map((l) => docCard(l, l.name, l.summary || (l.fileName ? "الملف المرفوع: " + l.fileName : "نتيجة تحليل"), l.image)).join("") + "</div>" : '<p class="ui-muted" style="font-size:13px;margin:0">لسه مفيش نتائج تحاليل مرفوعة للزيارة دي.</p>') +
        "</div></div>" +
        // Radiology
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-radioactive"></i> تقارير الأشعة (' + radiology.length + ")</h3>" +
        (radiology.length ? '<div class="record-doc-grid">' + radiology.map((r) => docCard(r, r.name, r.summary || (r.fileName ? "الملف المرفوع: " + r.fileName : "تقرير أشعة"), r.image)).join("") + "</div>" : '<p class="ui-muted" style="font-size:13px;margin:0">لسه مفيش تقارير أشعة مرفوعة للزيارة دي.</p>') +
        "</div></div>" +
        // Attachments
        '<div class="ui-card"><div class="ui-card-body"><h3 class="record-section-title"><i class="bi bi-paperclip"></i> المرفقات (' + attachments.length + ")</h3>" +
        (attachments.length ? '<div class="record-item-list">' + attachments.map((a) =>
          '<div class="record-item"><div><strong>' + esc(a.title || a.fileName || "مرفق") + "</strong><span>" + esc(a.fileName || "") + (a.size ? " · " + formatBytes(a.size) : "") + "</span></div>" +
          '<button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-nurse-view="' + esc(a.title || "مرفق") + '" data-nurse-img="' + esc(a.image || "assets/img/health/laboratory-3.webp") + '"><i class="bi bi-eye"></i> عرض</button></div>'
        ).join("") + "</div>" : '<p class="ui-muted" style="font-size:13px;margin:0">لسه مفيش مرفقات مرفوعة للزيارة دي.</p>') +
        "</div></div>" +
        "</div>" +
        '<aside class="detail-side">' + renderUploadForm(fresh.id, fresh) + "</aside></div>";
      root.innerHTML = html;

      root.querySelectorAll("[data-nurse-view]").forEach((btn) => btn.addEventListener("click", () => imageModal(btn.getAttribute("data-nurse-view"), btn.getAttribute("data-nurse-img"))));

      const fileInput = document.getElementById("upFile");
      const typeSelect = document.getElementById("upType");
      const helpEl = document.getElementById("upFileHelp");
      function syncAccept() {
        const t = typeSelect.value;
        if (t === "lab" || t === "radiology") {
          fileInput.setAttribute("accept", "image/png,image/jpeg,image/webp");
          helpEl.textContent = "صور فقط (JPG، PNG، WEBP) · حتى 10 ميجابايت.";
        } else {
          fileInput.setAttribute("accept", "image/png,image/jpeg,image/webp,application/pdf");
          helpEl.textContent = "صور (JPG، PNG، WEBP) أو PDF · حتى 10 ميجابايت.";
        }
      }
      typeSelect.addEventListener("change", syncAccept);
      syncAccept();

      document.getElementById("upSaveBtn").addEventListener("click", () => {
        const alertEl = document.getElementById("upAlert");
        const type = typeSelect.value;
        const title = document.getElementById("upTitle").value.trim();
        const notes = document.getElementById("upNotes").value.trim();
        const file = fileInput.files && fileInput.files[0];
        alertEl.innerHTML = "";
        document.getElementById("upTitle").classList.remove("is-invalid");
        let hasError = false;
        if (title.length < 2) { document.getElementById("upTitle").classList.add("is-invalid"); hasError = true; }
        if (!file) hasError = true;
        if (hasError) { alertEl.innerHTML = alertBox("danger", "اكتب عنوان المستند واختر ملفًا لرفعه."); return; }
        const typeOk = type === "lab" || type === "radiology" ? /^image\/(png|jpeg|webp)$/.test(file.type) : (/^image\/(png|jpeg|webp)$/.test(file.type) || file.type === "application/pdf");
        if (!typeOk) {
          alertEl.innerHTML = alertBox("danger", type === "lab" || type === "radiology" ? "نتائج التحاليل وتقارير الأشعة لازم تترفع كصور JPG أو PNG أو WEBP." : "نوع الملف غير مدعوم. ارفع صورة JPG أو PNG أو WEBP أو ملف PDF.");
          return;
        }
        if (file.size > 10 * 1024 * 1024) { alertEl.innerHTML = alertBox("danger", "الملف أكبر من 10 ميجابايت. اختر ملفًا أصغر."); return; }

        const stored = readJSON(VISITS_KEY, []);
        const arr = Array.isArray(stored) ? stored : [];
        let target = arr.find((v) => v.id === visitId);
        if (!target) {
          target = JSON.parse(JSON.stringify(fresh));
          target.prescriptions = target.prescriptions || [];
          target.labs = target.labs || [];
          target.radiology = target.radiology || [];
          target.attachments = target.attachments || [];
          arr.push(target);
        }
        const meta = { fileName: file.name, mime: file.type, size: file.size, uploadedAt: new Date().toISOString(), uploadedBy: session.name };
        const placeholders = {
          lab: "assets/img/health/laboratory-3.webp",
          radiology: "assets/img/health/cardiology-2.webp",
          prescription: "assets/img/health/consultation-4.webp",
          attachment: "assets/img/health/laboratory-3.webp",
        };
        if (type === "prescription") {
          target.prescriptions.push(Object.assign({ name: title, dose: notes || "حسب الروشتة", instructions: "ملف روشتة مرفوع", image: placeholders.prescription }, meta));
        } else if (type === "lab") {
          target.labs.push(Object.assign({ name: title, date: new Date().toISOString(), summary: notes || "صورة نتيجة تحليل مرفوعة", image: placeholders.lab }, meta));
        } else if (type === "radiology") {
          target.radiology.push(Object.assign({ name: title, date: new Date().toISOString(), summary: notes || "صورة تقرير أشعة مرفوعة", image: placeholders.radiology }, meta));
        } else {
          target.attachments.push(Object.assign({ title: title, image: placeholders.attachment }, meta));
        }
        writeJSON(VISITS_KEY, arr);
        if (window.ClinicAudit) {
          const typeLabels = { prescription: "روشتة", lab: "نتيجة تحليل", radiology: "تقرير أشعة", attachment: "مرفق تقرير" };
          window.ClinicAudit.log("UPLOAD_DOCUMENT", "زيارة: " + visitId + " · المريض: " + (fresh.patientName || "المريض"), "تم رفع " + (typeLabels[type] || "medical") + " مستندًا للزيارة.");
        }
        toast("تم رفع المستند وربطه بالزيارة وسجل المريض.", "success", "Uploaded");
        render();
      });
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.getAttribute("data-page");
    if (page === "nurse-dashboard") initVisitsList();
    else if (page === "nurse-visit") initVisitDetail();
  });
})();
