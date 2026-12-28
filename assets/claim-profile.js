(() => {
  const byId = id => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("slug") || "";
  const locale = params.get("lang") === "hi" ? "hi" : "en";
  const hindi = locale === "hi";
  const labels = {
    en: {
      invalid:"This profile link is invalid. Return to the published directory.",
      loading:"Checking your profile claim…",
      closed:"Profile claiming is not open yet. RICHLIST is preparing identity verification and account safeguards. The public profile remains unchanged.",
      signin:"Sign in to continue. Account sign-in confirms the account holder only; it does not prove that you are the person in the profile.",
      verifiedElsewhere:"This profile already has a verified person claim. If the badge is incorrect or needs review, contact RICHLIST editorial.",
      rejected:"Your previous request was not approved. You may submit a new claim with fresh official-channel proof.",
      revoked:"This verification was revoked. Contact RICHLIST editorial before submitting another request.",
      expired:"Your verification code expired. Generate a new claim request.",
      pending:"Your proof is under manual review. Your public profile has not been changed.",
      approved:"Your profile ownership is verified. Submit evidence-backed correction suggestions below.",
      started:"Your one-time code is ready. Publish it on the selected official channel, then paste its public URL below.",
      submitted:"Proof submitted for manual review.",
      correction:"Your correction was submitted to editorial review. It is not published yet.",
      failed:"The request could not be completed. Please try again."
    },
    hi: {
      invalid:"यह प्रोफ़ाइल लिंक सही नहीं है। प्रकाशित डायरेक्टरी पर वापस जाएँ।",
      loading:"प्रोफ़ाइल claim की स्थिति जाँची जा रही है…",
      closed:"प्रोफ़ाइल claim अभी शुरू नहीं हुआ है। RICHLIST पहचान सत्यापन और account सुरक्षा तैयार कर रहा है। सार्वजनिक प्रोफ़ाइल में कोई बदलाव नहीं किया गया है।",
      signin:"जारी रखने के लिए साइन इन करें। Account sign-in केवल account पर नियंत्रण साबित करता है, प्रोफ़ाइल में दिए व्यक्ति की पहचान नहीं।",
      verifiedElsewhere:"इस प्रोफ़ाइल का एक Verified Person claim पहले से मौजूद है। गलत badge या review के लिए RICHLIST Editorial से संपर्क करें।",
      rejected:"आपका पिछला अनुरोध स्वीकार नहीं हुआ। नए आधिकारिक प्रमाण के साथ फिर आवेदन कर सकते हैं।",
      revoked:"यह verification वापस लिया गया है। नया अनुरोध करने से पहले RICHLIST Editorial से संपर्क करें।",
      expired:"आपका verification code समाप्त हो गया है। नया claim request बनाएँ।",
      pending:"आपका प्रमाण manual review में है। सार्वजनिक प्रोफ़ाइल अभी बदली नहीं है।",
      approved:"आपकी प्रोफ़ाइल ownership verify हो गई है। नीचे स्रोत सहित सुधार भेजें।",
      started:"आपका one-time code तैयार है। इसे चुने गए आधिकारिक channel पर प्रकाशित करें, फिर उसका public URL यहाँ दें।",
      submitted:"प्रमाण manual review के लिए भेज दिया गया है।",
      correction:"सुधार editorial review में भेज दिया गया है। अभी प्रकाशित नहीं हुआ है।",
      failed:"अनुरोध पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।"
    }
  };
  const t = key => labels[locale][key] || labels.en[key] || key;
  const show = (id, visible) => byId(id)?.classList.toggle("hidden", !visible);
  const status = (message, error = false) => {
    const node = byId("claim-status");
    if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", error);
  };
  const safeDate = value => {
    const date = new Date(Number(value) * 1000);
    return Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
  };
  const api = async (path, options = {}) => {
    const response = await fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: options.body ? { "content-type": "application/json" } : {},
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || t("failed"));
    return data;
  };

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    status(t("invalid"), true);
    show("claim-start-panel", false);
    return;
  }

  const profileUrl = (locale === "hi" ? "/hi/" : "/") + slug;
  byId("claim-back-link").href = profileUrl;
  byId("claim-person-name").textContent = "RICHLIST · " + slug.replace(/-/g," ");
  const signInNext = window.location.pathname + window.location.search;
  byId("claim-signin-link").href = "./account.html?next=" + encodeURIComponent(signInNext);

  function resetPanels() {
    ["claim-signin-panel","claim-start-panel","claim-proof-panel","claim-pending-panel","claim-verified-panel"]
      .forEach(id => show(id,false));
  }

  function renderHistory(items) {
    const host = byId("claim-change-history");
    host.replaceChildren();
    if (!items?.length) {
      const empty = document.createElement("p");
      empty.className = "admin-note";
      empty.textContent = hindi ? "अभी कोई correction request नहीं है।" : "You have not submitted any correction requests yet.";
      host.append(empty);
      return;
    }
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "admin-draft-row";
      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = item.field_key.replace(/_/g," ");
      const meta = document.createElement("small");
      meta.textContent = new Date(Number(item.created_at)*1000).toLocaleString() + " · " + item.status.replace(/_/g," ");
      const value = document.createElement("p");
      value.className = "admin-note";
      value.textContent = item.proposed_value;
      info.append(title,meta,value);
      const link = document.createElement("a");
      link.className = "text-link";
      link.href = item.evidence_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer nofollow";
      link.textContent = "Evidence ↗";
      row.append(info,link);
      host.append(row);
    });
  }

  async function load() {
    status(t("loading"));
    resetPanels();
    const auth = await api("/api/auth/me");
    const data = await api("/api/profile-claims?slug=" + encodeURIComponent(slug));
    if (!data.enabled) {
      status(t("closed"));
      return;
    }
    if (!auth.user) {
      status(t("signin"));
      show("claim-signin-panel",true);
      return;
    }

    const claim = data.myClaim;
    if (data.verifiedPerson && claim?.status !== "approved") {
      status(t("verifiedElsewhere"));
      return;
    }
    if (!claim || ["rejected","revoked","expired"].includes(claim.status)) {
      status(claim?.status ? t(claim.status) : (hindi ? "यह दावा केवल प्रोफ़ाइल में दिए व्यक्ति द्वारा किया जा सकता है।" : "Only the person shown in this profile can submit a claim."));
      show("claim-start-panel",true);
      return;
    }
    if (claim.status === "awaiting_proof") {
      status(t("started"));
      byId("claim-challenge-code").textContent = claim.challengeCode;
      byId("claim-expiry").textContent = (hindi ? "समाप्ति: " : "Expires: ") + safeDate(claim.expiresAt);
      byId("claim-proof-url").value = claim.proofUrl || "";
      show("claim-proof-panel",true);
      return;
    }
    if (claim.status === "pending_review") {
      status(t("pending"));
      byId("claim-proof-submitted").textContent = claim.proofUrl || "";
      show("claim-pending-panel",true);
      return;
    }
    if (claim.status === "approved") {
      status(t("approved"));
      show("claim-verified-panel",true);
      renderHistory(data.myChanges || []);
    }
  }

  byId("claim-start-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = byId("claim-start-button");
    button.disabled = true;
    try {
      const data = await api("/api/profile-claims", {
        method:"POST",
        body:{
          personSlug:slug,
          proofMethod:byId("claim-method").value,
          claimantIsSubject:byId("claim-self-confirm").checked,
          confirmAccurate:byId("claim-accuracy-confirm").checked
        }
      });
      byId("claim-challenge-code").textContent = data.challengeCode || "";
      byId("claim-expiry").textContent = data.expiresAt ? "Expires: " + safeDate(data.expiresAt) : "";
      status(t("started"));
      show("claim-start-panel",false);
      show("claim-proof-panel",true);
    } catch (error) {
      status(error.message || t("failed"),true);
    } finally {
      button.disabled = false;
    }
  });

  byId("claim-proof-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    try {
      await api("/api/profile-claims/proof", {
        method:"POST",
        body:{
          claimId: currentClaimId(),
          proofUrl:byId("claim-proof-url").value.trim()
        }
      });
      status(t("submitted"));
      await load();
    } catch (error) {
      status(error.message || t("failed"),true);
    } finally {
      button.disabled = false;
    }
  });

  function currentClaimId() {
    return window.__richlistClaimId || "";
  }

  // Keep the claim identifier only in this page's in-memory state.
  const originalLoad = load;
  load = async function() {
    await originalLoad();
    try {
      const auth = await api("/api/auth/me");
      if (!auth.user) return;
      const data = await api("/api/profile-claims?slug=" + encodeURIComponent(slug));
      window.__richlistClaimId = data.myClaim?.claimId || "";
    } catch {}
  };

  byId("claim-change-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    try {
      await api("/api/profile-claims/changes", {
        method:"POST",
        body:{
          personSlug:slug,
          fieldKey:byId("change-field").value,
          proposedValue:byId("change-value").value.trim(),
          evidenceUrl:byId("change-evidence").value.trim(),
          explanation:byId("change-explanation").value.trim()
        }
      });
      status(t("correction"));
      byId("claim-change-form").reset();
      const history = await api("/api/profile-claims/changes?slug=" + encodeURIComponent(slug));
      renderHistory(history.data || []);
    } catch (error) {
      status(error.message || t("failed"),true);
    } finally {
      button.disabled = false;
    }
  });

  load().catch(error => status(error.message || t("failed"),true));
})();