(() => {
  const grid = document.getElementById("profile-grid");
  const search = document.getElementById("search-input");
  const country = document.getElementById("country-filter");
  const industry = document.getElementById("industry-filter");
  const gender = document.getElementById("gender-filter");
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
  const normalize = value => String(value || "").trim().toLowerCase();
  const unique = key => [...new Set(profiles.map(item => item[key]).filter(Boolean))].sort();

  // Keep two independent directories. The cap is enforced before filters render.
  function capProfiles(records) {
    const eligible = records.filter(profile =>
      profile &&
      profile.status === "published" &&
      profile.name &&
      (profile.rank_scope === "India" || profile.rank_scope === "Global")
    );
    const rankOf = profile => {
      const rank = profile.rank_scope === "India"
        ? profile.rank_india_2026
        : profile.rank_global_2026;
      return Number.isFinite(Number(rank)) && Number(rank) > 0
        ? Number(rank)
        : Number.POSITIVE_INFINITY;
    };
    eligible.sort((a, b) =>
      (a.rank_scope === b.rank_scope ? 0 : a.rank_scope === "Global" ? -1 : 1) ||
      (rankOf(a) - rankOf(b)) ||
      String(a.slug || "").localeCompare(String(b.slug || ""))
    );

    const counts = { India: 0, Global: 0 };
    return eligible.filter(profile => {
      const scope = profile.rank_scope;
      if (counts[scope] >= 100) return false;
      counts[scope] += 1;
      return true;
    });
  }

  function fill(select, values, label) {
    if (!select) return;
    const previousValue = select.value;
    select.replaceChildren(new Option(label, ""));
    values.forEach(value => select.add(new Option(value, value)));
    select.value = values.includes(previousValue) ? previousValue : "";
  }

  function makeCard(profile) {
    const article = document.createElement("article");
    article.className = "profile-card directory-card";

    const photoWrap = document.createElement("div");
    photoWrap.className = "directory-photo-wrap";

    if (profile.image && profile.image.url && /^https:\/\//i.test(profile.image.url)) {
      const image = document.createElement("img");
      image.className = "directory-photo" + (/share.?alike/i.test(profile.image.license || "") ? " directory-photo-sharealike" : "");
      image.src = profile.image.url;
      image.alt = profile.image.alt || profile.name + " portrait";
      image.loading = "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.onerror = () => {
        image.remove();
        photoWrap.textContent = "PHOTO UNAVAILABLE";
        photoWrap.classList.add("photo-unavailable");
      };
      photoWrap.append(image);
    } else {
      const placeholder = document.createElement("span");
      placeholder.className = "directory-photo-placeholder";
      placeholder.textContent = "RICHLIST";
      photoWrap.append(placeholder);
    }

    const top = document.createElement("div");
    top.className = "card-top";

    const rank = document.createElement("span");
    rank.textContent = profile.rank_global_2026
      ? "GLOBAL RANK #" + profile.rank_global_2026
      : profile.rank_india_2026
        ? "INDIA RANK #" + profile.rank_india_2026
        : "PROFILE";

    const place = document.createElement("span");
    place.textContent = profile.country || "Country under review";
    top.append(rank, place);

    const title = document.createElement("h3");
    title.textContent = profile.name;

    const meta = document.createElement("div");
    meta.className = "profile-meta";
    meta.textContent = [
      profile.position,
      profile.organization,
      profile.gender
    ].filter(Boolean).join(" · ") || "Research details under review";

    const worth = document.createElement("div");
    worth.className = "profile-worth";
    worth.textContent = profile.estimated_net_worth && profile.as_of_date
      ? (profile.currency || "USD") + " " + profile.estimated_net_worth + " · as of " + profile.as_of_date + (profile.as_of_time ? " " + profile.as_of_time : "")
      : "Net-worth estimate not published";

    article.append(photoWrap, top, title, meta, worth);

    if (profile.slug) {
      article.tabIndex = 0;
      article.setAttribute("role", "link");
      article.setAttribute("aria-label", "Open profile for " + profile.name);

      const openProfile = () => {
        window.location.href = "./" + encodeURIComponent(profile.slug);
      };

      article.addEventListener("click", openProfile);
      article.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProfile();
        }
      });
    }

    return article;
  }

  function render() {
    const term = normalize(search && search.value);
    const selectedCountry = country?.value || "";
    const selectedIndustry = industry?.value || "";
    const selectedGender = gender?.value || "";

    let visible = profiles.filter(profile => {
      const searchable = [
        profile.name,
        profile.country,
        profile.industry,
        profile.source_of_wealth,
        profile.organization,
        profile.position,
        ...(profile.companies || [])
      ].map(normalize).join(" ");

      const profileGender = profile.gender || "Not publicly disclosed";

      return (!term || searchable.includes(term)) &&
        (!selectedCountry || profile.country === selectedCountry) &&
        (!selectedIndustry || profile.industry === selectedIndustry) &&
        (!selectedGender || profileGender === selectedGender);
    });

    if (sort?.value === "name") {
      visible.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    } else if (sort?.value === "updated") {
      visible.sort((a, b) => String(b.reviewed_at || "").localeCompare(String(a.reviewed_at || "")));
    } else {
      visible.sort((a, b) =>
        ((a.rank_scope === "Global" ? 0 : 1) - (b.rank_scope === "Global" ? 0 : 1)) ||
        ((Number(a.rank_global_2026 ?? a.rank_india_2026) || 999999) -
         (Number(b.rank_global_2026 ?? b.rank_india_2026) || 999999))
      );
    }

    const indiaCount = profiles.filter(profile => profile.rank_scope === "India").length;
    const worldCount = profiles.filter(profile => profile.rank_scope === "Global").length;
    count.textContent = visible.length + " shown · " +
      profiles.length + "/200 published (India " + indiaCount +
      "/100 · World " + worldCount + "/100)";

    const hasFilters = Boolean(
      term || selectedCountry || selectedIndustry || selectedGender ||
      (sort && sort.value !== "rank")
    );

    clear.classList.toggle("visible", hasFilters);
    grid.replaceChildren();

    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";

      const icon = document.createElement("span");
      icon.className = "empty-icon";
      icon.textContent = "✦";

      const heading = document.createElement("h3");
      heading.textContent = profiles.length ? "No matching profiles." : "Research is underway.";

      const paragraph = document.createElement("p");
      paragraph.textContent = profiles.length
        ? "Try another search or clear the filters."
        : "Profiles will appear after their identity, photographs and public-source facts have been reviewed.";

      const link = document.createElement("a");
      link.className = "text-link";
      link.href = "./methodology.html";
      link.textContent = "How our research works →";

      empty.append(icon, heading, paragraph, link);
      grid.append(empty);
    } else {
      visible.forEach(profile => grid.append(makeCard(profile)));
    }
  }

  [search, country, industry, gender, sort].forEach(control => {
    if (control) control.addEventListener("input", render);
  });

  if (clear) clear.addEventListener("click", () => {
    if (search) search.value = "";
    if (country) country.value = "";
    if (industry) industry.value = "";
    if (gender) gender.value = "";
    if (sort) sort.value = "rank";
    render();
  });

  fetch("./data/billionaires.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("Directory data unavailable");
      return response.json();
    })
    .then(data => {
      profiles = Array.isArray(data) ? capProfiles(data) : [];

      fill(country, unique("country"), "All countries");
      fill(industry, unique("industry"), "All industries");

      const genderOptions = unique("gender");
      genderOptions.push("Not publicly disclosed");
      fill(gender, [...new Set(genderOptions)], "All genders");

      render();
    })
    .catch(() => {
      count.textContent = "Directory unavailable";
      grid.textContent = "The directory could not be loaded. Please refresh and try again.";
    });
})();
