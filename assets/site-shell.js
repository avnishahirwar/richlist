(() => {
  const header = document.querySelector('header.site-header[data-site-shell="header"]');
  const menu = header?.querySelector("[data-site-shell-toggle]");
  const nav = header?.querySelector("#primary-nav");
  const languageSelect = header?.querySelector("[data-site-language-select]");
  const year = document.getElementById("year");
  const hindi = (document.documentElement.lang || "").toLowerCase().startsWith("hi") ||
    window.location.pathname === "/hi" || window.location.pathname.startsWith("/hi/");

  if (year) year.textContent = String(new Date().getFullYear());

  if (languageSelect) {
    languageSelect.addEventListener("change", () => {
      const target = languageSelect.value === "hi"
        ? languageSelect.dataset.languageHi
        : languageSelect.dataset.languageEn;
      if (typeof target === "string" && target.startsWith("/") && !target.startsWith("//")) {
        window.location.assign(target);
      }
    });
  }

  if (menu && nav) {
    const setMenuOpen = (open, options = {}) => {
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open
        ? (hindi ? "नेविगेशन बंद करें" : "Close navigation")
        : (hindi ? "नेविगेशन खोलें" : "Open navigation"));
      menu.textContent = open ? "×" : "☰";
      nav.classList.toggle("open", open);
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

    window.addEventListener("scroll", () => setMenuOpen(false), { passive: true });
    window.addEventListener("resize", () => {
      if (window.matchMedia("(min-width: 1201px)").matches) setMenuOpen(false);
    });
  }

  document.documentElement.classList.add("site-shell-ready");
})();
