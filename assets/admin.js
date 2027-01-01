(() => {
  const byId = id => document.getElementById(id);
  const state = {
    recordType: "person",
    records: [],
    drafts: [],
    assets: [],
    events: [],
    activeDraftId: "",
    selectedAssetId: "",
    activeEventId: "",
    activeRecordKey: "",
    recordMode: "create",
    activeReleaseId: ""
  };

  async function api(path, options = {}) {
    const response = await fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(options.body ? { "content-type": "application/json" } : {}),
        ...(options.headers || {})
      },
      ...(options.body ? { body: options.body } : {})
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) setStatus("Sign in first, then return to this page.", true);
      if (response.status === 403) setStatus("This account is not on the RichList admin allowlist.", true);
      if (response.status === 503) setStatus(body.error || "The admin service is not configured yet.", true);
      throw new Error(body.error || "The request could not be completed.");
    }
    return body;
  }

  function setStatus(message, error = false) {
    const node = byId("admin-status");
    if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", error);
  }

  function setSection(panelId) {
    document.querySelectorAll(".admin-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === panelId);
    });
    document.querySelectorAll(".admin-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.panel === panelId);
    });
    if (panelId === "overview-panel") loadOverview();
    if (panelId === "coverage-panel") loadRankingCoverage();
    if (panelId === "events-panel") loadEvents();
    if (panelId === "drafts-panel") loadDrafts();
    if (panelId === "assets-panel") loadAssets();
    if (panelId === "audit-panel") loadAudit();
    if (panelId === "metrics-panel") loadMetrics();
  }

  async function appendHistoricalRegionalLeads(grid) {
    const card = document.createElement("article");
    card.className = "admin-coverage-card";
    try {
      const response = await fetch("/data/regional-research-leads.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Regional source queue is unavailable.");
      const result = await response.json();

      const benchmark = result.current_regional_benchmark;
      if (benchmark && Array.isArray(benchmark.entries)) {
        const current = document.createElement("article");
        current.className = "admin-coverage-card";
        const head = document.createElement("div");
        head.className = "admin-coverage-card-heading";
        const title = document.createElement("h3");
        title.textContent = "2026 Madhya Pradesh source-list benchmark";
        const count = document.createElement("strong");
        count.className = "admin-coverage-count";
        count.textContent = benchmark.economic_entities_count + " wealth entities · " + benchmark.named_people_count + " named people";
        head.append(title, count);

        const note = document.createElement("p");
        note.className = "admin-coverage-policy";
        note.textContent = benchmark.source_policy || "Source-list national positions are evidence leads only, not RICHLIST regional personal ranks.";

        const list = document.createElement("ul");
        list.className = "admin-candidate-list";
        benchmark.entries.forEach(entry => {
          const item = document.createElement("li");
          const name = document.createElement("strong");
          name.textContent = (entry.people || []).join(" + ");
          const detail = document.createElement("small");
          detail.textContent = [
            entry.company,
            [entry.city, entry.state].filter(Boolean).join(", "),
            "2026 source national rank #" + entry.source_national_rank,
            entry.scope_note
          ].filter(Boolean).join(" · ");
          item.append(name, detail);
          list.append(item);
        });

        const sources = document.createElement("div");
        sources.className = "admin-inline-actions";
        (benchmark.sources || []).forEach(entry => {
          try {
            const url = new URL(entry.url);
            if (url.protocol !== "https:") return;
            const link = document.createElement("a");
            link.className = "text-link";
            link.href = url.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer nofollow";
            link.textContent = entry.publisher + " · " + entry.published_date;
            sources.append(link);
          } catch {}
        });
        current.append(head, note, list, sources);
        grid.append(current);
      }

      const candidates = Array.isArray(result.candidates) ? result.candidates : [];
      if (!candidates.length) return;
      const historical = document.createElement("article");
      historical.className = "admin-coverage-card";
      const head = document.createElement("div");
      head.className = "admin-coverage-card-heading";
      const title = document.createElement("h3");
      title.textContent = "Historical Indore research leads";
      const count = document.createElement("strong");
      count.className = "admin-coverage-count";
      const activeLeadCount = candidates.filter(candidate => candidate.status !== "archival_deceased_record").length;
      const archivalCount = candidates.length - activeLeadCount;
      count.textContent = activeLeadCount + " research leads · " + archivalCount + " archival";
      head.append(title, count);

      const intro = document.createElement("p");
      intro.className = "admin-coverage-policy";
      intro.textContent = "Historical NDTV MPCG / Hurun India Rich List 2024 discovery trail with follow-up company and trade sources. One deceased record is archival only; all other entries remain unranked because individually attributable personal wealth is not established.";

      const list = document.createElement("ul");
      list.className = "admin-candidate-list";
      candidates.forEach(candidate => {
        const item = document.createElement("li");
        const name = document.createElement("strong");
        name.textContent = candidate.name || "Unnamed research lead";
        const detail = document.createElement("small");
        const identityLabels = {
          deceased_primary_source_confirmed: "Deceased — archival only; exclude from current ranks",
          primary_source_confirmed: "Identity/business role confirmed by company source",
          secondary_source_confirmed: "Identity supported by trade publication",
          ambiguous_name_collision: "Identity collision — do not merge",
          needs_primary_source: "Primary-source identity review pending"
        };
        const notes = [
          candidate.company,
          [candidate.city, candidate.state].filter(Boolean).join(", "),
          identityLabels[candidate.identity_status] || "Identity review pending",
          candidate.regional_evidence_status === "secondary_source_only" ? "Regional link: secondary source only" : "",
          candidate.regional_evidence_status === "trade_publication_indore_business_evidence" ? "Indore business link: trade publication" : "",
          candidate.wealth_evidence_status === "no_individually_attributable_estimate" ? "No individual wealth estimate verified" : "",
          candidate.wealth_evidence_status === "family_estimate_only_no_personal_attribution" ? "Family-level estimate only; no personal allocation" : "",
          candidate.current_rank_eligibility === "excluded_deceased" ? "Current ranking: excluded (deceased)" : "",
          candidate.review_note
        ].filter(Boolean);
        detail.textContent = notes.join(" · ");
        item.append(name, detail);
        list.append(item);
      });

      const sourceUrl = new URL(String(result.source?.url || ""));
      if (sourceUrl.protocol === "https:") {
        const source = document.createElement("a");
        source.className = "text-link";
        source.href = sourceUrl.href;
        source.target = "_blank";
        source.rel = "noopener noreferrer nofollow";
        source.textContent = "Open historical source article";
        historical.append(head, intro, list, source);
      } else {
        historical.append(head, intro, list);
      }
      grid.append(historical);
    } catch {
      const message = document.createElement("p");
      message.className = "admin-muted";
      message.textContent = "Regional source research queue could not be loaded.";
      card.append(message);
      grid.append(card);
    }
  }

  async function loadRankingCoverage() {
    const summary = byId("coverage-summary");
    const grid = byId("coverage-grid");
    summary.textContent = "Loading ranking coverage…";
    grid.replaceChildren();
    try {
      const result = await api("/api/admin/ranking-coverage?target=50");
      summary.textContent = "Active release " + result.releaseId + " · " +
        result.publishedPeopleReviewed + " published person profiles reviewed · target " + result.target + " per scope.";
      const labels = {
        bhopal: "Bhopal",
        "madhya-pradesh": "Madhya Pradesh",
        india: "India",
        world: "World"
      };
      (result.scopes || []).forEach(scope => {
        const card = document.createElement("article");
        card.className = "admin-coverage-card";
        const head = document.createElement("div");
        head.className = "admin-coverage-card-heading";
        const title = document.createElement("h3");
        title.textContent = labels[scope.key] || scope.label;
        const count = document.createElement("strong");
        count.className = "admin-coverage-count";
        count.textContent = scope.rankedCount + " / " + scope.target;
        head.append(title, count);

        const progress = document.createElement("progress");
        progress.className = "admin-coverage-progress";
        progress.max = scope.target;
        progress.value = Math.min(scope.target, scope.rankedCount);
        progress.setAttribute("aria-label", (labels[scope.key] || scope.label) + " ranking coverage");

        const remaining = document.createElement("p");
        remaining.className = "admin-coverage-remaining";
        remaining.textContent = scope.remaining > 0
          ? scope.remaining + " more ranked entries needed"
          : "Target reached";
        const family = document.createElement("p");
        family.className = "admin-coverage-meta";
        family.textContent = (scope.excludedRankEntries || 0) + " recorded rank fields excluded · family/group-linked or missing dated personal wealth";

        const candidateHeading = document.createElement("h4");
        candidateHeading.textContent = "Unranked research leads (" + (scope.candidates || []).length + ")";
        const candidateList = document.createElement("ul");
        candidateList.className = "admin-candidate-list";
        (scope.candidates || []).slice(0, 8).forEach(candidate => {
          const item = document.createElement("li");
          const name = document.createElement("strong");
          name.textContent = candidate.name;
          const detail = document.createElement("small");
          const notes = [candidate.location, candidate.sourceCount + " HTTPS sources",
            candidate.excludedRankReason || (candidate.hasWealthEstimate ? "dated estimate recorded" : "personal wealth estimate not established"),
            candidate.familyLinked ? "family/group-linked" : ""].filter(Boolean);
          detail.textContent = notes.join(" · ");
          item.append(name, detail);
          candidateList.append(item);
        });
        if (!(scope.candidates || []).length) {
          const empty = document.createElement("li");
          empty.className = "admin-muted";
          empty.textContent = "No unranked research leads in the current published release.";
          candidateList.append(empty);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-outline";
        button.textContent = "Open person records";
        button.addEventListener("click", () => {
          setSection("records-panel");
          setRecordType("person");
        });
        card.append(head, progress, remaining, family, candidateHeading, candidateList, button);
        grid.append(card);
      });
      const note = document.createElement("p");
      note.className = "admin-coverage-policy";
      note.textContent = result.policy || "Candidates do not count toward a ranking until evidence review, rank verification and a reviewed repository release are complete.";
      grid.append(note);
      await appendHistoricalRegionalLeads(grid);
    } catch (error) {
      summary.textContent = error.message;
      setStatus(error.message, true);
    }
  }

  function recordTemplate(type) {
    if (type === "person") return {
      slug: "",
      name: "",
      status: "published",
      country: "",
      state: "",
      city: "",
      industry: "",
      position: "",
      organization: "",
      estimated_net_worth: null,
      currency: "",
      as_of_date: "",
      wealth_scope: "individual",
      sources: []
    };
    if (type === "company") return {
      slug: "",
      name: "",
      industry: "",
      country: "",
      description: "",
      sources: []
    };
    if (type === "country") return { name: "", iso3: "", sources: [] };
    return {
      person_slug: "",
      person_name: "",
      company_slug: "",
      relationship: "",
      reported_position: "",
      as_of_date: "",
      basis: "",
      interpretation: "",
      source_url: ""
    };
  }

  function setRecordType(type) {
    state.recordType = type;
    state.activeDraftId = "";
    document.querySelectorAll("[data-record-type]").forEach(button => {
      button.classList.toggle("active", button.dataset.recordType === type);
    });
    loadRecords();
    startNewRecord();
  }

  function startNewRecord() {
    state.activeDraftId = "";
    state.activeRecordKey = "";
    state.recordMode = "create";
    byId("editor-title").textContent = "Add new " + state.recordType;
    byId("record-key").value = "";
    byId("record-key").disabled = false;
    byId("record-json").value = JSON.stringify(recordTemplate(state.recordType), null, 2);
    byId("record-reason").value = "";
    byId("record-save-status").textContent = state.recordType === "country"
      ? "The canonical 195-country list is protected; use Edit on an existing country."
      : "New record. Add source-backed public facts, then Save & Publish Live.";
    byId("save-draft").disabled = state.recordType === "country";
    document.querySelectorAll(".admin-record-item").forEach(item => item.classList.remove("active"));
  }

  function selectRecord(row, itemButton) {
    document.querySelectorAll(".admin-record-item").forEach(item => item.classList.remove("active"));
    itemButton?.classList.add("active");
    state.activeDraftId = "";
    state.activeRecordKey = row.recordKey;
    state.recordMode = "edit";
    byId("editor-title").textContent = "Edit " + (row.name || row.recordKey);
    byId("record-key").value = row.recordKey;
    byId("record-key").disabled = true;
    byId("record-json").value = JSON.stringify(row.payload || {}, null, 2);
    byId("record-reason").value = "";
    byId("record-save-status").textContent = row.isLiveOverride
      ? "Live override · revision " + row.revisionNumber + " · updated " + (row.updatedAt || "just now")
      : "Loaded from immutable release " + (state.activeReleaseId || "");
    byId("save-draft").disabled = false;
  }

  function appendRecordItem(row) {
    const entry = document.createElement("div");
    entry.className = "admin-record-entry";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "admin-record-item";
    button.addEventListener("click", () => selectRecord(row,button));
    const title = document.createElement("strong");
    title.textContent = row.name || row.recordKey;
    const meta = document.createElement("small");
    meta.textContent = [
      row.recordKey,row.country || row.company || "",
      row.industry || row.relationship || "",
      row.isLiveOverride ? "Live override" : "Base release"
    ].filter(Boolean).join(" · ");
    button.append(title,meta);
    entry.append(button);
    if (state.recordType !== "country") {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-outline admin-record-delete";
      remove.textContent = "Delete";
      remove.setAttribute("aria-label","Delete " + (row.name || row.recordKey));
      remove.addEventListener("click",() => deletePublishedRecord(row));
      entry.append(remove);
    }
    return entry;
  }

  async function loadRecords() {
    const list = byId("record-list");
    const count = byId("record-count");
    list.replaceChildren();
    count.textContent = "Loading…";
    const q = byId("record-search").value.trim();
    try {
      const params = new URLSearchParams({ type: state.recordType, limit: "100" });
      if (q) params.set("q", q);
      const result = await api("/api/admin/records?" + params.toString());
      state.records = result.data || [];
      state.activeReleaseId = result.releaseId || state.activeReleaseId;
      count.textContent = state.records.length + " of " + result.total + " live records · release " + result.releaseId;
      if (!state.records.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No matching records. Use Add new to create a live record.";
        list.append(empty);
      }
      state.records.forEach(row => list.append(appendRecordItem(row)));
    } catch (error) {
      count.textContent = error.message;
      setStatus(error.message, true);
    }
  }

  async function savePublishedRecord(event) {
    event.preventDefault();
    const key = byId("record-key").value.trim();
    let payload;
    try { payload = JSON.parse(byId("record-json").value); }
    catch { byId("record-save-status").textContent = "Record JSON is not valid."; return; }
    if ((state.recordType === "person" || state.recordType === "company") && !payload.slug) payload.slug = key;
    if (state.recordType === "person" && !payload.status) payload.status = "published";
    const body = {
      recordType: state.recordType,
      recordKey: key,
      payload,
      operation: "upsert",
      baseReleaseId: state.activeReleaseId,
      changeReason: byId("record-reason").value.trim()
    };
    if (!key) {
      byId("record-save-status").textContent = "Enter a stable record key first.";
      return;
    }
    byId("save-draft").disabled = true;
    byId("record-save-status").textContent = "Publishing live record…";
    try {
      const result = await api("/api/admin/publish-record", { method: "POST", body: JSON.stringify(body) });
      state.activeRecordKey = result.recordKey;
      state.recordMode = "edit";
      byId("record-key").disabled = true;
      byId("editor-title").textContent = "Live · " + (payload.name || result.recordKey);
      byId("record-save-status").replaceChildren();
      const message = document.createElement("span");
      message.textContent = "Saved live · " + result.operation + " · revision " + result.revisionNumber + " ";
      byId("record-save-status").append(message);
      if (result.publicUrl) {
        const link = document.createElement("a");
        link.href = result.publicUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Open public profile";
        byId("record-save-status").append(link);
      }
      setStatus("Record published to the live website data layer.");
      await Promise.all([loadRecords(),loadOverview()]);
    } catch (error) {
      byId("record-save-status").textContent = error.message;
      setStatus(error.message, true);
    } finally {
      byId("save-draft").disabled = false;
    }
  }

  async function deletePublishedRecord(row) {
    const label = row.name || row.recordKey;
    if (!window.confirm("Remove " + label + " from the public website? The record will be soft-deleted and retained in the audit trail.")) return;
    const reason = window.prompt("Reason for removing this public record (minimum 8 characters):");
    if (!reason || reason.trim().length < 8) return;
    try {
      const result = await api("/api/admin/publish-record", {
        method: "POST",
        body: JSON.stringify({
          recordType: state.recordType,
          recordKey: row.recordKey,
          operation: "delete",
          baseReleaseId: state.activeReleaseId,
          changeReason: reason.trim()
        })
      });
      setStatus("Record removed from public API lists. Audit history retained.");
      if (state.activeRecordKey === row.recordKey) startNewRecord();
      await Promise.all([loadRecords(),loadOverview()]);
    } catch (error) {
      setStatus(error.message, true);
    }
  }

  async function loadDrafts() {
    const host = byId("draft-list");
    host.textContent = "Loading editorial drafts…";
    try {
      const result = await api("/api/admin/drafts");
      state.drafts = result.data || [];
      host.replaceChildren();
      if (!state.drafts.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No editorial drafts yet.";
        host.append(empty);
        return;
      }
      state.drafts.forEach(draft => {
        const row = document.createElement("div");
        row.className = "admin-draft-row";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = draft.record_type + " · " + draft.record_key;
        const meta = document.createElement("small");
        meta.textContent = "Updated " + draft.updated_at + " · " + draft.created_by + " · " + draft.change_reason;
        const badge = document.createElement("span");
        badge.className = "admin-status-pill " + draft.status;
        badge.textContent = draft.status.replace(/_/g, " ");
        info.append(title, meta, badge);
        const actions = document.createElement("div");
        actions.className = "admin-inline-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "button button-outline";
        edit.textContent = "Edit draft";
        edit.addEventListener("click", () => openDraft(draft));
        actions.append(edit);
        if (draft.status === "draft") {
          const review = document.createElement("button");
          review.type = "button";
          review.className = "button button-gold";
          review.textContent = "Ready for export";
          review.addEventListener("click", () => reviewDraft(draft.draft_id));
          actions.append(review);
        }
        row.append(info, actions);
        host.append(row);
      });
    } catch (error) {
      host.textContent = error.message;
    }
  }

  function openDraft(draft) {
    setSection("records-panel");
    state.recordType = draft.record_type;
    state.activeDraftId = draft.draft_id;
    state.activeRecordKey = draft.record_key;
    state.recordMode = "edit";
    state.activeReleaseId = draft.base_release_id || state.activeReleaseId;
    document.querySelectorAll("[data-record-type]").forEach(button => {
      button.classList.toggle("active", button.dataset.recordType === state.recordType);
    });
    byId("editor-title").textContent = "Draft " + draft.draft_id;
    byId("record-key").value = draft.record_key;
    byId("record-json").value = JSON.stringify(draft.payload || {}, null, 2);
    byId("record-reason").value = draft.change_reason || "";
    byId("record-key").disabled = false;
    byId("save-draft").disabled = false;
    byId("record-save-status").textContent = "Draft loaded. Save & Publish Live applies this version to the public data layer and records an audit entry.";
    loadRecords();
  }

  async function reviewDraft(draftId) {
    const note = window.prompt("What evidence and checks were reviewed before marking this draft ready for export?");
    if (!note || note.trim().length < 8) return;
    try {
      await api("/api/admin/draft-review", {
        method: "POST",
        body: JSON.stringify({ draftId, status: "ready_for_export", reviewNote: note.trim() })
      });
      setStatus("Draft marked ready for repository export. It is not published.");
      loadDrafts();
    } catch (error) {
      setStatus(error.message, true);
    }
  }

  async function exportDrafts() {
    try {
      const result = await api("/api/admin/drafts-export");
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "richlist-reviewed-editorial-drafts.json";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatus("Reviewed draft bundle exported. Apply it through a GitHub pull request; the live site is unchanged.");
    } catch (error) {
      setStatus(error.message, true);
    }
  }

  function assetFormValues() {
    return {
      assetId: state.selectedAssetId,
      assetPath: byId("asset-path").value.trim(),
      originalName: byId("asset-name").value.trim(),
      mimeType: byId("asset-mime").value,
      byteSize: Number(byId("asset-size").value),
      sha256: byId("asset-sha").value.trim(),
      recordType: byId("asset-record-type").value,
      recordKey: byId("asset-record-key").value.trim(),
      sourceUrl: byId("asset-source").value.trim(),
      rightsHolder: byId("asset-holder").value.trim(),
      licenseName: byId("asset-license").value.trim(),
      licenseUrl: byId("asset-license-url").value.trim(),
      attributionText: byId("asset-attribution").value.trim(),
      permissionEvidenceUrl: byId("asset-permission-url").value.trim(),
      permissionStatus: byId("asset-rights").value,
      redistributionAllowed: byId("asset-redistribution").checked,
      commercialUseAllowed: byId("asset-commercial").checked,
      notes: byId("asset-notes").value.trim(),
      changeReason: byId("asset-reason").value.trim()
    };
  }

  function fillAssetForm(asset) {
    state.selectedAssetId = asset.asset_id;
    byId("asset-id").value = asset.asset_id;
    byId("asset-path").value = asset.asset_path || "";
    byId("asset-name").value = asset.original_name || "";
    byId("asset-mime").value = asset.mime_type || "image/jpeg";
    byId("asset-size").value = asset.byte_size || "";
    byId("asset-sha").value = asset.sha256 || "";
    byId("asset-record-type").value = asset.record_type || "";
    byId("asset-record-key").value = asset.record_key || "";
    byId("asset-source").value = asset.source_url || "";
    byId("asset-holder").value = asset.rights_holder || "";
    byId("asset-license").value = asset.license_name || "";
    byId("asset-license-url").value = asset.license_url || "";
    byId("asset-attribution").value = asset.attribution_text || "";
    byId("asset-permission-url").value = asset.permission_evidence_url || "";
    byId("asset-rights").value = asset.permission_status || "verified";
    byId("asset-redistribution").checked = Number(asset.redistribution_allowed) === 1;
    byId("asset-commercial").checked = Number(asset.commercial_use_allowed) === 1;
    byId("asset-notes").value = asset.notes || "";
    byId("asset-reason").value = "Updated rights review and repository asset metadata.";
    byId("asset-save-status").textContent = "Editing rights metadata for " + asset.asset_id;
  }

  function resetAssetForm() {
    state.selectedAssetId = "";
    byId("asset-form").reset();
    byId("asset-id").value = "";
    byId("asset-redistribution").checked = true;
    byId("asset-save-status").textContent = "New asset metadata";
  }

  async function loadAssets() {
    const host = byId("asset-list");
    host.textContent = "Loading first-party asset registry…";
    try {
      const result = await api("/api/admin/assets");
      state.assets = result.data || [];
      host.replaceChildren();
      if (!state.assets.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No first-party assets are registered yet. Add a rights-cleared file through a reviewed repository change, then register its checksum and licence metadata above.";
        host.append(empty);
        return;
      }
      state.assets.forEach(asset => {
        const row = document.createElement("div");
        row.className = "admin-asset-row";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = asset.original_name;
        const meta = document.createElement("small");
        meta.textContent = asset.asset_path + " · " + asset.license_name + " · " + asset.permission_status;
        info.append(title, meta);
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "button button-outline";
        edit.textContent = "Edit rights";
        edit.addEventListener("click", () => fillAssetForm(asset));
        row.append(info, edit);
        host.append(row);
      });
    } catch (error) {
      host.textContent = error.message;
    }
  }

  async function saveAsset(event) {
    event.preventDefault();
    const values = assetFormValues();
    const isEdit = Boolean(values.assetId);
    try {
      await api("/api/admin/assets", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(values)
      });
      byId("asset-save-status").textContent = isEdit ? "Rights metadata updated." : "Rights metadata registered.";
      setStatus("Asset rights record saved. Binary file storage remains in the repository; no external asset host was enabled.");
      await loadAssets();
      resetAssetForm();
    } catch (error) {
      byId("asset-save-status").textContent = error.message;
      setStatus(error.message, true);
    }
  }


  function displayDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toLocaleString() : String(value);
  }

  function makeTable(headers, rows) {
    const table = document.createElement("table");
    table.className = "admin-table";
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    headers.forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      headRow.append(th);
    });
    head.append(headRow);
    const body = document.createElement("tbody");
    rows.forEach(values => {
      const tr = document.createElement("tr");
      values.forEach(value => {
        const td = document.createElement("td");
        td.textContent = value == null || value === "" ? "—" : String(value);
        tr.append(td);
      });
      body.append(tr);
    });
    table.append(head, body);
    return table;
  }

  async function loadOverview() {
    const cards = byId("overview-cards");
    const recent = byId("overview-recent");
    cards.textContent = "Loading platform overview…";
    recent.textContent = "Loading activity…";
    try {
      const [overview, activity] = await Promise.all([
        api("/api/admin/overview"),
        api("/api/admin/audit?limit=8")
      ]);
      cards.replaceChildren();
      const values = [
        ["People", overview.counts.people],
        ["Companies", overview.counts.companies],
        ["Countries", overview.counts.countries],
        ["Ownership links", overview.counts.ownership],
        ["Open drafts", overview.drafts.open],
        ["Registered assets", overview.assets.total],
        ["Published events", overview.events.published],
        ["API requests · 24h", overview.metrics.requests24h]
      ];
      values.forEach(([label, value]) => cards.append(makeMetricCard(label, value)));
      const meta = document.createElement("p");
      meta.className = "admin-muted admin-release-meta";
      meta.textContent = "Active release " + overview.release.id + " · imported " + displayDate(overview.release.importedAt) +
        " · metrics collection " + (overview.metrics.collectionEnabled ? "enabled" : "disabled");
      cards.append(meta);
      recent.replaceChildren();
      const rows = activity.data || [];
      if (!rows.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No admin actions have been recorded yet.";
        recent.append(empty);
      } else {
        recent.append(makeTable(
          ["When", "Actor", "Action", "Record", "Reason"],
          rows.map(row => [displayDate(row.created_at), row.actor, row.action, [row.entity_type, row.entity_key].filter(Boolean).join(" · "), row.reason])
        ));
      }
      setStatus("Admin session verified. Published research remains protected; edits require review before release.");
    } catch (error) {
      cards.textContent = error.message;
      recent.textContent = "Activity is unavailable until admin access is configured.";
      setStatus(error.message, true);
    }
  }

  async function loadAudit() {
    const host = byId("audit-table");
    host.textContent = "Loading audit history…";
    try {
      const result = await api("/api/admin/audit?limit=100");
      const rows = result.data || [];
      host.replaceChildren();
      if (!rows.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No admin audit entries have been recorded yet.";
        host.append(empty);
        return;
      }
      host.append(makeTable(
        ["When", "Actor", "Action", "Entity", "Key", "Reason", "Log type"],
        rows.map(row => [displayDate(row.created_at), row.actor, row.action, row.entity_type, row.entity_key, row.reason, row.source])
      ));
    } catch (error) {
      host.textContent = error.message;
    }
  }

  function localDateTimeToIso(value, timeZone) {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) throw new Error("Enter a valid event date and time.");
    const target = match.slice(1).map(Number);
    const targetUtc = Date.UTC(target[0], target[1] - 1, target[2], target[3], target[4], 0);
    let candidate = targetUtc;
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    });
    for (let attempt = 0; attempt < 4; attempt++) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate))
        .filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
      const representedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
      const difference = targetUtc - representedUtc;
      candidate += difference;
      if (difference === 0) break;
    }
    return new Date(candidate).toISOString();
  }

  function isoToLocalDateTime(value, timeZone) {
    if (!value) return "";
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const parts = Object.fromEntries(formatter.formatToParts(new Date(value))
      .filter(part => part.type !== "literal").map(part => [part.type, part.value]));
    return parts.year + "-" + parts.month + "-" + parts.day + "T" + parts.hour + ":" + parts.minute;
  }

  function resetEventForm() {
    state.activeEventId = "";
    byId("event-form").reset();
    byId("event-id").value = "";
    byId("event-timezone").value = "Asia/Kolkata";
    byId("event-status").value = "draft";
    byId("event-editor-title").textContent = "Add an event";
    byId("event-save-status").textContent = "New event draft. Add two independent HTTPS source links before publishing.";
  }

  function fillEventForm(event) {
    state.activeEventId = event.event_id;
    byId("event-id").value = event.event_id;
    byId("event-person").value = event.person_slug || "";
    byId("event-title").value = event.title || "";
    byId("event-description").value = event.description || "";
    byId("event-timezone").value = event.time_zone || "UTC";
    byId("event-start").value = isoToLocalDateTime(event.starts_at, byId("event-timezone").value);
    byId("event-end").value = isoToLocalDateTime(event.ends_at, byId("event-timezone").value);
    byId("event-venue").value = event.venue || "";
    byId("event-location").value = event.location || "";
    byId("event-status").value = event.status || "draft";
    byId("event-url").value = event.event_url || "";
    byId("event-source-name").value = event.source_name || "";
    byId("event-source-url").value = event.source_url || "";
    byId("event-reason").value = "Updated after checking the official event page and verification source.";
    byId("event-editor-title").textContent = "Edit " + (event.title || event.event_id);
    byId("event-save-status").textContent = "Editing " + event.event_id + ". Saving creates a new audit entry.";
  }

  async function loadEvents() {
    const host = byId("event-list");
    const count = byId("event-count");
    host.replaceChildren();
    count.textContent = "Loading events…";
    try {
      const [eventsResult, peopleResult] = await Promise.all([
        api("/api/admin/person-events"),
        api("/api/admin/records?type=person&limit=100")
      ]);
      state.events = eventsResult.events || [];
      const datalist = byId("event-people");
      datalist.replaceChildren();
      (peopleResult.data || []).forEach(person => {
        const option = document.createElement("option");
        option.value = person.recordKey;
        option.label = person.name || person.recordKey;
        datalist.append(option);
      });
      count.textContent = state.events.length + " event records";
      if (!state.events.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No events yet. Add an evidence-backed event using the form.";
        host.append(empty);
      }
      state.events.forEach(event => {
        const row = document.createElement("div");
        row.className = "admin-event-row";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = event.title;
        const meta = document.createElement("small");
        meta.textContent = event.person_slug + " · " + displayDate(event.starts_at) + " · " + event.status;
        info.append(title, meta);
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "button button-outline";
        edit.textContent = "Edit event";
        edit.addEventListener("click", () => fillEventForm(event));
        row.append(info, edit);
        host.append(row);
      });
    } catch (error) {
      count.textContent = error.message;
      setStatus(error.message, true);
    }
  }

  async function saveEvent(event) {
    event.preventDefault();
    const timeZone = byId("event-timezone").value.trim();
    let startsAt, endsAt;
    try {
      startsAt = localDateTimeToIso(byId("event-start").value, timeZone);
      endsAt = localDateTimeToIso(byId("event-end").value, timeZone);
    } catch (error) {
      byId("event-save-status").textContent = error.message;
      return;
    }
    const body = {
      eventId: state.activeEventId || undefined,
      personSlug: byId("event-person").value.trim(),
      title: byId("event-title").value.trim(),
      description: byId("event-description").value.trim(),
      startsAt,
      endsAt,
      timeZone,
      venue: byId("event-venue").value.trim(),
      location: byId("event-location").value.trim(),
      status: byId("event-status").value,
      eventUrl: byId("event-url").value.trim(),
      sourceName: byId("event-source-name").value.trim(),
      sourceUrl: byId("event-source-url").value.trim(),
      changeReason: byId("event-reason").value.trim()
    };
    byId("event-save").disabled = true;
    byId("event-save-status").textContent = "Saving event and audit record…";
    try {
      const result = await api("/api/admin/person-events", {method:"POST", body:JSON.stringify(body)});
      byId("event-save-status").textContent = (result.note || "Event saved.") +
        (result.auditLogged === false ? " Warning: audit entry could not be saved." : " Audit logged.");
      setStatus(result.auditLogged === false ? "Event saved, but its audit entry needs attention." : "Event saved with an audit record.");
      resetEventForm();
      await Promise.all([loadEvents(), loadOverview(), loadAudit()]);
    } catch (error) {
      byId("event-save-status").textContent = error.message;
      setStatus(error.message, true);
    } finally {
      byId("event-save").disabled = false;
    }
  }

  function makeMetricCard(label, value) {
    const card = document.createElement("div");
    card.className = "admin-metric-card";
    const strong = document.createElement("strong");
    strong.textContent = String(value);
    const span = document.createElement("span");
    span.textContent = label;
    card.append(strong, span);
    return card;
  }

  async function loadMetrics() {
    const summary = byId("metrics-summary");
    const table = byId("metrics-table");
    summary.replaceChildren();
    table.textContent = "Loading API metrics…";
    try {
      const hours = byId("metrics-hours").value;
      const result = await api("/api/admin/metrics?hours=" + encodeURIComponent(hours));
      summary.append(
        makeMetricCard("API requests", result.summary.requests),
        makeMetricCard("Average response ms", result.summary.averageMs),
        makeMetricCard("Maximum response ms", result.summary.maxMs)
      );
      table.replaceChildren();
      if (!result.routes.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No API measurements in this period yet.";
        table.append(empty);
        return;
      }
      const tableNode = document.createElement("table");
      tableNode.className = "admin-table";
      const head = document.createElement("thead");
      const headRow = document.createElement("tr");
      ["API route group","Method","Status","Requests","Average ms","Max ms"].forEach(label => {
        const th = document.createElement("th"); th.textContent = label; headRow.append(th);
      });
      head.append(headRow);
      const body = document.createElement("tbody");
      result.routes.forEach(row => {
        const tr = document.createElement("tr");
        [row.route_key,row.method,row.status_code,row.requests,row.avg_ms,row.max_ms].forEach(value => {
          const td = document.createElement("td"); td.textContent = String(value); tr.append(td);
        });
        body.append(tr);
      });
      tableNode.append(head, body);
      table.append(tableNode);
    } catch (error) {
      table.textContent = error.message;
    }
  }

  document.querySelectorAll(".admin-tab").forEach(button => {
    button.addEventListener("click", () => setSection(button.dataset.panel));
  });
  document.querySelectorAll("[data-open-panel]").forEach(button => {
    button.addEventListener("click", () => setSection(button.dataset.openPanel));
  });
  byId("overview-refresh").addEventListener("click", loadOverview);
  byId("coverage-refresh").addEventListener("click", loadRankingCoverage);
  byId("events-refresh").addEventListener("click", loadEvents);
  byId("event-form").addEventListener("submit", saveEvent);
  byId("event-new").addEventListener("click", resetEventForm);
  byId("audit-refresh").addEventListener("click", loadAudit);
  document.querySelectorAll("[data-record-type]").forEach(button => {
    button.addEventListener("click", () => setRecordType(button.dataset.recordType));
  });
  byId("record-form").addEventListener("submit", savePublishedRecord);
  byId("record-search").addEventListener("input", () => {
    clearTimeout(window.__richlistAdminSearch);
    window.__richlistAdminSearch = setTimeout(loadRecords, 220);
  });
  byId("records-refresh").addEventListener("click", loadRecords);
  byId("new-record").addEventListener("click", startNewRecord);
  byId("drafts-refresh").addEventListener("click", loadDrafts);
  byId("drafts-export").addEventListener("click", exportDrafts);
  byId("asset-form").addEventListener("submit", saveAsset);
  byId("asset-reset").addEventListener("click", resetAssetForm);
  byId("assets-refresh").addEventListener("click", loadAssets);
  byId("metrics-refresh").addEventListener("click", loadMetrics);
  byId("metrics-hours").addEventListener("change", loadMetrics);

  (async () => {
    try {
      await api("/api/admin/records?type=person&limit=1");
      setStatus("Admin session verified. You can add, edit and soft-delete public records; each change is audited.");
      await Promise.all([loadOverview(), loadRecords(), loadDrafts()]);
    } catch (error) {
      setStatus(error.message + " If you need to sign in, use the Account / sign in link above; the signed-in email must be on the private admin allowlist.", true);
    }
  })();
})();
