(() => {
  const $ = id => document.getElementById(id);
  const status = $("research-module-status");
  const dossierHost = $("dossier-list");
  const ownershipHost = $("ownership-list");
  const reportHost = $("report-list");
  const watchHost = $("watchlist-list");
  const watchSelect = $("watchlist-select");
  const recordSelect = $("watchlist-record");
  const nameInput = $("watchlist-name");
  const createButton = $("watchlist-create");
  const addButton = $("watchlist-add");
  const removeListButton = $("watchlist-delete");
  let research = null;
  let watchlists = [];
  let profilesBySlug = new Map();

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        ...(options.headers || {}),
        ...(options.body ? { "content-type": "application/json" } : {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request could not be completed.");
    return data;
  }

  function say(message, error = false) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("is-error", error);
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function linkList(sources) {
    const links = document.createElement("div");
    links.className = "research-source-list";
    (sources || []).forEach(source => {
      if (!source.url || !source.url.startsWith("https://")) return;
      const link = el("a", (source.title || "Source") + (source.publisher ? " · " + source.publisher : ""));
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer nofollow";
      links.append(link);
    });
    return links;
  }

  async function loadProfilesBySlug() {
    let profiles = null;
    try {
      const response = await fetch("/api/intelligence/people?limit=500", {
        cache: "force-cache",
        headers: { accept: "application/json" }
      });
      if (response.ok) profiles = (await response.json()).data;
    } catch {}
    if (!Array.isArray(profiles)) {
      try {
        const response = await fetch("./data/billionaires.json", {
          cache: "force-cache",
          headers: { accept: "application/json" }
        });
        if (response.ok) profiles = await response.json();
      } catch {}
    }
    return new Map((Array.isArray(profiles) ? profiles : [])
      .filter(profile => profile && profile.slug)
      .map(profile => [profile.slug, profile]));
  }

  function personIdentity(slug, name, className = "research-person-identity") {
    const host = el("div", null, className);
    const profile = profilesBySlug.get(slug);
    const image = profile?.image;
    if (image && /^https:\/\//i.test(image.url || "")) {
      const portrait = document.createElement("img");
      portrait.className = "research-person-photo";
      portrait.src = image.thumbnail_url || image.url;
      portrait.alt = image.alt || name + " portrait";
      portrait.loading = "lazy";
      portrait.decoding = "async";
      portrait.referrerPolicy = "no-referrer";
      portrait.title = [image.credit, image.license, image.transformation_note].filter(Boolean).join(" · ");
      if (image.license_url) portrait.dataset.licenseUrl = image.license_url;
      if (image.source_url) portrait.dataset.sourceUrl = image.source_url;
      host.append(portrait);
    } else {
      const initials = String(name || "R").split(/\s+/).slice(0, 2)
        .map(part => part[0] || "").join("").toUpperCase();
      const fallback = el("span", initials, "research-person-photo research-person-photo-placeholder");
      fallback.setAttribute("role", "img");
      fallback.setAttribute("aria-label", name + " — portrait not yet available from a verified reusable source");
      host.append(fallback);
    }
    host.append(el("strong", name));
    return host;
  }


  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function downloadHtml(filename, html) {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function reportTemplate(title, intro, sections, sources, date, portrait = null) {
    const portraitHtml = portrait && /^https:\/\//i.test(portrait.url || "")
      ? '<img class="report-person-portrait" src="' + escapeHtml(portrait.thumbnail_url || portrait.url) + '" alt="' + escapeHtml(portrait.alt || title) + '" loading="lazy" decoding="async">'
      : "";
    const portraitCredit = portrait ? [portrait.credit,portrait.license,portrait.transformation_note].filter(Boolean).join(" · ") : "";
    const sectionHtml = sections.map(section =>
      "<section><h2>" + escapeHtml(section.title) + "</h2><p>" + escapeHtml(section.body) + "</p></section>"
    ).join("");
    const sourceHtml = (sources || []).map(source =>
      '<li><a href="' + escapeHtml(source.url) + '">' + escapeHtml(source.title || source.publisher || "Source") + "</a> — " + escapeHtml(source.publisher || "") + "</li>"
    ).join("");
    return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" +
      escapeHtml(title) + " — RICHLIST Research</title><style>body{font:16px/1.65 Georgia,serif;max-width:850px;margin:40px auto;padding:0 22px;color:#1c2630}h1,h2{font-family:Arial,sans-serif}h1{font-size:30px}h2{font-size:20px;margin-top:30px}a{color:#785a20;overflow-wrap:anywhere}.report-person-portrait{display:block;width:120px;height:120px;object-fit:cover;border-radius:8px;margin:18px 0 8px}.meta{color:#65717c;font:13px Arial,sans-serif;border-bottom:1px solid #ddd;padding-bottom:15px}footer{margin-top:36px;border-top:1px solid #ddd;padding-top:15px;font:13px Arial,sans-serif;color:#65717c}</style></head><body><div class=\"meta\">RICHLIST · PRIVATE RESEARCH REPORT · Reviewed " +
      escapeHtml(date) + "</div>" + portraitHtml + (portraitCredit ? '<p class="meta">' + escapeHtml(portraitCredit) + "</p>" : "") + "<h1>" + escapeHtml(title) + "</h1><p>" + escapeHtml(intro) + "</p>" + sectionHtml +
      "<h2>Sources and evidence</h2><ul>" + sourceHtml + "</ul><footer>Research is based on public information and dated disclosures. Reported ownership is not the same as personal net worth, liquid cash or annual income. This document is informational, not investment, legal, tax or financial advice. Values and relationships may change after the stated review date.</footer></body></html>";
  }

  let personalRecords = [];
  let wealthTerminal = null;
  let enabledModules = new Set();

  function appendFact(host, label, value) {
    const fact = el("div", null, "wealth-terminal-fact");
    fact.append(el("span", label, "wealth-terminal-fact-label"));
    fact.append(el("strong", value || "Not publicly disclosed", "wealth-terminal-fact-value"));
    host.append(fact);
  }

  function renderPersonCard(record) {
    const card = el("article", null, "wealth-terminal-card");
    const header = el("div", null, "wealth-terminal-header");
    const identity = personIdentity(record.slug, record.name, "research-person-identity wealth-terminal-person research-dossier-identity");
    const name = identity.querySelector("strong");
    if (name) name.className = "research-person-name";
    header.append(identity);

    const tags = el("div", null, "wealth-terminal-tags");
    const rankItems = Array.isArray(record.rankings) && record.rankings.length
      ? record.rankings
      : [record.rank];
    rankItems.forEach(item => tags.append(el("span", item.label, "wealth-terminal-tag")));
    tags.append(el("span", record.region, "wealth-terminal-tag"));
    if (record.profileType === "family_wealth_group") tags.append(el("span", "Family wealth group", "wealth-terminal-tag"));
    header.append(tags);
    card.append(header);

    const quote = el("div", null, "wealth-terminal-quote");
    const quoteMain = el("div");
    quoteMain.append(el("div", "LATEST PUBLISHED WEALTH ESTIMATE", "wealth-terminal-quote-label"));
    quoteMain.append(el("div", record.netWorth.display, "wealth-terminal-value"));
    const dateLine = record.netWorth.asOf
      ? "Valuation date · " + record.netWorth.asOf + (record.netWorth.time ? " · " + record.netWorth.time : "")
      : "Valuation date not stated";
    quoteMain.append(el("div", dateLine, "wealth-terminal-asof"));
    quoteMain.append(el("div", record.netWorth.basis, "wealth-terminal-basis"));
    if (record.netWorth.sourceUrl) {
      const source = el("a", "Open estimate source ↗", "wealth-terminal-link");
      source.href = record.netWorth.sourceUrl;
      source.target = "_blank";
      source.rel = "noopener noreferrer nofollow";
      quoteMain.append(source);
    }
    quote.append(quoteMain);

    const change = record.netWorth.dailyChange;
    const quoteChange = el("div", null, "wealth-terminal-change " +
      (change?.direction === "up" ? "is-up" : change?.direction === "down" ? "is-down" : "is-flat"));
    if (change) {
      quoteChange.append(el("div", "DAILY SNAPSHOT CHANGE", "wealth-terminal-quote-label"));
      quoteChange.append(el("strong", change.percentLabel));
      quoteChange.append(el("span", change.amountUsd));
      quoteChange.append(el("small", "As of " + change.asOf));
    } else {
      quoteChange.append(el("div", "DAILY MOVEMENT", "wealth-terminal-quote-label"));
      quoteChange.append(el("strong", "Not published"));
      quoteChange.append(el("small", "No comparable daily snapshot is available for this estimate."));
    }
    quote.append(quoteChange);
    card.append(quote);

    const facts = el("div", null, "wealth-terminal-facts");
    appendFact(facts, "Age", record.age.label);
    appendFact(facts, "Date of birth", record.age.dateOfBirth || "Not publicly disclosed in verified sources");
    appendFact(facts, "Gender", record.gender);
    appendFact(facts, "Country", record.country);
    appendFact(facts, "Location", record.location);
    appendFact(facts, "Public position", record.position);
    appendFact(facts, "Organisation", record.organization);
    appendFact(facts, "Industry", record.industry);
    appendFact(facts, "Personal income", record.incomeStatus);
    card.append(facts);

    if (record.sourceOfWealth) {
      const wealth = el("section", null, "wealth-terminal-story");
      wealth.append(el("h3", "Source of wealth"));
      wealth.append(el("p", record.sourceOfWealth));
      card.append(wealth);
    }
    if (record.executiveSnapshot) {
      const snapshot = el("section", null, "wealth-terminal-story");
      snapshot.append(el("h3", "Individual wealth brief"));
      snapshot.append(el("p", record.executiveSnapshot));
      card.append(snapshot);
    }
    if (record.wealthCreation) {
      const creation = el("section", null, "wealth-terminal-story");
      creation.append(el("h3", "Wealth creation context"));
      creation.append(el("p", record.wealthCreation));
      card.append(creation);
    }
    if (record.researchSections.length) {
      const detail = document.createElement("details");
      detail.className = "wealth-terminal-story wealth-research-details";
      detail.append(el("summary", "Read detailed personal research"));
      record.researchSections.forEach(section => {
        detail.append(el("h3", section.title));
        detail.append(el("p", section.body));
      });
      card.append(detail);
    }
    if (record.associatedBusinesses.length) {
      const related = document.createElement("details");
      related.className = "wealth-associated-businesses";
      related.append(el("summary", "Publicly associated businesses · context only"));
      related.append(el("p", record.associatedBusinesses.join(" · ")));
      related.append(el("p", "Business association, title or leadership does not by itself establish personal share ownership or control."));
      card.append(related);
    }
    if (record.limitations.length) {
      const limitations = document.createElement("details");
      limitations.className = "wealth-associated-businesses";
      limitations.append(el("summary", "Research limitations and unknowns"));
      const list = document.createElement("ul");
      record.limitations.forEach(item => list.append(el("li", item)));
      limitations.append(list);
      card.append(limitations);
    }

    const footer = el("div", null, "wealth-terminal-bottom");
    footer.append(el("span", "Reviewed " + (record.reviewedAt || "date not stated") +
      " · " + record.sources.length + " cited sources", "wealth-terminal-note"));
    const link = el("a", "Open individual profile ↗", "wealth-terminal-link");
    link.href = record.profileUrl;
    footer.append(link);
    card.append(footer);
    return card;
  }

  function reportSectionsFor(record) {
    const personal = [
      {
        title: "Personal details",
        body: [
          "Country: " + record.country,
          "Location: " + record.location,
          "Gender: " + record.gender,
          "Age: " + record.age.label,
          "Position: " + record.position,
          "Organisation: " + record.organization,
          "Industry: " + record.industry
        ].join(" · ")
      },
      {
        title: "Wealth estimate and date",
        body: record.netWorth.display + " · Valuation date: " +
          (record.netWorth.asOf || "not stated") + ". " + record.netWorth.basis
      },
      { title: "Source of wealth", body: record.sourceOfWealth },
      { title: "Personal income disclosure", body: record.incomeStatus }
    ];
    if (record.holdings.length) {
      personal.push({
        title: "Disclosed holdings and public relationships",
        body: record.holdings.map(item =>
          [item.companyName || item.scope, item.asOf ? "as of " + item.asOf : "", item.finding, item.interpretation]
            .filter(Boolean).join(" — ")
        ).join("\n")
      });
    }
    return personal.concat(record.researchSections || []);
  }

  function renderDossiers(records, showDossiers, showReports) {
    dossierHost.replaceChildren();
    reportHost.replaceChildren();
    (records || []).forEach(record => {
      if (showDossiers) dossierHost.append(renderPersonCard(record));
      if (showReports) {
        const report = el("article", null, "report-card");
        const reportIdentity = personIdentity(record.slug, record.name,
          "research-person-identity research-report-person");
        const reportName = reportIdentity.querySelector("strong");
        if (reportName) reportName.className = "research-person-name";
        report.append(reportIdentity);
        report.append(el("p", "Personal Wealth Brief · " + record.netWorth.display +
          " · Valuation date " + (record.netWorth.asOf || "not stated") +
          " · Reviewed " + (record.reviewedAt || "date not stated") +
          " · " + record.sources.length + " sources", "wealth-report-summary"));
        const button = el("button", "Download personal research report", "button button-outline");
        button.type = "button";
        button.addEventListener("click", () => downloadHtml(
          "richlist-" + record.slug + "-personal-wealth-report.html",
          reportTemplate(record.name + " — Personal Wealth Report",
            record.executiveSnapshot,
            reportSectionsFor(record),
            record.sources,
            record.reviewedAt,
            record.image
          )
        ));
        report.append(button);
        reportHost.append(report);
      }
    });
    if (showDossiers && !records.length) {
      dossierHost.append(el("p", "No individual dossiers match these filters."));
    }
    if (showReports && !records.length) {
      reportHost.append(el("p", "No individual reports match these filters."));
    }
  }

  function renderOwnership(records) {
    ownershipHost.replaceChildren();
    (records || []).forEach(record => {
      const card = el("article", null, "wealth-holdings-person-card");
      const heading = el("div", null, "wealth-holdings-person-head");
      const identity = personIdentity(record.slug, record.name, "research-person-identity research-ownership-person");
      const name = identity.querySelector("strong");
      if (name) name.className = "research-person-name";
      heading.append(identity);
      heading.append(el("span", record.netWorth.display, "wealth-terminal-tag"));
      card.append(heading);

      if (!record.holdings.length) {
        card.append(el("p", "No individually attributable holding or public-company relationship was identified in this reviewed dossier. This is not proof that no holdings exist.", "wealth-terminal-note"));
      }
      record.holdings.forEach(item => {
        const row = el("section", null, "wealth-holding-row");
        const label = el("div", null, "wealth-holding-label");
        label.append(el("strong", item.companyName || "Company relationship not separately identified"));
        if (item.ticker) label.append(el("p", item.ticker));
        if (item.industry) label.append(el("p", item.industry));
        row.append(label);

        const detail = el("div", null, "wealth-holding-detail");
        detail.append(el("span", item.kind === "disclosed_holding"
          ? "Source-backed holding disclosure"
          : "Public role / relationship · no quantified stake implied", "wealth-holding-kind"));
        detail.append(el("p", item.finding));
        detail.append(el("p", (item.scope || "Public relationship") +
          (item.asOf ? " · As of " + item.asOf : "")));
        if (item.interpretation) detail.append(el("p", item.interpretation));
        if (item.sourceUrl) {
          const source = el("a", "Underlying disclosure ↗", "wealth-terminal-link");
          source.href = item.sourceUrl;
          source.target = "_blank";
          source.rel = "noopener noreferrer nofollow";
          detail.append(source);
        }
        row.append(detail);
        card.append(row);
      });

      if (record.associatedBusinesses.length) {
        card.append(el("p", "Associated businesses: " + record.associatedBusinesses.join(" · ") +
          ". This list is contextual, not a verified personal ownership schedule.", "wealth-associated-businesses"));
      }
      ownershipHost.append(card);
    });
    if (!records?.length) ownershipHost.append(el("p", "No individual holdings match these filters."));
  }

  function renderFilteredResearch() {
    if (!wealthTerminal || !personalRecords.length) return;
    const records = wealthTerminal.filterPersonalWealthRecords(personalRecords, {
      query: $("wealth-search")?.value || "",
      region: $("wealth-region-filter")?.value || "all",
      sort: $("wealth-sort")?.value || "rank"
    });
    const summary = $("wealth-terminal-summary");
    if (summary) {
      const regions = new Set(records.map(record => record.region));
      summary.textContent = "Showing " + records.length + " of " + personalRecords.length +
        " researched individuals · " + regions.size + " region" + (regions.size === 1 ? "" : "s") +
        " · source-dated personal wealth records";
    }
    renderDossiers(records, enabledModules.has("dossiers"), enabledModules.has("reports"));
    if (enabledModules.has("ownership")) renderOwnership(records);
  }

  function renderWatchlists() {
    watchSelect.replaceChildren();
    watchlists.forEach(list => {
      const option = document.createElement("option");
      option.value = list.id;
      option.textContent = list.name + " (" + list.item_count + ")";
      watchSelect.append(option);
    });
    watchSelect.disabled = watchlists.length === 0;
    removeListButton.disabled = watchlists.length === 0;
    watchHost.replaceChildren();
    if (!watchlists.length) {
      watchHost.append(el("p", "No personal watchlists yet."));
      return;
    }
    watchlists.forEach(list => {
      const card = el("article", null, "watchlist-card");
      const heading = el("div", null, "watchlist-heading");
      heading.append(el("h3", list.name));
      heading.append(el("span", list.item_count + " records", "profile-meta"));
      card.append(heading);
      if (list.description) card.append(el("p", list.description));
      const open = el("button", "Load items", "button button-outline");
      open.type = "button";
      open.addEventListener("click", () => loadItems(list.id, card));
      card.append(open);
      watchHost.append(card);
    });
  }

  async function loadItems(id, card) {
    try {
      const data = await api("/api/premium/watchlists/" + encodeURIComponent(id) + "/items");
      const host = el("div", null, "watchlist-items");
      const recordNames = new Map();
      profilesBySlug.forEach(item => recordNames.set("billionaire:" + item.slug, item.name));
      (research?.companies || []).forEach(item => recordNames.set("company:" + item.slug, item.name));
      (data.items || []).forEach(item => {
        const row = el("div", null, "watchlist-item");
        const recordName=recordNames.get(item.item_type + ":" + item.item_slug) || item.item_slug;
        if(item.item_type==="billionaire"){
          row.append(personIdentity(item.item_slug,recordName,"research-person-identity research-watchlist-person"));
        }else{
          row.append(el("span",recordName));
        }
        row.append(el("small", item.note || item.item_type));
        const remove = el("button", "Remove");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          await api("/api/premium/watchlists/" + encodeURIComponent(id) + "/items", {
            method: "DELETE",
            body: JSON.stringify({ itemType: item.item_type, slug: item.item_slug })
          });
          await loadItems(id, card);
          await refreshWatchlists();
        });
        row.append(remove);
        host.append(row);
      });
      if (!data.items?.length) host.append(el("p", "This watchlist is empty."));
      const previous = card.querySelector(".watchlist-items");
      if (previous) previous.remove();
      card.append(host);
    } catch (error) {
      say(error.message, true);
    }
  }

  async function refreshWatchlists() {
    const data = await api("/api/premium/watchlists");
    watchlists = data.watchlists || [];
    renderWatchlists();
  }

  async function createWatchlist() {
    const name = (nameInput.value || "").trim();
    if (name.length < 2) return say("Enter a watchlist name with at least two characters.", true);
    createButton.disabled = true;
    try {
      await api("/api/premium/watchlists", { method: "POST", body: JSON.stringify({ name }) });
      nameInput.value = "";
      await refreshWatchlists();
      say("Personal watchlist created.");
    } catch (error) {
      say(error.message, true);
    } finally {
      createButton.disabled = false;
    }
  }

  async function addToWatchlist() {
    const listId = watchSelect.value;
    const [itemType, slug] = (recordSelect.value || "").split(":");
    if (!listId || itemType !== "billionaire" || !slug) return say("Choose a watchlist and an individual profile.", true);
    addButton.disabled = true;
    try {
      await api("/api/premium/watchlists/" + encodeURIComponent(listId) + "/items", {
        method: "POST", body: JSON.stringify({ itemType, slug })
      });
      await refreshWatchlists();
      say("Record added to your watchlist.");
    } catch (error) {
      say(error.message, true);
    } finally {
      addButton.disabled = false;
    }
  }

  async function deleteWatchlist() {
    const id = watchSelect.value;
    if (!id) return;
    if (!window.confirm("Delete this watchlist and all its saved items?")) return;
    removeListButton.disabled = true;
    try {
      await api("/api/premium/watchlists/" + encodeURIComponent(id), { method: "DELETE" });
      await refreshWatchlists();
      say("Watchlist deleted.");
    } catch (error) {
      say(error.message, true);
    } finally {
      removeListButton.disabled = false;
    }
  }

  async function init() {
    createButton.addEventListener("click", createWatchlist);
    addButton.addEventListener("click", addToWatchlist);
    removeListButton.addEventListener("click", deleteWatchlist);
    $("wealth-search")?.addEventListener("input", renderFilteredResearch);
    $("wealth-region-filter")?.addEventListener("change", renderFilteredResearch);
    $("wealth-sort")?.addEventListener("change", renderFilteredResearch);

    try {
      const access = await api("/api/premium/overview");
      enabledModules = new Set((access.modules || [])
        .filter(item => item.status === "available")
        .map(item => item.id));

      const needsResearch = enabledModules.has("dossiers") ||
        enabledModules.has("ownership") || enabledModules.has("reports");
      const needsPeople = needsResearch || enabledModules.has("watchlists");

      if (needsPeople) {
        const profileMapPromise = loadProfilesBySlug();
        if (needsResearch) {
          const [researchData, profileMap] = await Promise.all([
            api("/api/premium/research"),
            profileMapPromise
          ]);
          research = researchData;
          profilesBySlug = profileMap;
          const module = await import("/assets/personal-wealth-terminal.js");
          wealthTerminal = module;
          personalRecords = (research.dossiers || [])
            .map(dossier => wealthTerminal.buildPersonalWealthRecord(
              dossier,
              profilesBySlug.get(dossier.slug),
              research.companies || []
            ))
            .filter(Boolean);

          if (enabledModules.has("dossiers")) $("dossier-section").classList.remove("hidden");
          if (enabledModules.has("ownership")) $("ownership-section").classList.remove("hidden");
          if (enabledModules.has("reports")) $("reports-section").classList.remove("hidden");
          renderFilteredResearch();
        } else {
          profilesBySlug = await profileMapPromise;
        }

        const records = $("watchlist-record");
        if (records) {
          records.replaceChildren();
          [...profilesBySlug.values()]
            .filter(profile => profile && profile.status === "published" &&
              profile.profile_type !== "family_wealth_group")
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach(profile => {
              const option = document.createElement("option");
              option.value = "billionaire:" + profile.slug;
              const rank = profile.rank_global_2026
                ? "Global #" + profile.rank_global_2026
                : profile.rank_india_2026
                  ? "India #" + profile.rank_india_2026
                  : "Individual profile";
              option.textContent = profile.name + " · " + rank;
              records.append(option);
            });
        }
      }

      if (enabledModules.has("watchlists")) {
        $("watchlists-section").classList.remove("hidden");
        await refreshWatchlists();
      }
      say("Premium access verified. Individual wealth records are source-linked and date-stamped.");
    } catch (error) {
      say(error.message, true);
    }
  }
  init();
})();
