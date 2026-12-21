const NAVBAR_OFFSET = 80;

export function scrollToTop() {
  window.scrollTo(0, 0);
}

export function scrollToSection(id: string, offset = NAVBAR_OFFSET) {
  const el = document.getElementById(id);
  if (!el) return;

  window.scrollTo({
    top: el.getBoundingClientRect().top + window.scrollY - offset,
    behavior: "matchMedia" in window && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}
