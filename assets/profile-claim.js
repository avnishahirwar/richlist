(() => {
  const byId = id => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("slug") || "";
  const locale = params.get("lang") === "hi" ? "hi" : "en";
  const copy = locale === "hi" ? {
    title: "इस प्रोफ़ाइल का",
    titleSuffix: "दावा करें।",
    intro: "दावा भेजने से संपादन अधिकार नहीं मिलता। RICHLIST पहले पहचान या प्रतिनिधित्व की जाँच करता है।",
    loading: "प्रोफ़ाइल और अकाउंट की जाँच हो रही है…",
    closed: "प्रोफ़ाइल claim अभी शुरू नहीं हुआ है। RICHLIST पहचान, account-security और privacy safeguards तैयार कर रहा है।",
    invalid: "मान्य व्यक्ति प्रोफ़ाइल नहीं चुनी गई है।",
    signin: "RICHLIST अकाउंट में साइन इन करने के बाद दावा भेजें।",
    pending: "आपका दावा जाँच की प्रतीक्षा में है। कोड खो गया हो तो नया कोड पाने के लिए आवेदन दोबारा भेजें।",
    rejected: "आपका पिछला दावा स्वीकार नहीं हुआ। कारण पढ़ें और सही सार्वजनिक प्रमाण के साथ पुनः आवेदन कर सकते हैं।",
    verified: "आप इस प्रोफ़ाइल के सत्यापित प्रबंधक हैं।",
    exists: "इस प्रोफ़ाइल का पहले से सत्यापित प्रबंधक है। takeover request स्वतः स्वीकार नहीं होगी।",
    submitted: "दावा दर्ज हुआ। अब कोड को दिए गए आधिकारिक URL पर प्रकाशित करें।",
    editSubmitted: "आपका बदलाव संपादकीय समीक्षा के लिए भेज दिया गया है। सार्वजनिक प्रोफ़ाइल अभी नहीं बदली है।"
  } : {
    title: "Claim this",
    titleSuffix: "profile.",
    intro: "Submitting a claim does not grant editing access. RICHLIST checks identity or authority first.",
    loading: "Checking profile and account…",
    closed: "Profile claiming is not open yet. RICHLIST is completing identity, account-security and privacy safeguards.",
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
  function setLabel(inputId, text) {
    const label = byId(inputId)?.closest("label");
    if (!label) return;
    const firstText = [...label.childNodes].find(item => item.nodeType === Node.TEXT_NODE && item.textContent.trim());
    if (firstText) firstText.textContent = text + " ";
  }
  function applyHindiTranslations() {
    if (locale !== "hi") return;
    document.documentElement.lang = "hi";
    document.title = "RICHLIST प्रोफ़ाइल सत्यापन";
    byId("claim-eyebrow").textContent = "प्रोफ़ाइल पहचान सत्यापन";
    byId("claim-signin").querySelector("h2").textContent = "साइन इन आवश्यक";
    byId("claim-signin").querySelector("p").textContent = "प्रोफ़ाइल का दावा करने से पहले अपने RICHLIST अकाउंट में साइन इन करें। केवल लॉगिन करने से पहचान सत्यापित नहीं होती।";
    byId("claim-signin-link").textContent = "RICHLIST में साइन इन करें ↗";
    byId("claim-manager-active").querySelector("h2").textContent = "इस प्रोफ़ाइल का सत्यापित प्रबंधक पहले से मौजूद है";
    byId("claim-manager-active").querySelector("p").textContent = "यह प्रोफ़ाइल पहले ही किसी सत्यापित व्यक्ति या अधिकृत प्रतिनिधि द्वारा प्रबंधित है। नया दावा स्वतः अधिकार नहीं ले सकता। सुधार या अधिकार-विवाद के लिए सार्वजनिक प्रमाण के साथ RICHLIST संपादकीय टीम से संपर्क करें।";
    byId("claim-manager-active").querySelector("a").textContent = "संपादकीय नीति पढ़ें ↗";
    byId("claim-application").querySelector(".eyebrow").textContent = "चरण 1 · सत्यापन आवेदन";
    byId("claim-application").querySelector("h2").textContent = "आप किस हैसियत से दावा कर रहे हैं?";
    setLabel("claim-type","दावा करने का प्रकार");
    byId("claim-type").options[0].textContent = "मैं इस प्रोफ़ाइल में उल्लिखित व्यक्ति हूँ";
    byId("claim-type").options[1].textContent = "मैं अधिकृत प्रतिनिधि हूँ";
    setLabel("representative-role","आपकी आधिकारिक भूमिका / संबंध");
    byId("representative-role").placeholder = "उदाहरण: आधिकारिक संचार प्रतिनिधि";
    setLabel("claim-proof-url","आधिकारिक वेबसाइट या सार्वजनिक प्रोफ़ाइल URL");
    byId("claim-proof-url").placeholder = "https://…";
    byId("claim-application .claim-help".split(" ")[0])?.textContent;
    byId("claim-application").querySelector(".claim-help").textContent = "आपको इस पेज या अपने नियंत्रण वाले किसी अन्य आधिकारिक सार्वजनिक पेज पर एक बार उपयोग होने वाला सत्यापन कोड प्रकाशित करना होगा। RICHLIST reviewer दिए गए URL को खोलकर कोड जाँचेगा।";
    setLabel("claim-reason","आप इस प्रोफ़ाइल को प्रबंधित करने के लिए अधिकृत क्यों हैं?");
    byId("claim-reason").placeholder = "बताएँ कि आप स्वयं व्यक्ति हैं या अधिकृत प्रतिनिधि, और आधिकारिक संबंध का विवरण दें।";
    byId("claim-application .claim-warning".split(" ")[0])?.textContent;
    byId("claim-application").querySelector(".claim-warning").textContent = "Aadhaar, passport, निजी फोन नंबर, घर का पता या गोपनीय दस्तावेज़ न भेजें। इस सुविधा में सार्वजनिक प्रमाण URL और one-time code का उपयोग होता है।";
    byId("claim-submit").textContent = "दावा आवेदन भेजें";
    byId("claim-code-panel").querySelector("strong").textContent = "आपका एक बार उपयोग होने वाला सत्यापन कोड";
    byId("claim-copy-code").textContent = "कोड कॉपी करें";
    byId("verified-manager").querySelector(".eyebrow").textContent = "सत्यापित प्रोफ़ाइल प्रबंधक";
    byId("verified-manager").querySelector("h2").textContent = "प्रोफ़ाइल जानकारी में सुधार सुझाएँ";
    byId("verified-manager").querySelector("p").textContent = "आपकी पहचान या प्रतिनिधि अधिकार सत्यापित है। फिर भी हर बदलाव RICHLIST संपादकीय जाँच से गुज़रेगा और मंजूरी से पहले सार्वजनिक नहीं होगा।";
    setLabel("edit-name","सार्वजनिक नाम में सुधार (वैकल्पिक)");
    setLabel("edit-position","पद / पेशेवर भूमिका (वैकल्पिक)");
    setLabel("edit-organization","संस्था / कंपनी (वैकल्पिक)");
    setLabel("edit-summary","सार्वजनिक जीवनी / परिचय (वैकल्पिक)");
    setLabel("edit-social-urls","आधिकारिक वेबसाइट और सोशल प्रोफ़ाइल URL (हर पंक्ति में एक HTTPS URL, वैकल्पिक)");
    setLabel("edit-education","शिक्षा (हर पंक्ति: डिग्री | संस्था | वर्ष | प्रमाण URL)");
    setLabel("edit-achievements","उपलब्धियाँ / सार्वजनिक पड़ाव (हर पंक्ति: शीर्षक | तारीख | विवरण | प्रमाण URL)");
    setLabel("edit-sources","सहायक सार्वजनिक स्रोत URL (हर पंक्ति में एक HTTPS URL; आवश्यक)");
    setLabel("edit-reason","सुधार का कारण बताएँ");
    byId("edit-submit").textContent = "संपादकीय समीक्षा के लिए भेजें";
    byId("verified-manager").querySelector(".claim-warning").textContent = "सत्यापित अधिकार से नेट-वर्थ अनुमान, रैंकिंग, कंपनी स्वामित्व, शेयरधारिता या निजी/संवेदनशील जानकारी सीधे बदली नहीं जा सकती। इन विषयों के प्रमाण संपादकीय टीम को भेजें; उन तथ्यों का निर्णय स्वतंत्र रूप से RICHLIST करेगा।";
    const info = document.querySelectorAll(".claim-panel");
    const help = info[info.length - 1];
    help.querySelector("h2").textContent = "RICHLIST सत्यापन कैसे करता है";
    const steps = [...help.querySelectorAll("li")];
    const translatedSteps = [
      "साइन इन करें और व्यक्ति या अधिकृत प्रतिनिधि के रूप में दावा भेजें।",
      "एक बार उपयोग होने वाला कोड अपने आधिकारिक सार्वजनिक URL पर प्रकाशित करें।",
      "RICHLIST reviewer URL और कोड के साथ स्वतंत्र सार्वजनिक प्रमाण जाँचेगा।",
      "सत्यापन के बाद आप स्रोत सहित बदलाव भेज सकते हैं; प्रकाशन से पहले संपादकीय मंजूरी आवश्यक है।"
    ];
    steps.forEach((item,index) => { item.textContent = translatedSteps[index] || item.textContent; });
    help.querySelector("p").innerHTML = "“सत्यापित व्यक्ति” या “सत्यापित प्रतिनिधि” लेबल केवल पहचान या प्रोफ़ाइल प्रबंधित करने के अधिकार की जाँच दर्शाता है। यह नेट-वर्थ, रैंकिंग, धन के स्रोत या कंपनी स्वामित्व का प्रमाण नहीं है। देखें: <a class=\"text-link\" href=\"./privacy.html\">गोपनीयता नीति</a> और <a class=\"text-link\" href=\"./editorial-policy.html\">संपादकीय नीति</a>।";
    document.querySelector(".site-footer .footer-links a[href=\"./editorial-policy.html\"]").textContent = "संपादकीय नीति";
    document.querySelector(".site-footer .footer-links a[href=\"./privacy.html\"]").textContent = "गोपनीयता";
  }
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
  byId("claim-title-suffix").textContent = copy.titleSuffix;
  byId("claim-intro").textContent = copy.intro;
  byId("claim-status").textContent = copy.loading;
  applyHindiTranslations();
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

    if (!claimStatus.claimsEnabled) {
      setStatus(copy.closed, true);
      return;
    }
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
      byId("claim-code-instructions").textContent = locale === "hi" ? "इस कोड को अपने नियंत्रण वाले आधिकारिक सार्वजनिक पेज पर प्रकाशित करें। RICHLIST reviewer दिए गए URL पर कोड और अलग सार्वजनिक प्रमाण जाँचेगा।" : result.instructions;
      byId("claim-copy-code").onclick = async () => {
        try {
          await navigator.clipboard.writeText(result.challengeCode);
          byId("claim-copy-code").textContent = locale === "hi" ? "कॉपी हो गया" : "Copied";
        } catch {
          byId("claim-copy-code").textContent = locale === "hi" ? "ऊपर का कोड चुनकर कॉपी करें" : "Select and copy the code above";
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
