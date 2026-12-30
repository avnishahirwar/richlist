(() => {
  const grid = document.getElementById("profile-grid");
  const search = document.getElementById("search-input");
  const country = document.getElementById("country-filter");
  const industry = document.getElementById("industry-filter");
  const gender = document.getElementById("gender-filter");
  const ageFilter = document.getElementById("age-filter");
  const sort = document.getElementById("sort-filter");
  const count = document.getElementById("result-count");
  const clear = document.getElementById("clear-filters");
  const menu = document.querySelector(".menu-toggle");
  const nav = document.getElementById("primary-nav");
  const year = document.getElementById("year");

  if (year) year.textContent = new Date().getFullYear();

  if (menu && nav) {
    const setMenuOpen = open => {
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.textContent = open ? "×" : "☰";
      nav.classList.toggle("open", open);
    };
    menu.addEventListener("click", () => {
      setMenuOpen(menu.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setMenuOpen(false);
    });
    document.addEventListener("click", event => {
      if (menu.getAttribute("aria-expanded") === "true" &&
          !menu.contains(event.target) && !nav.contains(event.target)) setMenuOpen(false);
    });
    window.addEventListener("scroll", () => setMenuOpen(false), { passive: true });
  }

  if (!grid) return;
  grid.classList.remove("profile-grid");
  grid.classList.add("market-table-container");

  const hindi = (document.documentElement.lang || "").toLowerCase().startsWith("hi");
  const rankViewOptions = [
    { value: "world", english: "World Personal Wealth", hindi: "विश्व व्यक्तिगत संपत्ति" },
    { value: "india", english: "India Personal Wealth", hindi: "भारत व्यक्तिगत संपत्ति" },
    { value: "madhya-pradesh", english: "Madhya Pradesh Personal Wealth", hindi: "मध्य प्रदेश व्यक्तिगत संपत्ति" },
    { value: "bhopal", english: "Bhopal Personal Wealth", hindi: "भोपाल व्यक्तिगत संपत्ति" }
  ];
  const rankScopeLabels = {
    world: hindi ? "विश्व व्यक्तिगत रैंक" : "World Personal Rank",
    india: hindi ? "भारत व्यक्तिगत रैंक" : "India Personal Rank",
    "madhya-pradesh": hindi ? "मध्य प्रदेश व्यक्तिगत रैंक" : "Madhya Pradesh Personal Rank",
    bhopal: hindi ? "भोपाल व्यक्तिगत रैंक" : "Bhopal Personal Rank"
  };
  const rankValueForScope = {
    world: profile => profile.rank_global_personal_2026,
    india: profile => profile.rank_india_personal_2026,
    "madhya-pradesh": profile => profile.rank_madhya_pradesh_personal_2026,
    bhopal: profile => profile.rank_bhopal_personal_2026
  };
  const rankScopes = Object.keys(rankScopeLabels);
  const getRankValue = (profile, scope) => {
    const value = Number(rankValueForScope[scope]?.(profile));
    return Number.isInteger(value) && value > 0 ? value : null;
  };
  const filters = document.querySelector(".filters");
  let rankViewFilter = null;
  if (filters) {
    const label = document.createElement("label");
    label.className = "rank-view-control";
    rankViewFilter = document.createElement("select");
    rankViewFilter.id = "rank-view-filter";
    rankViewFilter.setAttribute("aria-label", hindi ? "रैंकिंग का प्रकार चुनें" : "Choose ranking view");
    rankViewOptions.forEach(optionData => {
      const option = document.createElement("option");
      option.value = optionData.value;
      option.textContent = hindi ? optionData.hindi : optionData.english;
      rankViewFilter.append(option);
    });
    rankViewFilter.value = "world";
    const labelText = document.createElement("span");
    labelText.textContent = hindi ? "रैंकिंग देखें" : "Rank View";
    label.append(labelText, rankViewFilter);
    filters.prepend(label);
  }

  let profiles = [];
  const normalize = value => String(value || "").trim().toLowerCase();
  const unique = key => [...new Set(profiles.map(item => item[key]).filter(Boolean))].sort();
  const moneySymbol = currency => ({USD:"$",INR:"₹",EUR:"€",GBP:"£",JPY:"¥",CHF:"CHF "})[currency] || ((currency || "USD") + " ");

  function formatNetWorth(profile) {
    const raw = String(profile.estimated_net_worth || "").trim();
    const match = raw.match(/([\d,.]+)\s*(trillion|billion|million)\b/i);
    if (!match) return raw ? moneySymbol(profile.currency) + raw : "Not published";
    const amount = Number(match[1].replace(/,/g, ""));
    const unit = match[2].toLowerCase();
    const suffix = unit === "trillion" ? "T" : unit === "billion" ? "B" : "M";
    return moneySymbol(profile.currency) + amount.toLocaleString("en-US", {maximumFractionDigits:2}) + suffix;
  }

  function dateLabel(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  }

  function makeGeographicRankCell(value, label, active = false) {
    const cell = document.createElement("td");
    cell.className = "market-geographic-rank-cell" + (active ? " is-active" : "");
    const numeric = Number(value);
    const ranked = Number.isInteger(numeric) && numeric > 0;
    const number = document.createElement("strong");
    number.textContent = ranked ? "#" + numeric : "—";
    number.setAttribute("aria-label", ranked ? label + " #" + numeric : label + ": Not ranked");
    cell.append(number);
    return cell;
  }

  function makeRow(profile, orderedRankScopes) {
    const row = document.createElement("tr");
    row.className = "market-row";

    const rankCells = orderedRankScopes.map((scope, index) =>
      makeGeographicRankCell(getRankValue(profile, scope), rankScopeLabels[scope], index === 0)
    );

    const personCell = document.createElement("td");
    personCell.className = "market-person-cell";
    const link = document.createElement("a");
    link.className = "market-person-link";
    link.href = "./" + encodeURIComponent(profile.slug);
    const photo = document.createElement("span");
    photo.className = "market-avatar";
    const portraitInitials=String(profile.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
    photo.setAttribute("role","img");
    photo.setAttribute("aria-label",profile.name+" — portrait not yet available from a verified reusable source");
    if (profile.image && /^https:\/\//i.test(profile.image.url || "")) {
      const image = document.createElement("img");
      image.src = profile.image.thumbnail_url || profile.image.url;
      image.alt = profile.image.alt || profile.name + " portrait";
      image.loading = "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.onerror = () => { image.remove(); photo.textContent = portraitInitials; };
      image.title=[profile.image.credit,profile.image.license,profile.image.transformation_note].filter(Boolean).join(" · ");
      photo.append(image);
    } else {
      photo.textContent = portraitInitials;
    }
    const details = document.createElement("span");
    details.className = "market-person-details";
    const name = document.createElement("strong");
    name.textContent = profile.name;
    const meta = document.createElement("small");
    const parts = [profile.country,profile.industry];
    meta.textContent = parts.filter(Boolean).join(" · ");
    details.append(name,meta);
    link.append(photo,details);
    personCell.append(link);
    const socialLinks = window.RICHLIST_SOCIAL_LINKS?.create(profile, document.documentElement.lang);
    if (socialLinks) personCell.append(socialLinks);

    const ageCell = document.createElement("td");
    ageCell.className = "market-age-cell";
    const ageValue = window.RICHLIST_AGE ? window.RICHLIST_AGE.getAge(profile) : null;
    const ageNumber = document.createElement("strong");
    ageNumber.textContent = ageValue === null ? "Not disclosed" : String(ageValue);
    const ageNote = document.createElement("small");
    ageNote.textContent = profile.date_of_birth
      ? "years · verified DOB"
      : profile.reported_age
        ? "reported " + dateLabel(profile.reported_age_as_of)
        : profile.date_of_birth_status === "conflicting"
          ? "public dates conflict"
          : "DOB not verified";
    ageCell.append(ageNumber,ageNote);

    const worthCell = document.createElement("td");
    worthCell.className = "market-worth-cell";
    const worth = document.createElement("strong");
    worth.className = "market-net-worth";
    worth.textContent = formatNetWorth(profile);
    const worthDate = document.createElement("small");
    worthDate.textContent = profile.as_of_date ? "As of " + dateLabel(profile.as_of_date) + (profile.as_of_time ? " · " + profile.as_of_time : "") : "Valuation date unavailable";
    worthCell.append(worth,worthDate);

    const [primaryRankCell, ...secondaryRankCells] = rankCells;
    row.append(primaryRankCell,personCell,worthCell,ageCell,...secondaryRankCells);
    return row;
  }

  function fill(select, values, label) {
    if (!select) return;
    const previousValue = select.value;
    select.replaceChildren(new Option(label, ""));
    values.forEach(value => select.add(new Option(value, value)));
    select.value = values.includes(previousValue) ? previousValue : "";
  }

  function renderTable(visible, selectedRankScope) {
    grid.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state market-empty";
      const heading = document.createElement("h3");
      heading.textContent = profiles.length ? "No matching profiles." : "Research is underway.";
      const paragraph = document.createElement("p");
      paragraph.textContent = profiles.length
        ? "Try another search or clear the filters."
        : "Profiles appear after identity, photographs and public-source facts are reviewed.";
      empty.append(heading,paragraph);
      grid.append(empty);
      return;
    }

    const scroll = document.createElement("div");
    scroll.className = "market-table-scroll";
    const table = document.createElement("table");
    table.className = "market-table";
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const orderedRankScopes = [selectedRankScope, ...rankScopes.filter(scope => scope !== selectedRankScope)];
    const columnLabels = [
      rankScopeLabels[orderedRankScopes[0]],
      ...(hindi ? ["व्यक्ति", "कुल संपत्ति", "आयु"] : ["Person", "Net worth", "Age"]),
      ...orderedRankScopes.slice(1).map(scope => rankScopeLabels[scope])
    ];
    columnLabels.forEach(label => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      headerRow.append(th);
    });
    head.append(headerRow);
    const body = document.createElement("tbody");
    visible.forEach(profile=>body.append(makeRow(profile, orderedRankScopes)));
    table.append(head,body);
    scroll.append(table);
    const note = document.createElement("p");
    note.className = "market-table-note";
    note.textContent = hindi
      ? "— का अर्थ है कि व्यक्ति उस क्षेत्र की सूची में रैंक नहीं है। शेष कॉलम देखने के लिए तालिका को क्षैतिज रूप से स्क्रॉल करें।"
      : "A dash means the person is not ranked in that region. Scroll horizontally to see the remaining columns.";
    grid.append(scroll,note);
  }

  function render() {
    const term = normalize(search && search.value);
    const selectedCountry = country?.value || "";
    const selectedIndustry = industry?.value || "";
    const selectedGender = gender?.value || "";
    const selectedAge = ageFilter?.value || "";
    const selectedRankScope = rankViewFilter?.value || "world";
    const rankedProfiles = profiles.filter(profile => getRankValue(profile, selectedRankScope) !== null);

    let visible = rankedProfiles.filter(profile => {
      const searchable = [
        profile.name,profile.country,profile.industry,profile.source_of_wealth,
        profile.organization,profile.position,...(profile.companies || [])
      ].map(normalize).join(" ");
      const profileGender = profile.gender || "Not publicly disclosed";
      const age = window.RICHLIST_AGE ? window.RICHLIST_AGE.getAge(profile) : null;
      const ageGroup = window.RICHLIST_AGE ? window.RICHLIST_AGE.ageBand(age) : "undisclosed";
      return (!term || searchable.includes(term)) &&
        (!selectedCountry || profile.country === selectedCountry) &&
        (!selectedIndustry || profile.industry === selectedIndustry) &&
        (!selectedGender || profileGender === selectedGender) &&
        (!selectedAge || ageGroup === selectedAge);
    });

    if (sort?.value === "name") {
      visible.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    } else if (sort?.value === "updated") {
      visible.sort((a,b)=>String(b.reviewed_at || "").localeCompare(String(a.reviewed_at || "")));
    } else if (sort?.value === "age-asc" || sort?.value === "age-desc") {
      const direction = sort.value === "age-asc" ? 1 : -1;
      visible.sort((a,b)=>{
        const ageA = window.RICHLIST_AGE ? window.RICHLIST_AGE.getAge(a) : null;
        const ageB = window.RICHLIST_AGE ? window.RICHLIST_AGE.getAge(b) : null;
        if (ageA === null) return ageB === null ? 0 : 1;
        if (ageB === null) return -1;
        return direction * (ageA - ageB);
      });
    } else {
      visible.sort((a,b)=>getRankValue(a, selectedRankScope) - getRankValue(b, selectedRankScope));
    }

    const selectedRankName = rankViewOptions.find(option => option.value === selectedRankScope);
    const rankViewLabel = selectedRankName ? (hindi ? selectedRankName.hindi : selectedRankName.english) : selectedRankScope;
    count.textContent = hindi
      ? visible.length + " दिख रहे हैं · " + rankedProfiles.length + " व्यक्ति " + rankViewLabel + " सूची में"
      : visible.length + " shown · " + rankedProfiles.length + " people in " + rankViewLabel + " ranking";
    const hasFilters = Boolean(term || selectedCountry || selectedIndustry || selectedGender || selectedAge ||
      selectedRankScope !== "world" || (sort && sort.value !== "rank"));
    clear.classList.toggle("visible",hasFilters);
    renderTable(visible, selectedRankScope);
  }

  [search,country,industry,gender,ageFilter,sort].forEach(control=>{
    if (control) control.addEventListener("input",render);
  });
  if (rankViewFilter) rankViewFilter.addEventListener("change",()=>{
    if (sort) sort.value = "rank";
    render();
  });

  if (clear) clear.addEventListener("click",()=>{
    if (search) search.value = "";
    if (country) country.value = "";
    if (industry) industry.value = "";
    if (gender) gender.value = "";
    if (ageFilter) ageFilter.value = "";
    if (sort) sort.value = "rank";
    if (rankViewFilter) rankViewFilter.value = "world";
    render();
  });

  function mergeProfileAssetsAndSocialFromLocal(apiRecords, localRecords) {
    if (!Array.isArray(apiRecords) || !Array.isArray(localRecords)) return apiRecords;
    const localBySlug = new Map(localRecords
      .filter(record => record && record.status === "published" && record.slug)
      .map(record => [record.slug, record]));
    return apiRecords.map(apiRecord => {
      const local = apiRecord && localBySlug.get(apiRecord.slug);
      if (!local) return apiRecord;
      const next = { ...apiRecord };
      if (local.image?.url && local.image.license && local.image.license_url && local.image.source_url) {
        next.image = local.image;
      }
      const localSocial = Array.isArray(local.social_profiles) ? local.social_profiles : [];
      if (localSocial.length) {
        const platforms = new Set(localSocial.map(item => item && item.platform).filter(Boolean));
        const existing = Array.isArray(apiRecord.public_reference_sources) ? apiRecord.public_reference_sources : [];
        const reviewed = Array.isArray(local.public_reference_sources) ? local.public_reference_sources : [];
        next.social_profiles = localSocial;
        next.public_reference_sources = [
          ...existing.filter(reference => !platforms.has(reference && reference.platform)),
          ...reviewed.filter(reference => platforms.has(reference && reference.platform))
        ];
      }
      return next;
    });
  }

  async function loadPublishedProfiles() {
    const [apiResult, localResult] = await Promise.allSettled([
      fetch("/api/intelligence/people?limit=500", { cache: "no-store" }).then(async response => {
        if (!response.ok) throw new Error("First-party profile API unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.data)) throw new Error("Invalid first-party profile response");
        return payload.data;
      }),
      fetch("./data/billionaires.json", { cache: "no-store" }).then(async response => {
        if (!response.ok) throw new Error("Static profile dataset unavailable");
        const records = await response.json();
        if (!Array.isArray(records)) throw new Error("Invalid static profile dataset");
        return records;
      })
    ]);

    const localRecords = localResult.status === "fulfilled" ? localResult.value : null;
    if (apiResult.status === "fulfilled") {
      if (!localRecords) return apiResult.value;
      try {
        const { mergeProfileRankingFieldsFromLocal } = await import("/assets/profile-ranking-data.js?v=3618399fc2d177ed");
        const ranked = mergeProfileRankingFieldsFromLocal(apiResult.value, localRecords);
        return mergeProfileAssetsAndSocialFromLocal(ranked, localRecords);
      } catch {
        // Keep the directory resilient: preserve API records and append only new, reviewed profiles.
        const merged = [...apiResult.value];
        const knownSlugs = new Set(merged.map(profile => profile && profile.slug).filter(Boolean));
        for (const profile of localRecords) {
          if (profile && profile.status === "published" && profile.slug && !knownSlugs.has(profile.slug)) {
            merged.push(profile);
            knownSlugs.add(profile.slug);
          }
        }
        return mergeProfileAssetsAndSocialFromLocal(merged, localRecords);
      }
    }
    if (localRecords) return localRecords;
    throw new Error("Directory data unavailable");
  }

  loadPublishedProfiles()
    .then(data=>{
      profiles = Array.isArray(data) ? data.filter(profile=>
        profile && profile.status === "published" && profile.name
      ) : [];
      fill(country,unique("country"),"All countries");
      fill(industry,unique("industry"),"All industries");
      const genderOptions = unique("gender");
      genderOptions.push("Not publicly disclosed");
      fill(gender,[...new Set(genderOptions)],"All genders");
      render();
    })
    .catch(()=>{
      count.textContent = "Directory unavailable";
      grid.textContent = "The directory could not be loaded. Please refresh and try again.";
    });
})();