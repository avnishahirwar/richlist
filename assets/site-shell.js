(() => {
  const header = document.querySelector('header.site-header[data-site-shell="header"]');
  const menu = header?.querySelector("[data-site-shell-toggle]");
  const nav = header?.querySelector("#primary-nav");
  const year = document.getElementById("year");

  if (year) year.textContent = String(new Date().getFullYear());

  if (menu && nav) {
    const setMenuOpen = (open, options = {}) => {
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.textContent = open ? "×" : "☰";
      nav.classList.toggle("open", open);
      nav.setAttribute("aria-hidden", String(!open));
      if (open && options.focusFirst) {
        nav.querySelector("a[href]")?.focus({ preventScroll: true });
      }
      if (!open && options.restoreFocus) {
        menu.focus({ preventScroll: true });
      }
    };

    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      setMenuOpen(open, { focusFirst: open });
    });

    nav.addEventListener("click", event => {
      if (event.target.closest("a")) setMenuOpen(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false, { restoreFocus: true });
      }
    });

    document.addEventListener("click", event => {
      if (menu.getAttribute("aria-expanded") === "true" &&
          !menu.contains(event.target) && !nav.contains(event.target)) {
        setMenuOpen(false);
      }
    });

    // Keep the Menu open while the page scrolls; expanding it can itself adjust scroll at the document bottom.
  }

  document.documentElement.classList.add("site-shell-ready");
})();
