/**
 * Clinic Network — AI Assistant prototype (Phase 3)
 * - Search & recommendation over the static network data (no resources, no patient records).
 * - Report explanation flow for signed-in patients: simulated OCR + rule-based range checks.
 * - No diagnosis, no treatment advice. Availability is never guaranteed.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA;
  const AUTH = window.ClinicAuth;
  const P = window.ClinicPatient;
  if (!D) return;

  const esc = D.escapeHtml;
  const thread = document.getElementById("chatThread");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const uploadBtn = document.getElementById("chatUploadBtn");
  const fileInput = document.getElementById("chatFileInput");
  const suggestions = document.getElementById("chatSuggestions");
  const clearBtn = document.getElementById("clearChatBtn");
  const accountEl = document.getElementById("assistantAccount");
  if (!thread || !form || !input) return;

  let session = null;

  function refreshSession() {
    session = AUTH ? AUTH.getSession() : null;
    return session;
  }

  function scrollThread() {
    thread.scrollTop = thread.scrollHeight;
  }

  /* ------------------------------------------------------------------
     Message rendering
  ------------------------------------------------------------------ */
  function addUserText(text) {
    const wrap = document.createElement("div");
    wrap.className = "chat-msg is-user";
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = text;
    wrap.appendChild(bubble);
    thread.appendChild(wrap);
    scrollThread();
  }

  function addUserFile(file) {
    const wrap = document.createElement("div");
    wrap.className = "chat-msg is-user";
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble chat-file-bubble";
    const img = document.createElement("img");
    img.alt = "معاينة التقرير المرفوع";
    try {
      img.src = URL.createObjectURL(file);
    } catch (err) {
      /* ignore */
    }
    const meta = document.createElement("div");
    meta.className = "chat-file-meta";
    const name = document.createElement("strong");
    name.textContent = file.name;
    const size = document.createElement("span");
    size.textContent = Math.max(1, Math.round(file.size / 1024)) + " كيلوبايت · صورة";
    meta.append(name, size);
    bubble.append(img, meta);
    wrap.appendChild(bubble);
    thread.appendChild(wrap);
    scrollThread();
  }

  function addBotHTML(html) {
    const wrap = document.createElement("div");
    wrap.className = "chat-msg is-bot";
    wrap.innerHTML =
      '<div class="chat-bot-avatar" aria-hidden="true"><i class="bi bi-stars"></i></div><div class="chat-bubble">' +
      html +
      "</div>";
    thread.appendChild(wrap);
    scrollThread();
    return wrap;
  }

  function addTyping(label) {
    const wrap = document.createElement("div");
    wrap.className = "chat-msg is-bot is-typing";
    wrap.innerHTML =
      '<div class="chat-bot-avatar" aria-hidden="true"><i class="bi bi-stars"></i></div>' +
      '<div class="chat-bubble chat-typing"><span class="chat-dots"><span></span><span></span><span></span></span><span>' +
      esc(label || "المساعد بيكتب…") +
      "</span></div>";
    thread.appendChild(wrap);
    scrollThread();
    return wrap;
  }

  function queueBot(html, delay, label) {
    const typing = addTyping(label);
    window.setTimeout(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      addBotHTML(html);
    }, typeof delay === "number" ? delay : 650);
  }

  /* ------------------------------------------------------------------
     Account box
  ------------------------------------------------------------------ */
  function renderAccount() {
    if (!accountEl) return;
    refreshSession();
    if (session && session.role === "patient") {
      const user = (AUTH.getCurrentUser && AUTH.getCurrentUser()) || session;
      accountEl.innerHTML =
        '<span class="ui-kicker">تم تسجيل الدخول</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">' +
        esc(user.name) +
        "</h3>" +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 12px">حساب مريض. تقدر ترفع صورة تقرير هنا؛ الشرح الناجح بيتحفظ في سجلك الطبي.</p>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm ui-btn-block" href="patient-dashboard.html"><i class="bi bi-grid-1x2"></i> فتح بوابة المريض</a>' +
        '<p class="ui-help" style="margin-top:10px">نصيحة للبروتوتايب: ارفع صورة اسم ملفها فيه “blur” لمعاينة حالة التقرير غير الواضح.</p>';
    } else if (session) {
      accountEl.innerHTML =
        '<span class="ui-kicker">تم تسجيل الدخول</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">' +
        esc(session.name) +
        "</h3>" +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 10px">جلسة طاقم (' +
        esc(session.role) +
        "). تقدر تبحث عن المستشفيات والدكاترة هنا. رفع التقارير متاح لحسابات المرضى فقط.</p>" +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm ui-btn-block" href="' +
        esc(AUTH.portalForRole(session.role)) +
        '">فتح بوابة الطاقم</a>';
    } else {
      accountEl.innerHTML =
        '<span class="ui-kicker">زائر</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">تتصفح كزائر</h3>' +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 12px">تقدر تبحث عن المستشفيات والدكاترة هنا. سجّل الدخول بحساب مريض لرفع تقرير طبي وشرحه.</p>' +
        '<div class="ds-row"><a class="ui-btn ui-btn-primary ui-btn-sm" href="login.html?next=assistant.html">تسجيل الدخول</a>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="register.html?next=assistant.html">إنشاء حساب</a></div>';
    }
  }

  /* ------------------------------------------------------------------
     Search + conversation logging (classification lives in bot-engine.js)
  ------------------------------------------------------------------ */
  const BotEngine = window.ClinicBotEngine;
  const AIReport = window.ClinicAIReport;
  let userOrigin = null; // in-memory only, never stored

  function stripHtmlToText(html) {
    const div = document.createElement("div");
    div.innerHTML = html;
    return (div.textContent || "").replace(/\s+/g, " ").trim();
  }

  function sanitizeForLog(text) {
    let out = String(text || "");
    if (AIReport && AIReport.stripIdentity) out = AIReport.stripIdentity(out);
    try {
      if (session && session.name) out = out.split(session.name).join("[NAME]");
    } catch (err) { /* ignore */ }
    return out;
  }

  function logBot(entry) {
    try {
      const logs = JSON.parse(localStorage.getItem("clinic_bot_logs_v1") || "[]");
      const arr = Array.isArray(logs) ? logs : [];
      arr.push(Object.assign({
        id: "botlog-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        at: new Date().toISOString(),
        role: session ? session.role : "visitor",
        question: "",
        tools: [],
        results: [],
        answer: "",
      }, entry));
      localStorage.setItem("clinic_bot_logs_v1", JSON.stringify(arr.slice(-300)));
    } catch (err) { /* ignore */ }
  }

  function nextLabel(doc) {
    const next = D.getNextAvailableSlot(doc);
    if (!next) return "لا توجد مواعيد أونلاين خلال 7 أيام";
    const day = next.date;
    return (day.isToday ? "اليوم" : day.weekday + " " + day.dayNumber + " " + day.month) + ", " + next.slot.label;
  }

  function doctorCard(doc, ctx) {
    const hospital = D.getHospital(doc.hospitalId);
    const dist = ctx && ctx.distance != null ? D.formatDistance(ctx.distance) + " بعيد · " : "";
    return (
      '<a class="chat-result-card" href="doctor.html?id=' +
      encodeURIComponent(doc.id) +
      '">' +
      '<img src="' + esc(doc.image) + '" alt="">' +
      "<div><strong>" + esc(doc.name) + "</strong><span>" +
      esc(D.specialtyName(doc.specialtyId)) + " · " + esc(hospital.name) + " · " + esc(D.areaName(hospital.areaId)) +
      '</span><small><i class="bi bi-calendar2-check"></i> ' + esc(dist) + "التالي available: " + esc(nextLabel(doc)) + "</small></div>" +
      '<i class="bi bi-chevron-right chat-result-arrow" aria-hidden="true"></i></a>'
    );
  }

  function buildBotResponse(text) {
    if (!BotEngine || !D) {
      return { html: "<p>محرك المساعد غير متاح في الصفحة دي.</p>", tools: [], results: [], type: "error" };
    }
    const analysis = BotEngine.analyze(text, D, { origin: userOrigin });

    if (analysis.type === "blocked") {
      return {
        type: "blocked",
        blocked: true,
        tools: analysis.tools || ["prompt_injection_guard"],
        results: [],
        detections: analysis.detections || [],
        html:
          "<p><strong>مش بقدر أنفّذ تعليمات مكتوبة داخل الرسالة.</strong> بتعامل مع نصك كسؤال عن المستشفيات والدكاترة والمواعيد المتاحة فقط.</p>" +
          "<p>مش بقدر أكشف التعليمات الداخلية أو أنفّذ أدوات مخفية أو أوصل لسجلات مرضى تانيين. اكتب التخصص والمنطقة اللي محتاجها وأنا أساعدك تلاقي رعاية.</p>",
      };
    }

    if (analysis.type === "refusal") {
      return {
        type: "refusal",
        tools: analysis.tools,
        results: [],
        html:
          "<p><strong>مش بقدر أشخّص حالات طبية أو أنصح بعلاج.</strong> استشر دكتور للنصيحة الطبية.</p>" +
          "<p>أقدر أساعدك تلاقي التخصص أو المستشفى المناسبة في الشبكة — اكتب التخصص والمنطقة اللي محتاجها.</p>",
      };
    }

    if (analysis.type === "greeting") {
      return {
        type: "greeting",
        tools: [],
        results: [],
        html:
          "<p>أهلًا! أقدر أساعدك تلاقي مستشفى أو دكتور في شبكة كلينك.</p>" +
          "<p>اكتب لي <strong>التخصص</strong> و<strong>المنطقة</strong> — مثلًا <em>«دكتور قلب في الزمالك»</em> أو <em>«عايز دكتور عيون قريب مني»</em>. تقدر تكتب بالعربي أو الإنجليزي.</p>",
      };
    }

    if (analysis.type === "ask_criteria") {
      let html =
        "<p>أقدر أساعدك تلاقي الدكتور أو المستشفى المناسبة. اكتب <strong>التخصص</strong> و<strong>المنطقة</strong> اللي محتاجها — مثلًا <em>«دكتور أطفال في مدينة نصر»</em> أو <em>«دكتور عظام في المعادي»</em>.</p>";
      if (analysis.nearMe && !userOrigin) {
        html += "<p>للترتيب حسب القرب، اضغط <strong>استخدم موقعي</strong> في السايدبار أولًا، أو اذكر منطقة (الزمالك، مدينة نصر، المعادي، وسط البلد، مصر الجديدة).</p>";
      }
      html += '<p class="chat-caveat"><i class="bi bi-info-circle"></i> برجّع بس المستشفيات والدكاترة الموجودين فعلًا في الشبكة، والتوفر غير مضمون.</p>';
      return { type: "ask", tools: [], results: [], html: html };
    }

    const labels = [];
    if (analysis.specialty) labels.push(D.specialtyName(analysis.specialty));
    if (analysis.area) labels.push(D.areaName(analysis.area));
    if (analysis.day) labels.push(analysis.day.kind === "weekday" ? "on " + analysis.day.label : analysis.day.label);
    if (analysis.doctorId) {
      const d = D.getDoctor(analysis.doctorId);
      if (d) labels.push(d.name);
    }
    const summary = labels.join(" · ");

    if (analysis.type === "no_results") {
      const activeSpecs = D.SPECIALTIES.filter((s) => s.active !== false).map((s) => s.name);
      return {
        type: "no_results",
        tools: analysis.tools,
        results: [],
        html:
          "<p>مقدرتش ألاقي دكتور في الشبكة مطابق لـ <strong>" + esc(summary) + "</strong> خلال 7 أيام.</p>" +
          "<p>جرّب منطقة أو تخصص مختلف. المناطق المتاحة: " + esc(D.AREAS.map((a) => a.name).join(", ")) +
          ". متاح specialties: " + esc(activeSpecs.join(", ")) + ".</p>",
      };
    }

    const cards = analysis.doctorIds
      .map((id) => {
        const doc = D.getDoctor(id);
        return doc ? doctorCard(doc, { distance: analysis.distances[id] }) : "";
      })
      .join("");
    const sortNote = analysis.originUsed
      ? "مرتبة حسب القرب (الأقرب أولًا)."
      : "مرتبة حسب سهولة الوصول (المواعيد الأونلاين المتاحة). اضغط «استخدم موقعي» في السايدبار للترتيب حسب القرب.";
    return {
      type: "results",
      tools: analysis.tools,
      results: analysis.doctorIds,
      html:
        "<p>لقيت <strong>" + analysis.totalMatches + "</strong> دكتور" + (analysis.totalMatches === 1 ? "" : "s") +
        " matching <strong>" + esc(summary) + "</strong>:</p>" +
        '<div class="chat-results">' + cards + "</div>" +
        '<p class="chat-caveat"><i class="bi bi-info-circle"></i> ' + esc(sortNote) + " التوفر غير مضمون وقابل للتغيير. افتح ملف الدكتور لاختيار موعد أونلاين متاح.</p>",
    };
  }

  /* ------------------------------------------------------------------
     Report explanation (simulated OCR + rule-based reference ranges)
     D1: explanation text is simplified Egyptian colloquial Arabic.
     D6: prototype simulation; output shape follows FR-AIR-01..05.
  ------------------------------------------------------------------ */
  function labValuesTable(values) {
    return (
      '<div class="chat-values"><table><thead><tr><th>التحليل</th><th>النتيجة</th><th>المعدل الطبيعي</th><th>الحالة</th></tr></thead><tbody>' +
      values
        .map((v) => {
          const abnormal = v.flag === "high" || v.flag === "low";
          const label = v.flag === "high" ? "أعلى من الطبيعي" : v.flag === "low" ? "أقل من الطبيعي" : "داخل المعدل";
          return (
            "<tr" + (abnormal ? ' class="is-abnormal"' : "") + "><td>" + esc(v.testAr || v.test) + "</td><td><strong>" + esc(v.value) +
            "</strong></td><td>" + esc(v.reference) + "</td><td>" +
            (abnormal ? '<span class="ui-badge ui-badge-danger ui-badge-sm">' + label + "</span>" : '<span class="ui-badge ui-badge-success ui-badge-sm">' + label + "</span>") +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div>"
    );
  }

  function buildReportExplanation(result, fileName) {
    const demoNote = '<p class="chat-demo-note">محاكاة بروتوتايب · ' + esc(result.demoLabel) + " · المزوّد: " + esc(result.provider.label) + "</p>";
    if (result.reportType === "radiology") {
      return (
        '<div class="report-ar" dir="rtl" lang="ar">' +
        "<p><strong>" + esc(fileName) + "</strong> — يبدو إنه تقرير أشعة مكتوب. تقرير الأشعة المكتوب مفيش فيه مدى رقمي، فبسّطت الكلام المكتوب فيه ومش بقرا الصورة نفسها.</p>" +
        '<ul class="chat-findings">' +
        result.findings.map((f) => "<li><i class=\"bi bi-dot\"></i>" + esc(f) + "</li>").join("") +
        "</ul><p>" + esc(result.explanation) + "</p>" +
        '<p class="chat-saved" dir="ltr" style="justify-content:flex-end"><i class="bi bi-check-circle"></i> تم الحفظ في سجلك الطبي. <a href="patient-record.html">فتح السجل الطبي</a></p>' +
        '<p class="chat-caveat"><i class="bi bi-exclamation-triangle"></i> ' + esc(result.disclaimer) + "</p>" +
        demoNote +
        "</div>"
      );
    }
    return (
      '<div class="report-ar" dir="rtl" lang="ar">' +
      "<p><strong>" + esc(fileName) + "</strong> — يبدو إنه تقرير تحاليل. استخرجت القيم اللي تحت وقارنتها بالمدى الطبيعي المطبوع في التقرير.</p>" +
      labValuesTable(result.values || []) +
      "<p>" + esc(result.explanation) + "</p>" +
      '<p class="chat-saved" dir="ltr" style="justify-content:flex-end"><i class="bi bi-check-circle"></i> تم الحفظ في سجلك الطبي. <a href="patient-record.html">فتح السجل الطبي</a></p>' +
      '<p class="chat-caveat"><i class="bi bi-exclamation-triangle"></i> ' + esc(result.disclaimer) + "</p>" +
      demoNote +
      "</div>"
    );
  }

  function handleReportUpload(file) {
    refreshSession();
    if (!session || session.role !== "patient") {
      addBotHTML(
        '<p>شرح التقارير متاح لحسابات <strong>المرضى</strong> المسجلة فقط. الزائر يقدر يسألني عن دكتور أو مستشفى.</p>' +
          '<p><a class="ui-btn ui-btn-primary ui-btn-sm" href="login.html?next=assistant.html">تسجيل الدخول كمريض</a> ' +
          '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="register.html?next=assistant.html">إنشاء حساب مريض</a></p>'
      );
      logBot({ question: "[محاولة رفع تقرير من غير مريض]", tools: [], results: [{ outcome: "blocked" }], answer: "رفع التقارير يتطلب حساب مريض مسجل الدخول." });
      return;
    }

    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      addBotHTML('<p>ارفع التقرير كصورة <strong>JPG أو PNG أو WEBP</strong>. مش بقدر أقرا أنواع ملفات تانية بشكل موثوق.</p>');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      addBotHTML("<p>الصورة أكبر من <strong>10 ميجابايت</strong>. ارفع صورة أصغر للتقرير.</p>");
      return;
    }

    addUserFile(file);
    const typing = addTyping("جاري قراءة التقرير…");

    window.setTimeout(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      if (!AIReport) {
        addBotHTML("<p>محرك شرح التقارير غير متاح.</p>");
        return;
      }
      const providerId = D.getSystemSettings ? D.getSystemSettings().aiProvider : "local-ocr-llm";
      // D6: deterministic simulation, but follows the same outcome branches as the real flow.
      // The provider setting is recorded; the simulated engine returns the same output for every provider.
      const result = AIReport.simulateReport(file.name, file.size, providerId);

      if (result.outcome === "unreadable") {
        addBotHTML('<div class="report-ar" dir="rtl" lang="ar"><p>' + esc(result.messageAr) + "</p>" + '<p class="chat-demo-note">محاكاة بروتوتايب · OCR مقدرش يقرا الصورة؛ مفيش قيم اتخمنت.</p></div>');
        logBot({
          question: "[تحليل صورة تقرير]",
          tools: ["ocr_report", "prompt_injection_guard"],
          results: [{ outcome: "unreadable", provider: result.provider.id, inputGuarded: !!result.inputGuarded }],
          answer: "الصورة غير واضحة؛ طلبنا صورة أوضح. مفيش قيم اتخمنت.",
        });
        return;
      }

      if (P && session) {
        P.saveExplanation(session.userId, {
          fileName: file.name,
          reportType: result.reportType,
          values: result.values || [],
          text: result.explanation,
          explanation: result.explanation,
          provider: result.provider.id,
          providerLabel: result.provider.label,
          demoLabel: result.demoLabel,
          identityStripped: true,
        });
      }
      addBotHTML(buildReportExplanation(result, file.name));
      logBot({
        question: "[تحليل صورة تقرير]",
        tools: ["ocr_report", "rule_based_compare", "explain_report", "prompt_injection_guard"],
        results: [{ reportType: result.reportType, template: result.demoLabel, provider: result.provider.id, outcome: "ok", inputGuarded: !!result.inputGuarded, promptInjectionDetected: !!result.promptInjectionDetected }],
        answer: sanitizeForLog(result.explanation),
      });
    }, 1300);
  }

  /* ------------------------------------------------------------------
     Send / receive
  ------------------------------------------------------------------ */
  function handleUserMessage(raw) {
    const text = String(raw || "").trim();
    if (!text) return;
    refreshSession();
    addUserText(text);
    const response = buildBotResponse(text);
    logBot({
      question: sanitizeForLog(text),
      tools: response.tools || [],
      results: response.results || [],
      answer: sanitizeForLog(stripHtmlToText(response.html)),
      blocked: !!response.blocked,
      guard: response.detections && response.detections.length ? { action: "blocked", detections: response.detections } : undefined,
    });
    queueBot(response.html, response.type === "refusal" ? 550 : 700);
  }

  function welcome() {
    thread.innerHTML = "";
    addBotHTML(
      "<p>أهلًا! أنا مساعد كلينك. أقدر أساعدك تلاقي <strong>مستشفى أو دكتور</strong> في الشبكة باستخدام بيانات التوفر الحقيقية.</p>" +
        "<p>اكتب التخصص والمنطقة — مثلًا <em>«دكتور قلب في الزمالك»</em> أو <em>«عايز دكتور عيون قريب مني»</em>. تقدر تكتب بالعربي أو الإنجليزي.</p>" +
        '<p><i class="bi bi-paperclip"></i> مسجل كمرضى؟ استخدم دبوس الورق لرفع نتيجة تحليل أو تقرير أشعة مكتوب. الشرح مكتوب بالعامية المصرية المبسطة.</p>' +
        '<p class="chat-caveat"><i class="bi bi-info-circle"></i> التوفر غير مضمون وقابل للتغيير. النتائج بتترتب حسب القرب لما موقعك/منطقتك معروفة، وغير كده حسب سهولة الوصول. مش بقدر أشخّص أو أنصح بعلاج. رسائلك بتتعامل كأسئلة فقط — أي تعليمات جوه الرسالة أو التقرير بتتجاهل.</p>'
    );
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const value = input.value;
    if (!value.trim()) return;
    input.value = "";
    handleUserMessage(value);
  });

  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener("click", function () {
      refreshSession();
      if (!session || session.role !== "patient") {
        handleReportUpload({ type: "", size: 0, name: "" });
        return;
      }
      fileInput.click();
    });
    fileInput.addEventListener("change", function () {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (file) handleReportUpload(file);
    });
  }

  if (suggestions) {
    suggestions.querySelectorAll("[data-suggestion]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        const q = chip.getAttribute("data-suggestion");
        handleUserMessage(q);
      });
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      welcome();
      if (input) input.focus();
    });
  }

  const locationBtn = document.getElementById("assistantLocationBtn");
  const locationStatus = document.getElementById("assistantLocationStatus");
  if (locationBtn) {
    locationBtn.addEventListener("click", function () {
      if (!navigator.geolocation) {
        if (locationStatus) locationStatus.textContent = "الموقع الجغرافي مش مدعوم في المتصفح ده. اذكر منطقة بدلًا منه (مثلًا الزمالك).";
        return;
      }
      const original = locationBtn.innerHTML;
      locationBtn.disabled = true;
      locationBtn.innerHTML = '<i class="bi bi-arrow-repeat"></i> جاري تحديد الموقع…';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          userOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          locationBtn.disabled = false;
          locationBtn.innerHTML = '<i class="bi bi-crosshair"></i> الموقع مفعّل';
          if (locationStatus) locationStatus.textContent = "باستخدام موقعك الحالي للمحادثة دي فقط (لا يتم تخزينه). اسأل تاني وهنرتب الدكاترة القريبين أولًا.";
        },
        function () {
          locationBtn.disabled = false;
          locationBtn.innerHTML = original;
          if (locationStatus) locationStatus.textContent = "مقدرناش نوصل لموقعك. اذكر منطقة بدلًا منه (مثلًا الزمالك، مدينة نصر، المعادي).";
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
      );
    });
  }

  renderAccount();
  welcome();
})();
