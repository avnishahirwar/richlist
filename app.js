(() => {
  const grid = document.getElementById("profile-grid");
  const search = document.getElementById("search-input");
  const country = document.getElementById("country-filter");
  const industry = document.getElementById("industry-filter");
  const sort = document.getElementById("sort-filter");
  const count = document.getElementById("result-count");
  const clear = document.getElementById("clear-filters");
  const menu = document.querySelector(".menu-toggle");
  const nav = document.getElementById("primary-nav");
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
  if (menu && nav) menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
  });
  if (!grid) return;
  let profiles = [];
  const norm = value => String(value || "").trim().toLowerCase();
  const unique = key => [...new Set(profiles.map(item => item[key]).filter(Boolean))].sort();
  function fill(select, values) {
    if (!select) return;
    values.forEach(value => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.append(option);
    });
  }
  function makeCard(profile) {
    const article = document.createElement("article");
    article.className = "profile-card";
    const top = document.createElement("div");
    top.className = "card-top";
    const rank = document.createElement("span");
    rank.textContent = profile.rank_global ? "GLOBAL RANK #" + profile.rank_global : "PROFILE";
    const place = document.createElement("span");
    place.textContent = profile.country || "Country under review";
    top.append(rank, place);
    const title = document.createElement("h3");
    title.textContent = profile.name;
    const meta = document.createElement("div");
    meta.className = "profile-meta";
    meta.textContent = [profile.industry, profile.source_of_wealth].filter(Boolean).join(" · ") || "Research details under review";
    const worth = document.createElement("div");
    worth.className = "profile-worth";
    worth.textContent = profile.estimated_net_worth && profile.as_of_date
      ? (profile.currency || "USD") + " " + profile.estimated_net_worth + " · as of " + profile.as_of_date
      : "Net-worth estimate not published";
    article.append(top, title, meta, worth);
    if (profile.slug) {
      article.tabIndex = 0;
      article.setAttribute("role", "link");
      const go = () => { window.location.href = "./profile.html?slug=" + encodeURIComponent(profile.slug); };
      article.addEventListener("click", go);
      article.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); go(); }
      });
    }
    return article;
  }
  function render() {
    const term = norm(search && search.value);
    let visible = profiles.filter(profile => {
      const haystack = [profile.name, profile.country, profile.industry, profile.source_of_wealth, ...(profile.companies || [])].map(norm).join(" ");
      return (!term || haystack.includes(term)) &&
        (!country.value || profile.country === country.value) &&
        (!industry.value || profile.industry === industry.value);
    });
    if (sort.value === "name") visible.sort((a,b) => String(a.name).localeCompare(String(b.name)));
    else if (sort.value === "updated") visible.sort((a,b) => String(b.reviewed_at || "").localeCompare(String(a.reviewed_at || "")));
    else visible.sort((a,b) => (Number(a.rank_global) || 999999) - (Number(b.rank_global) || 999999));
    count.textContent = visible.length + " reviewed profile" + (visible.length === 1 ? "" : "s");
    clear.classList.toggle("visible", Boolean(term || country.value || industry.value || sort.value !== "rank"));
    grid.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const icon = document.createElement("span"); icon.className = "empty-icon"; icon.textContent = "✦";
      const heading = document.createElement("h3");
      heading.textContent = profiles.length ? "No matching profiles." : "Research is underway.";
      const paragraph = document.createElement("p");
      paragraph.textContent = profiles.length ? "Try another search or clear the filters." : "The first profiles will appear after source review. No unverified net-worth estimates or rankings are being invented.";
      const link = document.createElement("a"); link.className = "text-link"; link.href = "./methodology.html"; link.textContent = "How our research works →";
      empty.append(icon, heading, paragraph, link);
      grid.append(empty);
    } else visible.forEach(profile => grid.append(makeCard(profile)));
  }
  [search, country, industry, sort].forEach(control => control && control.addEventListener("input", render));
  clear.addEventListener("click", () => {
    search.value = ""; country.value = ""; industry.value = ""; sort.value = "rank"; render();
  });
  fetch("./data/billionaires.json")
    .then(response => { if (!response.ok) throw new Error("Directory data unavailable"); return response.json(); })
    .then(data => {
      profiles = Array.isArray(data) ? data.filter(profile => profile && profile.status === "published" && profile.name) : [];
      fill(country, unique("country")); fill(industry, unique("industry")); render();
    })
    .catch(() => {
      count.textContent = "Directory unavailable";
      grid.textContent = "The directory could not be loaded. Please refresh and try again.";
    });
})();