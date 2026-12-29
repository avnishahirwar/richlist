(() => {
  const byId = id => document.getElementById(id);
  const message = byId("premium-message");
  const moduleGrid = byId("premium-content");
  const comparisonPanel = byId("comparison-panel");
  const profileSelect = byId("comparison-profiles");
  const compareButton = byId("run-comparison");
  const compareMessage = byId("comparison-message");
  const resultsHost = byId("comparison-results");
  const csvButton = byId("comparison-csv");
  let comparisonData = null;

  async function requestJson(url, options = {}) {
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
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  function setMessage(node, value, isError = false) {
    node.textContent = value;
    node.classList.toggle("is-error", isError);
  }

  function textCell(tag, value) {
    const cell = document.createElement(tag);
    cell.textContent = value == null || value === ""
      ? "Not publicly disclosed"
      : String(value);
    return cell;
  }

  function renderComparison(data) {
    resultsHost.replaceChildren();

    const table = document.createElement("table");
    table.className = "comparison-table";

    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    headRow.append(textCell("th", "Research field"));
    data.profiles.forEach(profile => {
      const cell=document.createElement("th");
      const identity=document.createElement("div");
      identity.className="comparison-person-heading";
      const image=profile.image;
      if(image&&/^https:\/\//i.test(image.url||"")){
        const portrait=document.createElement("img");
        portrait.className="comparison-person-portrait";
        portrait.src=image.thumbnail_url||image.url;
        portrait.alt=image.alt||profile.name+" portrait";
        portrait.loading="lazy";
        portrait.decoding="async";
        portrait.referrerPolicy="no-referrer";
        portrait.title=[image.credit,image.license,image.transformation_note].filter(Boolean).join(" · ");
        if(image.licenseUrl)portrait.dataset.licenseUrl=image.licenseUrl;
        if(image.sourceUrl)portrait.dataset.sourceUrl=image.sourceUrl;
        identity.append(portrait);
      }else{
        const fallback=document.createElement("span");
        fallback.className="comparison-person-portrait comparison-person-placeholder";
        fallback.textContent=String(profile.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
        fallback.setAttribute("role","img");
        fallback.setAttribute("aria-label",profile.name+" — portrait not yet available from a verified reusable source");
        identity.append(fallback);
      }
      const name=document.createElement("strong");
      name.textContent=profile.name;
      identity.append(name);
      cell.append(identity);
      headRow.append(cell);
    });
    head.append(headRow);
    table.append(head);

    const rows = [
      ["Position", p => p.position],
      ["Organisation", p => p.organization],
      ["Country", p => p.country],
      ["Gender", p => p.gender],
      ["Industry", p => p.industry],
      ["Source of wealth", p => p.sourceOfWealth],
      ["Estimated net worth", p => p.currency + " " + p.estimatedNetWorth],
      ["Valuation date", p => p.valuationDate + (p.valuationTime ? " · " + p.valuationTime : "")],
      ["Ranking scope", p => p.rankScope
        ? p.rankScope.label + " rank #" + p.rankScope.value
        : "Not ranked in this dataset"],
      ["Estimate scope", p => p.wealthScope],
      ["Companies", p => p.companies.join(", ")]
    ];

    const body = document.createElement("tbody");
    rows.forEach(([label, value]) => {
      const row = document.createElement("tr");
      row.append(textCell("th", label));
      data.profiles.forEach(profile => row.append(textCell("td", value(profile))));
      body.append(row);
    });

    const sourcesRow = document.createElement("tr");
    sourcesRow.append(textCell("th", "Sources"));
    data.profiles.forEach(profile => {
      const cell = document.createElement("td");
      const list = document.createElement("div");
      list.className = "comparison-citations";

      profile.sources.forEach(source => {
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        link.textContent = source.title + (source.publisher ? " · " + source.publisher : "");
        list.append(link);
      });

      if (!profile.sources.length) list.textContent = "No source links available.";
      cell.append(list);
      sourcesRow.append(cell);
    });

    body.append(sourcesRow);
    table.append(body);
    resultsHost.append(table);
  }

  function csvCell(value) {
    let text = value == null ? "" : String(value);
    if (/^[\\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportCsv(data) {
    const columns = [
      ["Name", p => p.name],
      ["Rank scope", p => p.rankScope?.label || ""],
      ["Rank", p => p.rankScope?.value || ""],
      ["Estimated net worth", p => p.estimatedNetWorth],
      ["Currency", p => p.currency],
      ["Valuation date", p => p.valuationDate],
      ["Valuation time", p => p.valuationTime],
      ["Country", p => p.country],
      ["Gender", p => p.gender],
      ["Position", p => p.position],
      ["Organisation", p => p.organization],
      ["Industry", p => p.industry],
      ["Source of wealth", p => p.sourceOfWealth],
      ["Estimate scope", p => p.wealthScope],
      ["Companies", p => p.companies.join("; ")],
      ["Sources", p => p.sources.map(source => source.title + " — " + source.url).join("; ")]
    ];

    const lines = [
      columns.map(([label]) => csvCell(label)).join(","),
      ...data.profiles.map(profile =>
        columns.map(([, value]) => csvCell(value(profile))).join(",")
      )
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8"
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = "richlist-billionaire-comparison.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function loadComparisonOptions() {
    const response = await fetch("./data/billionaires.json", {
      cache: "no-store",
      headers: { accept: "application/json" }
    });
    if (!response.ok) throw new Error("Published profile data could not be loaded.");

    const profiles = await response.json();
    profiles
      .filter(profile => profile && profile.status === "published")
      .forEach(profile => {
        const option = document.createElement("option");
        const rank = profile.rank_global_2026
          ? "Global #" + profile.rank_global_2026
          : profile.rank_india_2026
            ? "India #" + profile.rank_india_2026
            : "Profile";
        option.value = profile.slug;
        option.textContent = profile.name + " · " + rank + " · " + (profile.country || "Country not disclosed");
        profileSelect.append(option);
      });

    profileSelect.disabled = false;
    compareButton.disabled = false;
  }

  async function runComparison() {
    const slugs = Array.from(profileSelect.selectedOptions).map(option => option.value);
    if (slugs.length < 2 || slugs.length > 4) {
      setMessage(compareMessage, "Select at least 2 and no more than 4 profiles.", true);
      return;
    }

    compareButton.disabled = true;
    csvButton.disabled = true;
    resultsHost.replaceChildren();
    setMessage(compareMessage, "Building a source-linked comparison…");

    try {
      const data = await requestJson("/api/premium/compare", {
        method: "POST",
        body: JSON.stringify({ slugs })
      });
      comparisonData = data;
      renderComparison(data);
      csvButton.disabled = false;
      setMessage(compareMessage, data.comparisonNote);
    } catch (error) {
      setMessage(compareMessage, error.message || "Comparison could not be created.", true);
    } finally {
      compareButton.disabled = false;
    }
  }

  async function init() {
    compareButton.addEventListener("click", runComparison);
    csvButton.addEventListener("click", () => {
      if (comparisonData) exportCsv(comparisonData);
    });

    try {
      const access = await requestJson("/api/premium/overview");
      message.textContent = "Premium subscription verified by RICHLIST.";

      access.modules.forEach(module => {
        const card = document.createElement("article");
        card.className = "profile-card";
        card.append(textCell("h3", module.title));
        card.append(textCell(
          "p",
          module.status === "available" ? "Available to active members." : "Building — not yet available."
        ));
        moduleGrid.append(card);

        if (module.id === "comparison" && module.status === "available") {
          comparisonPanel.classList.remove("hidden");
          loadComparisonOptions().catch(error => setMessage(compareMessage, error.message, true));
        }
      });

      const buildingModules = access.modules.filter(module => module.status === "building");
      if (buildingModules.length) {
        const list = byId("building-module-list");
        buildingModules.forEach(module => {
          const item = document.createElement("article");
          item.className = "detail-list-item";
          item.append(textCell("strong", module.title));
          item.append(textCell("p", "Building — not yet available."));
          list.append(item);
        });
        byId("building-modules").classList.remove("hidden");
      }

      moduleGrid.classList.remove("hidden");
    } catch (error) {
      setMessage(message, error.message || "Premium access could not be verified.", true);
      const link = document.createElement("a");
      link.className = "button button-gold";
      link.href = "./membership.html";
      link.textContent = "View Premium plan";
      message.append(document.createElement("br"), link);
    }
  }

  init();
})();
