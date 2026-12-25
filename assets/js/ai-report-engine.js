/**
 * Clinic Network — AI report explanation engine (prototype simulation)
 * Implements the FR-AIR flow shape: OCR outcome → rule-based range comparison → simplified
 * Egyptian colloquial explanation + fixed disclaimer. No external model call is made here.
 */
(function () {
  "use strict";

  const PROVIDERS = [
    { id: "local-ocr-llm", label: "OCR محلي + LLM محلي", latencyNote: "الأسرع · البيانات تفضل محلية" },
    { id: "external-ocr-api", label: "OCR خارجي API + LLM خارجي", latencyNote: "مزوّد حقيقي عبر API" },
    { id: "hybrid-local-ocr", label: "OCR محلي + LLM خارجي", latencyNote: "هجين · OCR محلي وLLM خارجي" },
  ];

  const DISCLAIMER = "ده شرح مبسط للفهم فقط ومش تشخيص طبي. أكد النتايج مع الدكتور بتاعك.";
  const RADIOLOGY_DISCLAIMER = "ده تبسيط لنص التقرير المكتوب بس، مش قراءة لصورة الأشعة ومش تشخيص. أكد مع الدكتور بتاعك.";

  const LAB_TEMPLATES = {
    mixed: {
      label: "تقرير تحاليل مختلط (قيم أعلى من الطبيعي)",
      values: [
        { test: "الهيموجلوبين", testAr: "الهيموجلوبين", value: "13.5 g/dL", reference: "12.0 – 16.0", flag: "normal" },
        { test: "كرات الدم البيضاء", testAr: "كرات الدم البيضاء", value: "11.8 ×10³/µL", reference: "4.0 – 11.0", flag: "high" },
        { test: "الصفائح", testAr: "الصفائح الدموية", value: "250 ×10³/µL", reference: "150 – 450", flag: "normal" },
        { test: "سكر الدم صائم", testAr: "سكر الدم صائم", value: "118 mg/dL", reference: "70 – 99", flag: "high" },
      ],
      explanation: "معظم القيم اللي في التقرير ده داخل المعدل الطبيعي، ما عدا قيمتين أعلى من المعدل: كرات الدم البيضاء وسكر الدم الصائم. كرات الدم البيضاء ممكن ترتفع مع عدوى أو التهاب، وسكر الدم ممكن يكون أعلى بعد الأكل أو مع السكري. راجع النتايج مع الدكتور بتاعك.",
    },
    normal: {
      label: "كل القيم داخل المعدل",
      values: [
        { test: "الهيموجلوبين", testAr: "الهيموجلوبين", value: "13.8 g/dL", reference: "12.0 – 16.0", flag: "normal" },
        { test: "كرات الدم البيضاء", testAr: "كرات الدم البيضاء", value: "6.8 ×10³/µL", reference: "4.0 – 11.0", flag: "normal" },
        { test: "الصفائح", testAr: "الصفائح الدموية", value: "250 ×10³/µL", reference: "150 – 450", flag: "normal" },
        { test: "سكر الدم صائم", testAr: "سكر الدم صائم", value: "88 mg/dL", reference: "70 – 99", flag: "normal" },
      ],
      explanation: "كل القيم اللي في التقرير ده داخل المعدل الطبيعي المطبوع عليه، ومفيش حاجة واضحة بره المدى. ده شرح مبسط للنتايج بس، وبرضه راجع الدكتور بتاعك لو عندك أي أعراض.",
    },
    anemia: {
      label: "هيموجلوبين منخفض (نمط أنيميا)",
      values: [
        { test: "الهيموجلوبين", testAr: "الهيموجلوبين", value: "9.8 g/dL", reference: "12.0 – 16.0", flag: "low" },
        { test: "كرات الدم البيضاء", testAr: "كرات الدم البيضاء", value: "6.1 ×10³/µL", reference: "4.0 – 11.0", flag: "normal" },
        { test: "الصفائح", testAr: "الصفائح الدموية", value: "260 ×10³/µL", reference: "150 – 450", flag: "normal" },
        { test: "سكر الدم صائم", testAr: "سكر الدم صائم", value: "90 mg/dL", reference: "70 – 99", flag: "normal" },
      ],
      explanation: "القيمة الوحيدة اللي بره المدى هي الهيموجلوبين، وهي أقل من الطبيعي. الهيموجلوبين المنخفض ممكن يكون مرتبط بأنيميا أو نقص حديد، والدكتور هو اللي يحدد السبب والعلاج بعد الفحص.",
    },
    glucose: {
      label: "سكر صائم مرتفع",
      values: [
        { test: "الهيموجلوبين", testAr: "الهيموجلوبين", value: "13.2 g/dL", reference: "12.0 – 16.0", flag: "normal" },
        { test: "كرات الدم البيضاء", testAr: "كرات الدم البيضاء", value: "7.0 ×10³/µL", reference: "4.0 – 11.0", flag: "normal" },
        { test: "الصفائح", testAr: "الصفائح الدموية", value: "240 ×10³/µL", reference: "150 – 450", flag: "normal" },
        { test: "سكر الدم صائم", testAr: "سكر الدم صائم", value: "142 mg/dL", reference: "70 – 99", flag: "high" },
      ],
      explanation: "القيمة الوحيدة اللي أعلى من المدى هي سكر الدم الصائم. سكر الصائم ممكن يطلع عالي مع السكري أو مع أكل قبل التحليل بفترة قليلة؛ الدكتور هو اللي يحدد لو محتاج تحليل تأكيدي أو متابعة.",
    },
  };

  const RADIOLOGY_TEMPLATES = {
    chest: {
      label: "تقرير أشعة صدر مكتوب",
      findings: [
        "الرئتين واضحتين ومفيش التهاب نشط مذكور في التقرير.",
        "حجم القلب مذكور إنه طبيعي.",
        "مفيش تجمع سوائل أو كسور مذكورة في النص المكتوب.",
      ],
      explanation: "بكلام بسيط: التقرير المكتوب لصورة الصدر مش بيقول إن فيه التهاب نشط في الصدر، وحجم القلب طبيعي، ومفيش سوائل أو كسور مذكورة. ده تبسيط للكلام المكتوب بس، مش قراءة للصورة نفسها.",
    },
    knee: {
      label: "تقرير أشعة ركبة مكتوب",
      findings: [
        "مفيش كسر أو خلع مذكور في التقرير.",
        "فيه ضيق بسيط في المسافة بين المفصل.",
        "التقرير بينصح بمتابعة مع دكتور العظام.",
      ],
      explanation: "بكلام بسيط: التقرير المكتوب لصورة الركبة مش بيقول إن فيه كسر أو خلع، وفيه ضيق بسيط في المفصل. ده تبسيط للنص المكتوب بس ومش قراءة للصورة.",
    },
  };

  function providerInfo(providerId) {
    return PROVIDERS.find((p) => p.id === providerId) || PROVIDERS[0];
  }

  function stripIdentity(text) {
    let out = String(text || "");
    out = out.replace(/(?:\+?20|0)?1[0125]\d{8}\b/g, "[MOBILE]");
    out = out.replace(/\b[23]\d{13}\b/g, "[NATIONAL_ID]");
    out = out.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]");
    out = out.replace(/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g, "[COORDINATES]");
    out = out.replace(/(اسمي|انا اسمي|أنا اسمي|my name is)\s+[^,.،\n]+/gi, "$1 [NAME]");
    out = out.replace(/\b(?:(?:demo\s+)?patient|patient\s+name)\s*[:\-]\s*[^,،\n]+/gi, "[PATIENT_NAME]");
    out = out.replace(/(?:اسم\s+المريض|المريض)\s*[:\-]\s*[^,،\n]+/g, "[PATIENT_NAME]");
    out = out.replace(/(عنواني|my address is)\s+[^.\n]+/gi, "$1 [ADDRESS]");
    return out;
  }

  /**
   * Strip identity and neutralise prompt-injection instructions from extracted report text
   * (FR-AIR-05 + FR-BOT-09). The returned text is always treated as untrusted data.
   */
  function guardExtractedText(text) {
    const stripped = stripIdentity(text);
    const guard = window.ClinicPromptGuard;
    if (guard && guard.guardUntrustedText) {
      const guarded = guard.guardUntrustedText(stripped);
      return {
        text: guarded.text,
        safe: guarded.safe,
        promptInjectionDetected: !guarded.safe,
        detections: guarded.detections || [],
      };
    }
    return { text: stripped, safe: true, promptInjectionDetected: false, detections: [] };
  }

  function isUnreadable(fileName, fileSize) {
    const name = String(fileName || "").toLowerCase();
    return /blur|unclear|fuzzy|bad|poor|low-res|مش واضح|مش واضحة|مهزوز/.test(name) || Number(fileSize) < 15000;
  }

  function pickLabTemplate(name) {
    const n = String(name || "").toLowerCase();
    if (/normal|healthy|طبيعي|سليم/.test(n)) return "normal";
    if (/anemia|low.?hb|hemoglobin|انيميا|أنيميا|نقص/.test(n)) return "anemia";
    if (/sugar|glucose|diabetes|سكر|سكري/.test(n)) return "glucose";
    return "mixed";
  }

  function cloneValues(values) {
    return values.map((v) => Object.assign({}, v));
  }

  /**
   * Simulate the AI report explanation flow for a given uploaded file.
   * @returns {object} result including outcome, reportType, values, explanation, provider, strippedText
   */
  function simulateReport(fileName, fileSize, providerId) {
    const provider = providerInfo(providerId);
    const name = String(fileName || "");
    if (isUnreadable(name, fileSize)) {
      return {
        outcome: "unreadable",
        reportType: "unknown",
        provider: provider,
        identityStripped: true,
        inputGuarded: true,
        treatedAsData: true,
        promptInjectionDetected: false,
        messageAr: "مقدرتش أقرا الصورة دي بوضوح، ومش هخمن أي قيم. ابعت صورة أوضح وإضاءتها كويسة والنص والأرقام فيها ظاهرين.",
      };
    }

    const lower = name.toLowerCase();
    if (/x-?ray|radio|mri|ct|scan|chest|knee|اشعة|أشعة|رنين|مقطعية/.test(lower)) {
      const key = /knee|ركبة|الركبة/.test(lower) ? "knee" : "chest";
      const tpl = RADIOLOGY_TEMPLATES[key];
      const rawText = tpl.label + " — مريض تجريبي: سارة أحمد، الموبايل 01000000001، الرقم القومي 29801011234567";
      const guarded = guardExtractedText(rawText);
      return {
        outcome: "ok",
        reportType: "radiology",
        template: key,
        findings: tpl.findings.slice(),
        explanation: tpl.explanation,
        disclaimer: RADIOLOGY_DISCLAIMER,
        provider: provider,
        strippedText: guarded.text,
        identityStripped: true,
        inputGuarded: true,
        treatedAsData: true,
        promptInjectionDetected: guarded.promptInjectionDetected,
        promptInjectionDetections: guarded.detections,
        demoLabel: tpl.label,
      };
    }

    const key = pickLabTemplate(name);
    const tpl = LAB_TEMPLATES[key];
    const rawText = "صورة دم كاملة — مريض تجريبي: سارة أحمد، الموبايل 01000000001، الرقم القومي 29801011234567";
    const guarded = guardExtractedText(rawText);
    return {
      outcome: "ok",
      reportType: "lab",
      template: key,
      values: cloneValues(tpl.values),
      explanation: tpl.explanation,
      disclaimer: DISCLAIMER,
      provider: provider,
      strippedText: guarded.text,
      identityStripped: true,
      inputGuarded: true,
      treatedAsData: true,
      promptInjectionDetected: guarded.promptInjectionDetected,
      promptInjectionDetections: guarded.detections,
      demoLabel: tpl.label,
    };
  }

  window.ClinicAIReport = {
    PROVIDERS: PROVIDERS,
    DISCLAIMER: DISCLAIMER,
    LAB_TEMPLATES: LAB_TEMPLATES,
    RADIOLOGY_TEMPLATES: RADIOLOGY_TEMPLATES,
    getProvider: providerInfo,
    simulateReport: simulateReport,
    stripIdentity: stripIdentity,
    guardExtractedText: guardExtractedText,
    isUnreadable: isUnreadable,
    pickLabTemplate: pickLabTemplate,
  };
})();
