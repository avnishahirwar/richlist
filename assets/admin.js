(() => {
  const byId = id => document.getElementById(id);
  const state = {
    recordType: "person",
    records: [],
    drafts: [],
    assets: [],
    activeDraftId: "",
    selectedAssetId: ""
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
    if (panelId === "drafts-panel") loadDrafts();
    if (panelId === "assets-panel") loadAssets();
    if (panelId === "metrics-panel") loadMetrics();
  }

  function setRecordType(type) {
    state.recordType = type;
    state.activeDraftId = "";
    document.querySelectorAll("[data-record-type]").forEach(button => {
      button.classList.toggle("active", button.dataset.recordType === type);
    });
    byId("editor-title").textContent = "New " + type + " draft";
    byId("record-key").value = "";
    byId("record-key").disabled = false;
    byId("record-json").value = "{}";
    byId("record-reason").value = "";
    byId("record-save-status").textContent = "";
    loadRecords();
  }

  function appendRecordItem(row) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "admin-record-item";
    button.addEventListener("click", () => {
      document.querySelectorAll(".admin-record-item").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      state.activeDraftId = "";
      byId("editor-title").textContent = row.name || row.recordKey;
      byId("record-key").value = row.recordKey;
      byId("record-key").disabled = false;
      byId("record-json").value = JSON.stringify(row.payload || {}, null, 2);
      byId("record-reason").value = "";
      byId("record-save-status").textContent = "Loaded from published release " + (row.releaseId || "");
    });
    const title = document.createElement("strong");
    title.textContent = row.name || row.recordKey;
    const meta = document.createElement("small");
    meta.textContent = [row.recordKey, row.country || row.company || "", row.industry || row.relationship || ""].filter(Boolean).join(" · ");
    button.append(title, meta);
    return button;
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
      count.textContent = state.records.length + " of " + result.total + " records in release " + result.releaseId;
      if (!state.records.length) {
        const empty = document.createElement("p");
        empty.className = "admin-muted";
        empty.textContent = "No matching records. Use New draft to prepare a new record.";
        list.append(empty);
      }
      state.records.forEach(row => list.append(appendRecordItem(row)));
    } catch (error) {
      count.textContent = error.message;
      setStatus(error.message, true);
    }
  }

  async function saveDraft(event) {
    event.preventDefault();
    const key = byId("record-key").value.trim();
    let payload;
    try { payload = JSON.parse(byId("record-json").value); }
    catch { byId("record-save-status").textContent = "Record JSON is not valid."; return; }
    const body = {
      recordType: state.recordType,
      recordKey: key,
      payload,
      changeReason: byId("record-reason").value.trim()
    };
    if (state.activeDraftId) body.draftId = state.activeDraftId;
    byId("save-draft").disabled = true;
    byId("record-save-status").textContent = "Saving private draft…";
    try {
      const result = await api("/api/admin/drafts", { method: "POST", body: JSON.stringify(body) });
      state.activeDraftId = result.draftId;
      byId("record-save-status").textContent = "Saved draft " + result.draftId + ". Public data unchanged.";
      setStatus("Editorial draft saved. It is not published.");
      loadDrafts();
    } catch (error) {
      byId("record-save-status").textContent = error.message;
      setStatus(error.message, true);
    } finally {
      byId("save-draft").disabled = false;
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
    document.querySelectorAll("[data-record-type]").forEach(button => {
      button.classList.toggle("active", button.dataset.recordType === state.recordType);
    });
    byId("editor-title").textContent = "Draft " + draft.draft_id;
    byId("record-key").value = draft.record_key;
    byId("record-json").value = JSON.stringify(draft.payload || {}, null, 2);
    byId("record-reason").value = draft.change_reason || "";
    byId("record-save-status").textContent = "Editing saved draft. Save creates an audit revision.";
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
  document.querySelectorAll("[data-record-type]").forEach(button => {
    button.addEventListener("click", () => setRecordType(button.dataset.recordType));
  });
  byId("record-form").addEventListener("submit", saveDraft);
  byId("record-search").addEventListener("input", () => {
    clearTimeout(window.__richlistAdminSearch);
    window.__richlistAdminSearch = setTimeout(loadRecords, 220);
  });
  byId("records-refresh").addEventListener("click", loadRecords);
  byId("new-record").addEventListener("click", () => {
    state.activeDraftId = "";
    byId("editor-title").textContent = "New " + state.recordType + " draft";
    byId("record-key").value = "";
    byId("record-json").value = "{}";
    byId("record-reason").value = "";
    byId("record-save-status").textContent = "New draft. Choose a stable key and provide the full record JSON.";
  });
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
      setStatus("Admin session verified. Published records are read-only; edits are private, versioned drafts.");
      await Promise.all([loadRecords(), loadDrafts()]);
    } catch (error) {
      setStatus(error.message + " If you need to sign in, use the Account / sign in link above; the signed-in email must be on the private admin allowlist.", true);
    }
  })();
})();
