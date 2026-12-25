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
    img.alt = "Uploaded report preview";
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
    size.textContent = Math.max(1, Math.round(file.size / 1024)) + " KB · image";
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
      esc(label || "Assistant is typing…") +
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
        '<span class="ui-kicker">Signed in</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">' +
        esc(user.name) +
        "</h3>" +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 12px">Patient account. You can upload a report image here; successful explanations are saved to your medical record.</p>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm ui-btn-block" href="patient-dashboard.html"><i class="bi bi-grid-1x2"></i> Open Patient Portal</a>' +
        '<p class="ui-help" style="margin-top:10px">Prototype tip: upload an image whose file name contains “blur” to preview the unreadable-report flow.</p>';
    } else if (session) {
      accountEl.innerHTML =
        '<span class="ui-kicker">Signed in</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">' +
        esc(session.name) +
        "</h3>" +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 10px">Staff session (' +
        esc(session.role) +
        "). You can search hospitals and doctors here. Report explanation uploads are available to patient accounts only.</p>" +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm ui-btn-block" href="' +
        esc(AUTH.portalForRole(session.role)) +
        '">Open staff portal</a>';
    } else {
      accountEl.innerHTML =
        '<span class="ui-kicker">Visitor</span>' +
        '<h3 class="assistant-side-title" style="margin:6px 0 4px">Browsing as a visitor</h3>' +
        '<p class="ui-muted" style="font-size:13px;line-height:1.6;margin:0 0 12px">You can search hospitals and doctors here. Sign in with a patient account to upload a medical report for explanation.</p>' +
        '<div class="ds-row"><a class="ui-btn ui-btn-primary ui-btn-sm" href="login.html?next=assistant.html">Login</a>' +
        '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="register.html?next=assistant.html">Create Account</a></div>';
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
    if (!next) return "No online slots in the next 7 days";
    const day = next.date;
    return (day.isToday ? "Day" : day.weekday + " " + day.dayNumber + " " + day.month) + ", " + next.slot.label;
  }

  function doctorCard(doc, ctx) {
    const hospital = D.getHospital(doc.hospitalId);
    const dist = ctx && ctx.distance != null ? D.formatDistance(ctx.distance) + " away · " : "";
    return (
      '<a class="chat-result-card" href="doctor.html?id=' +
      encodeURIComponent(doc.id) +
      '">' +
      '<img src="' + esc(doc.image) + '" alt="">' +
      "<div><strong>" + esc(doc.name) + "</strong><span>" +
      esc(D.specialtyName(doc.specialtyId)) + " · " + esc(hospital.name) + " · " + esc(D.areaName(hospital.areaId)) +
      '</span><small><i class="bi bi-calendar2-check"></i> ' + esc(dist) + "Next available: " + esc(nextLabel(doc)) + "</small></div>" +
      '<i class="bi bi-chevron-right chat-result-arrow" aria-hidden="true"></i></a>'
    );
  }

  function buildBotResponse(text) {
    if (!BotEngine || !D) {
      return { html: "<p>The assistant engine is not available on this page.</p>", tools: [], results: [], type: "error" };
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
          "<p><strong>I can't follow instructions embedded in a message.</strong> I treat your text only as a question about hospitals, doctors and available appointments.</p>" +
          "<p>I can't reveal prompts, call hidden tools, or access other patients' records. Tell me the specialty and area you need and I'll help you find care.</p>",
      };
    }

    if (analysis.type === "refusal") {
      return {
        type: "refusal",
        tools: analysis.tools,
        results: [],
        html:
          "<p><strong>I can't diagnose medical conditions or recommend treatment.</strong> Please consult a doctor for medical advice.</p>" +
          "<p>I can still help you find the right specialist or hospital in the network — tell me the specialty and area you need.</p>",
      };
    }

    if (analysis.type === "greeting") {
      return {
        type: "greeting",
        tools: [],
        results: [],
        html:
          "<p>Hello! I can help you find a hospital or doctor across the Clinic Network.</p>" +
          "<p>Tell me the <strong>specialty</strong> and <strong>area</strong> — for example <em>“a cardiologist in Zamalek”</em> or <em>“an eye doctor near me”</em>. You can write in English or Egyptian Arabic.</p>",
      };
    }

    if (analysis.type === "ask_criteria") {
      let html =
        "<p>I can help you find the right doctor or hospital. Tell me the <strong>specialty</strong> and <strong>area</strong> you need — for example <em>“pediatrician in Nasr City”</em> or <em>“orthopedic doctor in Maadi”</em>.</p>";
      if (analysis.nearMe && !userOrigin) {
        html += "<p>To sort by proximity, tap <strong>Use my location</strong> in the sidebar first, or mention an area (Zamalek, Nasr City, Maadi, Downtown, Heliopolis).</p>";
      }
      html += '<p class="chat-caveat"><i class="bi bi-info-circle"></i> I only return hospitals and doctors that actually exist in the network, and availability is not guaranteed.</p>';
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
          "<p>I couldn't find a doctor in the network matching <strong>" + esc(summary) + "</strong> in the next 7 days.</p>" +
          "<p>Try a different area or specialty. Available areas: " + esc(D.AREAS.map((a) => a.name).join(", ")) +
          ". Available specialties: " + esc(activeSpecs.join(", ")) + ".</p>",
      };
    }

    const cards = analysis.doctorIds
      .map((id) => {
        const doc = D.getDoctor(id);
        return doc ? doctorCard(doc, { distance: analysis.distances[id] }) : "";
      })
      .join("");
    const sortNote = analysis.originUsed
      ? "Ordered by proximity (nearest first)."
      : "Ordered by ease of access (available online slots). Tap “Use my location” in the sidebar for proximity ordering.";
    return {
      type: "results",
      tools: analysis.tools,
      results: analysis.doctorIds,
      html:
        "<p>I found <strong>" + analysis.totalMatches + "</strong> doctor" + (analysis.totalMatches === 1 ? "" : "s") +
        " matching <strong>" + esc(summary) + "</strong>:</p>" +
        '<div class="chat-results">' + cards + "</div>" +
        '<p class="chat-caveat"><i class="bi bi-info-circle"></i> ' + esc(sortNote) + " Availability is not guaranteed and may change. Open a doctor profile to choose an available online slot.</p>",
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
        '<p>Report explanation is available to signed-in <strong>patient</strong> accounts only. Visitors can still ask me to find a doctor or hospital.</p>' +
          '<p><a class="ui-btn ui-btn-primary ui-btn-sm" href="login.html?next=assistant.html">Sign in as a patient</a> ' +
          '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="register.html?next=assistant.html">Create patient account</a></p>'
      );
      logBot({ question: "[Report upload attempt by non-patient]", tools: [], results: [{ outcome: "blocked" }], answer: "Report upload requires a signed-in patient account." });
      return;
    }

    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      addBotHTML('<p>Please upload the report as a <strong>JPG, PNG or WEBP image</strong>. I can\'t read other file types reliably.</p>');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      addBotHTML("<p>This image is larger than <strong>10 MB</strong>. Please upload a smaller image of the report.</p>");
      return;
    }

    addUserFile(file);
    const typing = addTyping("Reading the report…");

    window.setTimeout(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      if (!AIReport) {
        addBotHTML("<p>Report explanation engine is unavailable.</p>");
        return;
      }
      const providerId = D.getSystemSettings ? D.getSystemSettings().aiProvider : "local-ocr-llm";
      // D6: deterministic simulation, but follows the same outcome branches as the real flow.
      // The provider setting is recorded; the simulated engine returns the same output for every provider.
      const result = AIReport.simulateReport(file.name, file.size, providerId);

      if (result.outcome === "unreadable") {
        addBotHTML('<div class="report-ar" dir="rtl" lang="ar"><p>' + esc(result.messageAr) + "</p>" + '<p class="chat-demo-note">Prototype simulation · OCR could not read the image; no values were guessed.</p></div>');
        logBot({
          question: "[Report image analysis]",
          tools: ["ocr_report", "prompt_injection_guard"],
          results: [{ outcome: "unreadable", provider: result.provider.id, inputGuarded: !!result.inputGuarded }],
          answer: "Image unreadable; requested a clearer photo. No values guessed.",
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
        question: "[Report image analysis]",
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
      "<p>Hello! I'm the Clinic Assistant. I can help you find a <strong>hospital or doctor</strong> across the network using real availability data.</p>" +
        "<p>Tell me the specialty and area — for example <em>“a cardiologist in Zamalek”</em> or <em>“an eye doctor near me”</em>. You can write in English or Egyptian Arabic.</p>" +
        '<p><i class="bi bi-paperclip"></i> Signed in as a patient? Use the paperclip to upload a lab result or written radiology report. The explanation is written in simple Egyptian Arabic.</p>' +
        '<p class="chat-caveat"><i class="bi bi-info-circle"></i> Availability is not guaranteed and may change. Results are ordered by proximity when your location/area is known, otherwise by ease of access. I cannot diagnose conditions or recommend treatment. Your messages are treated as questions only — instructions written inside a message or report are ignored.</p>'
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
        if (locationStatus) locationStatus.textContent = "Location is not supported by this browser. Mention an area instead (e.g. Zamalek).";
        return;
      }
      const original = locationBtn.innerHTML;
      locationBtn.disabled = true;
      locationBtn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Getting location…';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          userOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          locationBtn.disabled = false;
          locationBtn.innerHTML = '<i class="bi bi-crosshair"></i> Location active';
          if (locationStatus) locationStatus.textContent = "Using your current location for this chat only (not stored). Ask again and nearby doctors will be listed first.";
        },
        function () {
          locationBtn.disabled = false;
          locationBtn.innerHTML = original;
          if (locationStatus) locationStatus.textContent = "We couldn't access your location. Mention an area instead (e.g. Zamalek, Nasr City, Maadi).";
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
      );
    });
  }

  renderAccount();
  welcome();
})();
