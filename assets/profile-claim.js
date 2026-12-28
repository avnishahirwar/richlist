(() => {
  const byId = id => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("slug") || "";
  const locale = params.get("lang") === "hi" ? "hi" : "en";
  const copy = locale === "hi" ? {
    title: "इस प्रोफ़ाइल का दावा करें",
    intro: "दावा भेजने से संपादन अधिकार नहीं मिलता। RICHLIST पहले पहचान या प्रतिनिधित्व की जाँच करता है।",
    loading: "प्रोफ़ाइल और अकाउंट की जाँच हो रही है…",
    invalid: "मान्य व्यक्ति प्रोफ़ाइल नहीं चुनी गई है।",
    signin: "RICHLIST अकाउंट में साइन इन करने के बाद दावा भेजें।",
    pending: "आपका दावा जाँच की प्रतीक्षा में है। कोड खो गया हो तो नया कोड पाने के लिए आवेदन दोबारा भेजें।",
    rejected: "आपका पिछला दावा स्वीकार नहीं हुआ। कारण पढ़ें और सही सार्वजनिक प्रमाण के साथ पुनः आवेदन कर सकते हैं।",
    verified: "आप इस प्रोफ़ाइल के सत्यापित प्रबंधक हैं।",
    exists: "इस प्रोफ़ाइल का पहले से सत्यापित प्रबंधक है। takeover request स्वतः स्वीकार नहीं होगी।",
    submitted: "दावा दर्ज हुआ। अब कोड को दिए गए आधिकारिक URL पर प्रकाशित करें।",
    editSubmitted: "आपका बदलाव संपादकीय समीक्षा के लिए भेज दिया गया है। सार्वजनिक प्रोफ़ाइल अभी नहीं बदली है।"
  } : {
    title: "Claim this profile",
    intro: "Submitting a claim does not grant editing access. RICHLIST checks identity or authority first.",
    loading: "Checking profile and account…",
    invalid: "A valid person profile was not selected.",
    signin: "Sign in to your RICHLIST account before submitting a claim.",
    pending: "Your claim is awaiting review. Submit the request again to generate a replacement code if you lost it.",
    rejected: "Your previous claim was not approved. Read the review note and reapply with valid public evidence.",
    verified: "You are the verified manager for this profile.",
    exists: "This profile already has a verified manager. A new claim cannot take it over automatically.",
    submitted: "Your claim was recorded. Publish the code on the official URL you supplied.",
    editSubmitted: "Your change request has been sent for editorial review. The public profile has not changed."
  };

  function setStatus(message, error = false) {
    const node = byId("claim-status");
    node.textContent = message;
    node.classList.toggle("is-error", error);
  }
  function show(node, visible) { node?.classList.toggle("hidden", !visible); }
  function lines(value) { return String(value || "").split(/\r?\n/).map(item => item.trim()).filter(Boolean); }
  function isHttps(value) {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }
  async function api(path, options = {}) {
    const response = await fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: options.body ? { "content-type": "application/json" } : {},
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "The request could not be completed.");
    return body;
  }
  function profileFromLines(value, kind) {
    return lines(value).map((line,index) => {
      const parts = line.split("|").map(item => item.trim());
      if (kind === "education") {
        if (parts.length !== 4) throw new Error("Each education entry needs Qualification | Institution | Year | Evidence URL.");
        return { qualification: parts[0], institution: parts[1], year: parts[2], source_url: parts[3] };
      }
      if (parts.length !== 4) throw new Error("Each achievement needs Title | Date | Description | Evidence URL.");
      return { title: parts[0], date: parts[1], description: parts[2], source_url: parts[3] };
    });
  }
  function socialProfiles(value) {
    return lines(value).map(url => {
      if (!isHttps(url)) throw new Error("Every official social or website link must use HTTPS.");
      const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
      let platform = "website";
      if (host.endsWith("linkedin.com")) platform = "linkedin";
      else if (host.endsWith("facebook.com")) platform = "facebook";
      else if (host.endsWith("instagram.com")) platform = "instagram";
      else if (host === "x.com" || host.endsWith(".x.com") || host.endsWith("twitter.com")) platform = "x";
      else if (host.endsWith("youtube.com")) platform = "youtube";
      return { platform, label: host, url, official: true };
    });
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    setStatus(copy.invalid, true);
    return;
  }
  byId("claim-title").textContent = copy.title;
  byId("claim-intro").textContent = copy.intro;
  byId("claim-status").textContent = copy.loading;
  const signInNext = "/claim-profile.html?slug=" + encodeURIComponent(slug) + (locale === "hi" ? "&lang=hi" : "");
  byId("claim-signin-link").href = "./account.html?next=" + encodeURIComponent(signInNext);

  async function initialise() {
    const [profileResult, account, claimStatus] = await Promise.all([
      fetch("/data/billionaires.json", { cache: "no-store" }).then(response => response.ok ? response.json() : []).catch(() => []),
      api("/api/auth/me"),
      api("/api/profile-claims?slug=" + encodeURIComponent(slug))
    ]);
    const profile = Array.isArray(profileResult) ? profileResult.find(item => item?.slug === slug && item.status === "published") : null;
    if (profile) byId("claim-profile-name").textContent = profile.name || slug;
    else byId("claim-profile-name").textContent = slug;

    if (!account.user) {
      setStatus(copy.signin);
      show(byId("claim-signin"), true);
      return;
    }

    const own = claimStatus.ownClaim;
    if (own?.status === "verified") {
      setStatus(copy.verified);
      show(byId("verified-manager"), true);
      return;
    }
    if (claimStatus.verifiedManager) {
      setStatus(copy.exists, true);
      show(byId("claim-manager-active"), true);
      return;
    }
    if (own?.status === "pending_verification") setStatus(copy.pending);
    else if (own?.status === "rejected") setStatus(copy.rejected + (own.reviewNote ? " " + own.reviewNote : ""));
    else setStatus(copy.signin);
    show(byId("claim-application"), true);
  }

  byId("claim-type").addEventListener("change", () => {
    show(byId("representative-role-wrap"), byId("claim-type").value === "representative");
  });

  byId("claim-form").addEventListener("submit", async event => {
    event.preventDefault();
    const submit = byId("claim-submit");
    submit.disabled = true;
    show(byId("claim-code-panel"), false);
    try {
      const result = await api("/api/profile-claims", {
        method: "POST",
        body: {
          personSlug: slug,
          claimType: byId("claim-type").value,
          representativeRole: byId("representative-role").value.trim(),
          officialUrl: byId("claim-proof-url").value.trim(),
          claimReason: byId("claim-reason").value.trim()
        }
      });
      byId("claim-code").textContent = result.challengeCode;
      byId("claim-code-instructions").textContent = result.instructions;
      byId("claim-copy-code").onclick = async () => {
        try {
          await navigator.clipboard.writeText(result.challengeCode);
          byId("claim-copy-code").textContent = "Copied";
        } catch {
          byId("claim-copy-code").textContent = "Select and copy the code above";
        }
      };
      show(byId("claim-code-panel"), true);
      setStatus(copy.submitted);
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });

  byId("profile-edit-form").addEventListener("submit", async event => {
    event.preventDefault();
    const submit = byId("edit-submit");
    submit.disabled = true;
    try {
      const fields = {};
      const name = byId("edit-name").value.trim();
      const position = byId("edit-position").value.trim();
      const organization = byId("edit-organization").value.trim();
      const summary = byId("edit-summary").value.trim();
      if (name) fields.name = name;
      if (position) fields.position = position;
      if (organization) fields.organization = organization;
      if (summary) fields.summary = summary;
      const social = socialProfiles(byId("edit-social-urls").value);
      if (social.length) fields.social_profiles = social;
      const education = profileFromLines(byId("edit-education").value, "education");
      if (education.length) fields.education = education;
      const achievements = profileFromLines(byId("edit-achievements").value, "achievements");
      if (achievements.length) fields.achievements = achievements;
      const sources = lines(byId("edit-sources").value);
      if (sources.some(url => !isHttps(url))) throw new Error("All supporting sources must be HTTPS URLs.");
      const result = await api("/api/profile-claims/edits", {
        method: "POST",
        body: {
          personSlug: slug,
          fields,
          sourceUrls: sources,
          changeReason: byId("edit-reason").value.trim()
        }
      });
      byId("profile-edit-form").reset();
      setStatus(copy.editSubmitted + " Request ID: " + result.editId);
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });

  initialise().catch(error => {
    setStatus(error.message || "Profile claim services are not ready. Please try again later.", true);
  });
})();
