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

  if (menu && nav && !menu.hasAttribute("data-site-shell-managed")) {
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
  grid.setAttribute("aria-busy", "true");

  const hindi = (document.documentElement.lang || "").toLowerCase().startsWith("hi");
  const rankScopeLabels = {
    world: hindi ? "विश्व व्यक्तिगत रैंक" : "World Personal Rank",
    india: hindi ? "भारत व्यक्तिगत रैंक" : "India Personal Rank",
    "madhya-pradesh": hindi ? "मध्य प्रदेश व्यक्तिगत रैंक" : "Madhya Pradesh Personal Rank",
    bhopal: hindi ? "भोपाल व्यक्तिगत रैंक" : "Bhopal Personal Rank"
  };
  const rankShortLabels = {
    world: hindi ? "विश्व" : "World",
    india: hindi ? "भारत" : "India",
    "madhya-pradesh": "MP",
    bhopal: hindi ? "भोपाल" : "Bhopal"
  };
  const rankScopeNames = {
    world: hindi ? "विश्व रैंक" : "World rank",
    india: hindi ? "भारत रैंक" : "India rank",
    "madhya-pradesh": hindi ? "मध्य प्रदेश रैंक" : "Madhya Pradesh rank",
    bhopal: hindi ? "भोपाल रैंक" : "Bhopal rank"
  };
  const rankValueForScope = {
    world: profile => profile.rank_global_personal_2026,
    india: profile => profile.rank_india_personal_2026,
    "madhya-pradesh": profile => profile.rank_madhya_pradesh_personal_2026,
    bhopal: profile => profile.rank_bhopal_personal_2026
  };
  const getRankValue = (profile, scope) => {
    const value = Number(rankValueForScope[scope]?.(profile));
    return Number.isInteger(value) && value > 0 ? value : null;
  };

  const hasDatedIndividualWealth = profile => {
    if (!profile || profile.compare_eligible === false) return false;
    const scope = String(profile.wealth_scope || "").toLowerCase();
    if (/family|group|joint|combined/.test(scope)) return false;
    if (!String(profile.estimated_net_worth || "").trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(String(profile.as_of_date || ""))) return false;
    return Array.isArray(profile.sources) && profile.sources.some(source => {
      try { return new URL(source?.url || "").protocol === "https:"; }
      catch { return false; }
    });
  };
  const getHomepageRankRecord = (profile, scope) => {
    const personalValue = getRankValue(profile, scope);
    if (personalValue !== null && hasDatedIndividualWealth(profile)) {
      return { value: personalValue, sourceRanking: null };
    }
    // Keep a publisher's rank scoped to its own geography and label it as a source rank.
    // This does not convert family-shared or publisher rankings into personal wealth ranks.
    const sourceRanking = profile.source_rankings && profile.source_rankings[scope];
    const sourceValue = Number(sourceRanking && sourceRanking.rank);
    return Number.isInteger(sourceValue) && sourceValue > 0
      ? { value: sourceValue, sourceRanking }
      : { value: null, sourceRanking: null };
  };
  const rankScopeButtons = [...document.querySelectorAll("[data-home-rank-scope]")];
  let selectedRankScope = document.getElementById("home-rank-scope-filter") ? "bhopal" : "world";
  const setRankScopeButtonState = () => {
    rankScopeButtons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.homeRankScope === selectedRankScope));
    });
  };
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

  function makeGeographicRankStack(profile) {
    const scope = selectedRankScope;
    const rankRecord = getHomepageRankRecord(profile, scope);
    const value = rankRecord.value;
    const sourceRanking = rankRecord.sourceRanking;
    const labelText = rankShortLabels[scope] + (sourceRanking && /family/i.test(sourceRanking.wealth_scope || "") ? "*" : "");
    const fullLabel = rankScopeLabels[scope];
    const cell = document.createElement("td");
    cell.className = "market-rank-stack-cell";
    cell.setAttribute("aria-label", sourceRanking
      ? (hindi ? "स्रोत रैंक" : "Source rank") + " · " + sourceRanking.publisher + " · " + sourceRanking.list_name
      : fullLabel);
    const stack = document.createElement("div");
    stack.className = "market-rank-stack";
    const entry = document.createElement("span");
    entry.className = "market-rank-entry";
    entry.dataset.rankKey = scope;
    entry.dataset.rankValue = value === null ? "" : String(value);
    entry.title = value === null
      ? fullLabel + (hindi ? ": रैंक उपलब्ध नहीं" : ": not available")
      : sourceRanking
        ? fullLabel + " · #" + value + " · " + sourceRanking.publisher + " · " + sourceRanking.list_name + " · " + sourceRanking.valuation_date + " · " + (sourceRanking.wealth_scope || "")
        : fullLabel + " · #" + value;
    const label = document.createElement("span");
    label.className = "market-rank-label";
    label.textContent = labelText;
    const number = document.createElement("strong");
    number.className = "market-rank-value";
    number.textContent = value === null ? "—" : "#" + value;
    entry.setAttribute("aria-label", value === null
      ? fullLabel + (hindi ? ": उपलब्ध नहीं" : ": not available")
      : sourceRanking
        ? (hindi ? "स्रोत रैंक " : "Source rank ") + "#" + value + " · " + sourceRanking.publisher + " · " + sourceRanking.list_name
        : fullLabel + " #" + value);
    entry.append(label,number);
    stack.append(entry);
    cell.append(stack);
    return cell;
  }

  function makeRow(profile) {
    const row = document.createElement("tr");
    row.className = "market-row";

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
    name.textContent = hindi ? (profile.name_hi || profile.name) : profile.name;
    const meta = document.createElement("small");
    const parts = [hindi && profile.country === "India" ? "भारत" : profile.country,hindi ? (profile.industry_hi || profile.industry) : profile.industry];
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

    row.append(makeGeographicRankStack(profile),personCell,worthCell,ageCell);
    return row;
  }

  function fill(select, values, label) {
    if (!select) return;
    const previousValue = select.value;
    select.replaceChildren(new Option(label, ""));
    values.forEach(value => select.add(new Option(value, value)));
    select.value = values.includes(previousValue) ? previousValue : "";
  }

  function renderTable(visible) {
    grid.replaceChildren();
    grid.setAttribute("aria-busy", "false");
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state market-empty";
      const heading = document.createElement("h3");
      heading.textContent = profiles.length
        ? (hindi ? "कोई मेल खाती प्रोफ़ाइल नहीं मिली।" : "No matching profiles.")
        : (hindi ? "रिसर्च जारी है।" : "Research is underway.");
      const paragraph = document.createElement("p");
      paragraph.textContent = profiles.length
        ? (hindi ? "दूसरी खोज करें या फ़िल्टर रीसेट करें।" : "Try another search or clear the filters.")
        : (hindi ? "प्रोफ़ाइल पहचान और सार्वजनिक स्रोतों की समीक्षा के बाद दिखाई देंगी।" : "Profiles appear after identity and public-source facts are reviewed.");
      empty.append(heading,paragraph);
      grid.append(empty);
      return;
    }

    const scroll = document.createElement("div");
    scroll.className = "market-table-scroll";
    const table = document.createElement("table");
    table.className = "market-table market-table-home";
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const selectedRankColumnLabel = rankScopeNames[selectedRankScope] || rankScopeNames.bhopal;
    const columnLabels = hindi
      ? [selectedRankColumnLabel,"व्यक्ति","कुल संपत्ति","आयु"]
      : [selectedRankColumnLabel.replace(/^./, letter => letter.toUpperCase()),"Person","Net worth","Age"];
    columnLabels.forEach(label => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      headerRow.append(th);
    });
    head.append(headerRow);
    const body = document.createElement("tbody");
    visible.forEach(profile=>body.append(makeRow(profile)));
    table.append(head,body);
    scroll.append(table);
    const note = document.createElement("p");
    note.className = "market-table-note";
    const selectedAdani = visible.find(profile => profile.slug === "gautam-adani");
    const adaniSourceRank = selectedAdani && selectedAdani.source_rankings && selectedAdani.source_rankings[selectedRankScope];
    let sourceRankNote = "";
    if (selectedAdani && adaniSourceRank && selectedRankScope === "india") {
      sourceRankNote = hindi
        ? "गौतम अडानी का भारत #1, Forbes India 2026 की गौतम अडानी एवं परिवार की संयुक्त संपत्ति वाली सूची है; मूल्यांकन 11 सितम्बर 2026, इसे व्यक्तिगत संपत्ति रैंक न समझें।"
        : "Gautam Adani's India #1 is Forbes India's 2026 list rank for Gautam Adani & family; valuation 11 September 2026, not an individual personal-wealth rank.";
    } else if (selectedAdani && adaniSourceRank && selectedRankScope === "world") {
      sourceRankNote = hindi
        ? "गौतम अडानी का World #27, Forbes Real-Time snapshot 31 दिसम्बर 2026 का है; अनुमानित संपत्ति USD 72.8B."
        : "Gautam Adani's World #27 is the Forbes Real-Time snapshot for 31 December 2026; estimated wealth USD 72.8B.";
    }
    note.textContent = [
      hindi ? "केवल चुने हुए क्षेत्र की स्रोत-सहित रैंक दिखाई जाती है।" : "Only source-backed ranks for the selected scope are shown.",
      sourceRankNote
    ].filter(Boolean).join(" ");
    grid.append(scroll,note);
  }

  function render() {
    const term = normalize(search && search.value);
    const selectedCountry = country?.value || "";
    const selectedIndustry = industry?.value || "";
    const selectedGender = gender?.value || "";
    const selectedAge = ageFilter?.value || "";
    const homepageProfiles = profiles.filter(profile =>
      getHomepageRankRecord(profile, selectedRankScope).value !== null
    );

    let visible = homepageProfiles.filter(profile => {
      const searchable = [
        profile.name,profile.name_hi,profile.country,profile.industry,profile.industry_hi,profile.source_of_wealth,
        profile.organization,profile.position,profile.position_hi,...(profile.companies || [])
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
      visible.sort((a,b)=>String(hindi ? (a.name_hi || a.name) : a.name).localeCompare(String(hindi ? (b.name_hi || b.name) : b.name)));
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
      visible.sort((a,b)=>
        getHomepageRankRecord(a, selectedRankScope).value - getHomepageRankRecord(b, selectedRankScope).value
      );
    }

    // Every geographic scope shows at most 50 entries; smaller regional lists stay at their verified size.
    visible = visible.slice(0, 50);

    const rankViewLabel = rankScopeNames[selectedRankScope] || rankScopeNames.bhopal;
    count.textContent = hindi
      ? visible.length + " प्रोफ़ाइल · " + rankViewLabel
      : visible.length + " profiles · " + rankViewLabel;
    const hasFilters = Boolean(term || selectedCountry || selectedIndustry || selectedGender || selectedAge ||
      selectedRankScope !== "bhopal" || (sort && sort.value !== "rank"));
    if (clear) clear.classList.toggle("visible",hasFilters);
    renderTable(visible);
  }

  [search,country,industry,gender,ageFilter,sort].forEach(control=>{
    if (control) control.addEventListener("input",render);
  });
  if (rankScopeButtons.length) rankScopeButtons.forEach(button => button.addEventListener("click",()=>{
    selectedRankScope = button.dataset.homeRankScope || "bhopal";
    setRankScopeButtonState();
    if (sort) sort.value = "rank";
    render();
  }));

  if (clear) clear.addEventListener("click",()=>{
    if (search) search.value = "";
    if (country) country.value = "";
    if (industry) industry.value = "";
    if (gender) gender.value = "";
    if (ageFilter) ageFilter.value = "";
    if (sort) sort.value = "rank";
    selectedRankScope = "bhopal";
    setRankScopeButtonState();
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
      fetch("/data/billionaires.json", { cache: "no-store" }).then(async response => {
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
        const { mergeProfileRankingFieldsFromLocal } = await import("/assets/profile-ranking-data.js?v=60b13e585b0c923a");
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
      fill(country,unique("country"),hindi ? "सभी देश" : "All countries");
      fill(industry,unique("industry"),hindi ? "सभी उद्योग" : "All industries");
      const genderOptions = unique("gender");
      genderOptions.push("Not publicly disclosed");
      fill(gender,[...new Set(genderOptions)],hindi ? "सभी जेंडर" : "All genders");
      render();
    })
    .catch(()=>{
      count.textContent = hindi ? "निर्देशिका उपलब्ध नहीं है" : "Directory unavailable";
      grid.replaceChildren();
      grid.setAttribute("aria-busy", "false");
      const error = document.createElement("div");
      error.className = "empty-state market-empty";
      error.textContent = hindi
        ? "निर्देशिका लोड नहीं हो सकी। कृपया पेज रीफ़्रेश करके दोबारा प्रयास करें।"
        : "The directory could not be loaded. Please refresh and try again.";
      grid.append(error);
    });
})();