(() => {
  const header = document.querySelector('[data-site-shell="header"]');
  const toggle = header?.querySelector("[data-site-menu-toggle]");
  const nav = header?.querySelector(".site-primary-nav");
  const symbol = toggle?.querySelector("[data-menu-symbol]");
  const srLabel = toggle?.querySelector(".sr-only");
  const hindi = (document.documentElement.lang || "").toLowerCase().startsWith("hi");
  const labels = hindi
    ? { open: "मेन्यू खोलें", close: "मेन्यू बंद करें" }
    : { open: "Open navigation", close: "Close navigation" };

  const setMenuOpen = open => {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? labels.close : labels.open);
    if (symbol) symbol.textContent = open ? "×" : "☰";
    if (srLabel) srLabel.textContent = open ? labels.close : labels.open;
    nav.classList.toggle("open", open);
    header.classList.toggle("menu-open", open);
  };

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", event => {
      if (event.target.closest("a")) setMenuOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", event => {
      if (
        toggle.getAttribute("aria-expanded") === "true" &&
        !header.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1100) setMenuOpen(false);
    }, { passive: true });
  }

  document.querySelectorAll("[data-site-year]").forEach(node => {
    node.textContent = String(new Date().getFullYear());
  });
})();
