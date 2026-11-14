(() => {
  const slides = Array.from(document.querySelectorAll(".slide"));
  const total = slides.length;
  const counter = document.getElementById("slide-counter");
  const progress = document.getElementById("progress");
  const sectionLabel = document.getElementById("section-label");
  const prevButton = document.getElementById("prev");
  const nextButton = document.getElementById("next");
  let current = 0;

  const pad = (value) => String(value).padStart(2, "0");

  function setHash(index) {
    try {
      history.replaceState(null, "", `#slide-${index + 1}`);
    } catch {
      // file:// and restricted contexts may reject history updates.
    }
  }

  function goTo(index, updateHash = true) {
    if (!total) return;
    const nextIndex = Math.max(0, Math.min(total - 1, Number(index) || 0));
    current = nextIndex;

    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === nextIndex;
      slide.classList.toggle("is-active", active);
      slide.inert = !active;
      slide.setAttribute("aria-hidden", active ? "false" : "true");
    });

    counter.textContent = `${pad(nextIndex + 1)} / ${pad(total)}`;
    if (sectionLabel) {
      sectionLabel.textContent = slides[nextIndex].dataset.section ?? "Agency partnership";
    }
    document.body.dataset.activeSlide = String(nextIndex);
    document.documentElement.style.setProperty(
      "--progress",
      `${((nextIndex + 1) / total) * 100}%`,
    );

    if (updateHash) setHash(nextIndex);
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

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || isTypingTarget(event.target)) return;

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

  prevButton?.addEventListener("click", prev);
  nextButton?.addEventListener("click", next);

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

  const initial = location.hash.match(/^#slide-(\d+)$/);
  goTo(initial ? Number(initial[1]) - 1 : 0);
})();
