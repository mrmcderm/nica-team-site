(() => {
  "use strict";

  const SECTION_NAMES = {
    settings: "Site Settings",
    description: "Description",
    gallery: "Gallery",
    locations: "Locations",
    fieldRules: "Field Practice Rules",
    cancellations: "Field Practice Cancellations",
    trailRides: "Trail Rides",
    preRides: "Race Pre-Rides",
    races: "Races",
    social: "Social Links"
  };

  const DEFAULTS = {
    "team-name": "Youth Mountain Biking Team",
    "page-title": "Youth Mountain Biking Team",
    "hero-title": "Youth Mountain Biking Team",
    "hero-image": "banner-placeholder.svg",
    "hero-title-color": "#FFFFFF",
    "hero-font": "athletic",
    "theme-primary": "#3A5DAE",
    "theme-secondary": "#7BAFD4",
    "theme-tertiary": "#7566A0",
    "field-practice-color": "#3A5DAE",
    "trail-ride-color": "#2E7D65",
    "race-pre-ride-color": "#9A6700",
    "race-color": "#7566A0",
    "locations-label": "Practice Locations",
    "calendar-label": "Team Calendar",
    "timezone-label": "All times are team-local",
    "contact-label": "Contact the team",
    "contact-url": "",
    copyright: "Youth Mountain Biking Team"
  };

  const EVENT_TYPES = {
    fieldPractice: { label: "Field Practices", colorSetting: "field-practice-color" },
    trailRide: { label: "Trail Rides", colorSetting: "trail-ride-color" },
    racePreRide: { label: "Race Pre-Rides", colorSetting: "race-pre-ride-color" },
    race: { label: "Races", colorSetting: "race-color" }
  };

  const FONT_PRESETS = new Set(["athletic", "modern", "classic"]);
  const SAFE_IMAGE_NAME = /^[a-z0-9][a-z0-9._-]*\.(?:avif|gif|jpe?g|png|svg|webp)$/i;
  const SAFE_HEX = /^#[0-9a-f]{6}$/i;
  const SAFE_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
  const WEEKDAYS = new Map([
    ["sunday", 0],
    ["monday", 1],
    ["tuesday", 2],
    ["wednesday", 3],
    ["thursday", 4],
    ["friday", 5],
    ["saturday", 6]
  ]);

  const elements = {};
  let calendar;
  let calendarMediaQuery;
  let lastDialogTrigger;
  let carouselState;

  document.addEventListener("DOMContentLoaded", initialize);

  async function initialize() {
    cacheElements();
    initializeStaticBehaviors();

    try {
      ensureRuntimeLibraries();
      const content = await fetchContent();
      const sections = splitSections(content);
      const settings = parseSettings(sections.get(SECTION_NAMES.settings));

      applySiteSettings(settings);
      renderDescription(sections.get(SECTION_NAMES.description));
      renderSocialLinks(sections.get(SECTION_NAMES.social));
      renderCalendar(sections, settings);
      await Promise.all([
        renderGallery(sections.get(SECTION_NAMES.gallery)),
        renderLocations(sections.get(SECTION_NAMES.locations))
      ]);
      elements.contentStatus.hidden = true;
    } catch (error) {
      console.error("Unable to initialize the team site.", error);
      elements.contentStatus.textContent =
        "Team information is temporarily unavailable. Please try again later.";
      elements.contentStatus.classList.add("section-error");
      elements.contentStatus.hidden = false;
    }
  }

  function cacheElements() {
    const ids = [
      "content-status",
      "hero-image",
      "hero-title",
      "carousel",
      "carousel-viewport",
      "carousel-track",
      "carousel-empty",
      "carousel-controls",
      "carousel-previous",
      "carousel-next",
      "carousel-dots",
      "gallery-error",
      "description-content",
      "description-error",
      "locations-label",
      "location-grid",
      "locations-error",
      "calendar-accordion",
      "calendar-label",
      "calendar-timezone",
      "calendar-legend",
      "calendar",
      "calendar-error",
      "footer-team",
      "contact-link",
      "social-links",
      "footer-copyright",
      "event-dialog",
      "event-dialog-title",
      "event-dialog-body",
      "event-dialog-close",
      "image-placeholder-template"
    ];

    for (const id of ids) {
      elements[toCamelCase(id)] = document.getElementById(id);
    }
  }

  function initializeStaticBehaviors() {
    elements.eventDialogClose.addEventListener("click", closeEventDialog);
    elements.eventDialog.addEventListener("click", (event) => {
      if (event.target === elements.eventDialog) {
        closeEventDialog();
      }
    });
    elements.eventDialog.addEventListener("close", () => {
      lastDialogTrigger?.focus();
    });

    elements.calendarAccordion.addEventListener("toggle", () => {
      if (elements.calendarAccordion.open && calendar) {
        requestAnimationFrame(() => calendar.updateSize());
      }
    });

    document.querySelectorAll("[data-logo-fallback]").forEach((image) => {
      image.addEventListener("error", () => {
        image.hidden = true;
      });
    });
  }

  function ensureRuntimeLibraries() {
    const missing = [];
    if (!window.marked) missing.push("Marked");
    if (!window.DOMPurify) missing.push("DOMPurify");
    if (!window.FullCalendar) missing.push("FullCalendar");
    if (missing.length > 0) {
      throw new Error(`Required browser libraries did not load: ${missing.join(", ")}`);
    }
  }

  async function fetchContent() {
    const response = await fetch(`content.md?v=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "text/markdown, text/plain;q=0.9" }
    });

    if (!response.ok) {
      throw new Error(`content.md returned HTTP ${response.status}`);
    }

    return response.text();
  }

  function splitSections(markdown) {
    const sections = new Map();
    let currentName = "";
    let currentLines = [];

    const commit = () => {
      if (currentName) {
        sections.set(currentName, currentLines.join("\n").trim());
      }
    };

    markdown.replace(/\r\n?/g, "\n").split("\n").forEach((line) => {
      const heading = line.match(/^#\s+(.+?)\s*$/);
      if (heading) {
        commit();
        currentName = heading[1];
        currentLines = [];
      } else if (currentName) {
        currentLines.push(line);
      }
    });
    commit();

    return sections;
  }

  function parseSettings(section) {
    const settings = { ...DEFAULTS };
    const errors = [];

    try {
      const table = parseTable(section, SECTION_NAMES.settings);
      for (const row of table.rows) {
        const key = row["Setting"]?.trim();
        if (key && Object.hasOwn(DEFAULTS, key)) {
          settings[key] = row["Value"]?.trim() ?? "";
        }
      }
    } catch (error) {
      errors.push(error.message);
    }

    const colorKeys = [
      "hero-title-color",
      "theme-primary",
      "theme-secondary",
      "theme-tertiary",
      "field-practice-color",
      "trail-ride-color",
      "race-pre-ride-color",
      "race-color"
    ];

    for (const key of colorKeys) {
      if (!SAFE_HEX.test(settings[key])) {
        errors.push(`${key} must be a six-digit hex color.`);
        settings[key] = DEFAULTS[key];
      }
    }

    if (!FONT_PRESETS.has(settings["hero-font"])) {
      errors.push("hero-font must be athletic, modern, or classic.");
      settings["hero-font"] = DEFAULTS["hero-font"];
    }

    if (!SAFE_IMAGE_NAME.test(settings["hero-image"])) {
      errors.push("hero-image must be a filename from the images folder.");
      settings["hero-image"] = DEFAULTS["hero-image"];
    }

    if (settings["contact-url"] && !isSafeExternalUrl(settings["contact-url"], true)) {
      errors.push("contact-url must use https, http, or mailto.");
      settings["contact-url"] = "";
    }

    if (errors.length > 0) {
      console.error("Site Settings validation errors:", errors);
    }

    return settings;
  }

  function applySiteSettings(settings) {
    document.title = settings["page-title"];
    document.documentElement.style.setProperty("--color-primary", settings["theme-primary"]);
    document.documentElement.style.setProperty("--color-secondary", settings["theme-secondary"]);
    document.documentElement.style.setProperty("--color-tertiary", settings["theme-tertiary"]);

    elements.heroTitle.textContent = settings["hero-title"];
    elements.heroTitle.style.color = settings["hero-title-color"];
    elements.heroTitle.dataset.font = settings["hero-font"];
    elements.heroImage.src = imagePath(settings["hero-image"]);
    elements.heroImage.addEventListener("error", () => {
      elements.heroImage.hidden = true;
      console.error(`Hero image could not be loaded: ${settings["hero-image"]}`);
    });

    elements.locationsLabel.textContent = settings["locations-label"];
    elements.calendarLabel.textContent = settings["calendar-label"];
    elements.calendarTimezone.textContent = settings["timezone-label"];
    elements.footerTeam.textContent = settings["team-name"];
    elements.footerCopyright.textContent =
      `\u00A9 ${new Date().getFullYear()} ${settings.copyright}`;

    if (settings["contact-url"]) {
      configureExternalLink(
        elements.contactLink,
        settings["contact-url"],
        settings["contact-label"],
        true
      );
      elements.contactLink.hidden = false;
    }
  }

  function renderDescription(section) {
    try {
      if (!section?.trim()) {
        throw new Error("The Description section is empty.");
      }
      elements.descriptionContent.innerHTML = renderSafeMarkdown(section);
    } catch (error) {
      showSectionError("description", error);
    }
  }

  async function renderGallery(section) {
    try {
      const table = parseTable(section, SECTION_NAMES.gallery);
      requireHeaders(table, ["Image", "Alt Text"]);
      const entries = table.rows.map((row, index) => {
        const filename = row["Image"]?.trim();
        if (!SAFE_IMAGE_NAME.test(filename ?? "")) {
          throw new Error(`Gallery row ${index + 1} has an invalid image filename.`);
        }
        return { filename, alt: row["Alt Text"]?.trim() ?? "" };
      });

      if (entries.length === 0) {
        showEmptyCarousel();
        return;
      }

      const results = await Promise.all(entries.map(loadGalleryImage));
      const loadedCount = results.filter(Boolean).length;

      if (loadedCount === 0) {
        elements.carouselTrack.replaceChildren();
        showEmptyCarousel();
        return;
      }

      initializeCarousel();
    } catch (error) {
      showSectionError("gallery", error);
      showEmptyCarousel();
    }
  }

  function loadGalleryImage(entry, index) {
    return new Promise((resolve) => {
      const slide = document.createElement("div");
      slide.className = "carousel__slide";
      slide.setAttribute("role", "group");
      slide.setAttribute("aria-roledescription", "slide");
      slide.setAttribute("aria-label", `Image ${index + 1}`);

      const image = new Image();
      image.alt = entry.alt;
      image.loading = index === 0 ? "eager" : "lazy";
      image.decoding = "async";
      image.addEventListener("load", () => resolve(true), { once: true });
      image.addEventListener(
        "error",
        () => {
          slide.replaceChildren(createImagePlaceholder(entry.alt || entry.filename));
          console.error(`Gallery image could not be loaded: ${entry.filename}`);
          resolve(false);
        },
        { once: true }
      );
      slide.append(image);
      elements.carouselTrack.append(slide);
      image.src = imagePath(entry.filename);
    });
  }

  function showEmptyCarousel() {
    elements.carouselEmpty.hidden = false;
    elements.carouselControls.hidden = true;
  }

  function initializeCarousel() {
    const slides = Array.from(elements.carouselTrack.children);
    elements.carouselEmpty.hidden = true;
    elements.carouselControls.hidden = slides.length < 2;
    elements.carouselDots.replaceChildren();

    carouselState = {
      current: 0,
      slides,
      timer: 0,
      focused: false,
      inView: true,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      pointerStartX: null
    };

    slides.forEach((slide, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel__dot";
      dot.setAttribute("aria-label", `Show image ${index + 1}`);
      dot.addEventListener("click", () => showCarouselSlide(index, true));
      elements.carouselDots.append(dot);
    });

    elements.carouselPrevious.addEventListener("click", () => {
      showCarouselSlide(carouselState.current - 1, true);
    });
    elements.carouselNext.addEventListener("click", () => {
      showCarouselSlide(carouselState.current + 1, true);
    });

    elements.carousel.addEventListener("focusin", () => {
      carouselState.focused = true;
      updateCarouselTimer();
    });
    elements.carousel.addEventListener("focusout", (event) => {
      if (!elements.carousel.contains(event.relatedTarget)) {
        carouselState.focused = false;
        updateCarouselTimer();
      }
    });

    elements.carouselViewport.addEventListener("pointerdown", (event) => {
      if (event.isPrimary) carouselState.pointerStartX = event.clientX;
    });
    elements.carouselViewport.addEventListener("pointerup", (event) => {
      if (!event.isPrimary || carouselState.pointerStartX === null) return;
      const distance = event.clientX - carouselState.pointerStartX;
      carouselState.pointerStartX = null;
      if (Math.abs(distance) >= 45) {
        showCarouselSlide(carouselState.current + (distance < 0 ? 1 : -1), true);
      }
    });
    elements.carouselViewport.addEventListener("pointercancel", () => {
      carouselState.pointerStartX = null;
    });

    document.addEventListener("visibilitychange", updateCarouselTimer);
    const observer = new IntersectionObserver(
      ([entry]) => {
        carouselState.inView = entry.isIntersecting;
        updateCarouselTimer();
      },
      { threshold: 0.25 }
    );
    observer.observe(elements.carousel);

    showCarouselSlide(0, false);
    updateCarouselTimer();
  }

  function showCarouselSlide(index, userInitiated) {
    if (!carouselState?.slides.length) return;
    const count = carouselState.slides.length;
    carouselState.current = ((index % count) + count) % count;
    elements.carouselTrack.style.transform = `translateX(-${carouselState.current * 100}%)`;

    carouselState.slides.forEach((slide, slideIndex) => {
      slide.setAttribute("aria-hidden", String(slideIndex !== carouselState.current));
    });
    Array.from(elements.carouselDots.children).forEach((dot, dotIndex) => {
      dot.setAttribute("aria-current", String(dotIndex === carouselState.current));
    });

    if (userInitiated) updateCarouselTimer();
  }

  function updateCarouselTimer() {
    stopCarouselTimer();
    if (
      carouselState &&
      carouselState.slides.length > 1 &&
      !carouselState.reducedMotion &&
      !carouselState.focused &&
      carouselState.inView &&
      !document.hidden
    ) {
      startCarouselTimer();
    }
  }

  function startCarouselTimer() {
    stopCarouselTimer();
    if (!carouselState || carouselState.slides.length < 2 || carouselState.reducedMotion) return;
    carouselState.timer = window.setInterval(() => {
      showCarouselSlide(carouselState.current + 1, false);
    }, 4000);
  }

  function stopCarouselTimer() {
    if (carouselState?.timer) {
      window.clearInterval(carouselState.timer);
      carouselState.timer = 0;
    }
  }

  function renderLocations(section) {
    try {
      const table = parseTable(section, SECTION_NAMES.locations);
      requireHeaders(table, ["Type", "Image", "Alt Text", "Description", "Map URL"]);
      const expectedTypes = new Set(["field", "trail"]);
      const cards = [];

      for (const [index, row] of table.rows.entries()) {
        const type = row["Type"]?.trim().toLowerCase();
        const filename = row["Image"]?.trim();
        const mapUrl = row["Map URL"]?.trim() ?? "";

        if (!expectedTypes.has(type)) {
          throw new Error(`Location row ${index + 1} type must be field or trail.`);
        }
        if (!SAFE_IMAGE_NAME.test(filename ?? "")) {
          throw new Error(`Location row ${index + 1} has an invalid image filename.`);
        }
        if (mapUrl && !isSafeExternalUrl(mapUrl)) {
          throw new Error(`Location row ${index + 1} has an unsafe map URL.`);
        }

        cards.push(
          createLocationCard({
            type,
            filename,
            alt: row["Alt Text"]?.trim() ?? "",
            description: row["Description"]?.trim() ?? "",
            mapUrl
          })
        );
      }

      elements.locationGrid.replaceChildren(...cards);
    } catch (error) {
      showSectionError("locations", error);
    }
  }

  function createLocationCard(location) {
    const article = document.createElement("article");
    article.className = "location-card";

    const media = document.createElement("div");
    media.className = "location-card__media";
    const image = new Image();
    image.alt = location.alt;
    image.loading = "lazy";
    image.decoding = "async";
    media.append(image);

    const body = document.createElement("div");
    body.className = "location-card__body";
    const description = document.createElement("div");
    description.className = "prose";
    description.innerHTML = renderSafeMarkdown(location.description);
    body.append(description);

    if (location.mapUrl) {
      const mapLink = document.createElement("a");
      mapLink.className = "button-link";
      configureExternalLink(mapLink, location.mapUrl, "Open in maps", false);
      body.append(mapLink);
    }

    image.addEventListener("error", () => {
      media.replaceChildren(
        createImagePlaceholder(location.alt || `${location.type} location`)
      );
      console.error(`Location image could not be loaded: ${location.filename}`);
    });
    image.src = imagePath(location.filename);
    article.append(media, body);
    return article;
  }

  function renderSocialLinks(section) {
    try {
      const table = parseTable(section, SECTION_NAMES.social);
      requireHeaders(table, ["Platform", "Label", "URL"]);
      const items = table.rows.map((row, index) => {
        const platform = row["Platform"]?.trim().toLowerCase() || "link";
        const label = row["Label"]?.trim();
        const url = row["URL"]?.trim();
        if (!label) throw new Error(`Social Links row ${index + 1} needs a label.`);
        if (!isSafeExternalUrl(url ?? "")) {
          throw new Error(`Social Links row ${index + 1} has an unsafe URL.`);
        }

        const item = document.createElement("li");
        const link = document.createElement("a");
        link.className = "social-link";
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.innerHTML = `${socialIcon(platform)}<span>${escapeHtml(label)}</span><span class="visually-hidden">(opens in a new tab)</span>`;
        item.append(link);
        return item;
      });
      elements.socialLinks.replaceChildren(...items);
    } catch (error) {
      console.error("Social Links section error:", error);
      elements.socialLinks.replaceChildren();
    }
  }

  function renderCalendar(sections, settings) {
    try {
      const events = [
        ...parseFieldPracticeEvents(
          sections.get(SECTION_NAMES.fieldRules),
          sections.get(SECTION_NAMES.cancellations),
          settings
        ),
        ...parseIndividualEvents(
          sections.get(SECTION_NAMES.trailRides),
          "trailRide",
          settings
        ),
        ...parseIndividualEvents(
          sections.get(SECTION_NAMES.preRides),
          "racePreRide",
          settings
        ),
        ...parseIndividualEvents(sections.get(SECTION_NAMES.races), "race", settings)
      ];

      renderCalendarLegend(settings);
      calendarMediaQuery = window.matchMedia("(max-width: 699px) and (orientation: portrait)");
      calendar = new FullCalendar.Calendar(elements.calendar, {
        initialView: preferredCalendarView(),
        headerToolbar: {
          left: "prev,next today",
          center: "title",
          right: "listMonth,dayGridMonth"
        },
        buttonText: {
          today: "Today",
          month: "Month",
          list: "List"
        },
        events,
        editable: false,
        selectable: false,
        navLinks: false,
        nowIndicator: false,
        dayMaxEvents: true,
        eventDisplay: "block",
        eventClick: openEventDialog,
        viewDidMount: hideDecorativeCalendarIcons,
        datesSet: hideDecorativeCalendarIcons,
        eventDidMount: ({ el, event }) => {
          const notesIndicator = event.extendedProps.notes ? ", has additional notes" : "";
          el.setAttribute(
            "aria-label",
            `${event.extendedProps.category}: ${event.extendedProps.displayTitle}${notesIndicator}`
          );
        }
      });
      calendar.render();
      hideDecorativeCalendarIcons();

      calendarMediaQuery.addEventListener("change", () => {
        const preferred = preferredCalendarView();
        if (calendar.view.type !== preferred) calendar.changeView(preferred);
      });
    } catch (error) {
      showSectionError("calendar", error);
    }
  }

  function parseFieldPracticeEvents(rulesSection, cancellationsSection, settings) {
    const rulesTable = parseTable(rulesSection, SECTION_NAMES.fieldRules);
    requireHeaders(rulesTable, [
      "Rule ID",
      "Start Date",
      "End Date",
      "Weekdays",
      "Start Time",
      "End Time",
      "Title",
      "Location",
      "Notes"
    ]);

    const cancellations = new Set();
    if (cancellationsSection?.trim()) {
      const cancellationTable = parseTable(cancellationsSection, SECTION_NAMES.cancellations);
      requireHeaders(cancellationTable, ["Rule ID", "Date"]);
      cancellationTable.rows.forEach((row, index) => {
        const ruleId = requiredValue(row, "Rule ID", SECTION_NAMES.cancellations, index);
        const date = requiredValue(row, "Date", SECTION_NAMES.cancellations, index);
        assertDate(date, `${SECTION_NAMES.cancellations} row ${index + 1}`);
        cancellations.add(`${ruleId}|${date}`);
      });
    }

    const events = [];
    const type = EVENT_TYPES.fieldPractice;
    rulesTable.rows.forEach((row, index) => {
      const context = `${SECTION_NAMES.fieldRules} row ${index + 1}`;
      const ruleId = requiredValue(row, "Rule ID", SECTION_NAMES.fieldRules, index);
      const startDate = requiredValue(row, "Start Date", SECTION_NAMES.fieldRules, index);
      const endDate = requiredValue(row, "End Date", SECTION_NAMES.fieldRules, index);
      const startTime = requiredValue(row, "Start Time", SECTION_NAMES.fieldRules, index);
      const title = requiredValue(row, "Title", SECTION_NAMES.fieldRules, index);
      const endTime = row["End Time"]?.trim() ?? "";
      assertDate(startDate, context);
      assertDate(endDate, context);
      assertTime(startTime, context);
      if (endTime) assertTime(endTime, context);

      const start = parseDateParts(startDate);
      const end = parseDateParts(endDate);
      if (start > end) throw new Error(`${context} starts after it ends.`);
      if (dateDifferenceInDays(start, end) > 1096) {
        throw new Error(`${context} cannot span more than three years.`);
      }

      const weekdays = new Set(
        requiredValue(row, "Weekdays", SECTION_NAMES.fieldRules, index)
          .split(",")
          .map((day) => {
            const weekday = WEEKDAYS.get(day.trim().toLowerCase());
            if (weekday === undefined) throw new Error(`${context} contains an invalid weekday.`);
            return weekday;
          })
      );

      for (const current = new Date(start); current <= end; current.setUTCDate(current.getUTCDate() + 1)) {
        const date = formatDateParts(current);
        if (weekdays.has(current.getUTCDay()) && !cancellations.has(`${ruleId}|${date}`)) {
          events.push(
            createCalendarEvent({
              typeKey: "fieldPractice",
              type,
              settings,
              date,
              startTime,
              endTime,
              title,
              location: row["Location"]?.trim() ?? "",
              notes: row["Notes"]?.trim() ?? ""
            })
          );
        }
      }
    });

    return events;
  }

  function parseIndividualEvents(section, typeKey, settings) {
    const type = EVENT_TYPES[typeKey];
    const table = parseTable(section, type.label);
    requireHeaders(table, [
      "Date",
      "Start Time",
      "End Time",
      "Title",
      "Location",
      "Notes"
    ]);

    return table.rows.map((row, index) => {
      const context = `${type.label} row ${index + 1}`;
      const date = requiredValue(row, "Date", type.label, index);
      const startTime = requiredValue(row, "Start Time", type.label, index);
      const title = requiredValue(row, "Title", type.label, index);
      const endTime = row["End Time"]?.trim() ?? "";
      assertDate(date, context);
      assertTime(startTime, context);
      if (endTime) assertTime(endTime, context);

      return createCalendarEvent({
        typeKey,
        type,
        settings,
        date,
        startTime,
        endTime,
        title,
        location: row["Location"]?.trim() ?? "",
        notes: row["Notes"]?.trim() ?? ""
      });
    });
  }

  function createCalendarEvent({
    typeKey,
    type,
    settings,
    date,
    startTime,
    endTime,
    title,
    location,
    notes
  }) {
    const color = settings[type.colorSetting];
    return {
      title: `${title}${notes ? " *" : ""}`,
      start: `${date}T${startTime}:00`,
      end: endTime ? `${date}T${endTime}:00` : undefined,
      backgroundColor: color,
      borderColor: color,
      textColor: readableTextColor(color),
      extendedProps: {
        typeKey,
        category: type.label,
        displayTitle: title,
        location,
        notes
      }
    };
  }

  function renderCalendarLegend(settings) {
    const items = Object.values(EVENT_TYPES).map((type) => {
      const item = document.createElement("span");
      item.className = "calendar__legend-item";
      const swatch = document.createElement("span");
      swatch.className = "calendar__legend-swatch";
      swatch.style.backgroundColor = settings[type.colorSetting];
      swatch.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = type.label;
      item.append(swatch, label);
      return item;
    });
    elements.calendarLegend.replaceChildren(...items);
  }

  function preferredCalendarView() {
    return calendarMediaQuery?.matches ? "listMonth" : "dayGridMonth";
  }

  function hideDecorativeCalendarIcons() {
    requestAnimationFrame(() => {
      elements.calendar.querySelectorAll(".fc-icon[role='img']").forEach((icon) => {
        icon.setAttribute("aria-hidden", "true");
      });
    });
  }

  function openEventDialog(info) {
    info.jsEvent.preventDefault();
    const event = info.event;
    const properties = event.extendedProps;
    lastDialogTrigger = info.el;
    elements.eventDialogTitle.textContent = properties.displayTitle;

    const details = document.createElement("dl");
    appendDetail(details, "Category", properties.category);
    appendDetail(details, "When", formatEventDateTime(event));
    if (properties.location) appendDetail(details, "Location", properties.location);
    if (properties.notes) {
      const term = document.createElement("dt");
      term.textContent = "Notes";
      const description = document.createElement("dd");
      description.innerHTML = renderSafeMarkdown(properties.notes);
      details.append(term, description);
    }

    elements.eventDialogBody.replaceChildren(details);
    elements.eventDialog.showModal();
    elements.eventDialogClose.focus();
  }

  function closeEventDialog() {
    if (elements.eventDialog.open) elements.eventDialog.close();
  }

  function appendDetail(list, label, value) {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value;
    list.append(term, description);
  }

  function formatEventDateTime(event) {
    const dateFormatter = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
    const timeFormatter = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit"
    });
    const date = dateFormatter.format(event.start);
    const start = timeFormatter.format(event.start);
    return event.end
      ? `${date}, ${start}\u2013${timeFormatter.format(event.end)}`
      : `${date}, ${start}`;
  }

  function parseTable(section, sectionName) {
    if (!section?.trim()) throw new Error(`The ${sectionName} section is missing or empty.`);
    const lines = section
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const tableLines = lines.filter((line) => line.startsWith("|") && line.endsWith("|"));
    if (tableLines.length < 2) throw new Error(`The ${sectionName} table is missing.`);

    const headers = splitTableRow(tableLines[0]);
    const separator = splitTableRow(tableLines[1]);
    if (
      separator.length !== headers.length ||
      !separator.every((cell) => /^:?-{3,}:?$/.test(cell))
    ) {
      throw new Error(`The ${sectionName} table separator is invalid.`);
    }

    const rows = tableLines.slice(2).map((line, rowIndex) => {
      const values = splitTableRow(line);
      if (values.length !== headers.length) {
        throw new Error(`${sectionName} row ${rowIndex + 1} has the wrong number of columns.`);
      }
      return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
    });

    return { headers, rows };
  }

  function splitTableRow(line) {
    const cells = [];
    let current = "";
    let escaped = false;
    for (const character of line.slice(1, -1)) {
      if (escaped) {
        current += character;
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === "|") {
        cells.push(current.trim());
        current = "";
      } else {
        current += character;
      }
    }
    cells.push(current.trim());
    return cells;
  }

  function requireHeaders(table, requiredHeaders) {
    for (const header of requiredHeaders) {
      if (!table.headers.includes(header)) {
        throw new Error(`Required table column is missing: ${header}.`);
      }
    }
  }

  function requiredValue(row, header, sectionName, index) {
    const value = row[header]?.trim();
    if (!value) throw new Error(`${sectionName} row ${index + 1} needs ${header}.`);
    return value;
  }

  function renderSafeMarkdown(markdown) {
    const rendered = window.marked.parse(markdown, {
      async: false,
      breaks: false,
      gfm: true
    });
    const sanitized = window.DOMPurify.sanitize(rendered, {
      ALLOWED_TAGS: ["p", "strong", "em", "a", "br"],
      ALLOWED_ATTR: ["href", "title"]
    });

    const template = document.createElement("template");
    template.innerHTML = sanitized;
    template.content.querySelectorAll("a").forEach((link) => {
      const href = link.getAttribute("href") ?? "";
      if (!isSafeExternalUrl(href, true)) {
        link.replaceWith(document.createTextNode(link.textContent ?? ""));
        return;
      }
      if (/^https?:/i.test(href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const notice = document.createElement("span");
        notice.className = "visually-hidden";
        notice.textContent = " (opens in a new tab)";
        link.append(notice);
      }
    });
    return template.innerHTML;
  }

  function showSectionError(section, error) {
    console.error(`${section} section error:`, error);
    const errorElement = elements[`${section}Error`];
    if (errorElement) {
      errorElement.textContent = "This information is temporarily unavailable.";
      errorElement.hidden = false;
    }
  }

  function createImagePlaceholder(label) {
    const placeholder = elements.imagePlaceholderTemplate.content.firstElementChild.cloneNode(true);
    placeholder.setAttribute("aria-label", `${label}. Image unavailable.`);
    return placeholder;
  }

  function imagePath(filename) {
    return `images/${encodeURIComponent(filename)}`;
  }

  function configureExternalLink(link, url, label, allowMailto) {
    if (!isSafeExternalUrl(url, allowMailto)) throw new Error(`Unsafe URL: ${url}`);
    link.href = url;
    link.textContent = label;
    if (/^https?:/i.test(url)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const notice = document.createElement("span");
      notice.className = "visually-hidden";
      notice.textContent = " (opens in a new tab)";
      link.append(notice);
    }
  }

  function isSafeExternalUrl(value, allowMailto = false) {
    try {
      const url = new URL(value, window.location.href);
      return ["https:", "http:"].includes(url.protocol) || (allowMailto && url.protocol === "mailto:");
    } catch {
      return false;
    }
  }

  function assertDate(value, context) {
    if (!DATE_FORMAT.test(value)) throw new Error(`${context} has an invalid date.`);
    const date = parseDateParts(value);
    if (formatDateParts(date) !== value) throw new Error(`${context} has an invalid date.`);
  }

  function assertTime(value, context) {
    if (!SAFE_TIME.test(value)) throw new Error(`${context} has an invalid time.`);
  }

  function parseDateParts(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  function formatDateParts(date) {
    return [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0")
    ].join("-");
  }

  function dateDifferenceInDays(start, end) {
    return Math.round((end - start) / 86_400_000);
  }

  function readableTextColor(hex) {
    const red = Number.parseInt(hex.slice(1, 3), 16);
    const green = Number.parseInt(hex.slice(3, 5), 16);
    const blue = Number.parseInt(hex.slice(5, 7), 16);
    const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
    return luminance > 0.58 ? "#111111" : "#FFFFFF";
  }

  function socialIcon(platform) {
    const paths = {
      facebook:
        '<path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V5a22 22 0 0 0-2.5-.1c-2.5 0-4.2 1.5-4.2 4.3V11H7.3v3h2.8v8h3.4Z"/>',
      instagram:
        '<path d="M12 7.4A4.6 4.6 0 1 0 12 16.6 4.6 4.6 0 0 0 12 7.4Zm0 7.6a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm5.9-7.8a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM21 8.3c-.1-2-.5-3.7-2-5.2C17.4 1.5 15.7 1.1 13.7 1h-3.4C8.3 1.1 6.6 1.5 5 3.1 3.5 4.6 3.1 6.3 3 8.3v3.4c.1 2 .5 3.7 2 5.2 1.6 1.6 3.3 2 5.3 2.1h3.4c2-.1 3.7-.5 5.2-2 1.6-1.6 2-3.3 2.1-5.3V8.3Zm-2 5.6c-.2 1.1-.6 1.9-1.4 2.7-.8.8-1.6 1.2-2.7 1.4-1.2.2-4.8.2-6 0-1.1-.2-1.9-.6-2.7-1.4-.8-.8-1.2-1.6-1.4-2.7-.2-1.2-.2-4.8 0-6 .2-1.1.6-1.9 1.4-2.7.8-.8 1.6-1.2 2.7-1.4 1.2-.2 4.8-.2 6 0 1.1.2 1.9.6 2.7 1.4.8.8 1.2 1.6 1.4 2.7.2 1.2.2 4.8 0 6Z"/>'
    };
    const path =
      paths[platform] ??
      '<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.6-3.6a3 3 0 1 1 4.2 4.2l-2.2 2.2a3 3 0 0 1-4.2 0 1 1 0 0 1 1.4-1.4 1 1 0 0 0 1.4 0l2.2-2.2a1 1 0 0 0-1.4-1.4L12 13.4a1 1 0 0 1-1.4 0Zm2.8-2.8a1 1 0 0 1 0 1.4l-3.6 3.6a3 3 0 1 1-4.2-4.2l2.2-2.2a3 3 0 0 1 4.2 0 1 1 0 0 1-1.4 1.4 1 1 0 0 0-1.4 0L7 12.8a1 1 0 0 0 1.4 1.4l3.6-3.6a1 1 0 0 1 1.4 0Z"/>';
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  }

  function escapeHtml(value) {
    const element = document.createElement("div");
    element.textContent = value;
    return element.innerHTML;
  }

  function toCamelCase(value) {
    return value.replace(/-([a-z])/g, (_, character) => character.toUpperCase());
  }
})();
