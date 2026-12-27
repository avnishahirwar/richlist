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

  function wealthPoints(profile) {
    const currency = profile.currency || "USD";
    return (Array.isArray(profile.wealth_history) ? profile.wealth_history : [])
      .filter(point => point && /^\d{4}-\d{2}-\d{2}$/.test(point.date || "") &&
        Number.isFinite(Number(point.value)) && Number(point.value) > 0 &&
        point.currency === currency && /^https:\/\//i.test(point.source_url || ""))
      .slice()
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  }

  function currencySymbol(currency) {
    return ({USD:"$",INR:"₹",EUR:"€",GBP:"£",JPY:"¥",CNY:"¥",CHF:"CHF ",CAD:"CA$",AUD:"A$"})[currency] || (currency + " ");
  }

  function moneyInBillions(value, currency, signed) {
    if (!Number.isFinite(value)) return "—";
    const sign = signed ? (value > 0 ? "+" : value < 0 ? "−" : "") : "";
    const digits = Math.abs(value) >= 100 ? 1 : 2;
    return sign + currencySymbol(currency) + Math.abs(value).toFixed(digits) + "B";
  }

  function percentage(value) {
    if (!Number.isFinite(value)) return "";
    return (value > 0 ? "+" : value < 0 ? "−" : "") + Math.abs(value).toFixed(2) + "%";
  }

  function marketChange(points, period) {
    if (points.length < 2) return null;
    const current = points[points.length - 1];
    if (period === "last") {
      const previous = points[points.length - 2];
      const amount = Number(current.value) - Number(previous.value);
      return {amount, percent: previous.value ? amount / previous.value * 100 : null, from:previous.date, to:current.date};
    }
    const target = Date.parse(current.date) - 365 * 24 * 60 * 60 * 1000;
    const baseline = points.slice(0, -1)
      .map(point => ({point, distance:Math.abs(Date.parse(point.date) - target)}))
      .filter(item => item.distance <= 45 * 24 * 60 * 60 * 1000)
      .sort((a,b) => a.distance - b.distance)[0]?.point;
    if (!baseline) return null;
    const amount = Number(current.value) - Number(baseline.value);
    return {amount, percent: baseline.value ? amount / baseline.value * 100 : null, from:baseline.date, to:current.date};
  }

  function makeMarketMetric(label, value, note, change) {
    const box = document.createElement("div");
    box.className = "market-metric";
    const title = document.createElement("span");
    title.className = "market-metric-label";
    title.textContent = label;
    const main = document.createElement("strong");
    main.className = "market-metric-value" + (change === null ? " market-neutral" : change > 0 ? " market-positive" : change < 0 ? " market-negative" : " market-neutral");
    main.textContent = value;
    const detail = document.createElement("small");
    detail.className = "market-metric-note";
    detail.textContent = note;
    box.append(title, main, detail);
    return box;
  }

  function makeDirectorySparkline(points, profile) {
    const wrap = document.createElement("div");
    wrap.className = "market-spark";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 108 34");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", points.length > 1 ? "Historical net-worth trend" : "One dated net-worth observation; no trend established");
    const ns = "http://www.w3.org/2000/svg";
    if (points.length > 1) {
      const values = points.map(point => Number(point.value));
      const min = Math.min(...values);
      const max = Math.max(...values);
      const span = max - min || 1;
      const coords = values.map((value,index) => ({
        x: 5 + index * 98 / (values.length - 1),
        y: 27 - ((value - min) / span) * 20
      }));
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", coords.map((point,index) => (index ? "L" : "M") + point.x.toFixed(1) + " " + point.y.toFixed(1)).join(" "));
      path.setAttribute("class", values[values.length - 1] >= values[0] ? "market-spark-line market-positive-line" : "market-spark-line market-negative-line");
      svg.append(path);
      const last = coords[coords.length - 1];
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", last.x);
      dot.setAttribute("cy", last.y);
      dot.setAttribute("r", "3");
      dot.setAttribute("class", "market-spark-dot");
      svg.append(dot);
    } else if (points.length === 1) {
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", "94");
      dot.setAttribute("cy", "17");
      dot.setAttribute("r", "3.5");
      dot.setAttribute("class", "market-spark-dot market-spark-dot-single");
      svg.append(dot);
    }
    const label = document.createElement("small");
    label.textContent = points.length > 1 ? points.length + " observations" : points.length === 1 ? "1 snapshot" : "No history";
    wrap.append(svg, label);
    return wrap;
  }

  function makeCard(profile) {
    const article = document.createElement("article");
    article.className = "profile-card directory-card market-row";

    const rankCell = document.createElement("div");
    rankCell.className = "market-rank";
    const rankNumber = document.createElement("strong");
    const rankValue = profile.rank_scope === "India" ? profile.rank_india_2026 : profile.rank_global_2026;
    rankNumber.textContent = rankValue ? String(rankValue) : "—";
    const rankScope = document.createElement("small");
    rankScope.textContent = profile.rank_scope === "India" ? "INDIA" : "WORLD";
    rankCell.append(rankNumber, rankScope);

    const photoWrap = document.createElement("div");
    photoWrap.className = "directory-photo-wrap market-photo";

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

    const identity = document.createElement("div");
    identity.className = "market-identity";
    const title = document.createElement("h3");
    title.textContent = profile.name;
    const meta = document.createElement("div");
    meta.className = "profile-meta";
    meta.textContent = [profile.country, profile.industry, profile.gender].filter(Boolean).join(" · ");
    const organisation = document.createElement("small");
    organisation.className = "market-organisation";
    organisation.textContent = profile.organization || profile.position || "Business details under review";
    identity.append(title, meta, organisation);

    const points = wealthPoints(profile);
    const current = points[points.length - 1];
    const last = marketChange(points, "last");
    const yearly = marketChange(points, "yearly");
    const currency = profile.currency || current?.currency || "USD";
    const currentValue = current
      ? moneyInBillions(Number(current.value), currency, false)
      : (profile.estimated_net_worth || "Not published");
    const netDate = current ? "As of " + current.date + (current.time ? " · " + current.time : "") : "No dated snapshot";

    const netWorthMetric = makeMarketMetric("Net Worth", currentValue, netDate, null);
    const lastChangeMetric = makeMarketMetric(
      "Last Change",
      last ? moneyInBillions(last.amount, currency, true) + (last.percent === null ? "" : " (" + percentage(last.percent) + ")") : "—",
      last ? "Since " + last.from : "Previous comparable snapshot needed",
      last ? last.amount : null
    );
    const yearChangeMetric = makeMarketMetric(
      "Year-over-Year",
      yearly ? moneyInBillions(yearly.amount, currency, true) + (yearly.percent === null ? "" : " (" + percentage(yearly.percent) + ")") : "—",
      yearly ? "Compared with " + yearly.from : "12-month baseline unavailable",
      yearly ? yearly.amount : null
    );

    const spark = makeDirectorySparkline(points, profile);
    article.append(rankCell, photoWrap, identity, netWorthMetric, lastChangeMetric, yearChangeMetric, spark);

    if (profile.slug) {
      article.tabIndex = 0;
      article.setAttribute("role", "link");
      article.setAttribute("aria-label", "Open profile for " + profile.name);
      const openProfile = () => { window.location.href = "./" + encodeURIComponent(profile.slug); };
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
