(() => {
  const byId = id => document.getElementById(id);
  const isPrerendered = document.body.dataset.prerendered === "true";
  const requestedLocale = new URLSearchParams(window.location.search).get("lang");
  const locale = document.body.dataset.locale === "hi" || requestedLocale === "hi" ? "hi" : "en";
  const rootPrefix = window.location.pathname.toLowerCase().startsWith("/hi/") ? "../" : "./";
  const translations = {
    hi: {
      "profileNotFound":"यह प्रोफ़ाइल उपलब्ध नहीं है।",
      "loading":"स्रोत-समीक्षित प्रोफ़ाइल लोड हो रही है…",
      "netWorth":"अनुमानित कुल संपत्ति",
      "lastChange":"दैनिक बदलाव",
      "yearChange":"वार्षिक बदलाव",
      "wealthPerformance":"व्यक्तिगत संपत्ति का प्रदर्शन",
      "movement":"व्यक्तिगत कुल संपत्ति में बदलाव",
      "history":"व्यक्तिगत संपत्ति का ऐतिहासिक चार्ट",
      "awaiting":"व्यक्ति की संपत्ति के सत्यापित पिछले स्नैपशॉट उपलब्ध नहीं हैं",
      "compare":"अपनी संपत्ति की तुलना करें",
      "compareCopy":"इस प्रोफ़ाइल से निःशुल्क तुलना करें और अपना रिपोर्ट कार्ड डाउनलोड करें।",
      "compareButton":"मुफ़्त रिपोर्ट कार्ड बनाएँ",
      "notComparable":"इस व्यक्ति की अनुमानित संपत्ति संयुक्त पारिवारिक है; व्यक्तिगत हिस्सा प्रकाशित नहीं है, इसलिए व्यक्तिगत तुलना उपलब्ध नहीं है।",
      "technical":"तकनीकी विश्लेषण (Premium)",
      "technicalCopy":"गहन कंपनी एवं बाज़ार तकनीकी विश्लेषण सक्रिय Premium सदस्यता के लिए उपलब्ध होगा।"
    }
  };
  const tr = key => translations[locale]?.[key] || ({
    netWorth:"ESTIMATED PERSONAL NET WORTH",lastChange:"DAILY CHANGE",yearChange:"YEAR-OVER-YEAR",
    wealthPerformance:"PERSONAL WEALTH PERFORMANCE",movement:"Personal net-worth movement",history:"Personal net-worth history",
    awaiting:"Awaiting verified personal wealth snapshots",compare:"Compare your wealth",
    compareCopy:"Compare with this profile free and download your personal report card.",
    compareButton:"Create free report card",age:"Age",dateOfBirth:"Date of birth",ageNotDisclosed:"Not publicly disclosed",ageDatesConflict:"Public birth-date sources conflict",technical:"Technical analysis (Premium)",
    technicalCopy:"Advanced company and market technical analysis is reserved for active Premium members."
  })[key] || key;
  const slug = document.body.dataset.profileSlug || new URLSearchParams(window.location.search).get("slug");
  const status = byId("profile-status");

  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    status.textContent = "A valid profile was not selected.";
    return;
  }

  const canonicalProfileUrl = new URL((locale === "hi" ? "/hi/" : "/") + slug, window.location.origin).href;
  const setText = (id, value, fallback = "Not publicly disclosed") => {
    const node = byId(id);
    if (node) node.textContent = value || fallback;
  };

  function make(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined && value !== null) node.textContent = String(value);
    return node;
  }

  function safeHttps(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  }

  function ensureAgeHelper() {
    if (window.RICHLIST_AGE) return Promise.resolve();
    return new Promise(resolve => {
      const script = document.createElement("script");
      script.src = rootPrefix + "assets/age.js";
      script.onload = resolve;
      script.onerror = resolve;
      document.head.append(script);
    });
  }

  function addField(container, label, value, fallback = "Not publicly disclosed") {
    if (!container) return;
    const row = make("div", "detail-row");
    row.append(
      make("div", "detail-label", label),
      make("div", "detail-value", value || fallback)
    );
    container.append(row);
  }

  function renderProfileRankingSummary(profile) {
    const overview = document.querySelector(".profile-overview");
    if (!overview) return;

    byId("profile-ranking-summary")?.remove();
    const oldPanel = Array.from(document.querySelectorAll(".profile-detail-section")).find(section => {
      const heading = section.querySelector(".detail-heading");
      return /^(published rankings|प्रकाशित रैंकिंग)$/i.test((heading?.textContent || "").trim());
    });
    oldPanel?.remove();

    const hindi = locale === "hi";
    const items = [
      { key: "world", personalValue: profile.rank_global_personal_2026, sourceRank: profile.source_rankings?.world, plainLabel: hindi ? "विश्व व्यक्तिगत रैंक" : "WORLD PERSONAL RANK" },
      { key: "india", personalValue: profile.rank_india_personal_2026, sourceRank: profile.source_rankings?.india, plainLabel: hindi ? "भारत व्यक्तिगत रैंक" : "INDIA PERSONAL RANK" },
      { key: "madhya-pradesh", personalValue: profile.rank_madhya_pradesh_personal_2026, sourceRank: null, plainLabel: hindi ? "मध्य प्रदेश व्यक्तिगत रैंक" : "MADHYA PRADESH PERSONAL RANK" },
      { key: "bhopal", personalValue: profile.rank_bhopal_personal_2026, sourceRank: null, plainLabel: hindi ? "भोपाल व्यक्तिगत रैंक" : "BHOPAL PERSONAL RANK" }
    ];

    const panel = make("section", "profile-detail-section profile-ranking-panel");
    panel.id = "profile-ranking-summary";
    panel.setAttribute("aria-labelledby", "profile-ranking-heading");
    const heading = make("h2", "detail-heading", hindi ? "प्रकाशित रैंकिंग" : "Published rankings");
    heading.id = "profile-ranking-heading";
    panel.append(heading);

    const grid = make("div", "profile-ranking-grid");
    for (const item of items) {
      const personalNumeric = Number(item.personalValue);
      const personalRanked = Number.isInteger(personalNumeric) && personalNumeric > 0;
      const sourceNumeric = Number(item.sourceRank && item.sourceRank.rank);
      const sourceRanked = !personalRanked && Number.isInteger(sourceNumeric) && sourceNumeric > 0;
      const numeric = personalRanked ? personalNumeric : sourceRanked ? sourceNumeric : null;
      const card = make("article", "profile-ranking-card");
      const sourceRank = sourceRanked ? item.sourceRank : null;
      const labelText = sourceRank
        ? (item.key === "india"
          ? (hindi ? "भारत स्रोत रैंक" : "INDIA SOURCE RANK")
          : (hindi ? "विश्व स्रोत रैंक" : "WORLD SOURCE RANK")) + " · " + sourceRank.publisher
        : item.plainLabel + " · 2026";
      card.append(make("div", "profile-ranking-label", labelText));
      card.append(make("strong", "profile-ranking-value", numeric === null ? "—" : "#" + numeric));
      let noteText = numeric === null
        ? (hindi ? "सत्यापित रैंक उपलब्ध नहीं" : "No verified published rank")
        : personalRanked
          ? (hindi ? "व्यक्तिगत संपत्ति की स्रोत-सहित रैंक" : "Source-linked personal-wealth rank")
          : item.key === "india"
            ? (hindi
              ? "Forbes India 2026 · परिवार-साझा संपत्ति · USD 112.7B · मूल्यांकन " + sourceRank.valuation_date + " · व्यक्तिगत संपत्ति रैंक नहीं"
              : "Forbes India 2026 · family-shared wealth · USD 112.7B · valuation " + sourceRank.valuation_date + " · not an individual personal-wealth rank")
            : (hindi
              ? "Forbes Real-Time · अनुमान USD 72.8B · मूल्यांकन " + sourceRank.valuation_date
              : "Forbes Real-Time · estimate USD 72.8B · valuation " + sourceRank.valuation_date);
      card.append(make("p", "profile-ranking-note", noteText));
      if (sourceRank && sourceRank.source_url) {
        const link = make("a", "profile-ranking-note", hindi ? "स्रोत देखें ↗" : "View source ↗");
        link.href = sourceRank.source_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        card.append(link);
      }
      grid.append(card);
    }
    panel.append(grid);

    if (!byId("profile-ranking-styles")) {
      const style = document.createElement("style");
      style.id = "profile-ranking-styles";
      style.textContent = [
        ".profile-ranking-panel{margin:24px 0 38px}",
        ".profile-ranking-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}",
        ".profile-ranking-card{min-width:0;padding:18px 18px 14px;background:linear-gradient(145deg,#172131,#101722);border:1px solid #2a3545}",
        ".profile-ranking-label{font-size:9px;line-height:1.5;color:var(--gold2);letter-spacing:.1em;text-transform:uppercase}",
        ".profile-ranking-value{display:block;margin:12px 0 6px;color:#f1d8a5;font:30px var(--serif);font-weight:400}",
        ".profile-ranking-note{margin:0;font-size:10px;line-height:1.5;color:var(--muted)}",
        "@media(max-width:760px){.profile-ranking-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}",
        "@media(max-width:420px){.profile-ranking-card{padding:14px 12px}.profile-ranking-value{font-size:25px}}"
      ].join("");
      document.head.append(style);
    }
    overview.insertAdjacentElement("afterend", panel);
  }

  function syncPublicBirthFacts(profile, publicBirth) {
    const facts = byId("profile-facts");
    if (!facts) return;
    const familyGroup = profile.profile_type === "family_wealth_group";
    const fallback = familyGroup
      ? (locale === "hi" ? "परिवार/समूह प्रोफ़ाइल पर लागू नहीं" : "Not applicable to a family/group profile")
      : (locale === "hi" ? "सत्यापित सार्वजनिक स्रोत उपलब्ध नहीं" : "Not publicly disclosed in verified sources");
    const ageValue = !familyGroup && publicBirth.ageProfile && window.RICHLIST_AGE?.formatAge
      ? window.RICHLIST_AGE.formatAge(publicBirth.ageProfile)
      : "";

    const findRow = labels => Array.from(facts.querySelectorAll(".detail-row")).find(row => {
      const label = row.querySelector(".detail-label")?.textContent?.trim();
      return labels.includes(label);
    });

    const upsert = (labels, label, value, defaultText, afterRow = null) => {
      let row = findRow(labels);
      if (!row) {
        row = make("div", "detail-row");
        row.append(make("div", "detail-label", label), make("div", "detail-value", ""));
        if (afterRow && afterRow.parentNode === facts) afterRow.insertAdjacentElement("afterend", row);
        else facts.append(row);
      }
      const labelNode = row.querySelector(".detail-label");
      const valueNode = row.querySelector(".detail-value");
      if (labelNode) labelNode.textContent = label;
      if (valueNode) valueNode.textContent = value || defaultText;
      return row;
    };

    const dobRow = upsert(
      ["Date of birth", "जन्मतिथि"],
      locale === "hi" ? "जन्मतिथि" : "Date of birth",
      publicBirth.dateOfBirth,
      fallback
    );
    upsert(
      ["Age", "आयु"],
      locale === "hi" ? "आयु" : "Age",
      ageValue,
      fallback,
      dobRow
    );
  }

  function addList(container, label, items, format, fallback) {
    if (!container) return;

    const section = make("section", "profile-detail-section");
    section.append(make("h2", "detail-heading", label));

    if (!Array.isArray(items) || !items.length) {
      section.append(make("p", "profile-meta", fallback || "Not publicly disclosed in the sources reviewed."));
      container.append(section);
      return;
    }

    const list = make("div", "detail-list");
    items.forEach(item => {
      const entry = make("article", "detail-list-item");
      const content = format(item);
      if (content) entry.append(content);
      if (entry.childNodes.length) list.append(entry);
    });

    if (list.childNodes.length) section.append(list);
    container.append(section);
  }

  function createSocialIcon(platform) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.classList.add("social-icon-svg");

    const drawings = {
      facebook: [
        ["path", { d: "M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.4 1.6-1.4h1.7V3.2c-.3 0-1.2-.2-2.5-.2-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V21z", fill: "currentColor" }]
      ],
      instagram: [
        ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "5", fill: "none", stroke: "currentColor", "stroke-width": "2" }],
        ["circle", { cx: "12", cy: "12", r: "4", fill: "none", stroke: "currentColor", "stroke-width": "2" }],
        ["circle", { cx: "17.5", cy: "6.5", r: "1.1", fill: "currentColor" }]
      ],
      linkedin: [
        ["path", { d: "M4.9 3.3c-1 0-1.8.8-1.8 1.8s.8 1.8 1.8 1.8 1.8-.8 1.8-1.8-.8-1.8-1.8-1.8zM3.5 8.5h2.9v12H3.5zM9 8.5h2.8v1.6h.1c.4-.8 1.4-1.9 3.5-1.9 3.7 0 4.4 2.4 4.4 5.5v6.8h-2.9v-6c0-1.4 0-3.2-2-3.2s-2.2 1.5-2.2 3.1v6.1H9z", fill: "currentColor" }]
      ],
      x: [
        ["path", { d: "M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.6L5.3 22H2.1l7.3-8.4L1.5 2H8l4.4 6.9zM17.8 19.7h1.7L7 4.2H5.2z", fill: "currentColor" }]
      ],
      twitter: [
        ["path", { d: "M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.6L5.3 22H2.1l7.3-8.4L1.5 2H8l4.4 6.9zM17.8 19.7h1.7L7 4.2H5.2z", fill: "currentColor" }]
      ],
      youtube: [
        ["rect", { x: "2", y: "4.5", width: "20", height: "15", rx: "4", fill: "currentColor" }],
        ["path", { d: "M10 8.3v7.4l6-3.7z", fill: "#090d15" }]
      ],
      website: [
        ["circle", { cx: "12", cy: "12", r: "9", fill: "none", stroke: "currentColor", "stroke-width": "1.8" }],
        ["path", { d: "M3.5 12h17M12 3c2.2 2.4 3.2 5.4 3.2 9s-1 6.6-3.2 9c-2.2-2.4-3.2-5.4-3.2-9s1-6.6 3.2-9z", fill: "none", stroke: "currentColor", "stroke-width": "1.5" }]
      ]
    };
    const shapes = drawings[platform] || drawings.website;
    shapes.forEach(([tag, attributes]) => {
      const shape = document.createElementNS(namespace, tag);
      Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, value));
      svg.append(shape);
    });
    return svg;
  }

  function addSocialProfiles(container, profile) {
    if (!container) return;
    container.querySelector(".profile-social-icons")?.remove();

    const section = make("div", "profile-social-icons");
    const label = make("span", "social-icon-heading",
      locale === "hi" ? "सोशल मीडिया प्रोफ़ाइल" : "SOCIAL PROFILES");
    const list = make("div", "social-profile-list");
    const domains = {
      linkedin: ["linkedin.com"],
      facebook: ["facebook.com"],
      instagram: ["instagram.com"],
      x: ["x.com", "twitter.com"],
      twitter: ["x.com", "twitter.com"],
      youtube: ["youtube.com", "youtu.be"],
      website: []
    };
    const names = {
      linkedin: "LinkedIn",
      facebook: "Facebook",
      instagram: "Instagram",
      x: "X",
      twitter: "X",
      youtube: "YouTube",
      website: locale === "hi" ? "वेबसाइट" : "Website"
    };
    let rendered = 0;

    (Array.isArray(profile?.social_profiles) ? profile.social_profiles : []).forEach(item => {
      const href = safeHttps(item && item.url);
      const platform = String(item && item.platform || "").toLowerCase();
      const allowed = domains[platform];
      if (!href || !allowed) return;

      const host = new URL(href).hostname.toLowerCase().replace(/^www\./, "");
      if (allowed.length && !allowed.some(domain => host === domain || host.endsWith("." + domain))) return;

      const reference = Array.isArray(profile.public_reference_sources)
        ? profile.public_reference_sources.find(source => source && source.platform === platform)
        : null;
      const evidenceUrl = safeHttps(item.evidence_url || reference?.evidence_url);
      const verified = item.platform_verified === true && !!evidenceUrl && !!item.verification_checked_at;
      const official = item.official === true;
      const reported = !official || reference?.status === "reported";
      const platformName = names[platform] || "Website";
      const statusText = verified
        ? (locale === "hi" ? "प्लेटफ़ॉर्म सत्यापित" : "Platform verified")
        : official
          ? (locale === "hi" ? "आधिकारिक लिंक" : "Official link")
          : reported
            ? (locale === "hi" ? "रिपोर्टेड · पुष्टि शेष" : "Reported · confirmation pending")
            : (locale === "hi" ? "पहचान की पुष्टि शेष" : "Identity confirmation pending");

      const anchor = make("a", "social-profile-link");
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer nofollow";
      anchor.dataset.platform = platform;
      anchor.title = platformName + " — " + statusText;
      anchor.setAttribute("aria-label", platformName + " profile: " + statusText);
      anchor.append(createSocialIcon(platform));
      anchor.append(make("span", "social-link-caption", platformName));
      if (verified) {
        anchor.append(make("span", "social-link-status is-verified", "✓"));
      } else if (official) {
        anchor.append(make("span", "social-link-status is-official", "Official"));
      } else {
        anchor.append(make("span", "social-link-status is-reported",
          locale === "hi" ? "पुष्टि शेष" : "Reported"));
      }
      list.append(anchor);
      rendered++;
    });

    section.append(label);
    if (rendered) {
      section.append(list);
    } else {
      section.append(make("span", "social-icons-pending",
        locale === "hi" ? "सोशल मीडिया लिंक की पुष्टि जारी है।" : "Social profile links are being verified."));
    }

    const attribution = container.querySelector("#photo-attribution");
    if (attribution) attribution.insertAdjacentElement("afterend", section);
    else container.append(section);
  }

  function renderPublicReferenceSources(profile) {
    const anchor = byId("profile-social");
    if (!anchor) return;

    const rows = Array.isArray(profile.public_reference_sources) ? profile.public_reference_sources : [];
    const definitions = [
      { id: "wikipedia", label: "Wikipedia" },
      { id: "facebook", label: "Facebook" },
      { id: "instagram", label: "Instagram" },
      { id: "google_knowledge_panel", label: "Google Knowledge Panel" },
      { id: "official_website", label: locale === "hi" ? "आधिकारिक वेबसाइट" : "Official Website" }
    ];
    const statusLabels = locale === "hi" ? {
      verified: "व्यक्ति से मेल खाता स्रोत — जाँचा गया",
      reported: "रिपोर्टेड संबंध — स्वतंत्र पुष्टि शेष",
      not_found: "जाँच में सार्वजनिक स्रोत नहीं मिला",
      not_verified: "स्रोत मिला — व्यक्ति की पहचान की पुष्टि शेष",
      research_pending: "शोध बाकी"
    } : {
      verified: "Matched to this person — reviewed",
      reported: "Reported association — independent confirmation pending",
      not_found: "No public result found in the recorded review",
      not_verified: "Candidate found — identity match not confirmed",
      research_pending: "Research pending"
    };

    const section = make("section", "profile-detail-section public-reference-sources-section");
    section.append(make("h2", "detail-heading",
      locale === "hi" ? "सार्वजनिक संदर्भ एवं डिजिटल उपस्थिति" : "Public References & Digital Presence"));
    section.append(make("p", "profile-meta",
      locale === "hi"
        ? "नीचे सभी पाँच स्रोतों की जाँच स्थिति दी गई है। केवल वही लिंक दिखते हैं जिनका व्यक्ति से संबंध दर्ज है। Wikipedia और Google Knowledge Panel खोज/क्रॉस-चेक के स्रोत हैं; महत्वपूर्ण तथ्यों को प्राथमिक और स्वतंत्र स्रोतों से भी जाँचा जाता है।"
        : "All five reference categories are listed below. Links appear only when a candidate source has been recorded. Wikipedia and Google Knowledge Panels are discovery and cross-check references; material facts are also checked against primary and independent sources."));

    const list = make("div", "public-reference-list");
    definitions.forEach(definition => {
      const record = rows.find(item => item && item.platform === definition.id) || {
        platform: definition.id,
        status: "research_pending"
      };
      const item = make("article", "public-reference-item");
      const label = make("strong", "public-reference-label", definition.label);
      const status = statusLabels[record.status] || statusLabels.research_pending;
      item.append(label);
      const href = safeHttps(record.url);
      if (href && record.status !== "not_found" && record.status !== "research_pending") {
        const link = make("a", "text-link public-reference-link",
          locale === "hi" ? "स्रोत खोलें ↗" : "Open reference ↗");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        item.append(link);
      }
      item.append(make("p", "profile-meta public-reference-status", status));
      if (record.notes) item.append(make("p", "profile-meta", record.notes));
      if (record.reviewed_at) item.append(make("p", "profile-meta",
        (locale === "hi" ? "जाँच तारीख: " : "Reviewed: ") + record.reviewed_at));
      const evidence = safeHttps(record.evidence_url);
      if (evidence) {
        const evidenceLink = make("a", "text-link", locale === "hi" ? "पहचान/साक्ष्य देखें ↗" : "View identity evidence ↗");
        evidenceLink.href = evidence;
        evidenceLink.target = "_blank";
        evidenceLink.rel = "noopener noreferrer nofollow";
        item.append(evidenceLink);
      }
      list.append(item);
    });
    section.append(list);
    anchor.insertAdjacentElement("afterend", section);
  }

  function renderSources(container, sources) {
    if (!container) return;

    const section = make("section", "profile-detail-section");
    section.append(make("h2", "detail-heading", "Sources & verification"));
    const list = make("ol", "source-list");

    (Array.isArray(sources) ? sources : []).forEach(source => {
      const href = safeHttps(source.url);
      if (!href) return;

      const item = make("li", "source-item");
      const anchor = make("a", "source-link", source.title || source.publisher || "Source");
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer nofollow";
      item.append(anchor);

      const details = [
        source.publisher,
        source.published_date,
        source.accessed_date ? "checked " + source.accessed_date : ""
      ].filter(Boolean).join(" · ");

      if (details) item.append(make("div", "profile-meta", details));
      list.append(item);
    });

    if (!list.childNodes.length) {
      section.append(make("p", "profile-meta", "Source review is incomplete. This profile is not ready to be relied on."));
    } else {
      section.append(list);
    }

    container.append(section);
  }

  function premiumMembershipUrl() {
    const next = window.location.pathname + window.location.search;
    return rootPrefix + "membership.html?next=" + encodeURIComponent(next);
  }

  function goToPremium() {
    window.location.href = premiumMembershipUrl();
  }

  function addProfilePdfButton() {
    const actions = document.querySelector(".profile-hero .profile-action-row");
    if (!actions || byId("profile-pdf-button")) return;

    const button = make("button", "button button-outline",
      locale === "hi" ? "PDF डाउनलोड करें" : "Download PDF");
    button.id = "profile-pdf-button";
    button.type = "button";
    button.addEventListener("click", async () => {
      const reportWindow = window.open("about:blank", "_blank");
      if (!reportWindow) {
        status.textContent = locale === "hi"
          ? "PDF खोलने के लिए pop-ups की अनुमति दें।"
          : "Allow pop-ups to prepare your PDF.";
        return;
      }

      reportWindow.document.open();
      reportWindow.document.write("<!doctype html><title>RICHLIST PDF</title><p>Preparing your profile PDF…</p>");
      reportWindow.document.close();

      try {
        const response = await fetch(
          rootPrefix + "api/premium/profile-pdf?slug=" + encodeURIComponent(slug),
          { credentials: "same-origin", cache: "no-store", headers: { accept: "text/html" } }
        );
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          reportWindow.close();
          status.textContent = result.error || (locale === "hi"
            ? "PDF डाउनलोड करने के लिए Premium सदस्यता आवश्यक है।"
            : "An active Premium subscription is required for PDF downloads.");
          goToPremium();
          return;
        }

        const html = await response.text();
        reportWindow.document.open();
        reportWindow.document.write(html);
        reportWindow.document.close();
        reportWindow.focus();
        window.setTimeout(() => {
          try { reportWindow.print(); } catch { /* The user can print from the opened report. */ }
        }, 600);
      } catch {
        reportWindow.close();
        status.textContent = locale === "hi"
          ? "PDF तैयार नहीं हो सका। दोबारा कोशिश करें।"
          : "The PDF could not be prepared. Please try again.";
      }
    });

    const shareButton = byId("share-button");
    if (shareButton) actions.insertBefore(button, shareButton);
    else actions.append(button);
  }

  async function loadFollowState() {
    const followButton = byId("follow-button");
    if (!followButton) return;

    try {
      const [mineResponse, countResponse] = await Promise.all([
        fetch("/api/follows", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/follows/count/" + encodeURIComponent(slug), { cache: "no-store" })
      ]);

      const countData = await countResponse.json().catch(() => ({}));
      const countNode = byId("follower-count");
      if (countNode) {
        countNode.textContent = Number(countData.followerCount || 0).toLocaleString() + " followers";
      }

      if ([401, 402, 503].includes(mineResponse.status)) {
        followButton.textContent = locale === "hi" ? "सब्सक्राइब करके Follow करें" : "Subscribe to Follow";
        followButton.addEventListener("click", goToPremium);
        return;
      }

      if (!mineResponse.ok) throw new Error("Follow status could not be loaded.");

      const mine = await mineResponse.json();
      let following = (mine.follows || []).some(item => item.slug === slug);

      const updateButton = () => {
        followButton.textContent = following ? "Following · Unfollow" : "＋ Follow";
        followButton.setAttribute("aria-pressed", String(following));
        const updatesLink = byId("my-updates-link");
        if (updatesLink) updatesLink.classList.toggle("hidden", !following);
      };
      const announceFollowState = () => {
        window.dispatchEvent(new CustomEvent("richlist:follow-change", {
          detail: { slug, following }
        }));
      };

      updateButton();
      announceFollowState();

      followButton.addEventListener("click", async () => {
        followButton.disabled = true;
        try {
          const response = await fetch("/api/follows", {
            method: "POST",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ slug, action: following ? "unfollow" : "follow" })
          });

          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "Follow action failed.");

          following = result.following === true;
          updateButton();
          announceFollowState();

          if (countNode) {
            countNode.textContent = Number(result.followerCount || 0).toLocaleString() + " followers";
          }
        } catch (error) {
          status.textContent = error.message;
        } finally {
          followButton.disabled = false;
        }
      });
    } catch (error) {
      status.textContent = error.message;
    }
  }

  function setupShare(profileName) {
    const button = byId("share-button");
    const shareStatus = byId("share-status");
    if (!button) return;

    button.addEventListener("click", async () => {
      const shareData = {
        title: profileName + " — RICHLIST",
        text: "Explore " + profileName + "'s RICHLIST profile.",
        url: window.location.href
      };

      try {
        if (navigator.share) {
          await navigator.share(shareData);
        } else {
          await navigator.clipboard.writeText(shareData.url);
          if (shareStatus) shareStatus.textContent = "Profile link copied.";
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          try {
            await navigator.clipboard.writeText(shareData.url);
            if (shareStatus) shareStatus.textContent = "Profile link copied.";
          } catch {
            if (shareStatus) shareStatus.textContent = "Copy this address from your browser's address bar.";
          }
        }
      }
    });
  }


  function profileHistory(profile) {
    const records = Array.isArray(profile.net_worth_history) ? profile.net_worth_history : [];
    const valid = records.filter(item =>
      item && typeof item.as_of === "string" && Number.isFinite(Date.parse(item.as_of)) &&
      typeof item.value === "number" && Number.isFinite(item.value) && item.value >= 0 &&
      ["million","billion","trillion"].includes(item.unit) && item.currency &&
      item.source_name && /^https:\/\//i.test(item.source_url || "")
    ).sort((a,b)=>Date.parse(a.as_of)-Date.parse(b.as_of));
    if (!valid.length || !profile.as_of_date) return [];
    const latest = valid[valid.length-1];
    if (latest.as_of.slice(0,10) !== profile.as_of_date) return [];
    return valid.filter(item=>item.currency===latest.currency && item.unit===latest.unit);
  }

  function profileMoneySymbol(currency) {
    return ({USD:"$",INR:"₹",EUR:"€",GBP:"£",JPY:"¥",CHF:"CHF "})[currency] || ((currency || "USD") + " ");
  }

  function profileDelta(value,unit,currency) {
    let amount = Math.abs(value);
    if (unit === "trillion") amount *= 1000;
    if (unit === "million") amount /= 1000;
    let suffix = "B";
    if (amount >= 1000) { amount /= 1000; suffix = "T"; }
    else if (amount < 1) { amount *= 1000; suffix = "M"; }
    const sign = value > 0 ? "+" : value < 0 ? "−" : "";
    return sign + profileMoneySymbol(currency) + amount.toLocaleString("en-US",{maximumFractionDigits:2}) + suffix;
  }

  function profileChanges(history) {
    if (history.length < 2) return {last:null,yoy:null};
    const latest = history[history.length-1];
    const previous = history[history.length-2];
    const elapsed = Date.parse(latest.as_of)-Date.parse(previous.as_of);
    const last = elapsed > 0 && elapsed <= 7*86400000
      ? {value:latest.value-previous.value,unit:latest.unit,currency:latest.currency,reference:previous.as_of}
      : null;
    const target = Date.parse(latest.as_of)-365*86400000;
    const candidates = history.slice(0,-1).map(item=>({item,gap:Math.abs(Date.parse(item.as_of)-target)}));
    candidates.sort((a,b)=>a.gap-b.gap);
    const yoy = candidates.length && candidates[0].gap <= 45*86400000
      ? {value:latest.value-candidates[0].item.value,unit:latest.unit,currency:latest.currency,reference:candidates[0].item.as_of}
      : null;
    return {last,yoy};
  }

  function profileDateLabel(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  }

  function drawWealthChart(svg,records) {
    svg.replaceChildren();
    svg.setAttribute("viewBox","0 0 900 260");
    svg.setAttribute("role","img");
    svg.setAttribute("aria-label","Verified estimated net worth history chart");
    const ns = "http://www.w3.org/2000/svg";
    const values = records.map(item=>item.value);
    const min = Math.min(...values), max = Math.max(...values);
    const spread = max-min || Math.max(1,Math.abs(max)*0.01);
    for (let i=0;i<4;i++) {
      const y = 24 + i*62;
      const line = document.createElementNS(ns,"line");
      line.setAttribute("x1","24"); line.setAttribute("x2","876");
      line.setAttribute("y1",String(y)); line.setAttribute("y2",String(y));
      line.setAttribute("class","wealth-chart-gridline");
      svg.append(line);
    }
    const points = values.map((value,index)=>{
      const x = 30 + index*(840/Math.max(1,values.length-1));
      const y = 225 - ((value-min)/spread)*185;
      return x.toFixed(1)+","+y.toFixed(1);
    }).join(" ");
    const series = document.createElementNS(ns,"polyline");
    series.setAttribute("points",points);
    series.setAttribute("class","wealth-chart-line "+(values[values.length-1]>=values[0]?"is-positive":"is-negative"));
    svg.append(series);
    records.forEach((item,index)=>{
      if (index !== 0 && index !== records.length-1) return;
      const x = 30 + index*(840/Math.max(1,values.length-1));
      const y = 225 - ((item.value-min)/spread)*185;
      const dot = document.createElementNS(ns,"circle");
      dot.setAttribute("cx",String(x)); dot.setAttribute("cy",String(y));
      dot.setAttribute("r","5"); dot.setAttribute("class","wealth-chart-point");
      svg.append(dot);
    });
  }

  function renderWealthPanel(profile) {
    const overview = document.querySelector(".profile-overview");
    if (!overview || document.getElementById("profile-wealth-history")) return;
    const familyScope = /family-linked estimate|joint family estimate|combined family estimate|not attributable to a single individual/i.test(profile.wealth_scope || "");
    const familyWealth = profile.profile_type === "family_wealth_group" || familyScope;
    const history = familyWealth ? [] : profileHistory(profile);
    const changes = profileChanges(history);
    const snapshot = profile.global_realtime_snapshot;
    const snapshotDate = String(snapshot?.as_of_date || "");
    const validSnapshotDate = /^\d{4}-\d{2}-\d{2}$/.test(snapshotDate) && Number.isFinite(Date.parse(snapshotDate));
    const validSnapshotChange = !familyWealth && snapshot && snapshot.currency === "USD" &&
      validSnapshotDate && /^https:\/\//i.test(snapshot.source_url || "") &&
      snapshot.daily_change_usd_million !== null && snapshot.daily_change_usd_million !== undefined &&
      Number.isFinite(Number(snapshot.daily_change_usd_million));
    if (validSnapshotChange) {
      changes.last = {
        value: Number(snapshot.daily_change_usd_million),
        unit: "million",
        currency: "USD",
        reference: "previous trading-day close",
        percent: snapshot.daily_change_percent !== null && snapshot.daily_change_percent !== undefined &&
          Number.isFinite(Number(snapshot.daily_change_percent)) ? Number(snapshot.daily_change_percent) : null
      };
    }
    const panel = make("section","wealth-panel profile-detail-section");
    panel.id = "profile-wealth-history";
    const heading = make("div","wealth-panel-heading");
    heading.append(make("div","eyebrow",tr("wealthPerformance")),make("h2","detail-heading",tr("movement")));
    const latestDate = snapshot?.as_of_date || profile.as_of_date;
    const latestTime = snapshot?.as_of_time_ist || snapshot?.as_of_time || profile.as_of_time;
    const asOf = make("p","profile-meta",(locale === "hi" ? "नवीनतम मूल्यांकन: " : "Latest valuation: ")+(latestDate ? profileDateLabel(latestDate) : (locale === "hi" ? "तारीख उपलब्ध नहीं" : "Date unavailable"))+(latestTime ? " · "+latestTime : ""));
    heading.append(asOf);
    panel.append(heading);

    const independentEstimates = (Array.isArray(profile.third_party_wealth_estimates)
      ? profile.third_party_wealth_estimates : []).filter(item =>
        item && item.publisher && item.list_name &&
        Number.isFinite(Number(item.estimate_usd_billion)) &&
        Number(item.estimate_usd_billion) >= 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(item.valuation_date || "")) &&
        safeHttps(item.source_url)
      );
    if (independentEstimates.length && !document.getElementById("profile-independent-estimates")) {
      const estimatesSection = make("section","wealth-source-comparison");
      estimatesSection.id = "profile-independent-estimates";
      estimatesSection.append(make("h3","",locale === "hi" ? "अन्य प्रकाशकों के संपत्ति अनुमान" : "Other publisher estimates"));
      estimatesSection.append(make("p","profile-meta",locale === "hi"
        ? "हर अनुमान की तारीख और पद्धति अलग हो सकती है। इन्हें एक ही वर्तमान मूल्य न मानें।"
        : "Publisher estimates use different methods and valuation dates. They are separate observations, not one interchangeable current value."));
      const estimateList = make("div","wealth-estimate-grid");
      independentEstimates.forEach(item => {
        const card = make("article","wealth-estimate-card");
        card.append(make("strong","wealth-estimate-publisher",item.publisher));
        card.append(make("span","wealth-estimate-list-name",item.list_name));
        card.append(make("b","wealth-estimate-value","USD " + Number(item.estimate_usd_billion).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " billion"));
        card.append(make("span","wealth-estimate-date",(locale === "hi" ? "मूल्यांकन तारीख: " : "Valuation date: ") + item.valuation_date));
        card.append(make("span","wealth-estimate-scope",item.wealth_scope));
        const sourceLink = make("a","wealth-source-link",locale === "hi" ? "मूल स्रोत ↗" : "Original source ↗");
        sourceLink.href = safeHttps(item.source_url);
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer nofollow";
        card.append(sourceLink);
        estimateList.append(card);
      });
      estimatesSection.append(estimateList);
      if (independentEstimates.some(item => item.note)) {
        estimatesSection.append(make("p","wealth-chart-footnote",independentEstimates.map(item => item.note).filter(Boolean).join(" ")));
      }
      panel.append(estimatesSection);
    }

    const metrics = make("div","wealth-metrics");
    const addMetric = (label,value,note,positive) => {
      const card = make("article","wealth-metric");
      card.append(make("span","wealth-metric-label",label));
      card.append(make("strong","wealth-metric-value"+(positive===null?"":positive?" is-positive":" is-negative"),value));
      card.append(make("small","wealth-metric-note",note));
      metrics.append(card);
    };
    const currency = profile.currency || "USD";
    addMetric(tr("netWorth"),byId("profile-networth")?.textContent || "Not published","Third-party estimate · not liquid cash",null);
    const lastChangeNote = !changes.last ? tr("awaiting")
      : changes.last.reference === "previous trading-day close"
        ? (locale === "hi" ? "पिछले कारोबारी दिन के बंद मूल्य की तुलना में; कंपनी का शेयर रिटर्न नहीं।" : "vs previous trading-day close; not the company's share-price return.")
        : "vs "+profileDateLabel(changes.last.reference);
    const lastChangeValue = changes.last
      ? profileDelta(changes.last.value,changes.last.unit,changes.last.currency) +
        (changes.last.percent === null || changes.last.percent === undefined ? "" :
          " ("+(changes.last.percent>0?"+":"")+changes.last.percent.toFixed(2)+"%)")
      : "—";
    addMetric(tr("lastChange"),lastChangeValue,lastChangeNote,
      changes.last ? changes.last.value>=0 : null);
    addMetric(tr("yearChange"),changes.yoy ? profileDelta(changes.yoy.value,changes.yoy.unit,changes.yoy.currency) : "—",
      changes.yoy ? "vs "+profileDateLabel(changes.yoy.reference) : "One-year history unavailable",
      changes.yoy ? changes.yoy.value>=0 : null);
    panel.append(metrics);

    const chartHeader = make("div","wealth-chart-header");
    chartHeader.append(make("h3","",tr("history")));
    const ranges = make("div","wealth-range-controls");
    const rangeDefs = [["1D",86400000],["1W",7*86400000],["1M",30*86400000],["1Y",365*86400000],["ALL",null]];
    const chart = document.createElementNS("http://www.w3.org/2000/svg","svg");
    chart.classList.add("wealth-chart");
    const renderRange = duration => {
      let selected = duration === null ? history : history.filter(item=>Date.parse(item.as_of)>=Date.parse(history[history.length-1].as_of)-duration);
      if (selected.length < 2) selected = history;
      drawWealthChart(chart,selected);
      ranges.querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.range===(duration===null?"ALL":String(duration))));
    };
    rangeDefs.forEach((item,index)=>{
      const button = document.createElement("button");
      button.type = "button";
      button.className = "wealth-range-button";
      button.textContent = item[0];
      button.dataset.range = item[1]===null ? "ALL" : String(item[1]);
      button.disabled = history.length < 2 || (item[1]!==null && history.filter(point=>Date.parse(point.as_of)>=Date.parse(history[history.length-1].as_of)-item[1]).length<2);
      button.addEventListener("click",()=>renderRange(item[1]));
      ranges.append(button);
    });
    chartHeader.append(ranges);
    panel.append(chartHeader);

    const chartFrame = make("div","wealth-chart-frame");
    if (history.length >= 2) {
      const hasYearRange = history.filter(point=>Date.parse(point.as_of)>=Date.parse(history[history.length-1].as_of)-365*86400000).length >= 2;
      renderRange(hasYearRange ? 365*86400000 : null);
      chartFrame.append(chart);
      const first = history[0], latest = history[history.length-1];
      const sourceLink = make("a","wealth-source-link","Data source: "+latest.source_name);
      sourceLink.href = latest.source_url;
      sourceLink.target = "_blank";
      sourceLink.rel = "noopener noreferrer nofollow";
      chartFrame.append(sourceLink,make("p","wealth-chart-footnote","Values are sourced estimates. Historical series reflects only the snapshots shown; it is not a share-price index or a forecast."));
    } else {
      chartFrame.classList.add("has-no-history");
      chartFrame.append(make("div","wealth-chart-empty-title",history.length===1?"One verified snapshot recorded":"Historical data not available yet"));
      chartFrame.append(make("p","wealth-chart-footnote",history.length===1
        ? "A second timestamped, licensed valuation is required before a trend line or last-change figure can be calculated."
        : "A verified historical chart will appear after at least two timestamped, licensed net-worth snapshots are available."));
    }
    panel.append(chartFrame);
    overview.insertAdjacentElement("afterend",panel);
  }

  function renderSecFilingMonitor(profile) {
    if (document.getElementById("profile-sec-filings")) return;

    const firstPartyEndpoint = "/api/intelligence/sec-filings";
    const staticEndpoint = rootPrefix + "data/sec-filings.json";
    const fetchJson = url => fetch(url, { cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error("Filing data unavailable");
        return response.json();
      });

    fetchJson(firstPartyEndpoint)
      .then(payload => payload.data || payload)
      .catch(() => fetchJson(staticEndpoint))
      .then(data => {
        if (data.status !== "active" || !Array.isArray(data.companies)) return;
        const matches = data.companies.filter(company =>
          Array.isArray(company.profile_slugs) &&
          company.profile_slugs.includes(profile.slug) &&
          Array.isArray(company.filings) &&
          company.filings.length > 0
        );
        if (!matches.length) return;

        const panel = make("section", "wealth-panel profile-detail-section sec-filings-panel");
        panel.id = "profile-sec-filings";
        panel.append(
          make("div", "eyebrow", "AUTOMATIC PUBLIC-FILING MONITOR"),
          make("h2", "detail-heading", "Latest company disclosures")
        );

        const generated = data.generated_at ? new Date(data.generated_at) : null;
        const generatedLabel = generated && !Number.isNaN(generated.getTime())
          ? generated.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC"
          : "Date unavailable";
        panel.append(make("p", "wealth-chart-footnote",
          "SEC issuer filings · dataset updated " + generatedLabel));

        matches.forEach(company => {
          const block = make("div", "sec-issuer-block");
          block.append(make("h3", "sec-issuer-title",
            company.company_name + " · " + company.ticker));
          const list = make("ol", "source-list sec-filing-list");
          company.filings.slice(0, 8).forEach(filing => {
            const item = make("li", "source-item");
            const link = make("a", "source-link",
              (filing.form || "SEC filing") + " · " + (filing.filed_at || "Date unavailable"));
            const href = safeHttps(filing.source_url);
            if (href) {
              link.href = href;
              link.target = "_blank";
              link.rel = "noopener noreferrer nofollow";
            }
            item.append(link);
            if (filing.description) {
              item.append(make("p", "profile-meta", filing.description));
            }
            list.append(item);
          });
          block.append(list);
          panel.append(block);
        });

        panel.append(make("p", "wealth-chart-footnote",
          "Issuer filings are disclosure events, not live stock quotes, personal trades or real-time billionaire net-worth valuations. Some beneficial-owner filings are submitted under an individual's SEC identifier and may not appear in the issuer's filing feed."));
        const wealthPanel = byId("profile-wealth-history");
        const overview = document.querySelector(".profile-overview");
        const anchor = wealthPanel || overview;
        if (anchor) anchor.insertAdjacentElement("afterend", panel);
      })
      .catch(() => {
        // A temporary filing-feed failure must not break the public profile.
      });
  }

  function renderCompareCta(profile) {
    if (document.getElementById("profile-compare-cta")) return;
    const section = make("section","profile-detail-section compare-cta");
    section.id = "profile-compare-cta";
    const displayName = locale === "hi" ? (profile.name_hi || profile.name) : profile.name;
    section.append(make("div","eyebrow",tr("compare")));
    section.append(make("h2","detail-heading",displayName + " · " + tr("compare")));
    const actions = make("div","profile-action-row");
    if (profile.compare_eligible !== false) {
      section.append(make("p","profile-meta",tr("compareCopy")));
      const compareLink = make("a","button button-gold",tr("compareButton"));
      compareLink.href = "./compare.html?profile=" + encodeURIComponent(profile.slug);
      actions.append(compareLink);
    } else {
      section.append(make("p","profile-meta",
        profile.directory_classification === "public_business_leader"
          ? (locale === "hi"
            ? "इस प्रोफ़ाइल के लिए व्यक्तिगत नेट-वर्थ का विश्वसनीय सार्वजनिक अनुमान उपलब्ध नहीं है; इसलिए व्यक्तिगत संपत्ति की तुलना या रिपोर्ट कार्ड अभी उपलब्ध नहीं है।"
            : "A reliable public estimate of this person's individual net worth is not available; a personal wealth comparison or report card is therefore unavailable.")
          : tr("notComparable")));
    }
    section.append(actions);
    const overview = document.querySelector(".profile-overview");
    if (overview) overview.insertAdjacentElement("afterend",section);
  }


  async function renderPersonalAssets(profile) {
    const anchor = byId("profile-education");
    if (!anchor) return;
    const profileAssets = Array.isArray(profile.personal_assets) ? profile.personal_assets : [];

    try {
      const {
        getCurrentPersonalAssets,
        getReportedCurrentPersonalAssets,
        getArchivedPersonalAssets,
        getUnconfirmedStatusPersonalAssets,
        isPropertyAsset,
        isReusableAssetImage
      } = await import("/assets/personal-assets.js?v=2f8c2f6874149913");
      const nonCarAssets = profileAssets.filter(asset => asset && asset.asset_type !== "car");
      const verifiedAssets = getCurrentPersonalAssets(nonCarAssets);
      const reportedAssets = getReportedCurrentPersonalAssets(nonCarAssets);
      const formerAssets = getArchivedPersonalAssets(nonCarAssets);
      const unconfirmedAssets = getUnconfirmedStatusPersonalAssets(nonCarAssets);

      const section = make("section", "profile-detail-section personal-assets-section");
      section.append(make("h2", "detail-heading",
        locale === "hi"
          ? "प्राइवेट जेट, एयरक्राफ्ट, हेलीकॉप्टर, यॉट, क्रूज़ शिप, हवेलियाँ एवं लग्ज़री प्रॉपर्टीज़"
          : "Private jets, aircraft, helicopters, yachts, cruise ships, mansions & luxury properties"));
      section.append(make("p", "profile-meta",
        locale === "hi"
          ? "सार्वजनिक स्रोतों से पुष्ट संपत्ति और उपयोग-संबंध दिखाए जाते हैं। निजी पते, लाइव लोकेशन और सुरक्षा से जुड़ी जानकारी प्रकाशित नहीं की जाती।"
          : "Publicly sourced asset and use relationships are shown. Private street addresses, live locations and security-sensitive details are not published."));

      if (!verifiedAssets.length && !reportedAssets.length && !formerAssets.length && !unconfirmedAssets.length) {
        section.append(make("p", "profile-meta",
          profile.profile_type === "family_wealth_group"
            ? (locale === "hi"
              ? "यह परिवार/समूह प्रोफ़ाइल है। किसी सदस्य का जेट, यॉट, क्रूज़ शिप या अन्य वेसल तभी जोड़ा जाएगा जब सार्वजनिक स्रोत उस सदस्य और स्वामित्व/उपयोग संबंध की पुष्टि करें।"
              : "This is a family/group profile. A member's aircraft, yacht, cruise ship or other vessel is listed only when public sources confirm the person and the ownership/use relationship.")
            : (locale === "hi"
              ? "इस प्रोफ़ाइल से जुड़े प्राइवेट जेट, हेलीकॉप्टर, यॉट, क्रूज़ शिप या अन्य वेसल का स्रोत-समीक्षित रिकॉर्ड अभी प्रकाशित नहीं है। इसका अर्थ यह नहीं है कि ऐसी संपत्ति मौजूद नहीं है।"
              : "No source-reviewed private jet, helicopter, yacht, cruise ship or other vessel record is published for this profile yet. This does not mean that no such asset exists.")));
        anchor.parentNode.insertBefore(section, anchor);
        return;
      }

      const assetLabels = {
        private_jet: locale === "hi" ? "प्राइवेट जेट" : "Private jet",
        business_aircraft: locale === "hi" ? "बिज़नेस एयरक्राफ्ट" : "Business aircraft",
        helicopter: locale === "hi" ? "हेलीकॉप्टर" : "Helicopter",
        yacht: locale === "hi" ? "यॉट" : "Yacht",
        cruise_ship: locale === "hi" ? "क्रूज़ शिप" : "Cruise ship",
        other_vessel: locale === "hi" ? "अन्य वेसल" : "Other vessel"
      };
      const propertyLabels = {
        mansion: locale === "hi" ? "मैनशन" : "Mansion",
        estate: locale === "hi" ? "एस्टेट" : "Estate",
        villa: locale === "hi" ? "विला" : "Villa",
        penthouse: locale === "hi" ? "पेंटहाउस" : "Penthouse",
        ranch: locale === "hi" ? "रैंच / कंट्री एस्टेट" : "Ranch / country estate",
        castle: locale === "hi" ? "कैसल" : "Castle",
        luxury_residence: locale === "hi" ? "लग्ज़री रेज़िडेंस" : "Luxury residence",
        residential_compound: locale === "hi" ? "रेज़िडेंशियल कंपाउंड" : "Residential compound"
      };
      const relationships = {
        personal_ownership: locale === "hi" ? "व्यक्तिगत स्वामित्व" : "Personally owned",
        beneficial_ownership: locale === "hi" ? "लाभकारी स्वामित्व रिपोर्टेड" : "Reported beneficial ownership",
        family_owned: locale === "hi" ? "परिवार के स्वामित्व में" : "Family owned",
        family_residence: locale === "hi" ? "परिवार का सार्वजनिक रूप से दर्ज निवास; कानूनी टाइटल अलग से पुष्ट नहीं" : "Publicly documented family residence; legal title not independently confirmed",
        company_owned: locale === "hi" ? "संबद्ध कंपनी के स्वामित्व में" : "Owned by an associated company",
        leased: locale === "hi" ? "लीज़ पर" : "Leased",
        chartered: locale === "hi" ? "चार्टर पर" : "Chartered",
        associated_use_only: locale === "hi" ? "उपयोग-संबंध पुष्ट; स्वामित्व नहीं" : "Use confirmed; ownership not established"
      };

      const addGroup = (title, assets, isReported = false, isHistorical = false, isUnconfirmed = false) => {
        if (!assets.length) return;
        const groupClass = isUnconfirmed
          ? "personal-assets-group personal-assets-unconfirmed"
          : isReported
            ? "personal-assets-group personal-assets-reported"
            : isHistorical
              ? "personal-assets-group personal-assets-historical"
              : "personal-assets-group";
        const group = make("div", groupClass);
        group.append(make("h3", "personal-assets-group-title", title));
        if (isReported) {
          group.append(make("p", "personal-assets-verification-note",
            locale === "hi"
              ? "इन संपत्तियों की खरीद/संबद्धता प्रतिष्ठित सार्वजनिक रिपोर्टों में दर्ज है, लेकिन लाभकारी मालिकाना हक या कानूनी टाइटल स्वतंत्र रूप से पुष्ट नहीं है।"
              : "These assets appear in reputable public reporting, but beneficial ownership or legal title has not been independently confirmed."));
        }
        if (isHistorical) {
          group.append(make("p", "personal-assets-verification-note",
            locale === "hi"
              ? "ये पूर्व संपत्तियाँ हैं। बिक्री, हस्तांतरण या नष्ट होने के बाद इन्हें वर्तमान सूची से हटाकर ऐतिहासिक रिकॉर्ड में रखा जाता है।"
              : "These are former assets. After a documented sale, transfer or loss, they are removed from the current list and retained here as historical records."));
        }
        if (isUnconfirmed) {
          group.append(make("p", "personal-assets-verification-note",
            locale === "hi"
              ? "स्रोत ऐतिहासिक संबंध बताते हैं, लेकिन वर्तमान स्वामित्व या उपयोग की पुष्टि नहीं करते। इन्हें वर्तमान संपत्ति के रूप में नहीं दिखाया जाता।"
              : "Sources describe a historical association but do not establish current ownership or use. These records are not presented as current assets."));
        }
        const grid = make("div", "personal-assets-grid");

        assets.forEach(asset => {
          const isProperty = isPropertyAsset(asset);
          const card = make("article", isProperty ? "personal-asset-card property-asset-card" : "personal-asset-card");

          if (isReusableAssetImage(asset.image)) {
            const image = document.createElement("img");
            image.className = "personal-asset-image";
            image.src = safeHttps(asset.image.url);
            image.alt = asset.image.alt || [asset.property_name, asset.manufacturer, asset.model].filter(Boolean).join(" ");
            image.loading = "lazy";
            image.decoding = "async";
            image.referrerPolicy = "no-referrer";
            card.append(image);
            const credit = make("p", "personal-asset-credit",
              (asset.image.credit || "") + " · " + (asset.image.license || ""));
            const source = safeHttps(asset.image.source_url);
            if (source) {
              const link = make("a", "text-link", locale === "hi" ? "इमेज स्रोत" : "Image source");
              link.href = source;
              link.target = "_blank";
              link.rel = "noopener noreferrer nofollow";
              credit.append(document.createTextNode(" · "), link);
            }
            const licenceUrl = safeHttps(asset.image.license_url);
            if (licenceUrl) {
              const licence = make("a", "text-link", locale === "hi" ? "लाइसेंस" : "Licence");
              licence.href = licenceUrl;
              licence.target = "_blank";
              licence.rel = "noopener noreferrer nofollow";
              credit.append(document.createTextNode(" · "), licence);
            }
            card.append(credit);
          }

          const title = isProperty
            ? (asset.public_name || asset.property_name || (locale === "hi" ? "प्रॉपर्टी" : "Property"))
            : [asset.public_name, asset.manufacturer, asset.model].filter(Boolean).join(" · ");
          card.append(make("h3", "personal-asset-title", title));
          card.append(make("p", "personal-asset-type",
            isProperty
              ? (propertyLabels[asset.property_type] || (locale === "hi" ? "प्रॉपर्टी" : "Property"))
              : (assetLabels[asset.asset_type] || (locale === "hi" ? "एयरक्राफ्ट / वेसल" : "Aircraft / vessel"))));
          card.append(make("p", "personal-asset-relation",
            relationships[asset.relationship] || (locale === "hi" ? "सार्वजनिक स्रोतों में दर्ज संबंध" : "Publicly documented relationship")));

          if (asset.verification_status === "reported") {
            card.append(make("p", "personal-asset-verification-note",
              locale === "hi" ? "स्थिति: रिपोर्टेड — स्वतंत्र पुष्टि शेष" : "Status: Reported — independent verification pending"));
          }

          const addFact = (label, value) => {
            if (value === undefined || value === null || value === "") return;
            card.append(make("p", "profile-meta", label + ": " + value));
          };

          if (isProperty) {
            addFact(locale === "hi" ? "क्षेत्र" : "Public region", asset.location_region);
            addFact(locale === "hi" ? "आर्किटेक्ट" : "Architect", asset.architect);
            addFact(locale === "hi" ? "डेवलपर / निर्माता" : "Developer / builder", asset.developer_or_builder);
            if (asset.land_area_value) addFact(locale === "hi" ? "भूमि क्षेत्र" : "Land area", asset.land_area_value.toLocaleString() + " " + (asset.land_area_unit || ""));
            if (asset.built_up_area_value) addFact(locale === "hi" ? "निर्मित क्षेत्र" : "Built-up area", asset.built_up_area_value.toLocaleString() + " " + (asset.built_up_area_unit || ""));
            addFact(locale === "hi" ? "मंज़िलें" : "Floors", asset.floor_count);
            addFact(locale === "hi" ? "बेडरूम" : "Bedrooms", asset.bedroom_count);
            addFact(locale === "hi" ? "बाथरूम" : "Bathrooms", asset.bathroom_count);
            addFact(locale === "hi" ? "रिपोर्टेड खरीद मूल्य" : "Reported purchase price", asset.purchase_price_display);
          } else {
            addFact(locale === "hi" ? "निर्माता / कंपनी" : "Manufacturer / company", asset.manufacturer);
            addFact(locale === "hi" ? "मॉडल" : "Model", asset.model);
            addFact(locale === "hi" ? "स्वामित्व इकाई" : "Ownership entity", asset.ownership_entity);
            addFact(locale === "hi" ? "प्राप्ति तारीख" : "Acquired", asset.acquired_date);
          }

          if (asset.description) card.append(make("p", "personal-asset-description", asset.description));
          if (asset.ownership_basis) card.append(make("p", "personal-asset-description", asset.ownership_basis));
          if (asset.lifecycle_status === "unknown") {
            addFact(locale === "hi" ? "वर्तमान स्थिति" : "Current status",
              locale === "hi" ? "सार्वजनिक स्रोतों से पुष्ट नहीं — ऐतिहासिक रिपोर्ट" : "Not publicly confirmed — historical reporting only");
          }
          if (isHistorical) {
            const lifecycleLabels = {
              sold: locale === "hi" ? "बेचा गया" : "Sold",
              transferred: locale === "hi" ? "स्वामित्व हस्तांतरित" : "Transferred",
              destroyed: locale === "hi" ? "दुर्घटना/घटना में नष्ट" : "Destroyed in an accident or other event",
              written_off: locale === "hi" ? "राइट-ऑफ" : "Written off",
              scrapped: locale === "hi" ? "स्क्रैप किया गया" : "Scrapped",
              demolished: locale === "hi" ? "ध्वस्त किया गया" : "Demolished"
            };
            addFact(locale === "hi" ? "पूर्व स्थिति" : "Former status", lifecycleLabels[asset.lifecycle_status] || asset.lifecycle_status);
            addFact(locale === "hi" ? "घटना की तारीख" : "Event date", asset.event_date);
            addFact(locale === "hi" ? "घटना का विवरण" : "Event details", asset.event_details);
          }

          const evidenceList = make("ul", "personal-asset-sources");
          asset.sources.forEach(source => {
            const href = safeHttps(source.url);
            if (!href) return;
            const item = make("li", "");
            const link = make("a", "text-link", source.title || source.publisher || (locale === "hi" ? "स्रोत" : "Source"));
            link.href = href;
            link.target = "_blank";
            link.rel = "noopener noreferrer nofollow";
            item.append(link);
            const meta = [source.publisher, source.published_date, source.accessed_date].filter(Boolean).join(" · ");
            if (meta) item.append(document.createTextNode(" · " + meta));
            evidenceList.append(item);
          });
          if (evidenceList.childElementCount) card.append(evidenceList);
          grid.append(card);
        });

        group.append(grid);
        section.append(group);
      };

      addGroup(
        locale === "hi" ? "वर्तमान — स्रोतों से सत्यापित संपत्तियाँ" : "Current — source-verified assets",
        verifiedAssets
      );
      addGroup(
        locale === "hi" ? "रिपोर्टेड संपत्तियाँ — स्वतंत्र पुष्टि शेष" : "Reported assets — independent verification pending",
        reportedAssets,
        true
      );
      addGroup(
        locale === "hi" ? "पूर्व विमान, वेसल एवं प्रॉपर्टीज़ — ऐतिहासिक रिकॉर्ड" : "Former aircraft, vessels & properties — historical record",
        formerAssets,
        false,
        true
      );
      addGroup(
        locale === "hi" ? "ऐतिहासिक रिपोर्ट — वर्तमान स्थिति अपुष्ट" : "Historical reports — current status unconfirmed",
        unconfirmedAssets,
        false,
        false,
        true
      );

      if (section.childElementCount) anchor.parentNode.insertBefore(section, anchor);
    } catch {
      // Keep the rest of the public profile available if the optional asset module fails.
    }
  }

  async function renderVehicleCollection(profile) {
    const anchor = byId("profile-education");
    if (!anchor) return;

    const section = make("section", "profile-detail-section personal-assets-section vehicle-collection-section");
    section.append(make("h2", "detail-heading",
      locale === "hi" ? "कार कलेक्शन एवं लग्ज़री वाहन" : "Car Collection & Luxury Vehicles"));
    section.append(make("p", "profile-meta",
      locale === "hi"
        ? "केवल सार्वजनिक स्रोतों से पुष्ट स्वामित्व, पारिवारिक संबंध या उपयोग-संबंध दिखाए जाते हैं। निजी नंबर प्लेट, VIN, गैराज का पता, वाहन की वर्तमान लोकेशन या सुरक्षा संबंधी विवरण प्रकाशित नहीं किए जाते।"
        : "Only source-supported ownership, family association or use relationships are listed. Private number plates, VINs, garage addresses, live vehicle locations and security-sensitive details are never published."));

    let currentCars = [];
    let reportedCars = [];
    let formerCars = [];
    let statusUnknownCars = [];
    try {
      const {
        getCurrentPersonalAssets,
        getReportedCurrentPersonalAssets,
        getArchivedPersonalAssets,
        getUnconfirmedStatusPersonalAssets,
        isReusableAssetImage
      } = await import("/assets/personal-assets.js?v=2f8c2f6874149913");
      const cars = Array.isArray(profile.personal_assets)
        ? profile.personal_assets.filter(asset => asset && asset.asset_type === "car")
        : [];
      currentCars = getCurrentPersonalAssets(cars);
      reportedCars = getReportedCurrentPersonalAssets(cars);
      formerCars = getArchivedPersonalAssets(cars);
      statusUnknownCars = getUnconfirmedStatusPersonalAssets(cars);
      const relationships = {
        personal_ownership: locale === "hi" ? "व्यक्तिगत स्वामित्व" : "Personally owned",
        beneficial_ownership: locale === "hi" ? "लाभकारी स्वामित्व रिपोर्टेड" : "Reported beneficial ownership",
        family_owned: locale === "hi" ? "परिवार के स्वामित्व में" : "Family owned",
        company_owned: locale === "hi" ? "संबद्ध कंपनी के स्वामित्व में" : "Owned by an associated company",
        leased: locale === "hi" ? "लीज़ पर" : "Leased",
        chartered: locale === "hi" ? "चार्टर पर" : "Chartered",
        associated_use_only: locale === "hi" ? "उपयोग-संबंध पुष्ट; स्वामित्व नहीं" : "Use confirmed; ownership not established"
      };
      const categories = {
        luxury_car: locale === "hi" ? "लग्ज़री कार" : "Luxury car",
        supercar: locale === "hi" ? "सुपरकार" : "Supercar",
        hypercar: locale === "hi" ? "हाइपरकार" : "Hypercar",
        sports_car: locale === "hi" ? "स्पोर्ट्स कार" : "Sports car",
        limousine: locale === "hi" ? "लिमोज़िन" : "Limousine",
        classic_car: locale === "hi" ? "क्लासिक कार" : "Classic car",
        electric_car: locale === "hi" ? "इलेक्ट्रिक कार" : "Electric car",
        other: locale === "hi" ? "अन्य वाहन" : "Other vehicle"
      };

      const renderGroup = (title, carsInGroup, note = "") => {
        if (!carsInGroup.length) return;
        const group = make("div", "personal-assets-group");
        group.append(make("h3", "personal-assets-group-title", title));
        if (note) group.append(make("p", "personal-assets-verification-note", note));
        const grid = make("div", "personal-assets-grid");
        carsInGroup.forEach(asset => {
          const card = make("article", "personal-asset-card vehicle-asset-card");
          if (isReusableAssetImage(asset.image)) {
            const image = document.createElement("img");
            image.className = "personal-asset-image";
            image.src = safeHttps(asset.image.url);
            image.alt = asset.image.alt || [asset.manufacturer, asset.model].filter(Boolean).join(" ");
            image.loading = "lazy";
            image.decoding = "async";
            image.referrerPolicy = "no-referrer";
            card.append(image);
            const credit = make("p", "personal-asset-credit",
              [asset.image.credit, asset.image.license].filter(Boolean).join(" · "));
            const sourceUrl = safeHttps(asset.image.source_url);
            const licenseUrl = safeHttps(asset.image.license_url);
            if (sourceUrl) {
              const sourceLink = make("a", "text-link", locale === "hi" ? "इमेज स्रोत" : "Image source");
              sourceLink.href = sourceUrl;
              sourceLink.target = "_blank";
              sourceLink.rel = "noopener noreferrer nofollow";
              credit.append(document.createTextNode(" · "), sourceLink);
            }
            if (licenseUrl) {
              const licenseLink = make("a", "text-link", locale === "hi" ? "लाइसेंस" : "Licence");
              licenseLink.href = licenseUrl;
              licenseLink.target = "_blank";
              licenseLink.rel = "noopener noreferrer nofollow";
              credit.append(document.createTextNode(" · "), licenseLink);
            }
            card.append(credit);
          }
          const name = [asset.public_name, asset.manufacturer, asset.model].filter(Boolean).join(" · ");
          card.append(make("h3", "personal-asset-title", name || (locale === "hi" ? "कार" : "Car")));
          card.append(make("p", "personal-asset-type", categories[asset.vehicle_category] || (locale === "hi" ? "कार" : "Car")));
          card.append(make("p", "personal-asset-relation",
            relationships[asset.relationship] || (locale === "hi" ? "सार्वजनिक स्रोतों में दर्ज संबंध" : "Publicly documented relationship")));
          if (asset.model_year) card.append(make("p", "profile-meta",
            (locale === "hi" ? "मॉडल वर्ष: " : "Model year: ") + asset.model_year));
          if (asset.ownership_entity) card.append(make("p", "profile-meta",
            (locale === "hi" ? "स्वामित्व इकाई: " : "Ownership entity: ") + asset.ownership_entity));
          if (asset.acquired_date) card.append(make("p", "profile-meta",
            (locale === "hi" ? "प्राप्ति तारीख: " : "Acquired: ") + asset.acquired_date));
          if (asset.reported_purchase_price_display) card.append(make("p", "profile-meta",
            (locale === "hi" ? "रिपोर्टेड खरीद मूल्य: " : "Reported purchase price: ") + asset.reported_purchase_price_display));
          if (asset.description) card.append(make("p", "personal-asset-description", asset.description));
          if (asset.ownership_basis) card.append(make("p", "personal-asset-description", asset.ownership_basis));
          if (asset.verification_status === "reported") card.append(make("p", "personal-asset-verification-note",
            locale === "hi" ? "स्थिति: रिपोर्टेड — स्वतंत्र पुष्टि शेष" : "Status: reported — independent confirmation pending"));
          if (asset.lifecycle_status === "unknown") {
            card.append(make("p", "personal-asset-verification-note",
              locale === "hi"
                ? "वर्तमान स्थिति सार्वजनिक स्रोतों से पुष्ट नहीं; यह ऐतिहासिक रिपोर्ट है, मौजूदा कब्ज़े का दावा नहीं।"
                : "Current status is not publicly confirmed; this is a historical report, not a claim of present possession."));
          } else if (asset.lifecycle_status !== "active") {
            card.append(make("p", "personal-asset-verification-note",
              (locale === "hi" ? "पूर्व वाहन स्थिति: " : "Former vehicle status: ") + asset.lifecycle_status +
              (asset.event_date ? " · " + asset.event_date : "")));
          }
          const sources = make("ul", "personal-asset-sources");
          (asset.sources || []).forEach(source => {
            const href = safeHttps(source.url);
            if (!href) return;
            const item = make("li", "");
            const link = make("a", "text-link", source.title || source.publisher || (locale === "hi" ? "स्रोत" : "Source"));
            link.href = href;
            link.target = "_blank";
            link.rel = "noopener noreferrer nofollow";
            item.append(link);
            const meta = [source.publisher, source.published_date, source.accessed_date].filter(Boolean).join(" · ");
            if (meta) item.append(document.createTextNode(" · " + meta));
            sources.append(item);
          });
          if (sources.childElementCount) card.append(sources);
          grid.append(card);
        });
        group.append(grid);
        section.append(group);
      };

      renderGroup(
        locale === "hi" ? "वर्तमान — स्रोतों से सत्यापित कारें" : "Current — source-verified cars",
        currentCars
      );
      renderGroup(
        locale === "hi" ? "रिपोर्टेड कारें — स्वतंत्र पुष्टि शेष" : "Reported cars — independent verification pending",
        reportedCars,
        locale === "hi"
          ? "इनका उल्लेख प्रतिष्ठित सार्वजनिक रिपोर्टों में है, लेकिन स्वामित्व या उपयोग-संबंध की स्वतंत्र पुष्टि शेष है।"
          : "These cars appear in reputable public reporting, but the ownership or use relationship is not independently confirmed."
      );
      renderGroup(
        locale === "hi" ? "पूर्व कारें — ऐतिहासिक रिकॉर्ड" : "Former cars — historical record",
        formerCars
      );
      renderGroup(
        locale === "hi" ? "ऐतिहासिक रिपोर्ट — वर्तमान स्थिति अपुष्ट" : "Historical reports — current status unconfirmed",
        statusUnknownCars,
        locale === "hi"
          ? "स्रोत पुराने स्वामित्व या उपयोग का उल्लेख करते हैं, लेकिन वर्तमान स्वामित्व/कब्ज़े की पुष्टि नहीं करते।"
          : "Sources describe historic ownership or use but do not establish current ownership or possession. These are not listed as current vehicles."
      );
    } catch {
      // The biography and the rest of the profile stay available if the optional vehicle renderer fails.
    }

    if (!currentCars.length && !reportedCars.length && !formerCars.length && !statusUnknownCars.length) {
      section.append(make("p", "profile-meta",
        profile.profile_type === "family_wealth_group"
          ? (locale === "hi"
            ? "यह परिवार/समूह प्रोफ़ाइल है। किसी व्यक्ति को कार का स्वामी तभी बताया जाएगा जब सार्वजनिक स्रोत उस संबंध की पुष्टि करें।"
            : "This is a family/group profile. A vehicle will be attributed to an individual only when public evidence supports that relationship.")
          : (locale === "hi"
            ? "इस व्यक्ति के कार कलेक्शन का स्रोत-समीक्षित रिकॉर्ड अभी प्रकाशित नहीं है। इसका अर्थ यह नहीं है कि उनके पास कारें नहीं हैं।"
            : "No source-reviewed car collection is published for this person yet. This does not mean the person owns no cars.")));
    }

    if (section.childElementCount) anchor.parentNode.insertBefore(section, anchor);
  }

  async function renderMediaMentions(profile) {
    const anchor = byId("profile-achievements");
    if (!anchor) return;

    const section = make("section", "profile-detail-section media-mentions-section");
    section.append(make("h2", "detail-heading",
      locale === "hi" ? "मीडिया में उल्लेख एवं कवरेज" : "Media Mentions & Coverage"));
    section.append(make("p", "profile-meta",
      locale === "hi"
        ? "नीचे केवल व्यक्ति-विशिष्ट सार्वजनिक मीडिया संदर्भ दिखाए जाते हैं। प्रकाशक की मूल सामग्री और संदर्भ के लिए लिंक खोलें; सूची किसी समर्थन या साझेदारी का संकेत नहीं है।"
        : "Only person-specific public media references are listed. Open the publisher link for the original context; inclusion does not imply endorsement or partnership."));

    let mentions = [];
    try {
      const { getPublicMediaMentions } = await import("/assets/media-mentions.js?v=ee0eb801de9a92d3");
      mentions = getPublicMediaMentions(profile);
    } catch {
      // The profile remains readable if the optional media-reference module is unavailable.
    }
    if (!mentions.length) {
      section.append(make("p", "profile-meta",
        locale === "hi"
          ? "इस प्रोफ़ाइल के लिए स्रोत-समीक्षित मीडिया उल्लेख अभी प्रकाशित नहीं हैं।"
          : "No source-reviewed media mentions are published for this profile yet."));
    } else {
      const list = make("div", "detail-list media-mentions-list");
      mentions.forEach(mention => {
        const item = make("article", "detail-list-item media-mention-item");
        const link = make("a", "text-link media-mention-title", mention.title);
        link.href = mention.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        item.append(link);
        const meta = [mention.publisher, mention.published_date, mention.mention_type.replace(/_/g, " ")]
          .filter(Boolean).join(" · ");
        if (meta) item.append(make("p", "profile-meta media-mention-meta", meta));
        item.append(make("p", "profile-meta",
          (locale === "hi" ? "साक्ष्य स्थिति: " : "Evidence: ") +
          (mention.evidence_status === "verified"
            ? (locale === "hi" ? "सत्यापित" : "Verified")
            : (locale === "hi" ? "रिपोर्टेड" : "Reported"))));
        if (mention.summary) item.append(make("p", "profile-meta", mention.summary));
        list.append(item);
      });
      section.append(list);
    }
    anchor.insertAdjacentElement("afterend", section);
  }

  function renderEducation(profile) {
    const host = byId("profile-education");
    if (!host) return;
    host.replaceChildren();
    const hindi = locale === "hi";
    host.append(make("h2", "detail-heading",
      hindi ? "शिक्षा एवं संस्थान" : "Education & institutions"));
    const education = Array.isArray(profile?.education) ? profile.education.filter(item =>
      item && (item.qualification || item.degree || item.institution)
    ) : [];
    if (!education.length) {
      host.append(make("p", "profile-meta",
        hindi
          ? "समीक्षित सार्वजनिक स्रोतों में शिक्षा का विवरण उपलब्ध नहीं है।"
          : "Education details are not publicly confirmed in the sources reviewed."));
      return;
    }
    const list = make("div", "detail-list");
    education.forEach(item => {
      const row = make("article", "detail-list-item");
      row.append(make("strong", "", item.qualification || item.degree || (hindi ? "शिक्षा" : "Education")));
      if (item.institution) row.append(make("p", "profile-meta", item.institution));
      if (item.year) row.append(make("p", "profile-meta", String(item.year)));
      const evidence = safeHttps(item.source_url);
      if (evidence) {
        const link = make("a", "text-link", hindi ? "स्रोत ↗" : "Evidence ↗");
        link.href = evidence;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        row.append(link);
      }
      list.append(row);
    });
    host.append(list);
  }

  function renderHistoricalTimeline(profile) {
    const host = byId("profile-achievements");
    if (!host) return;
    const explicitEvents = Array.isArray(profile.historical_events) ? profile.historical_events : [];
    const sourceEvents = explicitEvents.slice();
    const eventKeys = new Set(sourceEvents.map(item =>
      String(item.title || "").trim().toLowerCase() + "|" + String(item.date || item.event_date || "")
    ));
    (Array.isArray(profile.achievements) ? profile.achievements : []).forEach(item => {
      const event = {
        date: item.date || "",
        title: item.title || "",
        description: item.description || "",
        category: "career",
        sources: item.source_url ? [{ title: "Achievement evidence", url: item.source_url }] : []
      };
      const key = String(event.title).trim().toLowerCase() + "|" + String(event.date);
      if (event.title && !eventKeys.has(key)) {
        sourceEvents.push(event);
        eventKeys.add(key);
      }
    });
    const events = sourceEvents.slice().sort((a, b) => {
      const key = item => {
        const match = String(item.date || item.event_date || "").match(/\d{4}(?:-\d{2})?(?:-\d{2})?/);
        return match ? match[0] : "9999";
      };
      return key(a).localeCompare(key(b));
    });

    host.replaceChildren();
    host.append(make("h2", "detail-heading",
      locale === "hi" ? "ऐतिहासिक घटनाएँ एवं करियर टाइमलाइन" : "Historical Events & Career Timeline"));
    if (!events.length) {
      host.append(make("p", "profile-meta",
        locale === "hi"
          ? "सार्वजनिक स्रोतों से पुष्ट ऐतिहासिक घटनाओं की टाइमलाइन पर शोध जारी है।"
          : "The source-reviewed historical timeline is being researched; no dated events are published yet."));
      return;
    }

    const list = make("div", "detail-list historical-event-list");
    events.forEach(event => {
      const item = make("article", "detail-list-item historical-event-item");
      const heading = make("strong", "", event.title || (locale === "hi" ? "ऐतिहासिक घटना" : "Historical event"));
      item.append(heading);
      const eventDate = event.date || event.event_date || "";
      if (eventDate) item.append(make("span", "profile-meta", " · " + eventDate));
      if (event.category) item.append(make("p", "profile-meta",
        (locale === "hi" ? "श्रेणी: " : "Category: ") + event.category.replace(/_/g, " ")));
      if (event.evidence_status) {
        item.append(make("p", "profile-meta",
          (locale === "hi" ? "साक्ष्य स्थिति: " : "Evidence status: ") + event.evidence_status.replace(/_/g, " ")));
      }
      if (event.status_note) item.append(make("p", "profile-meta", event.status_note));
      if (event.description) item.append(make("p", "profile-meta", event.description));
      const sources = Array.isArray(event.sources) ? event.sources.slice() : [];
      if (event.source_url) sources.push({ title: event.source_title || "Source", url: event.source_url });
      const sourceList = make("ul", "personal-asset-sources");
      sources.forEach(source => {
        const href = safeHttps(source.url);
        if (!href) return;
        const row = make("li", "");
        const link = make("a", "text-link", source.title || source.publisher || (locale === "hi" ? "स्रोत" : "Source"));
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        row.append(link);
        if (source.publisher) row.append(document.createTextNode(" · " + source.publisher));
        sourceList.append(row);
      });
      if (sourceList.childElementCount) item.append(sourceList);
      list.append(item);
    });
    host.append(list);
  }

  function renderInvestigationReportAccess(profile) {
    const timeline = byId("profile-achievements");
    if (!timeline || timeline.dataset.investigationSection === "mounted") return;
    const section = make("section", "profile-detail-section investigation-report-section");
    section.dataset.investigationSection = "mounted";
    section.append(make("h2", "detail-heading",
      locale === "hi" ? "जाँच एवं विस्तृत रिसर्च रिपोर्ट" : "Investigation & Research Dossier"));
    section.append(make("p", "profile-meta",
      locale === "hi"
        ? "विस्तृत डोज़ियर में सार्वजनिक नियामकीय फाइलिंग, न्यायालयी रिकॉर्ड, कंपनी खुलासे, स्वामित्व संबंध और प्रतिष्ठित रिपोर्टिंग शामिल हो सकती है। आरोप, जाँच, समझौते, खारिज मामले और अंतिम निष्कर्ष अलग-अलग स्पष्ट किए जाएँगे।"
        : "Where published, the extended dossier draws on public regulatory filings, court records, company disclosures, ownership evidence and reputable reporting. Allegations, investigations, settlements, dismissals and final findings are clearly distinguished."));
    const teaser = make("div", "membership-teaser profile-premium-teaser");
    const copy = make("div", "");
    copy.append(make("div", "eyebrow", "PREMIUM RESEARCH"));
    copy.append(make("h3", "", locale === "hi" ? "विस्तृत व्यक्ति-विशेष डोज़ियर" : "Extended person-specific dossier"));
    copy.append(make("p", "profile-meta",
      locale === "hi"
        ? "विस्तृत रिसर्च डोज़ियर और डाउनलोड योग्य रिपोर्ट Premium workspace के लिए निर्धारित हैं। Premium checkout और access अभी जारी नहीं हैं।"
        : "Extended research dossiers and downloadable reports are reserved for the Premium workspace. Premium checkout and access are not yet released."));
    const price = make("div", "teaser-price");
    const link = make("a", "button button-outline",
      locale === "hi" ? "रिसर्च वर्कस्पेस देखें ↗" : "View research workspace ↗");
    link.href = rootPrefix + "premium.html#dossier-section";
    price.append(link);
    teaser.append(copy, price);
    section.append(teaser);
    timeline.insertAdjacentElement("afterend", section);
  }

  function renderProfileBiodataHeading() {
    const facts = byId("profile-facts");
    const heading = facts?.closest(".profile-detail-section")?.querySelector(".detail-heading");
    if (heading) heading.textContent = locale === "hi" ? "जीवनी एवं व्यक्तिगत विवरण" : "Biography & Biodata";
  }

  async function renderProfile(profile) {
    let publicBirth = {
      dateOfBirth: null,
      ageProfile: {
        ...profile,
        date_of_birth: null,
        date_of_birth_status: profile.date_of_birth_status === "conflicting" ? "conflicting" : "not_verified",
        reported_age: null,
        reported_age_as_of: null,
        reported_age_source: null
      }
    };
    try {
      const { getPublicBirthPresentation } = await import("/assets/profile-enrichment.js?v=5c1d8ab3cb79611d");
      publicBirth = getPublicBirthPresentation(profile);
    } catch {
      // Fail closed: no raw DOB/age is exposed without the verification helper.
    }

    byId("profile-content").classList.remove("hidden");
    renderProfileRankingSummary(profile);
    syncPublicBirthFacts(profile, publicBirth);
    const isHindiProfile = locale === "hi";
    const displayName = isHindiProfile ? (profile.name_hi || profile.name) : profile.name;
    const displaySummary = isHindiProfile
      ? (profile.summary_hi || (profile.name + " की सार्वजनिक प्रोफ़ाइल, व्यवसाय और उपलब्ध संपत्ति अनुमान।"))
      : (profile.summary || (profile.name + " — RICHLIST billionaire profile"));
    const displayPosition = isHindiProfile ? (profile.position_hi || profile.position) : profile.position;
    const displayIndustry = isHindiProfile ? (profile.industry_hi || profile.industry) : profile.industry;
    const profileEyebrow = document.querySelector(".profile-hero .eyebrow");
    if (profileEyebrow) profileEyebrow.textContent = profile.directory_classification === "public_business_leader"
      ? (isHindiProfile ? "सार्वजनिक कारोबारी प्रोफ़ाइल · रैंक नहीं" : "PUBLIC BUSINESS PROFILE · UNRANKED")
      : profile.profile_type === "family_wealth_group"
        ? (isHindiProfile ? "परिवार की संयुक्त संपत्ति प्रोफ़ाइल" : "FAMILY WEALTH PROFILE")
        : (isHindiProfile ? "सार्वजनिक संपत्ति प्रोफ़ाइल" : "PUBLIC WEALTH PROFILE");
    if (!isPrerendered) {
      document.title = displayName + (isHindiProfile ? " — प्रोफ़ाइल, कारोबार व संपत्ति | RICHLIST" : " — Net Worth, Business & Profile | RICHLIST");
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.href = canonicalProfileUrl;
      const description = document.querySelector('meta[name="description"]');
      if (description) description.content = (displaySummary).slice(0, 300);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.content = displayName + " — RICHLIST";
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogDescription) ogDescription.content = (displaySummary).slice(0, 300);
      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.content = canonicalProfileUrl;
      const twitterTitle = document.querySelector('meta[name="twitter:title"]');
      if (twitterTitle) twitterTitle.content = displayName + " — RICHLIST";
      const twitterDescription = document.querySelector('meta[name="twitter:description"]');
      if (twitterDescription) twitterDescription.content = (displaySummary).slice(0, 300);
    }

    const oldJsonLd = document.getElementById("richlist-person-jsonld");
    if (oldJsonLd) oldJsonLd.remove();
    const isGroupProfile = profile.profile_type === "family_wealth_group";
    const personJsonLd = {
      "@context": "https://schema.org",
      "@type": isGroupProfile ? "Thing" : "Person",
      "name": displayName,
      "url": canonicalProfileUrl,
      "description": displaySummary,
      ...(!isGroupProfile && displayPosition ? { "jobTitle": displayPosition } : {}),
      ...(!isGroupProfile && profile.organization ? { "worksFor": { "@type": "Organization", "name": profile.organization } } : {}),
      ...(publicBirth.dateOfBirth ? { "birthDate": publicBirth.dateOfBirth } : {}),
      ...(!isGroupProfile && profile.country ? { "nationality": { "@type": "Country", "name": profile.country } } : {}),
      ...(!isGroupProfile && profile.gender ? { "gender": profile.gender } : {}),
      ...(profile.image && safeHttps(profile.image.url) ? { "image": safeHttps(profile.image.url) } : {}),
      ...(isGroupProfile ? { "additionalProperty": [
        ...(profile.rank_india_2026 ? [{ "@type": "PropertyValue", "name": "India rank 2026", "value": profile.rank_india_2026 }] : []),
        ...(profile.estimated_net_worth ? [{ "@type": "PropertyValue", "name": "Reported joint/family wealth estimate", "value": (profile.currency || "USD") + " " + profile.estimated_net_worth, "description": "Third-party estimate; valuation date " + (profile.as_of_date || "not stated") + "; not an individual fortune." }] : []),
        ...(profile.wealth_scope ? [{ "@type": "PropertyValue", "name": "Wealth scope", "value": profile.wealth_scope }] : [])
      ] } : {}),
      ...(Array.isArray(profile.social_profiles) ? {
        "sameAs": profile.social_profiles.filter(item => item.official === true && safeHttps(item.url)).map(item => safeHttps(item.url))
      } : {})
    };
    const jsonLdScript = document.createElement("script");
    jsonLdScript.type = "application/ld+json";
    jsonLdScript.id = "richlist-person-jsonld";
    jsonLdScript.textContent = JSON.stringify(personJsonLd);
    document.head.append(jsonLdScript);

    setText("profile-name", displayName, "Profile");
    setText("profile-position", displayPosition);
    setText("profile-organization", profile.organization);
    setText("profile-summary", displaySummary, isHindiProfile ? "यह स्रोत-समीक्षित सार्वजनिक प्रोफ़ाइल है।" : "This profile contains public information reviewed by the RICHLIST editorial team.");
    const realtime = profile.global_realtime_snapshot;
    const hasRealtime = realtime && Number.isFinite(Number(realtime.net_worth_usd_billion));
    setText("profile-networth",
      hasRealtime
        ? "USD " + Number(realtime.net_worth_usd_billion).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " billion"
        : (profile.estimated_net_worth ? (profile.currency || "USD") + " " + profile.estimated_net_worth : ""),
      "Not published"
    );
    setText("profile-worth-date",
      hasRealtime
        ? (locale === "hi" ? "Forbes Real-Time अनुमान: " : "Forbes Real-Time snapshot: ") +
          realtime.as_of_date + " · " + realtime.as_of_time +
          (realtime.as_of_time_ist ? " (" + realtime.as_of_time_ist + ")" : "")
        : (profile.as_of_date
          ? "Estimate as of " + profile.as_of_date + (profile.as_of_time ? " · " + profile.as_of_time : "")
          : ""),
      "No valuation date published"
    );
    setText("profile-wealth-scope",
      hasRealtime
        ? (profile.wealth_scope || (locale === "hi"
          ? "Forbes का तृतीय-पक्ष संपत्ति अनुमान; audited personal balance sheet या liquid cash नहीं।"
          : "Forbes third-party estimate; not an audited personal balance sheet or liquid cash."))
        : profile.wealth_scope,
      "Estimate scope not confirmed");
    setText("profile-source-wealth", profile.source_of_wealth);
    setText("profile-income-status", profile.income_status, "Personal annual income not publicly disclosed");
    setText("profile-reviewed",
      profile.reviewed_at ? "Reviewed " + profile.reviewed_at : "",
      "Review date pending"
    );
    renderWealthPanel(profile);
    renderSecFilingMonitor(profile);
    renderCompareCta(profile);
    renderProfileBiodataHeading();
    renderEducation(profile);
    renderHistoricalTimeline(profile);
    await renderMediaMentions(profile);
    await Promise.all([
      renderVehicleCollection(profile),
      renderPersonalAssets(profile)
    ]);

    const photo = byId("profile-photo");
    const placeholder = byId("profile-photo-placeholder");
    const attribution = byId("photo-attribution");
    const portraitInitials=String(profile.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
    placeholder.textContent=portraitInitials;
    placeholder.setAttribute("role","img");
    placeholder.setAttribute("aria-label",profile.name+" — portrait not yet available from a verified reusable source");

    if (profile.image && profile.image.storage === "first_party_static_asset" && safeHttps(profile.image.url)) {
      photo.src = profile.image.url;
      photo.alt = profile.image.alt || profile.name + " portrait";
      photo.referrerPolicy = "no-referrer";
      photo.classList.toggle("sharealike-photo", /share.?alike/i.test(profile.image.license || ""));
      photo.classList.remove("hidden");
      placeholder.classList.add("hidden");
      const ogImage = document.querySelector('meta[property="og:image"]');
      if (ogImage) ogImage.content = safeHttps(profile.image.url);
      const twitterImage = document.querySelector('meta[name="twitter:image"]');
      if (twitterImage) twitterImage.content = safeHttps(profile.image.url);

      attribution.replaceChildren();

      const credit = make("span", "photo-credit", profile.image.credit || "Photo credit");
      attribution.append(credit, document.createTextNode(" · "));

      const licenseUrl = safeHttps(profile.image.license_url);
      if (licenseUrl) {
        const licenseLink = make("a", "text-link", profile.image.license || "Image licence");
        licenseLink.href = licenseUrl;
        licenseLink.target = "_blank";
        licenseLink.rel = "noopener noreferrer nofollow";
        attribution.append(licenseLink);
      } else {
        attribution.append(document.createTextNode(profile.image.license || "Licence not recorded"));
      }

      const sourceUrl = safeHttps(profile.image.source_url);
      if (sourceUrl) {
        const sourceLink = make("a", "text-link", " · image source");
        sourceLink.href = sourceUrl;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer nofollow";
        attribution.append(sourceLink);
      }
      if (profile.image.transformation_note) {
        attribution.append(document.createTextNode(" · " + profile.image.transformation_note));
      }

      photo.onerror = () => {
        photo.classList.add("hidden");
        placeholder.classList.remove("hidden");
        attribution.textContent = "Photo unavailable. Licence and attribution details remain in the record.";
      };
    } else {
      photo.classList.add("hidden");
      placeholder.classList.remove("hidden");
      attribution.textContent = "Portrait not yet available from a verified reusable source.";
    }

    if (!isPrerendered) {
    const facts = byId("profile-facts");
    if (facts) facts.replaceChildren();
    ["profile-education","profile-family","profile-achievements","profile-social","profile-sources"].forEach(id => {
      const node = byId(id);
      if (node) node.replaceChildren();
    });
    addField(facts, "Post / position", profile.position);
    addField(facts, "Organization", profile.organization);
    addField(facts, "Gender", profile.gender, "Not publicly disclosed");
    const familyGroup = profile.profile_type === "family_wealth_group";
    addField(facts, locale === "hi" ? "जन्मतिथि" : "Date of birth", publicBirth.dateOfBirth,
      familyGroup
        ? (locale === "hi" ? "परिवार/समूह प्रोफ़ाइल पर लागू नहीं" : "Not applicable to a family/group profile")
        : (locale === "hi" ? "सत्यापित सार्वजनिक स्रोत उपलब्ध नहीं" : "Not publicly disclosed in verified sources"));
    const ageValue = !familyGroup && publicBirth.ageProfile && window.RICHLIST_AGE?.formatAge
      ? window.RICHLIST_AGE.formatAge(publicBirth.ageProfile)
      : "";
    addField(facts, locale === "hi" ? "आयु" : "Age", ageValue,
      familyGroup
        ? (locale === "hi" ? "परिवार/समूह प्रोफ़ाइल पर लागू नहीं" : "Not applicable to a family/group profile")
        : (locale === "hi" ? "सत्यापित सार्वजनिक स्रोत उपलब्ध नहीं" : "Not publicly disclosed in verified sources"));
    addField(facts, "Country", profile.country);
    const formatPublishedRank = value =>
      Number.isInteger(Number(value)) && Number(value) > 0 ? "#" + Number(value) : "";
    addField(facts, locale === "hi" ? "वैश्विक रैंक (2026)" : "Global rank (2026)",
      formatPublishedRank(profile.rank_global_2026), locale === "hi" ? "रैंक प्रकाशित नहीं" : "Not ranked");
    addField(facts, locale === "hi" ? "भारत रैंक (2026)" : "India rank (2026)",
      formatPublishedRank(profile.rank_india_2026), locale === "hi" ? "रैंक प्रकाशित नहीं" : "Not ranked");
    addField(facts, locale === "hi" ? "मध्य प्रदेश रैंक (2026)" : "Madhya Pradesh rank (2026)",
      formatPublishedRank(profile.regional_rankings?.madhya_pradesh_2026), locale === "hi" ? "रैंक प्रकाशित नहीं" : "Not ranked");
    addField(facts, locale === "hi" ? "भोपाल रैंक (2026)" : "Bhopal rank (2026)",
      formatPublishedRank(profile.regional_rankings?.bhopal_2026), locale === "hi" ? "रैंक प्रकाशित नहीं" : "Not ranked");
    if (profile.global_estimated_net_worth) {
      addField(facts, locale === "hi" ? "वैश्विक संपत्ति अनुमान" : "Global wealth estimate",
        (profile.global_net_worth_currency || "USD") + " " + profile.global_estimated_net_worth);
    }
    if (profile.global_realtime_snapshot) {
      addField(facts, locale === "hi" ? "Forbes Real-Time snapshot" : "Forbes Real-Time snapshot",
        "USD " + Number(profile.global_realtime_snapshot.net_worth_usd_billion).toLocaleString("en-US", { maximumFractionDigits: 2 }) +
          " billion · " + profile.global_realtime_snapshot.as_of_date + " · " + profile.global_realtime_snapshot.as_of_time);
    }
    if (profile.global_net_worth_as_of_date) {
      addField(facts, locale === "hi" ? "पिछले वैश्विक अनुमान की तारीख" : "Earlier global estimate as of",
        profile.global_net_worth_as_of_date);
    }
    addField(facts, "Religion", profile.religion, "Not publicly disclosed / not confirmed");
    addField(facts, "Public business address", profile.public_business_address, "No public business address listed");
    addField(facts, "Source of wealth", profile.source_of_wealth);

    addList(
      byId("profile-family"),
      "Publicly disclosed adult family",
      profile.family_members,
      item => {
        const box = make("div", "family-item");
        box.append(make("strong", "", item.name || "Name not disclosed"));
        if (item.relationship) box.append(make("span", "profile-meta", " · " + item.relationship));
        return box;
      },
      "No family relationship has been independently verified for publication."
    );

    renderSources(byId("profile-sources"), profile.sources);
    }
    const socialPlaceholder = byId("profile-social");
    if (socialPlaceholder) {
      socialPlaceholder.replaceChildren();
      socialPlaceholder.classList.add("hidden");
    }
    addSocialProfiles(document.querySelector(".profile-photo-frame"), profile);
    renderPublicReferenceSources(profile);
    setupShare(displayName);
    addProfilePdfButton();
    loadFollowState();
    import("/assets/person-updates.js?v=f63fde08cb2cfd12")
      .then(({ mountPersonUpdates }) => mountPersonUpdates({
        slug,
        name: profile.name || displayName,
        locale
      }))
      .catch(() => {
        // Profile facts and follow controls remain usable if the optional updates module is unavailable.
      });
  }

  async function loadProfileRecords() {
    const [apiResult, localResult] = await Promise.allSettled([
      fetch("/api/intelligence/people?limit=500", { cache: "no-store" }).then(async response => {
        if (!response.ok) throw new Error("First-party profile API unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.data)) throw new Error("Invalid first-party profile response");
        return { records: payload.data, deletedRecordKeys: payload.deleted_record_keys || [] };
      }),
      fetch(rootPrefix + "data/billionaires.json", { cache: "no-store" }).then(async response => {
        if (!response.ok) throw new Error("Static profile dataset unavailable");
        const records = await response.json();
        if (!Array.isArray(records)) throw new Error("Invalid static profile dataset");
        return records;
      })
    ]);

    const localRecords = localResult.status === "fulfilled" ? localResult.value : null;
    if (apiResult.status === "fulfilled") {
      const deletedSlugs = new Set(apiResult.value.deletedRecordKeys);
      const apiRecords = apiResult.value.records;
      if (!localRecords) return apiRecords;
      const safeLocalRecords = localRecords.filter(item => item && !deletedSlugs.has(item.slug));
      let mergedRecords = apiRecords;
      try {
        const { mergePersonalAssetsFromLocal } = await import("/assets/personal-assets.js?v=2f8c2f6874149913");
        mergedRecords = mergePersonalAssetsFromLocal(mergedRecords, safeLocalRecords);
      } catch {
        // The first-party profile data remains available if optional asset enrichment fails.
      }
      try {
        const { mergeMissingProfileFieldsFromLocal } = await import("/assets/profile-enrichment.js?v=5c1d8ab3cb79611d");
        mergedRecords = mergeMissingProfileFieldsFromLocal(mergedRecords, safeLocalRecords);
      } catch {
        // Missing verified enrichment must not break the first-party profile API.
      }
      try {
        const { mergeProfileRankingFieldsFromLocal } = await import("/assets/profile-ranking-data.js?v=672da2423318b9b5");
        mergedRecords = mergeProfileRankingFieldsFromLocal(mergedRecords, safeLocalRecords);
      } catch {
        // Rank metadata is supplemental; a temporary module failure must not break profiles.
      }
      const localBySlug = new Map(safeLocalRecords.filter(item => item && item.slug).map(item => [item.slug, item]));
      mergedRecords = mergedRecords.map(record => {
        const local = localBySlug.get(record && record.slug);
        if (!local || record.__richlist_live_override === true) return record;
        const mergedSources = [
          ...(Array.isArray(record.sources) ? record.sources : []),
          ...(Array.isArray(local.sources) ? local.sources : [])
        ];
        const sourcesByUrl = new Map();
        mergedSources.forEach(source => {
          if (source && safeHttps(source.url)) sourcesByUrl.set(source.url, source);
        });
        const mergedIndependentEstimates = [
          ...(Array.isArray(record.third_party_wealth_estimates) ? record.third_party_wealth_estimates : []),
          ...(Array.isArray(local.third_party_wealth_estimates) ? local.third_party_wealth_estimates : [])
        ];
        const estimatesByPublisher = new Map();
        mergedIndependentEstimates.forEach(item => {
          if (!item || !item.publisher || !item.list_name || !item.valuation_date) return;
          estimatesByPublisher.set([item.publisher,item.list_name,item.valuation_date].join("|"), item);
        });
        return {
          ...record,
          ...(Array.isArray(local.historical_events) ? { historical_events: local.historical_events } : {}),
          ...(Array.isArray(local.public_reference_sources) ? { public_reference_sources: local.public_reference_sources } : {}),
          ...(Array.isArray(local.social_profiles) ? { social_profiles: local.social_profiles } : {}),
          ...(Array.isArray(local.media_mentions) ? { media_mentions: local.media_mentions } : {}),
          ...(local.global_realtime_snapshot ? { global_realtime_snapshot: local.global_realtime_snapshot } : {}),
          ...(local.estimated_net_worth ? { estimated_net_worth: local.estimated_net_worth } : {}),
          ...(local.currency ? { currency: local.currency } : {}),
          ...(local.as_of_date ? { as_of_date: local.as_of_date } : {}),
          ...(local.as_of_time ? { as_of_time: local.as_of_time } : {}),
          ...(local.wealth_scope ? { wealth_scope: local.wealth_scope } : {}),
          ...(sourcesByUrl.size ? { sources: [...sourcesByUrl.values()] } : {}),
          ...(estimatesByPublisher.size ? { third_party_wealth_estimates: [...estimatesByPublisher.values()] } : {})
        };
      });
      // Add newly reviewed static profiles not yet present in the immutable D1 release.
      // Existing API profile facts remain authoritative; only reviewed rank metadata is overlaid.
      const apiSlugs = new Set(mergedRecords.map(item => item && item.slug).filter(Boolean));
      const supplementalProfiles = safeLocalRecords.filter(item =>
        item && item.status === "published" && item.slug && !apiSlugs.has(item.slug)
      );
      return mergedRecords.concat(supplementalProfiles);
    }
    if (localRecords) return localRecords;
    throw new Error("Profile data could not be loaded.");
  }

  ensureAgeHelper().then(loadProfileRecords)
    .then(async records => {
      const profile = records.find(item => item && item.slug === slug && item.status === "published");
      if (!profile) {
        status.textContent = "This profile is not published yet. RICHLIST only displays profiles after source review.";
        return;
      }

      await renderProfile(profile);
      status.textContent = "";
    })
    .catch(() => {
      status.textContent = "The profile could not be loaded. Please try again later.";
    });
})();
