(() => {
  const slides = Array.from(document.querySelectorAll(".slide"));
  const total = slides.length;
  const counter = document.getElementById("slide-counter");
  const sectionLabel = document.getElementById("section-label");
  const prevButton = document.getElementById("prev");
  const nextButton = document.getElementById("next");
  const fullscreenButton = document.getElementById("fullscreen");
  const overview = document.getElementById("overview");
  const overviewGrid = document.getElementById("overview-grid");
  const help = document.getElementById("help");
  const notes = document.getElementById("notes");
  const notesContent = document.getElementById("notes-content");
  let current = 0;
  let lastFocused = null;
  let documentObserver = null;
  const documentModeQuery = window.matchMedia(
    "(max-width: 900px), (orientation: portrait)",
  );
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const pad = (value) => String(value).padStart(2, "0");

  function setHash(index) {
    try {
      history.replaceState(null, "", `#slide-${index + 1}`);
    } catch {
      // file:// and restricted contexts may reject history updates.
    }
  }

  function updateNotes() {
    if (!notesContent) return;
    notesContent.textContent =
      slides[current]?.dataset.notes || "No notes for this slide.";
  }

  function updateChrome(index) {
    counter.textContent = `${pad(index + 1)} / ${pad(total)}`;
    if (sectionLabel) {
      sectionLabel.textContent =
        slides[index].dataset.section ?? "Agency partnership";
    }
    document.body.dataset.activeSlide = String(index);
    document.documentElement.style.setProperty(
      "--progress",
      `${((index + 1) / total) * 100}%`,
    );
    updateNotes();
  }

  function isDocumentMode() {
    return document.body.dataset.mode === "document";
  }

  function goTo(index, updateHash = true) {
    if (!total) return;
    const nextIndex = Math.max(0, Math.min(total - 1, Number(index) || 0));
    current = nextIndex;

    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === nextIndex;
      slide.classList.toggle("is-active", active);
      if (isDocumentMode()) {
        slide.inert = false;
        slide.setAttribute("aria-hidden", "false");
      } else {
        slide.inert = !active;
        slide.setAttribute("aria-hidden", active ? "false" : "true");
      }
    });

    updateChrome(nextIndex);
    if (updateHash) setHash(nextIndex);
  }

  function applyMode() {
    const isDocument = documentModeQuery.matches;
    document.body.dataset.mode = isDocument ? "document" : "presentation";

    if (isDocument) {
      slides.forEach((slide) => {
        slide.inert = false;
        slide.setAttribute("aria-hidden", "false");
      });
    } else {
      slides.forEach((slide, slideIndex) => {
        const active = slideIndex === current;
        slide.inert = !active;
        slide.setAttribute("aria-hidden", active ? "false" : "true");
      });
    }

    if (documentObserver) {
      documentObserver.disconnect();
      documentObserver = null;
    }

    if (isDocument) {
      documentObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || entry.intersectionRatio < 0.45) continue;
            const index = slides.indexOf(entry.target);
            if (index >= 0) {
              current = index;
              updateChrome(index);
            }
          }
        },
        { threshold: [0.45, 0.6] },
      );
      slides.forEach((slide) => documentObserver.observe(slide));
    }
  }

  function next() {
    goTo(current + 1);
  }

  function prev() {
    goTo(current - 1);
  }

  function isTypingTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    );
  }

  function openOverlay(element) {
    if (!element) return;
    lastFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    element.hidden = false;
    element.setAttribute("aria-hidden", "false");
    const focusTarget = element.querySelector(
      "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
    );
    focusTarget?.focus();
  }

  function closeOverlay(element, restoreFocus = true) {
    if (!element || element.hidden) return;
    element.hidden = true;
    element.setAttribute("aria-hidden", "true");
    if (restoreFocus && lastFocused && document.contains(lastFocused)) {
      lastFocused.focus();
    }
  }

  function closeOverlays(restoreFocus = true) {
    closeOverlay(overview, restoreFocus);
    closeOverlay(help, restoreFocus);
    closeOverlay(notes, restoreFocus);
  }

  function hasOpenOverlay() {
    return [overview, help, notes].some((element) => element && !element.hidden);
  }

  function toggleOverlay(element) {
    if (!element) return;
    const shouldOpen = element.hidden;
    closeOverlays(false);
    if (shouldOpen) openOverlay(element);
  }

  function toggleFullscreen() {
    const root = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      root.requestFullscreen?.().catch(() => {});
    }
  }

  function buildOverview() {
    if (!overviewGrid) return;
    overviewGrid.replaceChildren();
    slides.forEach((slide, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "overview-card";
      button.dataset.goto = String(index + 1);

      const number = document.createElement("span");
      number.className = "overview-num";
      number.textContent = pad(index + 1);

      const section = document.createElement("span");
      section.className = "overview-section";
      section.textContent = slide.dataset.section ?? "";

      const title = document.createElement("strong");
      title.textContent =
        slide.querySelector("h1, h2")?.textContent?.trim() ??
        `Slide ${index + 1}`;

      button.append(number, section, title);
      button.addEventListener("click", () => {
        if (isDocumentMode()) {
          slides[index]?.scrollIntoView({
            behavior: reduceMotionQuery.matches ? "auto" : "smooth",
            block: "start",
          });
        } else {
          goTo(index);
        }
        closeOverlays(false);
      });
      overviewGrid.append(button);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || isTypingTarget(event.target)) return;

    if (event.key === "Escape") {
      if (hasOpenOverlay()) {
        event.preventDefault();
        closeOverlays();
      }
      return;
    }

    if (event.key === "Tab" && hasOpenOverlay()) {
      const panel = [overview, help, notes].find(
        (element) => element && !element.hidden,
      );
      const focusables = panel
        ? Array.from(
            panel.querySelectorAll(
              "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
            ),
          ).filter((element) => !element.hasAttribute("hidden"))
        : [];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    if (hasOpenOverlay()) return;

    const key = event.key.toLowerCase();
    if (key === "o") {
      event.preventDefault();
      toggleOverlay(overview);
      return;
    }
    if (key === "n") {
      event.preventDefault();
      updateNotes();
      toggleOverlay(notes);
      return;
    }
    if (event.key === "?") {
      event.preventDefault();
      toggleOverlay(help);
      return;
    }
    if (key === "f") {
      event.preventDefault();
      toggleFullscreen();
      return;
    }

    if (isDocumentMode()) return;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
      case " ":
      case "PageDown":
        event.preventDefault();
        next();
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
        event.preventDefault();
        prev();
        break;
      case "Home":
        event.preventDefault();
        goTo(0);
        break;
      case "End":
        event.preventDefault();
        goTo(total - 1);
        break;
      default:
        break;
    }
  });

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeOverlays());
  });

  prevButton?.addEventListener("click", prev);
  nextButton?.addEventListener("click", next);
  fullscreenButton?.addEventListener("click", toggleFullscreen);

  let touchStartX = 0;
  let touchStartY = 0;
  document.addEventListener(
    "touchstart",
    (event) => {
      if (isDocumentMode() || hasOpenOverlay() || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true },
  );
  document.addEventListener(
    "touchend",
    (event) => {
      if (isDocumentMode() || hasOpenOverlay() || event.changedTouches.length !== 1) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX;
      const deltaY = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0) next();
        else prev();
      }
    },
    { passive: true },
  );

  window.addEventListener("hashchange", () => {
    const match = location.hash.match(/^#slide-(\d+)$/);
    if (match) goTo(Number(match[1]) - 1, false);
  });

  window.VOYAQ_DECK = {
    goTo,
    next,
    prev,
    current: () => current,
    total,
  };

  buildOverview();
  applyMode();
  documentModeQuery.addEventListener?.("change", () => {
    applyMode();
    goTo(current, false);
  });

  const initial = location.hash.match(/^#slide-(\d+)$/);
  goTo(initial ? Number(initial[1]) - 1 : 0);
})();
