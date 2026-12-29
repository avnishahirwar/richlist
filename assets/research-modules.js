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

  function renderDossiers(showDossiers, showReports) {
    dossierHost.replaceChildren();
    reportHost.replaceChildren();
    (research.dossiers || []).forEach(dossier => {
      if (!showDossiers && !showReports) return;
      if (showDossiers) {
      const card = el("article", null, "research-card");
      card.append(el("div", "RESEARCH DOSSIER", "eyebrow"));
      const dossierIdentity=personIdentity(dossier.slug,dossier.name,"research-person-identity research-dossier-identity");
      dossierIdentity.querySelector("strong").className="research-person-name";
      card.append(dossierIdentity);
      card.append(el("p", dossier.headline, "research-lede"));
      if (dossier.estimated_net_worth) {
        card.append(el("p", "Published estimate: " + (dossier.currency || "USD") + " " + dossier.estimated_net_worth + " · Valuation date: " + (dossier.valuation_date || "not stated") + ". Not liquid cash or annual income.", "profile-meta"));
      }
      card.append(el("p", dossier.executive_snapshot));
      const firstSections = (dossier.research_sections || []).slice(0, 3);
      firstSections.forEach(section => {
        card.append(el("h4", section.title));
        card.append(el("p", section.body));
      });
      if (dossier.limitations?.length) {
        card.append(el("h4", "Scope and limitations"));
        const ul = document.createElement("ul");
        dossier.limitations.forEach(item => ul.append(el("li", item)));
        card.append(ul);
      }
      card.append(linkList(dossier.sources));
      dossierHost.append(card);
      }

      if (showReports) {
      const report = el("article", null, "report-card");
      const reportIdentity=personIdentity(dossier.slug,dossier.name,"research-person-identity research-report-person");
      reportIdentity.querySelector("strong").className="research-person-name";
      report.append(reportIdentity);
      report.append(el("p", "Research Brief · Reviewed " + dossier.reviewed_at + " · " + (dossier.sources || []).length + " sources"));
      const button = el("button", "Download HTML report", "button button-outline");
      button.type = "button";
      button.addEventListener("click", () => downloadHtml(
        "richlist-" + dossier.slug + "-research-report.html",
        reportTemplate(dossier.name + " — Research Dossier", dossier.executive_snapshot, dossier.research_sections || [], dossier.sources || [], dossier.reviewed_at, profilesBySlug.get(dossier.slug)?.image || null)
      ));
      report.append(button);
      reportHost.append(report);
      }
    });
  }

  function renderOwnership() {
    ownershipHost.replaceChildren();
    (research.companies || []).forEach(company => {
      const card = el("article", null, "research-card");
      card.append(el("div", "COMPANY OWNERSHIP INTELLIGENCE", "eyebrow"));
      card.append(el("h3", company.name));
      card.append(el("p", company.industry + " · " + company.listing));
      card.append(el("p", company.business_model));
      const list = document.createElement("div");
      list.className = "ownership-relationship-list";
      (company.connections || []).forEach(connection => {
        const relation = el("section", null, "ownership-relationship");
        relation.append(personIdentity(connection.person_slug,connection.person_name,"research-person-identity research-ownership-person"));
        relation.append(el("p", connection.relationship));
        relation.append(el("p", connection.reported_position + " · As of " + connection.as_of));
        relation.append(el("p", connection.interpretation));
        relation.append(linkList([{ title: "Underlying disclosure", url: connection.source_url, publisher: "Source filing" }]));
        list.append(relation);
      });
      card.append(list);
      card.append(linkList(company.sources));
      ownershipHost.append(card);
    });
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
      (research.dossiers || []).forEach(item => recordNames.set("billionaire:" + item.slug, item.name));
      (research.companies || []).forEach(item => recordNames.set("company:" + item.slug, item.name));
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
    if (!listId || !itemType || !slug) return say("Choose a watchlist and a research record.", true);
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

    try {
      const access = await api("/api/premium/overview");
      const ready = new Set((access.modules || []).filter(item => item.status === "available").map(item => item.id));

      if (ready.has("dossiers") || ready.has("ownership") || ready.has("reports")) {
        const [researchData,profileMap]=await Promise.all([
          api("/api/premium/research"),
          loadProfilesBySlug()
        ]);
        research = researchData;
        profilesBySlug = profileMap;
        const records = $("watchlist-record");
        (research.dossiers || []).forEach(item => {
          const option = document.createElement("option");
          option.value = "billionaire:" + item.slug;
          option.textContent = "Billionaire · " + item.name;
          records.append(option);
        });
        (research.companies || []).forEach(item => {
          const option = document.createElement("option");
          option.value = "company:" + item.slug;
          option.textContent = "Company · " + item.name;
          records.append(option);
        });
        if (ready.has("dossiers")) $("dossier-section").classList.remove("hidden");
        if (ready.has("ownership")) $("ownership-section").classList.remove("hidden");
        if (ready.has("reports")) $("reports-section").classList.remove("hidden");
        if (ready.has("dossiers") || ready.has("reports")) renderDossiers(ready.has("dossiers"), ready.has("reports"));
        if (ready.has("ownership")) renderOwnership();
      }

      if (ready.has("watchlists")) {
        $("watchlists-section").classList.remove("hidden");
        await refreshWatchlists();
      }
      say("Premium access verified. Research data remains date-stamped and source-linked.");
    } catch (error) {
      say(error.message, true);
    }
  }

  init();
})();
