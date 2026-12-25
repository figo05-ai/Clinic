/**
 * Clinic Network — App UI behaviours
 * Vanilla JS, no dependencies beyond the template's existing libraries.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     Toasts
  ------------------------------------------------------------------ */
  const ICONS = {
    info: "bi-info-circle",
    success: "bi-check-circle",
    warning: "bi-exclamation-triangle",
    danger: "bi-x-circle",
    emergency: "bi-exclamation-octagon",
  };

  function getToastStack() {
    let stack = document.querySelector(".ui-toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "ui-toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    return stack;
  }

  function showToast(message, variant, title) {
    const type = ICONS[variant] ? variant : "info";
    const stack = getToastStack();
    const toast = document.createElement("div");
    toast.className = "ui-toast is-" + type;
    toast.setAttribute("role", "alert");

    const icon = document.createElement("i");
    icon.className = "bi " + ICONS[type] + " ui-toast-icon";
    icon.setAttribute("aria-hidden", "true");

    const content = document.createElement("div");
    if (title) {
      const strong = document.createElement("strong");
      strong.textContent = title;
      content.appendChild(strong);
    }
    const p = document.createElement("p");
    p.textContent = message;
    content.appendChild(p);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "ui-toast-close";
    close.setAttribute("aria-label", "إغلاق الإشعار");
    close.innerHTML = '<i class="bi bi-x" aria-hidden="true"></i>';
    close.addEventListener("click", () => toast.remove());

    toast.append(icon, content, close);
    stack.appendChild(toast);

    window.setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 5200);
  }

  window.UI = window.UI || {};
  window.UI.toast = showToast;

  /* ------------------------------------------------------------------
     Sidebar (mobile) + user menu
  ------------------------------------------------------------------ */
  function initShellChrome() {
    const shell = document.querySelector(".app-shell");
    const menuBtn = document.querySelector(".app-menu-btn");
    if (shell && menuBtn) {
      menuBtn.addEventListener("click", () => {
        const open = shell.classList.toggle("sidebar-open");
        menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      shell.querySelectorAll("[data-sidebar-close]").forEach((el) => {
        el.addEventListener("click", () => {
          shell.classList.remove("sidebar-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    document.querySelectorAll(".user-menu").forEach((menu) => {
      const btn = menu.querySelector(".user-menu-btn");
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      menu.addEventListener("click", (e) => e.stopPropagation());
    });
    document.addEventListener("click", () => {
      document.querySelectorAll(".user-menu.open").forEach((menu) => {
        menu.classList.remove("open");
        const btn = menu.querySelector(".user-menu-btn");
        if (btn) btn.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------
     Tabs
  ------------------------------------------------------------------ */
  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach((group) => {
      const buttons = Array.from(group.querySelectorAll("[data-tab-target]"));
      const panels = Array.from(group.querySelectorAll(".ui-tab-panel"));
      const activate = (targetId, focus) => {
        buttons.forEach((b) => {
          const isActive = b.getAttribute("data-tab-target") === targetId;
          b.classList.toggle("active", isActive);
          b.setAttribute("aria-selected", isActive ? "true" : "false");
          b.tabIndex = isActive ? 0 : -1;
          if (isActive && focus) b.focus();
        });
        panels.forEach((panel) => {
          panel.classList.toggle("active", panel.id === targetId);
        });
      };
      buttons.forEach((btn, idx) => {
        btn.addEventListener("click", () => activate(btn.getAttribute("data-tab-target")));
        btn.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          const dir = e.key === "ArrowRight" ? 1 : -1;
          const next = buttons[(idx + dir + buttons.length) % buttons.length];
          activate(next.getAttribute("data-tab-target"), true);
        });
      });
    });
  }

  /* ------------------------------------------------------------------
     Accordion
  ------------------------------------------------------------------ */
  function initAccordions() {
    document.querySelectorAll(".ui-accordion-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const item = trigger.closest(".ui-accordion-item");
        if (!item) return;
        const open = item.classList.toggle("open");
        trigger.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  /* ------------------------------------------------------------------
     Modals
  ------------------------------------------------------------------ */
  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function initModals() {
    document.querySelectorAll("[data-modal-open]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const id = btn.getAttribute("data-modal-open");
        const modal = document.getElementById(id);
        if (!modal) return;
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        const focusable = modal.querySelector("button, [href], input, select, textarea");
        if (focusable) focusable.focus();
      });
    });
    document.querySelectorAll(".ui-modal-backdrop").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
      modal.querySelectorAll("[data-modal-close]").forEach((btn) => {
        btn.addEventListener("click", () => closeModal(modal));
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".ui-modal-backdrop.open").forEach(closeModal);
      }
    });
  }

  /* ------------------------------------------------------------------
     File upload preview
  ------------------------------------------------------------------ */
  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function initUploads() {
    document.querySelectorAll("[data-upload]").forEach((zone) => {
      const input = zone.querySelector('input[type="file"]');
      const list = zone.parentElement.querySelector("[data-upload-list]");
      if (!input || !list) return;

      const addFiles = (files) => {
        Array.from(files).forEach((file) => {
          const item = document.createElement("div");
          item.className = "ui-file-item";

          const icon = document.createElement("i");
          icon.className = "bi bi-file-earmark-medical";
          icon.setAttribute("aria-hidden", "true");

          const info = document.createElement("div");
          const name = document.createElement("div");
          name.className = "ui-file-name";
          name.textContent = file.name;
          const meta = document.createElement("div");
          meta.className = "ui-file-meta";
          meta.textContent = formatBytes(file.size);
          info.append(name, meta);

          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "ui-file-remove";
          remove.setAttribute("aria-label", "إزالة " + file.name);
          remove.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
          remove.addEventListener("click", () => item.remove());

          item.append(icon, info, remove);
          list.appendChild(item);
        });
      };

      input.addEventListener("change", () => {
        addFiles(input.files);
        input.value = "";
      });
      ["dragenter", "dragover"].forEach((evt) =>
        zone.addEventListener(evt, (e) => {
          e.preventDefault();
          zone.classList.add("is-dragover");
        })
      );
      ["dragleave", "drop"].forEach((evt) =>
        zone.addEventListener(evt, (e) => {
          e.preventDefault();
          zone.classList.remove("is-dragover");
        })
      );
      zone.addEventListener("drop", (e) => {
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    });
  }

  /* ------------------------------------------------------------------
     Table select-all
  ------------------------------------------------------------------ */
  function initTables() {
    document.querySelectorAll("[data-check-all]").forEach((master) => {
      const scope = master.closest(".ui-table-wrap") || document;
      const boxes = Array.from(scope.querySelectorAll("tbody input[type='checkbox']"));
      master.addEventListener("change", () => {
        boxes.forEach((b) => (b.checked = master.checked));
      });
      boxes.forEach((box) => {
        box.addEventListener("change", () => {
          master.checked = boxes.length > 0 && boxes.every((b) => b.checked);
        });
      });
    });
  }

  /* ------------------------------------------------------------------
     Countdown timers
     <span class="ui-countdown" data-countdown data-seconds="600">10:00</span>
  ------------------------------------------------------------------ */
  function initCountdowns() {
    const nodes = Array.from(document.querySelectorAll("[data-countdown]"));
    if (!nodes.length) return;

    const states = nodes.map((node) => {
      const seconds = parseInt(node.getAttribute("data-seconds") || "0", 10);
      return { node, remaining: Number.isFinite(seconds) ? seconds : 0 };
    });

    const render = (state) => {
      const r = Math.max(0, state.remaining);
      const h = Math.floor(r / 3600);
      const m = Math.floor((r % 3600) / 60);
      const s = r % 60;
      const pad = (n) => String(n).padStart(2, "0");
      const text = h > 0 ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
      const textEl = state.node.querySelector("[data-countdown-text]") || state.node;
      textEl.textContent = text;
      state.node.classList.toggle("is-warning", r > 30 && r <= 180);
      state.node.classList.toggle("is-danger", r <= 30);
      if (r <= 0) {
        state.node.classList.remove("is-warning", "is-danger");
        state.node.classList.add("is-danger");
      }
    };

    states.forEach(render);
    window.setInterval(() => {
      states.forEach((state) => {
        if (state.remaining > 0) {
          state.remaining -= 1;
          render(state);
        }
      });
    }, 1000);
  }

  /* ------------------------------------------------------------------
     Phase 1 — role shell preview
  ------------------------------------------------------------------ */
  const SHELL_ROLES = {
    patient: {
      label: "المريض",
      name: "سارة أحمد",
      initials: "SA",
      role: "المريض",
      context: "المريض Account",
      title: "المريض نظرة عامة",
      subtitle: "احجز مواعيد، شوف زياراتك، وأدر سجلك الصحي.",
      sections: [
        {
          label: "Care",
          links: [
            { icon: "bi-grid-1x2", label: "نظرة عامة", active: true },
            { icon: "bi-search", label: "ابحث عن رعاية", demo: "بحث & discovery · Phase 2" },
            { icon: "bi-calendar2-check", label: "حجوزاتي", demo: "المريض bookings · Phase 3" },
            { icon: "bi-stars", label: "المساعد الذكي", demo: "Chatbot & report explanation · Phase 3" },
          ],
        },
        {
          label: "Health",
          links: [
            { icon: "bi-file-medical", label: "السجل الطبي", demo: "EHR timeline · Phase 3" },
            { icon: "bi-person", label: "الملف الشخصي والأمان", demo: "الملف الشخصي settings · Phase 3" },
          ],
        },
      ],
      screens: [
        { title: "ابحث عن رعاية & حجز", phase: "Phase 2–3", icon: "bi-calendar-plus" },
        { title: "حجوزاتي & Cancellation", phase: "Phase 3", icon: "bi-calendar2-check" },
        { title: "السجل الطبي", phase: "Phase 3", icon: "bi-file-medical" },
        { title: "المساعد الذكي وشرح التقارير", phase: "Phase 3", icon: "bi-stars" },
      ],
    },
    reception: {
      label: "الاستقبال",
      name: "منى حسن",
      initials: "MH",
      role: "الاستقبال",
      context: "مستشفى النيل كير",
      title: "لوحة اليوم",
      subtitle: "أكّد الحضور، أدر الحجوزات، ونسّق طلبات الموارد.",
      sections: [
        {
          label: "الاستقبال",
          links: [
            { icon: "bi-kanban", label: "لوحة اليوم", active: true },
            { icon: "bi-search", label: "البحث عن حجز", demo: "حجز search · Phase 4" },
            { icon: "bi-calendar-plus", label: "حجز أوفلاين", demo: "حجز أوفلاين · Phase 4" },
            { icon: "bi-people", label: "المرضى", demo: "تسجيل المرضى & files · Phase 4" },
            { icon: "bi-person-dash", label: "قائمة الموقوفين", badge: { text: "3", variant: "warning" }, demo: "عدم الحضور reactivation · Phase 4" },
          ],
        },
        {
          label: "الموارد",
          links: [
            { icon: "bi-box-seam", label: "طلبات الموارد", demo: "Resource requests · Phase 4" },
            { icon: "bi-inbox", label: "صندوق الوارد", demo: "Incoming requests · Phase 4" },
            { icon: "bi-bell", label: "الإشعارات", badge: { text: "5", variant: "emergency" }, demo: "إشعار center · Phase 4" },
          ],
        },
      ],
      screens: [
        { title: "لوحة اليوم & البحث عن حجز", phase: "Phase 4", icon: "bi-kanban" },
        { title: "حجز أوفلاين & المريض Registration", phase: "Phase 4", icon: "bi-calendar-plus" },
        { title: "موقوف المرضى & Reactivation", phase: "Phase 4", icon: "bi-person-dash" },
        { title: "طلبات الموارد Lifecycle", phase: "Phase 4", icon: "bi-box-seam" },
      ],
    },
    nurse: {
      label: "التمريض",
      name: "عمر خالد",
      initials: "OK",
      role: "التمريض",
      context: "مستشفى النيل كير",
      title: "الزيارات",
      subtitle: "راجع زيارات مستشفاك وارفع المستندات الطبية.",
      sections: [
        {
          label: "Clinical",
          links: [
            { icon: "bi-clipboard2-pulse", label: "الزيارات", active: true },
            { icon: "bi-cloud-arrow-up", label: "رفع مستند", demo: "Medical uploads · Phase 5" },
          ],
        },
      ],
      screens: [
        { title: "Hospital الزيارات List", phase: "Phase 5", icon: "bi-clipboard2-pulse" },
        { title: "تفاصيل الزيارة والمحتوى الطبي", phase: "Phase 5", icon: "bi-file-medical" },
        { title: "رفع روشتة / تحليل / أشعة", phase: "Phase 5", icon: "bi-cloud-arrow-up" },
      ],
    },
    admin: {
      label: "الإدارة",
      name: "د. كريم عادل",
      initials: "KA",
      role: "Hospital الإدارة",
      context: "مستشفى النيل كير",
      title: "لوحة الإدارة",
      subtitle: "أدر إعدادات المستشفى والمواعيد والموارد والمتابعة.",
      sections: [
        {
          label: "نظرة عامة",
          links: [
            { icon: "bi-speedometer2", label: "لوحة التحكم", active: true },
            { icon: "bi-calendar-week", label: "المواعيد والزيارات", demo: "المواعيد list · Phase 5" },
            { icon: "bi-graph-up-arrow", label: "عدم الحضور Stats", demo: "عدم الحضور analytics · Phase 5" },
          ],
        },
        {
          label: "إعداد المستشفى",
          links: [
            { icon: "bi-building", label: "الأقسام & العيادات", demo: "الأقسام CRUD · Phase 5" },
            { icon: "bi-person-badge", label: "الدكاترة & Schedules", demo: "الدكاترة & schedules · Phase 5" },
            { icon: "bi-sliders", label: "المواعيد والحصص", demo: "أونلاين/أوفلاين quotas · Phase 5" },
            { icon: "bi-gear", label: "إعدادات المستشفى", demo: "T_close, T_cancel & grace · Phase 5" },
          ],
        },
        {
          label: "Operations",
          links: [
            { icon: "bi-box-seam", label: "الموارد", demo: "الأسرّة, blood & platelets · Phase 5" },
            { icon: "bi-people", label: "حسابات الطاقم", demo: "الطاقم accounts · Phase 5" },
            { icon: "bi-journal-text", label: "سجل التدقيق", demo: "التدقيق log · Phase 5" },
            { icon: "bi-arrow-left-right", label: "سجل الطلبات", demo: "Resource request log · Phase 5" },
          ],
        },
      ],
      screens: [
        { title: "لوحة التحكم & المواعيد", phase: "Phase 5", icon: "bi-speedometer2" },
        { title: "الأقسام, الدكاترة & Schedules", phase: "Phase 5", icon: "bi-person-badge" },
        { title: "Slots, Quotas & إعدادات المستشفى", phase: "Phase 5", icon: "bi-sliders" },
        { title: "الأسرّة, الدم & الصفائح Inventory", phase: "Phase 5", icon: "bi-box-seam" },
        { title: "الطاقم وعدم الحضور والتدقيق وسجل الطلبات", phase: "Phase 5", icon: "bi-journal-text" },
      ],
    },
  };

  function initRoleShell() {
    const shell = document.getElementById("appShell");
    const select = document.getElementById("shellRole");
    const nav = document.getElementById("appNav");
    if (!shell || !select || !nav) return;

    const keys = Object.keys(SHELL_ROLES);
    keys.forEach((key) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = SHELL_ROLES[key].label;
      select.appendChild(opt);
    });

    const params = new URLSearchParams(window.location.search);
    const initial = keys.includes(params.get("role")) ? params.get("role") : "patient";

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const render = (key) => {
      const role = SHELL_ROLES[key];
      select.value = key;
      document.title = role.label + " Portal — شبكة كلينك";

      setText("topbarTitle", role.title);
      setText("topbarSubtitle", role.subtitle);
      setText("topbarContext", role.context);
      setText("userAvatar", role.initials);
      setText("userName", role.name);
      setText("userRole", role.role);

      // Sidebar nav
      nav.innerHTML = "";
      role.sections.forEach((section) => {
        const label = document.createElement("div");
        label.className = "app-nav-section";
        label.textContent = section.label;
        nav.appendChild(label);

        section.links.forEach((link) => {
          const a = document.createElement("a");
          a.href = "#";
          a.className = "app-nav-link" + (link.active ? " active" : "");
          if (link.active) a.setAttribute("aria-current", "page");
          if (link.demo) {
            a.setAttribute("data-demo", link.demo);
            a.setAttribute("href", "#!");
          }
          const icon = document.createElement("i");
          icon.className = "bi " + link.icon;
          icon.setAttribute("aria-hidden", "true");
          const span = document.createElement("span");
          span.textContent = link.label;
          a.append(icon, span);
          if (link.badge) {
            const badge = document.createElement("span");
            badge.className = "ui-badge ui-badge-sm ui-badge-" + link.badge.variant;
            badge.textContent = link.badge.text;
            a.appendChild(badge);
          }
          nav.appendChild(a);
        });
      });

      // Main content: shell preview cards
      const content = document.getElementById("shellContent");
      if (content) {
        content.innerHTML = "";
        const head = document.createElement("div");
        head.className = "app-page-head";
        const headText = document.createElement("div");
        const h2 = document.createElement("h2");
        h2.textContent = role.title;
        const p = document.createElement("p");
        p.textContent = role.subtitle;
        headText.append(h2, p);
        const badge = document.createElement("span");
        badge.className = "ui-badge ui-badge-info";
        badge.innerHTML = '<span class="ui-dot" aria-hidden="true"></span>المرحلة 1 · معاينة الواجهة';
        head.append(headText, badge);
        content.appendChild(head);

        const note = document.createElement("div");
        note.className = "ui-alert ui-alert-info";
        note.style.marginBottom = "18px";
        note.innerHTML =
          '<i class="bi bi-info-circle" aria-hidden="true"></i><div><strong>مخرجات المرحلة 1:</strong> ' +
          "التخطيط والتنقل والواجهة لدور <em>" +
          role.label +
          "</em> جاهزين. الشاشات بالأسفل هتتبني في المراحل الجاية على الواجهة دي.</div>";
        content.appendChild(note);

        const grid = document.createElement("div");
        grid.className = "app-grid app-grid-3";
        role.screens.forEach((screen) => {
          const card = document.createElement("div");
          card.className = "ui-card";
          const body = document.createElement("div");
          body.className = "ui-card-body";
          const iconWrap = document.createElement("div");
          iconWrap.className = "ui-stat-icon";
          iconWrap.style.marginBottom = "12px";
          iconWrap.innerHTML = '<i class="bi ' + screen.icon + '" aria-hidden="true"></i>';
          const h3 = document.createElement("p");
          h3.className = "ui-card-title";
          h3.style.marginBottom = "6px";
          h3.textContent = screen.title;
          const meta = document.createElement("span");
          meta.className = "ui-badge ui-badge-neutral";
          meta.textContent = screen.phase;
          body.append(iconWrap, h3, meta);
          card.appendChild(body);
          grid.appendChild(card);
        });
        content.appendChild(grid);

        const empty = document.createElement("div");
        empty.className = "ui-card";
        empty.style.marginTop = "18px";
        empty.innerHTML =
          '<div class="ui-empty">' +
          '<div class="ui-empty-icon"><i class="bi bi-layout-text-window-reverse" aria-hidden="true"></i></div>' +
          "<h4>محتوى مساحة العمل يبدأ في المراحل الجاية</h4>" +
          "<p>الواجهة دي بتشارك نفس الهيدر والسايدبار والإشعارات ولغة الحالة بين كل الأدوار. " +
          "استخدم اختيار الدور في السايدبار لمعاينة كل بوابة.</p>" +
          '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="design-system.html"><i class="bi bi-palette" aria-hidden="true"></i> فتح نظام التصميم</a>' +
          "</div>";
        content.appendChild(empty);
      }

      // Update URL for shareable preview
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("role", key);
        window.history.replaceState({}, "", url);
      } catch (err) {
        /* no-op */
      }
    };

    select.addEventListener("change", () => render(select.value));
    render(initial);

    if (new URLSearchParams(window.location.search).get("welcome") === "1") {
      window.setTimeout(function () {
        showToast("حساب المريض جاهز.", "success", "أهلًا بيك في شبكة كلينك");
      }, 350);
    }
  }

  /* ------------------------------------------------------------------
     Init
  ------------------------------------------------------------------ */
  function initAutoNoShowSweep() {
    const run = function () {
      if (window.CLINIC_DATA && window.CLINIC_DATA.sweepNoShows) {
        try { window.CLINIC_DATA.sweepNoShows(); } catch (err) { /* ignore */ }
      }
      if (window.ClinicReception && window.ClinicReception.expireStaleRequests) {
        try { window.ClinicReception.expireStaleRequests(); } catch (err) { /* ignore */ }
      }
    };
    run();
    window.setInterval(run, 30000);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initAutoNoShowSweep();
    initShellChrome();
    initTabs();
    initAccordions();
    initModals();
    initUploads();
    initTables();
    initCountdowns();
    initRoleShell();
  });
})();
