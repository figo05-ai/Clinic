/**
 * Clinic Network — Public site + Auth page behaviours (Phase 2)
 * Pages are identified by <body data-page="...">.
 */
(function () {
  "use strict";

  const D = window.CLINIC_DATA || null;
  const AUTH = window.ClinicAuth || null;
  const esc = D ? D.escapeHtml : (v) => String(v || "");

  function qsParam(name) {
    return new URLSearchParams(window.location.search).get(name) || "";
  }

  function debounce(fn, wait) {
    let t;
    return function () {
      const args = arguments;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait || 200);
    };
  }

  function alertBox(type, message) {
    const icons = {
      info: "bi-info-circle",
      success: "bi-check-circle",
      warning: "bi-exclamation-triangle",
      danger: "bi-x-circle",
      emergency: "bi-exclamation-octagon",
    };
    return (
      '<div class="ui-alert ui-alert-' +
      (icons[type] ? type : "info") +
      '" role="alert"><i class="bi ' +
      (icons[type] || icons.info) +
      '"></i><div>' +
      message +
      "</div></div>"
    );
  }

  function setSelectOptions(select, items, placeholder) {
    if (!select) return;
    select.innerHTML = "";
    const first = document.createElement("option");
    first.value = "";
    first.textContent = placeholder;
    select.appendChild(first);
    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.id;
      opt.textContent = item.name;
      select.appendChild(opt);
    });
  }

  function doctorNextLabel(doctor) {
    const next = D.getNextAvailableSlot(doctor);
    if (!next) return "No online slots in the next 7 days";
    const day = next.date;
    const dayLabel = day.isToday ? "Day" : day.weekday + " " + day.dayNumber + " " + day.month;
    return dayLabel + ", " + next.slot.label;
  }

  function specialtyBadges(ids) {
    return ids
      .map((id) => '<span class="ui-badge ui-badge-neutral ui-badge-sm">' + esc(D.specialtyName(id)) + "</span>")
      .join("");
  }

  function hospitalResultCard(h, ctx) {
    const dist = ctx && ctx.distance != null ? D.formatDistance(ctx.distance) : null;
    const slots = ctx && ctx.slots != null ? ctx.slots : D.getHospitalSlotsCount(h.id, null);
    return (
      '<article class="result-card">' +
      '<div class="result-media"><img src="' +
      esc(h.image) +
      '" alt="' +
      esc(h.name) +
      '" loading="lazy"></div>' +
      '<div class="result-body">' +
      '<div class="result-badges"><span class="ui-badge ui-badge-info ui-badge-sm">Network hospital</span>' +
      (dist ? '<span class="ui-badge ui-badge-outline ui-badge-sm"><i class="bi bi-geo-alt"></i> ' + esc(dist) + "</span>" : "") +
      "</div>" +
      '<h3 class="result-title"><a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '">' +
      esc(h.name) +
      "</a></h3>" +
      '<p class="result-location"><i class="bi bi-geo-alt"></i> ' +
      esc(h.address) +
      "</p>" +
      '<p class="result-desc">' +
      esc(h.tagline) +
      "</p>" +
      '<div class="result-tags">' +
      specialtyBadges(h.specialties) +
      "</div>" +
      '<div class="result-meta"><span><i class="bi bi-calendar2-check"></i> ' +
      slots +
      " online slots this week</span></div>" +
      '<div class="result-actions">' +
      '<a class="ui-btn ui-btn-secondary ui-btn-sm" href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '">View hospital</a>' +
      '<a class="ui-btn ui-btn-primary ui-btn-sm" href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '#doctors">View doctors</a>' +
      "</div>" +
      "</div></article>"
    );
  }

  function doctorResultCard(doc, ctx) {
    const h = D.getHospital(doc.hospitalId);
    const dist = ctx && ctx.distance != null ? D.formatDistance(ctx.distance) : null;
    const nextLabel = ctx && ctx.nextLabel ? ctx.nextLabel : doctorNextLabel(doc);
    return (
      '<article class="result-card doctor-result">' +
      '<div class="result-media result-media-portrait"><img src="' +
      esc(doc.image) +
      '" alt="' +
      esc(doc.name) +
      '" loading="lazy"></div>' +
      '<div class="result-body">' +
      '<div class="result-badges"><span class="ui-badge ui-badge-info ui-badge-sm">' +
      esc(D.specialtyName(doc.specialtyId)) +
      "</span>" +
      (dist ? '<span class="ui-badge ui-badge-outline ui-badge-sm"><i class="bi bi-geo-alt"></i> ' + esc(dist) + "</span>" : "") +
      "</div>" +
      '<h3 class="result-title"><a href="doctor.html?id=' +
      encodeURIComponent(doc.id) +
      '">' +
      esc(doc.name) +
      "</a></h3>" +
      '<p class="result-subtitle">' +
      esc(doc.title) +
      " · " +
      esc(doc.clinic) +
      "</p>" +
      '<p class="result-location"><i class="bi bi-hospital"></i> <a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '">' +
      esc(h.name) +
      "</a> · " +
      esc(D.areaName(h.areaId)) +
      "</p>" +
      '<div class="result-meta"><span><i class="bi bi-calendar2-check"></i> ' +
      esc(nextLabel) +
      '</span><span><i class="bi bi-cash-coin"></i> ' +
      esc(D.formatPrice(doc.price)) +
      "</span></div>" +
      '<div class="result-actions"><a class="ui-btn ui-btn-primary ui-btn-sm" href="doctor.html?id=' +
      encodeURIComponent(doc.id) +
      '">View profile & times</a></div>' +
      "</div></article>"
    );
  }

  function notFound(containerId, title, text, buttonHref, buttonText) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML =
      '<div class="ui-card"><div class="ui-empty">' +
      '<div class="ui-empty-icon"><i class="bi bi-search"></i></div>' +
      "<h4>" +
      esc(title) +
      "</h4><p>" +
      esc(text) +
      '</p><a class="ui-btn ui-btn-primary ui-btn-sm" href="' +
      esc(buttonHref) +
      '">' +
      esc(buttonText) +
      "</a></div></div>";
  }

  /* ================================================================
     SEARCH PAGE
  ================================================================ */
  function initSearchPage() {
    const qInput = document.getElementById("f-q");
    const specialtySelect = document.getElementById("f-specialty");
    const areaSelect = document.getElementById("f-area");
    const sortSelect = document.getElementById("f-sort");
    if (!qInput || !specialtySelect || !areaSelect || !sortSelect) return;

    setSelectOptions(specialtySelect, D.SPECIALTIES.filter((s) => s.active !== false), "All specialties");
    setSelectOptions(areaSelect, D.AREAS, "All areas");

    const state = {
      q: qsParam("q") || "",
      specialty: qsParam("specialty") || "",
      area: qsParam("area") || "",
      sort: qsParam("sort") || "recommended",
      type: "all",
      geoOrigin: null, // kept in memory only — never stored
    };

    if (!D.SPECIALTIES.some((s) => s.id === state.specialty && s.active !== false)) state.specialty = "";
    if (!D.AREAS.some((a) => a.id === state.area)) state.area = "";
    if (!["recommended", "nearest", "availability"].includes(state.sort)) state.sort = "recommended";

    qInput.value = state.q;
    specialtySelect.value = state.specialty;
    areaSelect.value = state.area;
    sortSelect.value = state.sort;
    const weights = D.getSystemSettings().rankingWeights;
    const recOption = sortSelect.querySelector('option[value="recommended"]');
    if (recOption) {
      recOption.textContent = "Recommended (Availability " + Math.round(weights.availability * 100) + "% · Distance " + Math.round(weights.distance * 100) + "%)";
    }

    const resultsEl = document.getElementById("resultsContainer");
    const summaryEl = document.getElementById("resultsSummary");
    const titleEl = document.getElementById("resultsTitle");
    const locationStatus = document.getElementById("locationStatus");
    const locationBtn = document.getElementById("useLocationBtn");
    const tabsWrap = document.getElementById("resultTabs");

    function getOrigin() {
      if (state.geoOrigin) return state.geoOrigin;
      if (state.area && D.maps.areas[state.area]) {
        return { lat: D.maps.areas[state.area].lat, lng: D.maps.areas[state.area].lng };
      }
      return null;
    }

    function syncUrl() {
      const params = new URLSearchParams();
      if (state.q) params.set("q", state.q);
      if (state.specialty) params.set("specialty", state.specialty);
      if (state.area) params.set("area", state.area);
      if (state.sort && state.sort !== "recommended") params.set("sort", state.sort);
      const qs = params.toString();
      try {
        history.replaceState(null, "", qs ? "?" + qs : window.location.pathname);
      } catch (err) {
        /* ignore */
      }
    }

    function compute() {
      const q = state.q.trim().toLowerCase();
      const origin = getOrigin();
      const specFilter = state.specialty;

      const hospitals = D.HOSPITALS.filter((h) => {
        if (state.area && h.areaId !== state.area) return false;
        if (specFilter && !h.specialties.includes(specFilter)) return false;
        if (q) {
          const hay = [h.name, D.areaName(h.areaId), h.address, h.tagline]
            .concat(h.specialties.map((id) => D.specialtyName(id)))
            .concat(h.services)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }).map((h) => {
        const dist = origin ? D.getDistanceKm(origin, h) : null;
        const slots = D.getHospitalSlotsCount(h.id, specFilter || null);
        return { hospital: h, distance: dist, slots: slots };
      });

      const doctors = D.DOCTORS.filter((doc) => doc.active !== false).filter((doc) => {
        const h = D.getHospital(doc.hospitalId);
        if (state.area && h.areaId !== state.area) return false;
        if (specFilter && doc.specialtyId !== specFilter) return false;
        if (q) {
          const hay = [doc.name, doc.title, doc.clinic, D.specialtyName(doc.specialtyId), h.name, D.areaName(h.areaId)]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }).map((doc) => {
        const h = D.getHospital(doc.hospitalId);
        const dist = origin ? D.getDistanceKm(origin, h) : null;
        return {
          doctor: doc,
          distance: dist,
          slots: D.getDoctorSlotsCount(doc, 7),
          nextLabel: doctorNextLabel(doc),
        };
      });

      const byNearest = (a, b) => {
        if (a.distance != null && b.distance != null) return a.distance - b.distance;
        if (a.distance != null) return -1;
        if (b.distance != null) return 1;
        return 0;
      };
      const weights = D.getSystemSettings().rankingWeights;
      const rankByWeights = (items) => {
        if (!items.length) return;
        const distances = items.map((x) => x.distance).filter((d) => d != null);
        const minD = distances.length ? Math.min.apply(null, distances) : 0;
        const maxD = distances.length ? Math.max.apply(null, distances) : 0;
        const maxS = Math.max(1, Math.max.apply(null, items.map((x) => x.slots || 0)));
        items.forEach((item) => {
          const availScore = (item.slots || 0) / maxS;
          const distScore = item.distance == null || maxD === minD ? 0.5 : 1 - (item.distance - minD) / (maxD - minD);
          item._rank = weights.availability * availScore + weights.distance * distScore;
        });
        items.sort((a, b) => (b._rank - a._rank) || byNearest(a, b) || (b.slots - a.slots));
      };

      if (state.sort === "availability") {
        hospitals.sort((a, b) => b.slots - a.slots || byNearest(a, b));
        doctors.sort((a, b) => b.slots - a.slots || byNearest(a, b));
      } else if (state.sort === "nearest") {
        hospitals.sort((a, b) => byNearest(a, b) || b.slots - a.slots);
        doctors.sort((a, b) => byNearest(a, b) || b.slots - a.slots);
      } else {
        // FR-REC-05: weighted ranking by specialty availability + distance (weights configured centrally).
        rankByWeights(hospitals);
        rankByWeights(doctors);
      }
      return { hospitals, doctors };
    }

    function updateTabCounts(counts) {
      if (!tabsWrap) return;
      ["all", "hospitals", "doctors"].forEach((key) => {
        const el = tabsWrap.querySelector('[data-count="' + key + '"]');
        if (el) el.textContent = counts[key];
      });
      tabsWrap.querySelectorAll("[data-result-tab]").forEach((btn) => {
        const active = btn.getAttribute("data-result-tab") === state.type;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
    }

    function render() {
      const { hospitals, doctors } = compute();
      updateTabCounts({ all: hospitals.length + doctors.length, hospitals: hospitals.length, doctors: doctors.length });

      if (summaryEl) {
        summaryEl.textContent =
          "Matching results: " +
          hospitals.length +
          "  hospitals and " +
          doctors.length +
          " doctor.";
      }
      if (titleEl) titleEl.textContent = state.q ? 'Results for "' + state.q + '"' : "Search results";

      const showHospitals = state.type === "all" || state.type === "hospitals";
      const showDoctors = state.type === "all" || state.type === "doctors";

      let html = "";
      if (showHospitals && hospitals.length) {
        html +=
          '<section class="results-group" aria-label="Hospitals"><div class="results-group-head"><h3>Hospitals <span class="ui-badge ui-badge-neutral ui-badge-sm">' +
          hospitals.length +
          '</span></h3></div><div class="result-grid">' +
          hospitals.map((item) => hospitalResultCard(item.hospital, item)).join("") +
          "</div></section>";
      }
      if (showDoctors && doctors.length) {
        html +=
          '<section class="results-group" aria-label="Doctors"><div class="results-group-head"><h3>Doctors <span class="ui-badge ui-badge-neutral ui-badge-sm">' +
          doctors.length +
          '</span></h3></div><div class="result-grid">' +
          doctors.map((item) => doctorResultCard(item.doctor, item)).join("") +
          "</div></section>";
      }
      if (!html) {
        html =
          '<div class="ui-card"><div class="ui-empty">' +
          '<div class="ui-empty-icon"><i class="bi bi-search"></i></div>' +
          "<h4>No results found</h4>" +
          "<p>Try a different specialty, area or name — or reset the filters to see all hospitals and doctors.</p>" +
          '<button class="ui-btn ui-btn-secondary ui-btn-sm" type="button" id="emptyReset">Reset Filters</button>' +
          "</div></div>";
      }
      if (resultsEl) resultsEl.innerHTML = html;
      const emptyReset = document.getElementById("emptyReset");
      if (emptyReset) emptyReset.addEventListener("click", resetFilters);
    }

    function readControls() {
      state.q = qInput.value.trim();
      state.specialty = specialtySelect.value;
      state.area = areaSelect.value;
      state.sort = sortSelect.value;
      syncUrl();
      render();
    }

    function resetFilters() {
      state.q = "";
      state.specialty = "";
      state.area = "";
      state.sort = "recommended";
      state.type = "all";
      state.geoOrigin = null;
      qInput.value = "";
      specialtySelect.value = "";
      areaSelect.value = "";
      sortSelect.value = "recommended";
      if (locationStatus) {
        locationStatus.textContent =
          "Allow location access or pick an area manually. Your location is used for this search only and is never stored.";
      }
      syncUrl();
      render();
    }

    qInput.addEventListener("input", debounce(readControls, 220));
    specialtySelect.addEventListener("change", readControls);
    areaSelect.addEventListener("change", readControls);
    sortSelect.addEventListener("change", readControls);

    const clearBtn = document.getElementById("clearFilters");
    if (clearBtn) clearBtn.addEventListener("click", resetFilters);

    if (tabsWrap) {
      tabsWrap.querySelectorAll("[data-result-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.type = btn.getAttribute("data-result-tab");
          render();
        });
      });
    }

    if (locationBtn) {
      locationBtn.addEventListener("click", () => {
        if (!navigator.geolocation) {
          if (locationStatus) locationStatus.textContent = "Location is not supported by this browser. Select an area manually.";
          return;
        }
        const original = locationBtn.innerHTML;
        locationBtn.disabled = true;
        locationBtn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Getting your location…';
        if (locationStatus) locationStatus.textContent = "Requesting your location…";
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            state.geoOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            if (locationStatus) locationStatus.textContent = "Using your current location for this search only — it is not stored.";
            locationBtn.disabled = false;
            locationBtn.innerHTML = '<i class="bi bi-crosshair"></i> Location active';
            render();
          },
          () => {
            locationBtn.disabled = false;
            locationBtn.innerHTML = original;
            if (locationStatus) {
              locationStatus.textContent =
                "We couldn't access your location. Select an area manually to sort by distance.";
            }
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
        );
      });
    }

    render();
  }

  /* ================================================================
     HOSPITAL DETAILS PAGE
  ================================================================ */
  function initHospitalPage() {
    const heroEl = document.getElementById("hospitalHero");
    const contentEl = document.getElementById("hospitalContent");
    if (!heroEl || !contentEl) return;

    const id = qsParam("id");
    const h = D.getHospital(id);
    if (!h) {
      notFound("hospitalHero", "Hospital not found", "The hospital you are looking for is not available.", "search.html", "Back to search");
      contentEl.innerHTML = "";
      return;
    }

    const area = D.maps.areas[h.areaId];
    document.title = h.name + " — Clinic Network";
    const doctors = D.doctorsByHospital(h.id);
    // Public taxonomy comes from Admin-managed active departments/clinics when available.
    const adminItems = D.getHospitalDepartments ? D.getHospitalDepartments(h.id) : [];
    let clinics = D.clinicsByHospital(h.id);
    if (adminItems.length) {
      clinics = adminItems
        .filter((it) => it.type === "Clinic" || it.type === "Department")
        .map((it) => ({
          name: it.name,
          specialtyId: it.specialtyId || "",
          doctors: doctors.filter((doc) => doc.clinic === it.name),
        }));
    }
    const slotsTotal = D.getHospitalSlotsCount(h.id, null);
    const mapLink = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.lat + "," + h.lng);

    heroEl.innerHTML =
      '<div class="container">' +
      '<nav class="breadcrumb-trail" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="search.html">Find Care</a><span>/</span><span aria-current="page">' +
      esc(h.name) +
      "</span></nav>" +
      '<div class="detail-hero-grid">' +
      '<div class="detail-hero-text">' +
      '<div class="result-badges"><span class="ui-badge ui-badge-info">Network hospital</span><span class="ui-badge ui-badge-outline"><i class="bi bi-geo-alt"></i> ' +
      esc(D.areaName(h.areaId)) +
      "</span></div>" +
      "<h1>" +
      esc(h.name) +
      "</h1>" +
      '<p class="detail-tagline">' +
      esc(h.tagline) +
      "</p>" +
      '<div class="detail-quick-meta">' +
      '<span><i class="bi bi-geo-alt"></i> ' +
      esc(h.address) +
      "</span>" +
      '<a href="tel:' +
      esc(h.phone.replace(/\s+/g, "")) +
      '"><i class="bi bi-telephone"></i> ' +
      esc(h.phone) +
      "</a>" +
      "</div>" +
      '<div class="detail-hero-actions">' +
      '<a href="#doctors" class="ui-btn ui-btn-primary"><i class="bi bi-people"></i> Book with a doctor</a>' +
      '<a href="compare.html" class="ui-btn ui-btn-secondary"><i class="bi bi-columns-gap"></i> Compare Hospitals</a>' +
      "</div>" +
      "</div>" +
      '<div class="detail-hero-media"><img src="' +
      esc(h.image) +
      '" alt="' +
      esc(h.name) +
      '"></div>' +
      "</div>" +
      "</div>";

    const clinicCards = clinics
      .map(
        (clinic) =>
          '<div class="clinic-card"><div class="clinic-head"><div><h3>' +
          esc(clinic.name) +
          '</h3><span class="ui-badge ui-badge-neutral ui-badge-sm">' +
          esc(D.specialtyName(clinic.specialtyId)) +
          "</span></div>" +
          '<span class="clinic-count"><i class="bi bi-person-badge"></i> ' +
          clinic.doctors.length +
          "  doctor</span></div>" +
          '<div class="clinic-doctors">' +
          (clinic.doctors.length
            ? clinic.doctors
                .map(
                  (doc) =>
                    '<a class="clinic-doctor" href="doctor.html?id=' +
                    encodeURIComponent(doc.id) +
                    '"><img src="' +
                    esc(doc.image) +
                    '" alt=""><span><strong>' +
                    esc(doc.name) +
                    "</strong><small>" +
                    esc(doc.title) +
                    "</small></span></a>"
                )
                .join("")
            : '<span class="ui-muted" style="font-size:12.5px">No doctors linked yet.</span>') +
          "</div></div>"
      )
      .join("");

    const doctorCards = doctors.map((doc) => doctorResultCard(doc, { distance: null, nextLabel: doctorNextLabel(doc) })).join("");

    contentEl.innerHTML =
      '<div class="detail-section-grid">' +
      '<div class="detail-main">' +
      '<section class="detail-block ui-card" id="overview"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">About the hospital</h2>' +
      '<p class="detail-text">' +
      esc(h.description) +
      "</p>" +
      '<div class="detail-facts">' +
      '<div class="detail-fact"><i class="bi bi-heart-pulse"></i><div><span>Specialties</span><strong>' +
      h.specialties.length +
      " departments</strong></div></div>" +
      '<div class="detail-fact"><i class="bi bi-people"></i><div><span>Doctors</span><strong>' +
      doctors.length +
      " Consultant</strong></div></div>" +
      '<div class="detail-fact"><i class="bi bi-calendar2-check"></i><div><span>Online appointments</span><strong>' +
      slotsTotal +
      " this week</strong></div></div>" +
      "</div>" +
      '<h3 class="detail-subtitle">Services</h3>' +
      '<ul class="detail-list">' +
      h.services.map((s) => '<li><i class="bi bi-check-circle-fill"></i> ' + esc(s) + "</li>").join("") +
      "</ul>" +
      '<h3 class="detail-subtitle">Specialties</h3>' +
      '<div class="detail-tags">' +
      h.specialties
        .map((id) => '<a class="ui-badge ui-badge-info" href="search.html?specialty=' + encodeURIComponent(id) + '">' + esc(D.specialtyName(id)) + "</a>")
        .join("") +
      "</div>" +
      "</div></section>" +
      '<section class="detail-block" id="clinics"><div class="detail-block-head"><h2 class="detail-block-title">Departments & clinics</h2><p class="ui-muted">Choose a clinic to see its doctors and available times.</p></div><div class="clinic-grid">' +
      clinicCards +
      "</div></section>" +
      '<section class="detail-block" id="doctors"><div class="detail-block-head"><h2 class="detail-block-title">Doctors</h2><p class="ui-muted">View schedules and available online times for each doctor.</p></div><div class="result-grid">' +
      doctorCards +
      "</div></section>" +
      "</div>" +
      '<aside class="detail-side">' +
      '<div class="ui-card detail-side-card" id="location"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">Location & contact</h2>' +
      '<div class="mini-map" aria-hidden="true"><span class="mini-map-grid"></span><span class="mini-map-pin"><i class="bi bi-geo-alt-fill"></i></span></div>' +
      '<ul class="detail-contact-list">' +
      '<li><i class="bi bi-geo-alt"></i><span>' +
      esc(h.address) +
      "</span></li>" +
      '<li><i class="bi bi-buildings"></i><span>' +
      esc(D.areaName(h.areaId)) +
      ", " +
      esc(area ? area.city : "Cairo") +
      "</span></li>" +
      '<li><i class="bi bi-telephone"></i><a href="tel:' +
      esc(h.phone.replace(/\s+/g, "")) +
      '">' +
      esc(h.phone) +
      "</a></li>" +
      "</ul>" +
      '<a class="ui-btn ui-btn-secondary ui-btn-sm ui-btn-block" href="' +
      esc(mapLink) +
      '" target="_blank" rel="noopener"><i class="bi bi-geo-alt"></i> Open in Maps</a>' +
      '<p class="ui-help" style="margin-top:10px">Coordinates: ' +
      h.lat.toFixed(4) +
      ", " +
      h.lng.toFixed(4) +
      "</p>" +
      "</div></div>" +
      '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">Need help choosing?</h2>' +
      '<p class="detail-text">Use the network assistant to describe what you need in everyday language. Full chat search arrives in Phase 3.</p>' +
      '<a class="ui-btn ui-btn-primary ui-btn-sm ui-btn-block" href="doctor.html?id=' +
      encodeURIComponent(doctors[0] ? doctors[0].id : "") +
      '">View next available doctor</a>' +
      "</div></div>" +
      "</aside>" +
      "</div>";
  }

  /* ================================================================
     DOCTOR DETAILS PAGE
  ================================================================ */
  function initDoctorPage() {
    const heroEl = document.getElementById("doctorHero");
    const contentEl = document.getElementById("doctorContent");
    if (!heroEl || !contentEl) return;

    const id = qsParam("id");
    const doc = D.getDoctor(id);
    if (!doc || doc.active === false) {
      notFound("doctorHero", "Doctor Unavailable", "This doctor is not currently available for booking.", "search.html", "Back to search");
      contentEl.innerHTML = "";
      return;
    }

    const h = D.getHospital(doc.hospitalId);
    const area = D.maps.areas[h.areaId];
    const availability = D.getDoctorAvailability(doc, 7);
    document.title = doc.name + " — Clinic Network";

    heroEl.innerHTML =
      '<div class="container">' +
      '<nav class="breadcrumb-trail" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="search.html">Find Care</a><span>/</span><a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '">' +
      esc(h.name) +
      "</a><span>/</span><span aria-current=\"page\">" +
      esc(doc.name) +
      "</span></nav>" +
      '<div class="doctor-hero-grid">' +
      '<div class="doctor-hero-photo"><img src="' +
      esc(doc.image) +
      '" alt="' +
      esc(doc.name) +
      '"></div>' +
      '<div class="doctor-hero-text">' +
      '<div class="result-badges"><span class="ui-badge ui-badge-info">' +
      esc(D.specialtyName(doc.specialtyId)) +
      '</span><span class="ui-badge ui-badge-outline"><i class="bi bi-building"></i> ' +
      esc(doc.clinic) +
      "</span></div>" +
      "<h1>" +
      esc(doc.name) +
      "</h1>" +
      '<p class="doctor-role">' +
      esc(doc.title) +
      "</p>" +
      '<p class="doctor-bio">' +
      esc(doc.bio) +
      "</p>" +
      '<div class="detail-quick-meta">' +
      '<a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '"><i class="bi bi-hospital"></i> ' +
      esc(h.name) +
      " · " +
      esc(D.areaName(h.areaId)) +
      "</a>" +
      '<span><i class="bi bi-cash-coin"></i> ' +
      esc(D.formatPrice(doc.price)) +
      " · display only</span>" +
      "</div>" +
      '<div class="detail-hero-actions">' +
      '<button type="button" class="ui-btn ui-btn-primary" data-book-slot data-day="" data-time=""><i class="bi bi-calendar2-check"></i> Book appointment</button>' +
      '<a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '#doctors" class="ui-btn ui-btn-secondary"><i class="bi bi-people"></i> More doctors at this hospital</a>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>";

    const scheduleDays = D.scheduleSummary(doc);
    const dayCards = availability.length
      ? availability
          .map(
            (day) =>
              '<div class="day-card"><div class="day-head"><span class="day-name">' +
              (day.isToday ? "Day" : esc(day.weekdayLong)) +
              '</span><span class="day-date">' +
              day.dayNumber +
              " " +
              esc(day.month) +
              '</span></div><div class="slot-list">' +
              day.slots
                .map(
                  (slot) =>
                    '<button type="button" class="slot-btn" data-book-slot data-date-key="' +
                    esc(day.dateKey) +
                    '" data-minutes="' +
                    slot.minutes +
                    '" data-day="' +
                    esc((day.isToday ? "Day" : day.weekdayLong) + " " + day.dayNumber + " " + day.month) +
                    '" data-time="' +
                    esc(slot.label) +
                    '">' +
                    esc(slot.label) +
                    "</button>"
                )
                .join("") +
              "</div></div>"
          )
          .join("")
      : '<div class="ui-empty"><div class="ui-empty-icon"><i class="bi bi-calendar-x"></i></div><h4>No online slots in the next 7 days</h4><p>Check again later or explore other doctors in the network.</p><a class="ui-btn ui-btn-secondary ui-btn-sm" href="search.html?specialty=' +
        encodeURIComponent(doc.specialtyId) +
        '">Find another doctor</a></div>';

    contentEl.innerHTML =
      '<div class="detail-section-grid">' +
      '<div class="detail-main">' +
      '<section class="detail-block ui-card"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">Clinic schedule</h2>' +
      '<div class="schedule-facts">' +
      '<div class="schedule-fact"><span><i class="bi bi-calendar-week"></i> Working days</span><strong>' +
      esc(scheduleDays) +
      "</strong></div>" +
      '<div class="schedule-fact"><span><i class="bi bi-clock"></i> Clinic hours</span><strong>' +
      esc(D.formatMinutes(D.parseMinutes(doc.schedule.start))) +
      " – " +
      esc(D.formatMinutes(D.parseMinutes(doc.schedule.end))) +
      "</strong></div>" +
      '<div class="schedule-fact"><span><i class="bi bi-hourglass-split"></i> Slot duration</span><strong>' +
      doc.schedule.slotMinutes +
      "  minutes</strong></div>" +
      '<div class="schedule-fact"><span><i class="bi bi-cash-coin"></i> Consultation fee</span><strong>' +
      esc(D.formatPrice(doc.price)) +
      " <small>· display only</small></strong></div>" +
      "</div>" +
      '<p class="ui-help" style="margin-top:14px">The fee is shown for information only; no payment is handled by the platform.</p>' +
      "</div></section>" +
      '<section class="detail-block" id="availability"><div class="detail-block-head"><h2 class="detail-block-title">Available online times</h2><p class="ui-muted">Next 7 days · shown for reference only. Sign in to book a slot.</p></div>' +
      '<div class="ui-alert ui-alert-info" style="margin-bottom:16px"><i class="bi bi-info-circle"></i><div>Availability is not guaranteed and may change. Times shown are the currently available online slots for this doctor.</div></div>' +
      '<div class="day-grid">' +
      dayCards +
      "</div></section>" +
      "</div>" +
      '<aside class="detail-side">' +
      '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">Book with ' +
      esc(doc.name) +
      "</h2>" +
      '<p class="detail-text">Sign in with your patient account to reserve an online slot and receive a booking number.</p>' +
      '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" data-book-slot data-day="" data-time=""><i class="bi bi-calendar2-check"></i> Sign in to book</button>' +
      '<p class="ui-help" style="margin-top:10px">No online booking without an account. Offline bookings are made by hospital reception.</p>' +
      "</div></div>" +
      '<div class="ui-card detail-side-card"><div class="ui-card-body">' +
      '<h2 class="detail-block-title">Hospital</h2>' +
      '<div class="side-hospital">' +
      '<img src="' +
      esc(h.image) +
      '" alt=""><div><strong><a href="hospital.html?id=' +
      encodeURIComponent(h.id) +
      '">' +
      esc(h.name) +
      "</a></strong><small>" +
      esc(D.areaName(h.areaId)) +
      ", " +
      esc(area ? area.city : "Cairo") +
      "</small></div></div>" +
      '<ul class="detail-contact-list">' +
      '<li><i class="bi bi-geo-alt"></i><span>' +
      esc(h.address) +
      "</span></li>" +
      '<li><i class="bi bi-telephone"></i><a href="tel:' +
      esc(h.phone.replace(/\s+/g, "")) +
      '">' +
      esc(h.phone) +
      "</a></li></ul>" +
      "</div></div>" +
      "</aside>" +
      "</div>";

    const modal = document.getElementById("loginRequiredModal");
    const modalText = document.getElementById("loginModalText");
    const nextLink = document.getElementById("loginNextLink");
    const registerNextLink = document.getElementById("registerNextLink");
    const currentPath = window.location.pathname.split("/").pop() + window.location.search;
    const nextParam = "?next=" + encodeURIComponent(currentPath);
    if (nextLink) nextLink.setAttribute("href", "login.html" + nextParam);
    if (registerNextLink) registerNextLink.setAttribute("href", "register.html" + nextParam);

    contentEl.querySelectorAll("[data-book-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const session = AUTH ? AUTH.getSession() : null;
        const day = btn.getAttribute("data-day");
        const time = btn.getAttribute("data-time");
        const dateKey = btn.getAttribute("data-date-key");
        const minutes = btn.getAttribute("data-minutes");

        if (session) {
          if (session.role !== "patient") {
            if (window.UI && window.UI.toast) {
              window.UI.toast("Sign in to your patient account to book an online appointment.", "warning", "Patient account Required");
            }
            return;
          }
          if (dateKey && minutes !== null && minutes !== "") {
            window.location.href =
              "book.html?doctor=" +
              encodeURIComponent(doc.id) +
              "&date=" +
              encodeURIComponent(dateKey) +
              "&minutes=" +
              encodeURIComponent(minutes);
            return;
          }
          // Header / sidebar "Book appointment" button: jump to available times.
          const availabilityEl = document.getElementById("availability");
          if (availabilityEl) availabilityEl.scrollIntoView({ behavior: "smooth", block: "start" });
          if (!availability.length && window.UI && window.UI.toast) {
            window.UI.toast("No online slots are available in the next 7 days.", "info", "No available times");
          }
          return;
        }
        if (modal && modalText) {
          modalText.textContent =
            day && time
              ? "You selected " + day + " at " + time + ". Sign in to your patient account to continue booking."
              : "Sign in with your patient account to book an online appointment with " + doc.name + ".";
          modal.classList.add("open");
          modal.setAttribute("aria-hidden", "false");
          document.body.style.overflow = "hidden";
          const focusable = modal.querySelector("a, button");
          if (focusable) focusable.focus();
        }
      });
    });
  }

  /* ================================================================
     COMPARE PAGE (Stretch)
  ================================================================ */
  function initComparePage() {
    const tableWrap = document.getElementById("compareTableWrap");
    const areaSelect = document.getElementById("compareArea");
    const locationBtn = document.getElementById("compareLocationBtn");
    const statusEl = document.getElementById("compareLocationStatus");
    if (!tableWrap || !areaSelect) return;

    setSelectOptions(areaSelect, D.AREAS, "Select an area");

    const state = { area: qsParam("area") || "", geoOrigin: null };
    if (D.maps.areas[state.area]) areaSelect.value = state.area;

    function getOrigin() {
      if (state.geoOrigin) return state.geoOrigin;
      if (state.area && D.maps.areas[state.area]) {
        return { lat: D.maps.areas[state.area].lat, lng: D.maps.areas[state.area].lng };
      }
      return null;
    }

    function render() {
      const origin = getOrigin();
      const rows = D.HOSPITALS.map((h) => {
        const dist = origin ? D.getDistanceKm(origin, h) : null;
        const slots = D.getHospitalSlotsCount(h.id, null);
        const doctors = D.doctorsByHospital(h.id).length;
        return { h, dist, slots, doctors };
      });

      const hasOrigin = !!origin;
      const headCells = rows
        .map(
          (r) =>
            '<th scope="col"><div class="compare-hospital-head"><img src="' +
            esc(r.h.image) +
            '" alt=""><div><a href="hospital.html?id=' +
            encodeURIComponent(r.h.id) +
            '">' +
            esc(r.h.name) +
            "</a><span>" +
            esc(D.areaName(r.h.areaId)) +
            "</span></div></div></th>"
        )
        .join("");

      const specialtiesRow = rows
        .map((r) => '<td><div class="compare-tags">' + specialtyBadges(r.h.specialties) + "</div></td>")
        .join("");

      const distanceRow = rows
        .map(
          (r) =>
            "<td>" +
            (hasOrigin
              ? '<span class="compare-distance"><i class="bi bi-geo-alt"></i> ' + esc(D.formatDistance(r.dist)) + "</span>"
              : '<span class="ui-muted">Select an area or use your location</span>') +
            "</td>"
        )
        .join("");

      const availabilityRow = rows
        .map(
          (r) =>
            '<td><div class="compare-avail"><strong>' +
            r.slots +
            "</strong><span>online slots this week</span></div><div class=\"ui-progress\" style=\"margin-top:8px\"><div class=\"ui-progress-bar" +
            (r.slots > 100 ? " is-success" : "") +
            '" style="--value:' +
            Math.min(100, Math.round((r.slots / 150) * 100)) +
            '%"></div></div></td>'
        )
        .join("");

      const doctorsRow = rows.map((r) => "<td><strong>" + r.doctors + "</strong> doctors</td>").join("");

      const servicesRow = rows
        .map(
          (r) =>
            "<td><ul class=\"compare-list\">" +
            r.h.services
              .slice(0, 4)
              .map((s) => "<li><i class=\"bi bi-check2\"></i> " + esc(s) + "</li>")
              .join("") +
            "</ul></td>"
        )
        .join("");

      const phoneRow = rows
        .map(
          (r) =>
            '<td><a href="tel:' +
            esc(r.h.phone.replace(/\s+/g, "")) +
            '"><i class="bi bi-telephone"></i> ' +
            esc(r.h.phone) +
            "</a></td>"
        )
        .join("");

      const actionsRow = rows
        .map(
          (r) =>
            '<td><div class="compare-actions"><a class="ui-btn ui-btn-primary ui-btn-sm" href="hospital.html?id=' +
            encodeURIComponent(r.h.id) +
            '">View hospital</a><a class="ui-btn ui-btn-secondary ui-btn-sm" href="search.html?area=' +
            encodeURIComponent(r.h.areaId) +
            '">Find doctors</a></div></td>'
        )
        .join("");

      tableWrap.innerHTML =
        '<div class="ui-table-scroll"><table class="ui-table compare-table">' +
        "<thead><tr><th scope=\"col\" class=\"compare-criterion\">Criterion</th>" +
        headCells +
        "</tr></thead><tbody>" +
        '<tr><th scope="row">Specialties</th>' +
        specialtiesRow +
        "</tr>" +
        '<tr><th scope="row">Distance</th>' +
        distanceRow +
        "</tr>" +
        '<tr><th scope="row">Availability</th>' +
        availabilityRow +
        "</tr>" +
        '<tr><th scope="row">Doctors</th>' +
        doctorsRow +
        "</tr>" +
        '<tr><th scope="row">Key services</th>' +
        servicesRow +
        "</tr>" +
        '<tr><th scope="row">Phone</th>' +
        phoneRow +
        "</tr>" +
        '<tr><th scope="row">Actions</th>' +
        actionsRow +
        "</tr>" +
        "</tbody></table></div>";
    }

    areaSelect.addEventListener("change", () => {
      state.area = areaSelect.value;
      state.geoOrigin = null;
      if (locationBtn) locationBtn.innerHTML = '<i class="bi bi-crosshair"></i> Use my location';
      if (statusEl) {
        statusEl.textContent = state.area
          ? "Distances are calculated from the centre of " + D.areaName(state.area) + "."
          : "Select an area or use your location to calculate distances.";
      }
      render();
    });

    if (locationBtn) {
      locationBtn.addEventListener("click", () => {
        if (!navigator.geolocation) {
          if (statusEl) statusEl.textContent = "Location is not supported by this browser. Select an area manually.";
          return;
        }
        const original = '<i class="bi bi-crosshair"></i> Use my location';
        locationBtn.disabled = true;
        locationBtn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Getting your location…';
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            state.geoOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            locationBtn.disabled = false;
            locationBtn.innerHTML = '<i class="bi bi-crosshair"></i> Location active';
            if (statusEl) statusEl.textContent = "Distances are calculated from your current location (not stored).";
            render();
          },
          () => {
            locationBtn.disabled = false;
            locationBtn.innerHTML = original;
            if (statusEl) statusEl.textContent = "We couldn't access your location. Select an area manually.";
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 }
        );
      });
    }

    if (statusEl) {
      statusEl.textContent = state.area
        ? "Distances are calculated from the centre of " + D.areaName(state.area) + "."
        : "Select an area or use your location to calculate distances.";
    }
    render();
  }

  /* ================================================================
     AUTH PAGES: Login / Register / Forgot password
  ================================================================ */
  function initPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-toggle-password"));
        if (!target) return;
        const isPassword = target.type === "password";
        target.type = isPassword ? "text" : "password";
        const icon = btn.querySelector("i");
        if (icon) icon.className = "bi " + (isPassword ? "bi-eye-slash" : "bi-eye");
        btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
      });
    });
  }

  function safeNextPath() {
    const next = qsParam("next");
    if (!next) return "";
    // Only allow local relative paths.
    if (/^[a-z][a-z0-9+.-]*:/i.test(next) || next.startsWith("//") || next.startsWith("\\")) return "";
    return next;
  }

  function initLoginPage() {
    const form = document.getElementById("loginForm");
    if (!form || !AUTH) return;
    const alertEl = document.getElementById("loginAlert");
    const identifierInput = document.getElementById("loginIdentifier");
    const passwordInput = document.getElementById("loginPassword");
    const submitBtn = document.getElementById("loginSubmit");
    const passwordToggle = form.querySelector("[data-toggle-password]");
    const nextPath = safeNextPath();
    let lockTimer = null;

    initPasswordToggles();

    function showAlert(type, html) {
      if (!alertEl) return;
      alertEl.innerHTML = html ? alertBox(type, html) : "";
    }

    const flash = AUTH.getFlash();
    if (flash) showAlert(flash.type === "warning" ? "warning" : flash.type || "info", esc(flash.message));
    else if (window.location.search.includes("expired=1")) {
      showAlert("warning", "<strong>Session expired:</strong> Please sign in again to continue.");
    }

    const session = AUTH.getSession();
    if (session) {
      showAlert(
        "info",
        "<strong>You are signed in as " +
          esc(session.name) +
          '.</strong> <a href="' +
          esc(AUTH.portalForRole(session.role)) +
          '">Continue to your portal</a> or sign in with another account below.'
      );
    }

    // Demo account fill buttons
    document.querySelectorAll("[data-demo-fill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-demo-fill");
        const demo = AUTH.DEMO_ACCOUNTS[key];
        if (!demo) return;
        identifierInput.value = demo.identifier;
        passwordInput.value = demo.password;
        showAlert("info", "Demo account filled. Select <strong>Sign In</strong> to continue.");
        passwordInput.focus();
      });
    });

    function setLoading(loading) {
      if (!submitBtn) return;
      submitBtn.disabled = loading;
      submitBtn.classList.toggle("is-loading", loading);
      submitBtn.innerHTML = loading
        ? "Signing in…"
        : '<i class="bi bi-box-arrow-in-right"></i> Login';
    }

    function startLockCountdown(seconds) {
      if (lockTimer) clearInterval(lockTimer);
      let remaining = seconds;
      const renderLock = () => {
        showAlert(
          "danger",
          "<strong>Too many failed attempts.</strong> For your security, sign-in is temporarily locked. Try again in <strong>" +
            remaining +
            "s</strong>."
        );
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.classList.add("is-disabled");
          submitBtn.innerHTML = "Locked · " + remaining + "s";
        }
        if (remaining <= 0) {
          clearInterval(lockTimer);
          lockTimer = null;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove("is-disabled");
            submitBtn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i> Login';
          }
          showAlert("info", "The temporary lock has ended. You can try signing in again.");
          return;
        }
        remaining -= 1;
      };
      renderLock();
      lockTimer = setInterval(renderLock, 1000);
    }

    const handleLogin = (e) => {
      if (e) e.preventDefault();
      const identifier = identifierInput.value.trim();
      const password = passwordInput.value;
      if (!identifier || !password) {
        showAlert("danger", "Enter your mobile number, national ID or staff email and your password.");
        return;
      }
      setLoading(true);
      // slight delay so the loading state is visible in the prototype
      window.setTimeout(() => {
        const result = AUTH.login(identifier, password);
        if (!result.ok) {
          setLoading(false);
          if (result.error === "locked") {
            startLockCountdown(result.remainingSeconds || 60);
          } else if (result.error === "inactive") {
            showAlert("danger", "<strong>This account is suspended.</strong> Contact your hospital administrator to reactivate it.");
          } else if (result.error === "invalid") {
            showAlert(
              "danger",
              "Incorrect identifier or password." +
                (typeof result.attemptsLeft === "number" && result.attemptsLeft > 0
                  ? " <strong>" + result.attemptsLeft + "</strong> attempt" + (result.attemptsLeft === 1 ? "" : "s") + " left before a temporary lock."
                  : "")
            );
          } else {
            showAlert("warning", "Please complete all fields.");
          }
          return;
        }
        if (window.UI && window.UI.toast) {
          window.UI.toast("Welcome back, " + result.user.name + ".", "success", "Signed in");
        }
        const target = nextPath || AUTH.portalForRole(result.user.role);
        window.location.href = target;
      }, 350);
    };

    form.addEventListener("submit", handleLogin);
    // Handle the button and Enter key explicitly (robust inside sandboxed previews too).
    const loginBtn = document.getElementById("loginSubmit");
    if (loginBtn) {
      loginBtn.addEventListener("click", (e) => {
        e.preventDefault();
        handleLogin();
      });
    }
    form.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target && e.target.tagName === "INPUT") {
        e.preventDefault();
        handleLogin();
      }
    });
  }

  function initRegisterPage() {
    const form = document.getElementById("registerForm");
    if (!form || !AUTH) return;
    initPasswordToggles();
    const nextPath = safeNextPath();
    const submitBtn = document.getElementById("registerSubmit");
    const alertEl = document.getElementById("registerAlert");

    const fields = {
      name: document.getElementById("regName"),
      mobile: document.getElementById("regMobile"),
      nationalId: document.getElementById("regNationalId"),
      password: document.getElementById("regPassword"),
      confirm: document.getElementById("regConfirm"),
    };
    const errorEls = {};
    Object.keys(fields).forEach((key) => {
      errorEls[key] = document.getElementById(key + "Error");
    });

    function clearErrors() {
      Object.keys(fields).forEach((key) => {
        fields[key].classList.remove("is-invalid");
        fields[key].removeAttribute("aria-invalid");
        if (errorEls[key]) errorEls[key].textContent = "";
      });
      if (alertEl) alertEl.innerHTML = "";
    }

    function setError(key, message) {
      if (!fields[key]) return;
      fields[key].classList.add("is-invalid");
      fields[key].setAttribute("aria-invalid", "true");
      if (errorEls[key]) errorEls[key].textContent = message;
    }

    const handleRegister = (e) => {
      if (e) e.preventDefault();
      clearErrors();

      const payload = {
        name: fields.name.value.trim(),
        mobile: fields.mobile.value.replace(/\D/g, ""),
        nationalId: fields.nationalId.value.replace(/\D/g, ""),
        password: fields.password.value,
      };
      const confirm = fields.confirm.value;

      // Basic client-side checks first
      let hasError = false;
      if (payload.name.length < 3) {
        setError("name", "Enter your full name (at least 3 characters).");
        hasError = true;
      }
      if (!payload.mobile && !payload.nationalId) {
        setError("mobile", "Enter a mobile number or a national ID.");
        if (errorEls.nationalId) errorEls.nationalId.textContent = "At least one identifier is required.";
        hasError = true;
      }
      if (payload.password !== confirm) {
        setError("confirm", "Passwords do not match.");
        hasError = true;
      }
      if (hasError) {
        if (alertEl) alertEl.innerHTML = alertBox("danger", "Please fix the highlighted fields.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add("is-loading");
        submitBtn.innerHTML = "Creating account…";
      }

      window.setTimeout(() => {
        const result = AUTH.register(payload);
        if (!result.ok) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove("is-loading");
            submitBtn.innerHTML = '<i class="bi bi-person-plus"></i> Create Account';
          }
          Object.keys(result.errors || {}).forEach((key) => {
            if (key === "identifier") {
              setError("mobile", result.errors[key]);
            } else if (fields[key]) {
              setError(key, result.errors[key]);
            }
          });
          if (alertEl) alertEl.innerHTML = alertBox("danger", "We couldn't create your account. Please check the highlighted fields.");
          return;
        }
        if (window.UI && window.UI.toast) {
          window.UI.toast("Your patient account is ready.", "success", "Account created");
        }
        const target = nextPath || "patient-dashboard.html?welcome=1";
        window.location.href = target;
      }, 350);
    };

    form.addEventListener("submit", handleRegister);
    const registerBtn = document.getElementById("registerSubmit");
    if (registerBtn) {
      registerBtn.addEventListener("click", (e) => {
        e.preventDefault();
        handleRegister();
      });
    }
    form.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target && e.target.tagName === "INPUT") {
        e.preventDefault();
        handleRegister();
      }
    });

    // Seed demo error feedback if identifier already used while typing? Keep inline validation on blur only for format.
    ["mobile", "nationalId"].forEach((key) => {
      fields[key].addEventListener("blur", () => {
        const v = fields[key].value.replace(/\D/g, "");
        if (!v) return;
        if (key === "mobile" && !/^01[0125][0-9]{8}$/.test(v)) {
          setError("mobile", "Enter a valid 11-digit Egyptian mobile number.");
        } else if (key === "nationalId" && !/^[23][0-9]{13}$/.test(v)) {
          setError("nationalId", "Enter a valid 14-digit national ID.");
        } else {
          fields[key].classList.remove("is-invalid");
          if (errorEls[key]) errorEls[key].textContent = "";
        }
      });
    });
  }

  function initForgotPage() {
    const app = document.getElementById("forgotApp");
    if (!app || !AUTH) return;

    const RESET_TTL_MS = 10 * 60 * 1000;
    const MAX_CODE_ATTEMPTS = 3;
    const state = { step: 1, identifier: "", user: null, code: "", expiresAt: 0, attempts: 0 };

    function stepHeader(kicker, title, text) {
      return '<div class="auth-card-head"><span class="ui-kicker">' + kicker + "</span><h2>" + title + "</h2><p>" + text + "</p></div>";
    }

    function render() {
      if (state.step === 1) {
        app.innerHTML =
          stepHeader("Account recovery", "Reset Password", "Enter your registered mobile number, national ID or staff email and we'll send you a 6-digit verification code.") +
          '<div id="forgotAlert" aria-live="polite"></div>' +
          '<form id="forgotForm" novalidate><div class="ui-field"><label class="ui-label" for="forgotIdentifier">Mobile number, national ID or staff email</label>' +
          '<input class="ui-input" id="forgotIdentifier" type="text" autocomplete="username" placeholder="e.g. 01000000001" value="' + esc(state.identifier) + '"></div>' +
          '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="forgotSendBtn"><i class="bi bi-send"></i> Send Verification code</button></form>' +
          '<div class="auth-divider"><span>Remembered it?</span></div>' +
          '<a href="login.html" class="ui-btn ui-btn-secondary ui-btn-block"><i class="bi bi-box-arrow-in-right"></i> Back to sign in</a>';
        const input = document.getElementById("forgotIdentifier");
        const alertEl = document.getElementById("forgotAlert");
        const submit = () => {
          const value = input.value.trim();
          if (!value) { alertEl.innerHTML = alertBox("danger", "Enter your registered mobile number, national ID or staff email."); return; }
          const user = AUTH.findUserByIdentifier(value);
          if (!user) {
            alertEl.innerHTML = alertBox("danger", "No account matches this mobile number, national ID or email.");
            return;
          }
          state.identifier = value;
          state.user = user;
          state.code = String(Math.floor(100000 + Math.random() * 900000));
          state.expiresAt = Date.now() + RESET_TTL_MS;
          state.attempts = 0;
          state.step = 2;
          render();
        };
        document.getElementById("forgotSendBtn").addEventListener("click", submit);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
        return;
      }

      if (state.step === 2) {
        const target = state.user.email ? state.user.email : (state.user.mobile ? "the mobile number ending " + state.user.mobile.slice(-3) : "the registered contact");
        app.innerHTML =
          stepHeader("Verify your identity", "Enter the verification code", "We sent a 6-digit code to " + esc(target) + ". It is valid for 10 minutes.") +
          '<div class="ui-alert ui-alert-info" style="margin-bottom:14px"><i class="bi bi-info-circle"></i><div><strong>Prototype demo:</strong> no SMS/email is sent. Use code <strong>' + esc(state.code) + "</strong>.</div></div>" +
          '<div id="forgotAlert" aria-live="polite"></div>' +
          '<form id="forgotCodeForm" novalidate><div class="ui-field"><label class="ui-label" for="forgotCode">Verification code</label>' +
          '<input class="ui-input" id="forgotCode" type="text" inputmode="numeric" maxlength="6" placeholder="6-digit code" autocomplete="one-time-code"></div>' +
          '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="forgotVerifyBtn"><i class="bi bi-shield-check"></i> Verify code</button></form>' +
          '<div class="auth-row" style="margin-top:12px"><button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" id="forgotBackBtn"><i class="bi bi-arrow-left"></i> Change identifier</button>' +
          '<button type="button" class="ui-btn ui-btn-ghost ui-btn-sm" id="forgotResendBtn">Resend code</button></div>';
        const codeInput = document.getElementById("forgotCode");
        const alertEl = document.getElementById("forgotAlert");
        const verify = () => {
          if (Date.now() > state.expiresAt) {
            alertEl.innerHTML = alertBox("warning", "This verification code has expired. Request a new code.");
            return;
          }
          if (state.attempts >= MAX_CODE_ATTEMPTS) {
            alertEl.innerHTML = alertBox("danger", "Too many incorrect codes. Please start again.");
            return;
          }
          const value = codeInput.value.replace(/\D/g, "");
          if (value.length !== 6) { alertEl.innerHTML = alertBox("danger", "Enter the 6-digit verification code."); return; }
          if (value !== state.code) {
            state.attempts++;
            alertEl.innerHTML = alertBox("danger", "Incorrect verification code. " + (MAX_CODE_ATTEMPTS - state.attempts) + " attempt(s) left.");
            return;
          }
          state.step = 3;
          render();
        };
        document.getElementById("forgotVerifyBtn").addEventListener("click", verify);
        codeInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); verify(); } });
        document.getElementById("forgotBackBtn").addEventListener("click", () => { state.step = 1; render(); });
        document.getElementById("forgotResendBtn").addEventListener("click", () => {
          state.code = String(Math.floor(100000 + Math.random() * 900000));
          state.expiresAt = Date.now() + RESET_TTL_MS;
          state.attempts = 0;
          render();
          if (window.UI && window.UI.toast) window.UI.toast("A new verification code was generated for the prototype.", "success", "Code resent");
        });
        return;
      }

      if (state.step === 3) {
        app.innerHTML =
          stepHeader("Choose a new password", "Set your new password", "Use at least 8 characters with letters and numbers.") +
          '<div id="forgotAlert" aria-live="polite"></div>' +
          '<form id="forgotResetForm" novalidate>' +
          '<div class="ui-field"><label class="ui-label" for="forgotNewPassword">New password</label><div class="password-wrap">' +
          '<input class="ui-input" id="forgotNewPassword" type="password" autocomplete="new-password" placeholder="At least 8 characters with letters and numbers">' +
          '<button type="button" class="password-toggle" data-toggle-password="forgotNewPassword" aria-label="Show password"><i class="bi bi-eye" aria-hidden="true"></i></button></div></div>' +
          '<div class="ui-field"><label class="ui-label" for="forgotConfirmPassword">Confirm new password</label><div class="password-wrap">' +
          '<input class="ui-input" id="forgotConfirmPassword" type="password" autocomplete="new-password" placeholder="Re-enter new password">' +
          '<button type="button" class="password-toggle" data-toggle-password="forgotConfirmPassword" aria-label="Show password"><i class="bi bi-eye" aria-hidden="true"></i></button></div></div>' +
          '<button type="button" class="ui-btn ui-btn-primary ui-btn-block" id="forgotResetBtn"><i class="bi bi-check2-circle"></i> Reset Password</button></form>';
        initPasswordToggles();
        const pw = document.getElementById("forgotNewPassword");
        const confirm = document.getElementById("forgotConfirmPassword");
        const alertEl = document.getElementById("forgotAlert");
        const doReset = () => {
          const next = pw.value;
          const again = confirm.value;
          if (next.length < 8 || !/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) {
            alertEl.innerHTML = alertBox("danger", "Password must be at least 8 characters and include letters and numbers.");
            return;
          }
          if (next !== again) { alertEl.innerHTML = alertBox("danger", "Passwords do not match."); return; }
          const result = AUTH.resetPassword(state.user.id, next);
          if (!result.ok) { alertEl.innerHTML = alertBox("danger", (result.errors && (result.errors.password || result.errors.general)) || "Could not reset the password."); return; }
          state.step = 4;
          render();
        };
        document.getElementById("forgotResetBtn").addEventListener("click", doReset);
        confirm.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); doReset(); } });
        return;
      }

      app.innerHTML =
        stepHeader("All set", "Password reset successful", "Your password has been changed. You can now sign in with your new password.") +
        '<div class="ui-alert ui-alert-success" style="margin-bottom:14px"><i class="bi bi-check-circle"></i><div><strong>Done.</strong> Use your new password the next time you sign in.</div></div>' +
        '<a href="login.html" class="ui-btn ui-btn-primary ui-btn-block"><i class="bi bi-box-arrow-in-right"></i> Back to sign in</a>';
    }

    render();
  }

  /* ================================================================
     HOME SEARCH (safe in sandboxed previews)
  ================================================================ */
  function initHomeSearch() {
    const form = document.querySelector(".home-search-grid");
    if (!form) return;
    const go = () => {
      const params = new URLSearchParams();
      ["q", "specialty", "area"].forEach((name) => {
        const field = form.querySelector('[name="' + name + '"]');
        if (field && field.value.trim()) params.set(name, field.value.trim());
      });
      const qs = params.toString();
      window.location.href = "search.html" + (qs ? "?" + qs : "");
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      go();
    });
    const btn = form.querySelector(".home-search-submit");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        go();
      });
    }
    form.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target && e.target.tagName === "INPUT") {
        e.preventDefault();
        go();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.getAttribute("data-page");
    if (page === "home") {
      initHomeSearch();
      return;
    }
    if (!D && ["search", "hospital", "doctor", "compare"].includes(page)) return;
    if (page === "search") initSearchPage();
    else if (page === "hospital") initHospitalPage();
    else if (page === "doctor") initDoctorPage();
    else if (page === "compare") initComparePage();
    else if (page === "login") initLoginPage();
    else if (page === "register") initRegisterPage();
    else if (page === "forgot") initForgotPage();
    // Close login modal on doctor page (also handled globally by app.js, kept safe here)
  });
})();
