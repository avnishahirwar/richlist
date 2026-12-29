(() => {
  "use strict";
  const search = document.getElementById("location-search");
  const kind = document.getElementById("location-kind");
  const coverage = document.getElementById("location-coverage");
  const cards = [...document.querySelectorAll("[data-location-card], [data-district-card]")];
  const count = document.getElementById("location-results-count");
  if (!search || !count || !cards.length) return;
  const hindi = document.documentElement.lang.toLowerCase().startsWith("hi");
  const noun = document.body.dataset.directoryType === "districts"
    ? (hindi ? "ज़िले" : "districts")
    : (hindi ? "क्षेत्र" : "regions");
  function filter() {
    const q = search.value.trim().toLocaleLowerCase();
    const selectedKind = kind ? kind.value : "all";
    const selectedCoverage = coverage ? coverage.value : "all";
    let visible = 0;
    for (const card of cards) {
      const matchesText = !q || (card.dataset.search || card.textContent).toLocaleLowerCase().includes(q);
      const matchesKind = selectedKind === "all" || card.dataset.kind === selectedKind;
      const matchesCoverage = selectedCoverage === "all" || card.dataset.coverage === selectedCoverage;
      const show = matchesText && matchesKind && matchesCoverage;
      card.hidden = !show;
      if (show) visible++;
    }
    count.textContent = visible + (hindi ? " " : " ") + noun + (hindi ? " दिख रहे हैं" : " shown");
  }
  search.addEventListener("input", filter);
  if (kind) kind.addEventListener("change", filter);
  if (coverage) coverage.addEventListener("change", filter);
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#region-nav");
  if (toggle && nav) toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
  });
})();