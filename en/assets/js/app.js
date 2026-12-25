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
    close.setAttribute("aria-label", "Dismiss notification");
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
          remove.setAttribute("aria-label", "Remove " + file.name);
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
      label: "Patient",
      name: "Sara Ahmed",
      initials: "SA",
      role: "Patient",
      context: "Patient Account",
      title: "Patient Overview",
      subtitle: "Book appointments, view visits and manage your health record.",
      sections: [
        {
          label: "Care",
          links: [
            { icon: "bi-grid-1x2", label: "Overview", active: true },
            { icon: "bi-search", label: "Find Care", demo: "Search & discovery · Phase 2" },
            { icon: "bi-calendar2-check", label: "My Bookings", demo: "Patient bookings · Phase 3" },
            { icon: "bi-stars", label: "AI Assistant", demo: "Chatbot & report explanation · Phase 3" },
          ],
        },
        {
          label: "Health",
          links: [
            { icon: "bi-file-medical", label: "Medical Record", demo: "EHR timeline · Phase 3" },
            { icon: "bi-person", label: "Profile & Security", demo: "Profile settings · Phase 3" },
          ],
        },
      ],
      screens: [
        { title: "Find Care & Booking", phase: "Phase 2–3", icon: "bi-calendar-plus" },
        { title: "My Bookings & Cancellation", phase: "Phase 3", icon: "bi-calendar2-check" },
        { title: "Medical Record", phase: "Phase 3", icon: "bi-file-medical" },
        { title: "AI assistant & report explainer", phase: "Phase 3", icon: "bi-stars" },
      ],
    },
    reception: {
      label: "Reception",
      name: "Mona Hassan",
      initials: "MH",
      role: "Reception",
      context: "Nile Care Hospital",
      title: "Today's Board",
      subtitle: "Confirm arrivals, manage bookings and coordinate resource requests.",
      sections: [
        {
          label: "Reception",
          links: [
            { icon: "bi-kanban", label: "Today's Board", active: true },
            { icon: "bi-search", label: "Booking Search", demo: "Booking search · Phase 4" },
            { icon: "bi-calendar-plus", label: "Offline Booking", demo: "Offline Booking · Phase 4" },
            { icon: "bi-people", label: "Patients", demo: "Patient registration & files · Phase 4" },
            { icon: "bi-person-dash", label: "Suspended List", badge: { text: "3", variant: "warning" }, demo: "No-Show reactivation · Phase 4" },
          ],
        },
        {
          label: "Resources",
          links: [
            { icon: "bi-box-seam", label: "Resource Requests", demo: "Resource requests · Phase 4" },
            { icon: "bi-inbox", label: "Receiving Inbox", demo: "Incoming requests · Phase 4" },
            { icon: "bi-bell", label: "Notifications", badge: { text: "5", variant: "emergency" }, demo: "Notification center · Phase 4" },
          ],
        },
      ],
      screens: [
        { title: "Today's Board & Booking Search", phase: "Phase 4", icon: "bi-kanban" },
        { title: "Offline Booking & Patient Registration", phase: "Phase 4", icon: "bi-calendar-plus" },
        { title: "Inactive Patients & Reactivation", phase: "Phase 4", icon: "bi-person-dash" },
        { title: "Resource Requests Lifecycle", phase: "Phase 4", icon: "bi-box-seam" },
      ],
    },
    nurse: {
      label: "Nurse",
      name: "Omar Khaled",
      initials: "OK",
      role: "Nurse",
      context: "Nile Care Hospital",
      title: "Visits",
      subtitle: "Review your hospital's visits and upload medical documents.",
      sections: [
        {
          label: "Clinical",
          links: [
            { icon: "bi-clipboard2-pulse", label: "Visits", active: true },
            { icon: "bi-cloud-arrow-up", label: "Upload document", demo: "Medical uploads · Phase 5" },
          ],
        },
      ],
      screens: [
        { title: "Hospital Visits List", phase: "Phase 5", icon: "bi-clipboard2-pulse" },
        { title: "Visit Details & Medical Content", phase: "Phase 5", icon: "bi-file-medical" },
        { title: "Upload Prescription / Lab / Radiology", phase: "Phase 5", icon: "bi-cloud-arrow-up" },
      ],
    },
    admin: {
      label: "Admin",
      name: "Dr. Karim Adel",
      initials: "KA",
      role: "Hospital Admin",
      context: "Nile Care Hospital",
      title: "Admin Dashboard",
      subtitle: "Manage hospital setup, schedules, resources and oversight.",
      sections: [
        {
          label: "Overview",
          links: [
            { icon: "bi-speedometer2", label: "Dashboard", active: true },
            { icon: "bi-calendar-week", label: "Appointments & Visits", demo: "Appointments list · Phase 5" },
            { icon: "bi-graph-up-arrow", label: "No-Show Stats", demo: "No-Show analytics · Phase 5" },
          ],
        },
        {
          label: "Hospital Setup",
          links: [
            { icon: "bi-building", label: "Departments & Clinics", demo: "Departments CRUD · Phase 5" },
            { icon: "bi-person-badge", label: "Doctors & Schedules", demo: "Doctors & schedules · Phase 5" },
            { icon: "bi-sliders", label: "Slots & Quotas", demo: "Online/Offline quotas · Phase 5" },
            { icon: "bi-gear", label: "Hospital Settings", demo: "T_close, T_cancel & grace · Phase 5" },
          ],
        },
        {
          label: "Operations",
          links: [
            { icon: "bi-box-seam", label: "Resources", demo: "Beds, blood & platelets · Phase 5" },
            { icon: "bi-people", label: "Staff Accounts", demo: "Staff accounts · Phase 5" },
            { icon: "bi-journal-text", label: "Audit Log", demo: "Audit log · Phase 5" },
            { icon: "bi-arrow-left-right", label: "Request Log", demo: "Resource request log · Phase 5" },
          ],
        },
      ],
      screens: [
        { title: "Dashboard & Appointments", phase: "Phase 5", icon: "bi-speedometer2" },
        { title: "Departments, Doctors & Schedules", phase: "Phase 5", icon: "bi-person-badge" },
        { title: "Slots, Quotas & Hospital Settings", phase: "Phase 5", icon: "bi-sliders" },
        { title: "Beds, Blood & Platelets Inventory", phase: "Phase 5", icon: "bi-box-seam" },
        { title: "Staff, No-Show, Audit & Request Logs", phase: "Phase 5", icon: "bi-journal-text" },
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
      document.title = role.label + " Portal — Clinic Network";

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
        badge.innerHTML = '<span class="ui-dot" aria-hidden="true"></span>Phase 1 · Shell preview';
        head.append(headText, badge);
        content.appendChild(head);

        const note = document.createElement("div");
        note.className = "ui-alert ui-alert-info";
        note.style.marginBottom = "18px";
        note.innerHTML =
          '<i class="bi bi-info-circle" aria-hidden="true"></i><div><strong>Phase 1 deliverable:</strong> ' +
          "the layout, navigation and shell for the <em>" +
          role.label +
          "</em> role are ready. The screens below will be built in the next phases on top of this shell.</div>";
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
          "<h4>Workspace content starts in the next phases</h4>" +
          "<p>This shell shares the same header, sidebar, notifications and status language across all roles. " +
          "Use the role selector in the sidebar to preview each portal.</p>" +
          '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="design-system.html"><i class="bi bi-palette" aria-hidden="true"></i> Open Design System</a>' +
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
        showToast("Your patient account is ready.", "success", "Welcome to Clinic Network");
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
