(() => {
  const byId = id => document.getElementById(id);
  const statusNode = byId("claim-admin-status");

  function status(message, error = false) {
    statusNode.textContent = message;
    statusNode.classList.toggle("is-error", error);
  }
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = String(text);
    return element;
  }
  function link(url, label) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") return node("span", "profile-meta", "Invalid proof URL");
      const anchor = node("a", "text-link", label || parsed.hostname);
      anchor.href = parsed.href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer nofollow";
      return anchor;
    } catch {
      return node("span", "profile-meta", "Invalid URL");
    }
  }
  async function api(path, options = {}) {
    const response = await fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: options.body ? { "content-type": "application/json" } : {},
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) status("Sign in with the RICHLIST admin account.", true);
      else if (response.status === 403) status("This account is not authorised for RICHLIST administration.", true);
      else status(data.error || "Admin request failed.", true);
      throw new Error(data.error || "Admin request failed.");
    }
    return data;
  }
  async function reviewClaim(claim, action, codeInput, noteInput) {
    const code = codeInput?.value.trim() || "";
    const note = noteInput.value.trim();
    if (note.length < 8) {
      status("Add a review note of at least 8 characters.", true);
      return;
    }
    if (action === "verify" && !code) {
      status("Enter the exact one-time code visible at the submitted proof URL.", true);
      return;
    }
    try {
      const result = await api("/api/admin/profile-claims", {
        method: "POST",
        body: { claimId: claim.claim_id, action, verificationCode: code, reviewNote: note }
      });
      status(result.note || ("Claim " + result.status + "."));
      await loadClaims();
    } catch (error) {
      status(error.message, true);
    }
  }
  function renderClaim(claim) {
    const card = node("article", "claim-admin-card");
    const heading = node("div", "claim-admin-card-heading");
    const title = node("h3", "", claim.person_name || claim.person_slug);
    const state = node("span", "claim-admin-state", claim.status.replaceAll("_", " "));
    heading.append(title, state);
    card.append(heading);
    const profileUrl = "/" + encodeURIComponent(claim.person_slug);
    card.append(node("p", "profile-meta", "Profile: " + profileUrl));
    card.append(node("p", "profile-meta", "Claimant: " + claim.claimant_name + " · " + claim.claimant_email));
    card.append(node("p", "profile-meta", "Type: " + claim.claim_type + (claim.representative_role ? " · " + claim.representative_role : "")));
    card.append(node("p", "profile-meta", "Reason: " + claim.claim_reason));
    card.append(link(claim.official_url, "Open official proof URL ↗"));
    card.append(node("p", "profile-meta", "Submitted: " + new Date(Number(claim.submitted_at) * 1000).toLocaleString() + " · Code expires: " + new Date(Number(claim.expires_at) * 1000).toLocaleString()));
    if (claim.review_note) card.append(node("p", "profile-meta", "Previous review note: " + claim.review_note));

    const note = node("textarea", "claim-admin-note");
    note.rows = 2;
    note.maxLength = 800;
    note.placeholder = "Review note: evidence checked, identity / authority basis, decision reason (minimum 8 characters).";
    if (claim.status === "pending_verification") {
      const code = node("input", "claim-admin-code");
      code.type = "text";
      code.autocomplete = "off";
      code.placeholder = "Enter exact code visible on official URL";
      const controls = node("div", "claim-admin-actions");
      const verify = node("button", "button button-gold", "Verify claim");
      verify.type = "button";
      verify.addEventListener("click", () => reviewClaim(claim,"verify",code,note));
      const reject = node("button", "button button-outline", "Reject claim");
      reject.type = "button";
      reject.addEventListener("click", () => reviewClaim(claim,"reject",null,note));
      controls.append(verify,reject);
      card.append(code,note,controls);
    } else if (claim.status === "verified") {
      const revoke = node("button", "button button-outline", "Revoke verification");
      revoke.type = "button";
      revoke.addEventListener("click", () => reviewClaim(claim,"revoke",null,note));
      card.append(note,revoke);
    }
    return card;
  }
  async function loadClaims() {
    const list = byId("admin-claim-list");
    list.replaceChildren(node("p","profile-meta","Loading claims…"));
    try {
      const result = await api("/api/admin/profile-claims?status=" + encodeURIComponent(byId("admin-claim-filter").value));
      list.replaceChildren();
      if (!result.claims.length) list.append(node("p","profile-meta","No claims in this status."));
      result.claims.forEach(item => list.append(renderClaim(item)));
      status(result.claims.length + " profile claims loaded.");
    } catch (error) {
      list.replaceChildren(node("p","profile-meta",error.message));
    }
  }
  function renderEdit(edit) {
    const card = node("article","claim-admin-card");
    const heading = node("div","claim-admin-card-heading");
    heading.append(node("h3","",edit.person_slug),node("span","claim-admin-state",edit.status.replaceAll("_"," ")));
    card.append(heading);
    card.append(node("p","profile-meta","Submitted by: " + edit.requester_email + " · " + new Date(Number(edit.created_at)*1000).toLocaleString()));
    card.append(node("p","profile-meta","Reason: " + edit.change_reason));
    const pre = node("pre","claim-admin-json",JSON.stringify(edit.fields,null,2));
    card.append(pre);
    const sources = node("div","claim-admin-sources");
    edit.sourceUrls.forEach((url,index) => sources.append(link(url,"Evidence " + (index+1) + " ↗")));
    card.append(sources);
    if (edit.editorial_draft_id) card.append(node("p","profile-meta","Editorial draft: " + edit.editorial_draft_id));
    if (edit.status === "pending") {
      const note = node("textarea","claim-admin-note");
      note.rows = 2;
      note.maxLength = 800;
      note.placeholder = "Explain what you checked and why this should be forwarded or rejected.";
      const controls = node("div","claim-admin-actions");
      const forward = node("button","button button-gold","Send to editorial draft queue");
      forward.type = "button";
      forward.addEventListener("click",() => reviewEdit(edit,"forward_to_editorial",note));
      const reject = node("button","button button-outline","Reject suggestion");
      reject.type = "button";
      reject.addEventListener("click",() => reviewEdit(edit,"reject",note));
      controls.append(forward,reject);
      card.append(note,controls);
    }
    return card;
  }
  async function reviewEdit(edit,action,noteInput) {
    const reviewNote = noteInput.value.trim();
    if (reviewNote.length < 8) return status("Add a review note of at least 8 characters.",true);
    try {
      const result = await api("/api/admin/profile-edits",{
        method:"POST",
        body:{editId:edit.edit_id,action,reviewNote}
      });
      status(result.note || ("Edit request " + result.status + "."));
      await loadEdits();
    } catch(error) {
      status(error.message,true);
    }
  }
  async function loadEdits() {
    const list = byId("admin-edit-list");
    list.replaceChildren(node("p","profile-meta","Loading changes…"));
    try {
      const result = await api("/api/admin/profile-edits?status=" + encodeURIComponent(byId("admin-edit-filter").value));
      list.replaceChildren();
      if (!result.edits.length) list.append(node("p","profile-meta","No edit requests in this status."));
      result.edits.forEach(item => list.append(renderEdit(item)));
      status(result.edits.length + " profile change requests loaded.");
    } catch (error) {
      list.replaceChildren(node("p","profile-meta",error.message));
    }
  }
  byId("refresh-claims").addEventListener("click",loadClaims);
  byId("refresh-edits").addEventListener("click",loadEdits);
  byId("admin-claim-filter").addEventListener("change",loadClaims);
  byId("admin-edit-filter").addEventListener("change",loadEdits);
  Promise.all([loadClaims(),loadEdits()]).catch(() => {});
})();
