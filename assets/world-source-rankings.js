(() => {
  const body = document.getElementById("ranking-table-body");
  if (!body) return;

  const pagePath = window.location.pathname.toLowerCase();
  const isWorldPage = pagePath.includes("global-top-100");
  const isIndiaPage = pagePath.includes("india-top-100");
  if (!isWorldPage && !isIndiaPage) return;

  const root = "./";
  const fallbackCountryName = code => {
    try {
      return new Intl.DisplayNames(["en"], { type: "region" }).of(String(code || "").toUpperCase()) || "";
    } catch {
      return "";
    }
  };
  const normalizedName = value => String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*&\s*family\b/g, "")
    .replace(/\bfamily\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  function buildProfileLookup(profiles) {
    const bySlug = new Map();
    const byName = new Map();
    for (const profile of profiles || []) {
      if (!profile || !profile.slug) continue;
      bySlug.set(profile.slug, profile);
      const key = normalizedName(profile.name);
      if (!key) continue;
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(profile);
    }
    return { bySlug, byName };
  }

  function matchProfile(item, lookup) {
    const isFamily = /\s*&\s*family\b/i.test(item.name || "");
    const exact = lookup.bySlug.get(item.uri);
    if (exact && (exact.profile_type === "family_wealth_group") === isFamily) return exact;
    const matches = lookup.byName.get(normalizedName(item.name)) || [];
    return matches.find(profile =>
      (profile.profile_type === "family_wealth_group") === isFamily
    ) || null;
  }

  const displayWorth = amount => {
    const billions = Number(amount) / 1000;
    return Number.isFinite(billions)
      ? "USD " + billions.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " billion"
      : "Not publicly disclosed";
  };
  const displayAge = (item, profile) => {
    const hasSourceAge = item.age !== null && item.age !== undefined && item.age !== "";
    const sourceAge = hasSourceAge ? Number(item.age) : NaN;
    if (Number.isInteger(sourceAge) && sourceAge >= 0 && sourceAge < 125) return sourceAge;
    const hasReportedAge = profile?.reported_age !== null && profile?.reported_age !== undefined && profile?.reported_age !== "";
    const reported = hasReportedAge ? Number(profile.reported_age) : NaN;
    if (Number.isInteger(reported) && reported >= 0 && reported < 125) return reported;
    const calculated = window.RICHLIST_AGE?.getAge?.(profile);
    return Number.isInteger(calculated) ? calculated : null;
  };
  const displayGender = value => value === "m" ? "Male" : value === "f" ? "Female" : "Not publicly disclosed";
  const safeText = value => String(value || "").replace(/\s+/g, " ").trim();

  function setRank(entry, scope, rank, sourceDate) {
    if (!entry) return;
    const value = Number(rank);
    const valid = Number.isInteger(value) && value > 0;
    entry.dataset.rankValue = valid ? String(value) : "";
    const node = entry.querySelector(".rank-value");
    if (node) {
      node.textContent = valid ? "#" + value : "—";
      node.classList.toggle("rank-number", valid && scope === "world");
    }
    const title = valid
      ? (scope === "world"
        ? "World source rank · " + sourceDate
        : "RICHLIST reviewed personal rank · 2026")
      : "No verified rank available";
    entry.title = title;
    entry.setAttribute("aria-label",
      (scope === "world" ? "World source rank" :
        scope === "india" ? (isIndiaPage ? "India source rank" : "India personal rank") :
          scope === "madhya-pradesh" ? "Madhya Pradesh personal rank" : "Bhopal personal rank") +
      ": " + (valid ? "#" + value : "not available"));
  }

  function setCell(cell, scope, rank, sourceDate) {
    if (!cell) return;
    const value = Number(rank);
    const valid = Number.isInteger(value) && value > 0;
    cell.dataset.rankValue = valid ? String(value) : "";
    cell.textContent = valid ? "#" + value : "—";
    cell.classList.toggle("rank-number", valid && scope === (isIndiaPage ? "india" : "world"));
    cell.title = valid
      ? (scope === "world" ? "World source rank · " + sourceDate
        : isIndiaPage && scope === "india" ? "India source rank · " + sourceDate
          : "RICHLIST reviewed personal rank · 2026")
      : "No verified rank available";
    cell.setAttribute("aria-label",
      (scope === "world" ? "World source rank" :
        scope === "india" ? (isIndiaPage ? "India source rank" : "India personal rank") :
          scope === "madhya-pradesh" ? "Madhya Pradesh personal rank" : "Bhopal personal rank") +
      ": " + (valid ? "#" + value : "not available"));
  }

  function worldRow(template, item, profile, sourceDate) {
    const row = template.cloneNode(true);
    row.hidden = false;
    row.removeAttribute("id");
    row.dataset.sourceRank = String(item.rank);
    row.dataset.sourceDate = sourceDate;
    row.dataset.dailyChange = "";
    row.dataset.dailyPercent = "";
    row.dataset.liveProfileSlug = profile?.slug || "";
    row.querySelectorAll("img").forEach(image => image.remove());

    const cells = [...row.cells];
    const stack = cells[0]?.querySelectorAll(".rank-entry[data-rank-key]") || [];
    if (cells[0]) cells[0].setAttribute("aria-label", "World source rank and separate India, Madhya Pradesh and Bhopal personal ranks");
    const ranks = {
      world: item.rank,
      india: isIndiaPage ? item.india_rank : profile?.rank_india_personal_2026,
      "madhya-pradesh": profile?.rank_madhya_pradesh_personal_2026,
      bhopal: profile?.rank_bhopal_personal_2026
    };
    stack.forEach(entry => setRank(entry, entry.dataset.rankKey, ranks[entry.dataset.rankKey], sourceDate));
    cells.forEach(cell => {
      const scope = cell.dataset.rankKey;
      if (scope) setCell(cell, scope, ranks[scope], sourceDate);
    });

    const personIndex = stack.length ? 5 : 4;
    const personCell = cells[personIndex];
    let link = personCell?.querySelector(".person-link");
    if (personCell && !link) {
      link = document.createElement("a");
      link.className = "person-link";
      personCell.prepend(link);
    }
    if (link) {
      link.textContent = safeText(item.name);
      link.href = profile
        ? root + encodeURIComponent(profile.slug)
        : "https://www.forbes.com/profile/" + encodeURIComponent(item.uri) + "/";
      link.title = profile ? "Open RICHLIST profile" : "Open Forbes source profile";
      if (!profile) {
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
      }
      link.classList.remove("person-link-with-portrait");
    }
    const subtitle = personCell?.querySelector(".person-sub");
    if (subtitle) {
      subtitle.textContent = /\s*&\s*family\b/i.test(item.name)
        ? "Combined family wealth · source-listed"
        : (Array.isArray(item.source) && item.source.length
          ? item.source.join(", ")
          : "Forbes Real-Time source entry");
    }

    if (cells[personIndex + 1]) cells[personIndex + 1].textContent = displayWorth(item.networth);
    const gender = displayGender(item.gender);
    if (cells[personIndex + 2]) {
      cells[personIndex + 2].textContent = gender;
      cells[personIndex + 2].classList.add("ranking-gender");
    }
    const age = displayAge(item, profile);
    if (cells[personIndex + 3]) {
      cells[personIndex + 3].textContent = age === null ? "Not publicly disclosed" : age + " years";
      cells[personIndex + 3].classList.add("ranking-age");
    }
    const country = profile?.country || fallbackCountryName(item.citizenship);
    if (cells[personIndex + 4]) {
      cells[personIndex + 4].textContent = [profile?.city, profile?.state || country].filter(Boolean).join(", ") || "Not publicly disclosed";
      cells[personIndex + 4].classList.add("ranking-location");
    }
    if (cells[personIndex + 5]) {
      cells[personIndex + 5].textContent = Array.isArray(item.industry)
        ? item.industry.join(", ")
        : safeText(item.industry) || profile?.industry || "Not publicly disclosed";
      cells[personIndex + 5].classList.add("ranking-industry");
    }

    row.dataset.name = [item.name, ...(item.source || []), ...(item.industry || [])].join(" ").toLowerCase();
    row.dataset.gender = gender;
    row.dataset.age = age === null ? "" : String(age);
    row.dataset.ageBand = "";
    row.dataset.currency = "USD";
    row.dataset.city = profile?.city || "";
    row.dataset.countryKey = item.citizenship || profile?.country || "";
    row.dataset.industryKey = Array.isArray(item.industry) ? item.industry.join(", ") : safeText(item.industry);
    return row;
  }

  function updateWorldItemListSchema(records, lookup) {
    const script = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .find(node => {
        try { return JSON.parse(node.textContent)?.["@type"] === "ItemList"; }
        catch { return false; }
      });
    if (!script) return;
    try {
      const schema = JSON.parse(script.textContent);
      schema.numberOfItems = records.length;
      schema.itemListElement = records.map((item, index) => {
        const profile = matchProfile(item, lookup);
        const url = profile
          ? new URL("/" + encodeURIComponent(profile.slug), window.location.origin).href
          : "https://www.forbes.com/profile/" + encodeURIComponent(item.uri) + "/";
        return {
          "@type": "ListItem",
          position: index + 1,
          name: safeText(item.name),
          url
        };
      });
      script.textContent = JSON.stringify(schema);
    } catch {
      // Keep the pre-rendered ItemList if the source schema cannot be updated.
    }
  }

  function renderIndiaSourceRows(snapshot, profiles) {
    if (!Array.isArray(snapshot.india_records) || snapshot.india_records.length !== 100) {
      throw new Error("India source snapshot must contain 100 entries.");
    }
    const lookup = buildProfileLookup(profiles);
    const template = body.querySelector(".ranking-row");
    if (!template) throw new Error("India ranking row template unavailable.");
    const rows = snapshot.india_records.map((item, index) => {
      const profile = matchProfile(item, lookup);
      const sourceItem = { ...item, india_rank: index + 1 };
      return worldRow(template, sourceItem, profile, snapshot.as_of_date);
    });
    body.replaceChildren(...rows);

    const count = document.getElementById("ranking-result-count");
    if (count) count.textContent = "100 profiles";
    const worldHeading = document.querySelector('.ranking-table thead th[data-rank-key="world"]');
    if (worldHeading) worldHeading.textContent = "World Source Rank";
    const indiaHeading = document.querySelector(".ranking-table thead th:nth-child(2)");
    if (indiaHeading) indiaHeading.textContent = "India Source Rank";

    const note = document.querySelector("[data-world-source-note]");
    if (note) note.textContent =
      "India Top 100 is ranked from the latest available free Forbes Real-Time data mirror snapshot dated " +
      snapshot.as_of_date + ". It includes " + snapshot.india_source_record_count +
      " India-citizenship source records. This mirror says it is mostly updated monthly and disclaims accuracy or completeness; it is not a second-by-second feed.";

    updateWorldItemListSchema(snapshot.india_records, lookup);
    window.dispatchEvent(new CustomEvent("richlist:ranking-rows-updated"));
  }

  function populateWorldFilterOptions(rows) {
    const filters = [
      { id: "ranking-country", field: "countryKey" },
      { id: "ranking-industry", field: "industryKey" }
    ];
    for (const filter of filters) {
      const select = document.getElementById(filter.id);
      if (!select) continue;
      const selected = select.value;
      while (select.options.length > 1) select.remove(1);
      const labels = new Map();
      rows.forEach(row => {
        const value = safeText(row.dataset[filter.field]);
        if (!value) return;
        const label = filter.field === "countryKey" ? fallbackCountryName(value) || value : value;
        labels.set(value, label);
      });
      [...labels.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], "en"))
        .forEach(([value, label]) => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          select.append(option);
        });
      if (labels.has(selected)) select.value = selected;
    }
  }

  async function run() {
    const [snapshotResponse, profilesResponse] = await Promise.all([
      fetch("/api/rankings/world", { cache: "no-store" }),
      fetch(root + "data/billionaires.json", { cache: "force-cache" })
    ]);
    if (!snapshotResponse.ok) throw new Error("World source snapshot unavailable");
    if (!profilesResponse.ok) throw new Error("RICHLIST profile mapping unavailable");
    const snapshot = await snapshotResponse.json();
    const profiles = await profilesResponse.json();
    if (!snapshot.ok || !Array.isArray(snapshot.records) || snapshot.records.length !== 100 ||
        !Array.isArray(snapshot.india_records) || snapshot.india_records.length !== 100) {
      throw new Error("World or India source snapshot is incomplete");
    }

    const lookup = buildProfileLookup(profiles);
    if (isWorldPage) {
      const template = body.querySelector(".ranking-row");
      if (!template) throw new Error("Ranking row template unavailable");
      const rows = snapshot.records.map(item => {
        const profile = matchProfile(item, lookup);
        return worldRow(template, item, profile, snapshot.as_of_date);
      });
      body.replaceChildren(...rows);
      const count = document.getElementById("ranking-result-count");
      if (count) count.textContent = "100 profiles";
      const note = document.querySelector("[data-annual-snapshot-note]");
      if (note) {
        note.textContent =
          "Latest available World source snapshot: " + snapshot.as_of_date +
          ". The free data mirror says it is mostly updated monthly and disclaims accuracy or completeness. " +
          "Source ranks and net-worth estimates are reproduced as published; names marked “& family” represent combined family wealth and are not individual personal valuations.";
      }
      const heading = document.querySelector(".ranking-table thead th:nth-child(2)");
      if (heading) heading.textContent = "World Source Rank";
      populateWorldFilterOptions(rows);
      updateWorldItemListSchema(snapshot.records, lookup);
      window.dispatchEvent(new CustomEvent("richlist:ranking-rows-updated"));
    } else if (isIndiaPage) {
      renderIndiaSourceRows(snapshot, profiles);
    }

    const sourceStatus = document.getElementById("world-source-status");
    if (sourceStatus) {
      sourceStatus.textContent = "Latest source snapshot: " + snapshot.as_of_date +
        " · Free data source · Updated by source: " + (snapshot.source_updated_at || "date not supplied");
    }
  }

  run().catch(() => {
    const sourceStatus = document.getElementById("world-source-status");
    if (sourceStatus) {
      sourceStatus.textContent = "Latest external World or India snapshot is unavailable. Existing dated fallback data remains visible.";
    }
  });
})();
