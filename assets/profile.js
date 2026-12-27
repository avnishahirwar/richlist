(() => {
  const byId = id => document.getElementById(id);
  const isPrerendered = document.body.dataset.prerendered === "true";
  const locale = document.body.dataset.locale === "hi" ? "hi" : "en";
  const rootPrefix = locale === "hi" ? "../" : "./";
  const translations = {
    hi: {
      "profileNotFound":"यह प्रोफ़ाइल उपलब्ध नहीं है।",
      "loading":"स्रोत-समीक्षित प्रोफ़ाइल लोड हो रही है…",
      "netWorth":"अनुमानित कुल संपत्ति",
      "lastChange":"पिछला बदलाव",
      "yearChange":"वर्ष-दर-वर्ष बदलाव",
      "wealthPerformance":"संपत्ति का प्रदर्शन",
      "movement":"कुल संपत्ति में बदलाव",
      "history":"ऐतिहासिक संपत्ति चार्ट",
      "awaiting":"सत्यापित ऐतिहासिक डेटा उपलब्ध होने की प्रतीक्षा है",
      "compare":"अपनी संपत्ति की तुलना करें",
      "compareCopy":"इस प्रोफ़ाइल से निःशुल्क तुलना करें और अपना रिपोर्ट कार्ड डाउनलोड करें।",
      "compareButton":"मुफ़्त रिपोर्ट कार्ड बनाएँ",
      "notComparable":"इस व्यक्ति की अनुमानित संपत्ति संयुक्त पारिवारिक है; व्यक्तिगत हिस्सा प्रकाशित नहीं है, इसलिए व्यक्तिगत तुलना उपलब्ध नहीं है।",
      "technical":"तकनीकी विश्लेषण (Premium)",
      "technicalCopy":"गहन कंपनी एवं बाज़ार तकनीकी विश्लेषण सक्रिय Premium सदस्यता के लिए उपलब्ध होगा।"
    }
  };
  const tr = key => translations[locale]?.[key] || ({
    netWorth:"ESTIMATED NET WORTH",lastChange:"LAST CHANGE",yearChange:"YEAR-OVER-YEAR",
    wealthPerformance:"WEALTH PERFORMANCE",movement:"Net worth movement",history:"Historical net worth",
    awaiting:"Awaiting verified snapshots",compare:"Compare your wealth",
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

  function addSocialProfiles(container, links) {
    if (!container) return;

    const section = make("section", "profile-detail-section");
    section.append(make("h2", "detail-heading", "Official social media profiles"));

    const list = make("div", "social-profile-list");
    const domains = {
      linkedin: ["linkedin.com"],
      facebook: ["facebook.com"],
      instagram: ["instagram.com"],
      x: ["x.com", "twitter.com"],
      twitter: ["x.com", "twitter.com"],
      youtube: ["youtube.com"],
      website: []
    };

    (Array.isArray(links) ? links : []).forEach(item => {
      const href = safeHttps(item.url);
      if (!href) return;

      const platform = String(item.platform || "website").toLowerCase();
      const host = new URL(href).hostname.toLowerCase().replace(/^www\./, "");
      const allowed = domains[platform];

      if (allowed && allowed.length && !allowed.some(domain => host === domain || host.endsWith("." + domain))) {
        return;
      }

      const anchor = make("a", "social-profile-link");
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer nofollow";
      anchor.append(make("span", "social-name", item.label || item.platform || "Official profile"));

      const evidence = safeHttps(item.evidence_url);
      if (item.platform_verified === true && evidence && item.verification_checked_at) {
        anchor.append(make("span", "verified-mark", "✓ Platform verified"));
      } else if (item.official === true) {
        anchor.append(make("span", "official-mark", "Official link"));
      }

      list.append(anchor);
    });

    if (!list.childNodes.length) {
      section.append(make("p", "profile-meta", "No official social profile has been independently reviewed yet."));
    } else {
      section.append(list);
    }

    container.append(section);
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

      if (mineResponse.status === 401) {
        followButton.textContent = "Sign in to follow";
        followButton.addEventListener("click", () => {
          const next = window.location.pathname + window.location.search;
          window.location.href = "./account.html?next=" + encodeURIComponent(next);
        });
        return;
      }

      if (!mineResponse.ok) throw new Error("Follow status could not be loaded.");

      const mine = await mineResponse.json();
      let following = (mine.follows || []).some(item => item.slug === slug);

      const updateButton = () => {
        followButton.textContent = following ? "Following · Unfollow" : "＋ Follow";
        followButton.setAttribute("aria-pressed", String(following));
      };

      updateButton();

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
    const history = profileHistory(profile);
    const changes = profileChanges(history);
    const panel = make("section","wealth-panel profile-detail-section");
    panel.id = "profile-wealth-history";
    const heading = make("div","wealth-panel-heading");
    heading.append(make("div","eyebrow",tr("wealthPerformance")),make("h2","detail-heading",tr("movement")));
    const asOf = make("p","profile-meta","Latest valuation: "+(profile.as_of_date ? profileDateLabel(profile.as_of_date) : "Date unavailable")+(profile.as_of_time ? " · "+profile.as_of_time : ""));
    heading.append(asOf);
    panel.append(heading);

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
    addMetric(tr("lastChange"),changes.last ? profileDelta(changes.last.value,changes.last.unit,changes.last.currency) : "—",
      changes.last ? "vs "+profileDateLabel(changes.last.reference) : tr("awaiting"),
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
      section.append(make("p","profile-meta",tr("notComparable")));
    }
    const techLink = make("a","button button-outline",tr("technical"));
    techLink.href = "./technical-analysis.html?profile=" + encodeURIComponent(profile.slug);
    actions.append(techLink);
    section.append(actions);
    section.append(make("p","profile-meta",tr("technicalCopy")));
    const overview = document.querySelector(".profile-overview");
    if (overview) overview.insertAdjacentElement("afterend",section);
  }


  function renderPersonalAssets(profile) {
    const records = Array.isArray(profile.personal_assets) ? profile.personal_assets : [];
    if (!records.length) return;

    const labels = locale === "hi" ? {
      heading:"विमान, प्राइवेट जेट और समुद्री जहाज़",
      intro:"यहाँ केवल सार्वजनिक स्रोतों से सत्यापित संपत्तियाँ दिखाई जाती हैं। हर रिकॉर्ड में निजी, पारिवारिक, कंपनी-स्वामित्व, चार्टर्ड या केवल उपयोग की स्थिति अलग से बताई जाती है।",
      current:"वर्तमान में दर्ज संपत्तियाँ",
      former:"पूर्व / अब स्वामित्व में नहीं",
      type:{private_jet:"प्राइवेट जेट",aircraft:"विमान",helicopter:"हेलीकॉप्टर",yacht:"यॉट",cruise_vessel:"क्रूज़ / समुद्री जहाज़"},
      ownership:{personal:"व्यक्तिगत स्वामित्व",family:"पारिवारिक स्वामित्व",company:"कंपनी के स्वामित्व में",chartered_or_leased:"चार्टर्ड / लीज़ पर",reported_use_only:"उपयोग की रिपोर्ट; स्वामित्व सत्यापित नहीं",unknown:"स्वामित्व स्पष्ट नहीं"},
      status:{active:"वर्तमान",sold:"बेचा गया",destroyed:"नष्ट / दुर्घटना में क्षतिग्रस्त",retired:"सेवा से हटाया गया"},
      owner:"स्वामी / इकाई",operator:"ऑपरेटर",built:"निर्माण वर्ष",acquired:"प्राप्ति",statusDate:"स्थिति की पुष्टि",
      notes:"टिप्पणी",sources:"स्रोत व पुष्टि",imageUnavailable:"लाइसेंसयुक्त तस्वीर उपलब्ध नहीं"
    } : {
      heading:"Aircraft, private jets & vessels",
      intro:"Only publicly sourced, reviewed assets appear here. Personal, family, company-owned, chartered and reported-use relationships are labelled separately.",
      current:"Current reported assets",
      former:"Former / no longer held",
      type:{private_jet:"Private jet",aircraft:"Aircraft",helicopter:"Helicopter",yacht:"Yacht",cruise_vessel:"Cruise / sea vessel"},
      ownership:{personal:"Personally owned",family:"Family owned",company:"Company owned",chartered_or_leased:"Chartered / leased",reported_use_only:"Reported use; ownership not verified",unknown:"Ownership unclear"},
      status:{active:"Current",sold:"Sold",destroyed:"Destroyed / damaged beyond use",retired:"Retired"},
      owner:"Owner / entity",operator:"Operator",built:"Year built",acquired:"Acquired",statusDate:"Status verified",
      notes:"Note",sources:"Sources & verification",imageUnavailable:"No reusable licensed image"
    };

    const allowedTypes = ["private_jet","aircraft","helicopter","yacht","cruise_vessel"];
    const allowedStatuses = ["active","sold","destroyed","retired"];
    const valid = records.filter(item => {
      if (!item || typeof item.asset_id !== "string" || !/^[a-z0-9][a-z0-9-]{1,79}$/.test(item.asset_id)) return false;
      if (!allowedTypes.includes(item.asset_type) || !allowedStatuses.includes(item.status)) return false;
      if (!item.manufacturer || !item.model || !item.status_as_of || !Array.isArray(item.sources) || !item.sources.length) return false;
      const sources = item.sources.filter(source => source && safeHttps(source.url) && Array.isArray(source.claims_supported));
      const hasIdentity = sources.some(source => source.claims_supported.some(claim => ["identity","manufacturer_model"].includes(claim)));
      const hasStatus = sources.some(source => source.claims_supported.includes("status"));
      const hasRelationship = item.ownership_type === "unknown" ||
        (item.ownership_type === "reported_use_only"
          ? sources.some(source => source.claims_supported.includes("operation"))
          : sources.some(source => source.claims_supported.includes("ownership")));
      return hasIdentity && hasStatus && hasRelationship;
    });

    if (!valid.length) return;
    const section = make("section","profile-detail-section personal-assets-section");
    section.append(make("h2","detail-heading",labels.heading));
    section.append(make("p","profile-meta personal-assets-intro",labels.intro));

    const renderCard = item => {
      const card = make("article","personal-asset-card");
      const image = item.image;
      if (image && safeHttps(image.url) && image.alt && image.credit && image.license &&
          safeHttps(image.license_url) && safeHttps(image.source_url)) {
        const frame = make("div","personal-asset-image-frame");
        const photo = make("img","personal-asset-image");
        photo.src = safeHttps(image.url);
        photo.alt = image.alt;
        photo.loading = "lazy";
        photo.decoding = "async";
        photo.referrerPolicy = "no-referrer";
        photo.onerror = () => {
          photo.remove();
          frame.append(make("div","personal-asset-image-placeholder",labels.imageUnavailable));
        };
        frame.append(photo);
        card.append(frame);
        const credit = make("p","personal-asset-image-credit",image.credit + " · " + image.license);
        const licence = make("a","text-link","Licence");
        licence.href = safeHttps(image.license_url);
        licence.target = "_blank";
        licence.rel = "noopener noreferrer nofollow";
        const imageSource = make("a","text-link","Image source");
        imageSource.href = safeHttps(image.source_url);
        imageSource.target = "_blank";
        imageSource.rel = "noopener noreferrer nofollow";
        credit.append(document.createTextNode(" · "),licence,document.createTextNode(" · "),imageSource);
        card.append(credit);
      } else {
        card.append(make("div","personal-asset-image-placeholder",labels.imageUnavailable));
      }

      card.append(make("span","personal-asset-type",labels.type[item.asset_type]));
      card.append(make("h3","personal-asset-title",(item.display_name ? item.display_name + " — " : "") + item.manufacturer + " " + item.model));
      card.append(make("span","personal-asset-status",labels.status[item.status]));
      const relationship = labels.ownership[item.ownership_type] || labels.ownership.unknown;
      card.append(make("p","personal-asset-ownership",relationship));

      const facts = make("dl","personal-asset-facts");
      const addFact = (label,value) => {
        if (!value) return;
        facts.append(make("dt","",label),make("dd","",value));
      };
      addFact(labels.owner,item.owner_entity);
      addFact(labels.operator,item.operator);
      addFact(labels.built,item.year_built ? String(item.year_built) : "");
      addFact(labels.acquired,item.acquired_on);
      addFact(labels.statusDate,item.status_as_of);
      if (facts.childNodes.length) card.append(facts);
      if (item.notes) card.append(make("p","personal-asset-notes",labels.notes + ": " + item.notes));

      const sources = make("div","personal-asset-sources");
      sources.append(make("strong","",labels.sources));
      item.sources.forEach(source => {
        const href = safeHttps(source.url);
        if (!href) return;
        const link = make("a","text-link",source.title || source.publisher || "Source");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer nofollow";
        sources.append(link);
      });
      card.append(sources);
      return card;
    };

    const addGroup = (title,items) => {
      if (!items.length) return;
      const group = make("div","personal-assets-group");
      group.append(make("h3","personal-assets-group-title",title));
      const grid = make("div","personal-assets-grid");
      items.forEach(item => grid.append(renderCard(item)));
      group.append(grid);
      section.append(group);
    };

    const current = valid.filter(item => item.status === "active");
    const former = valid
      .filter(item => ["sold","destroyed","retired"].includes(item.status))
      .sort((a,b)=>String(b.status_as_of).localeCompare(String(a.status_as_of)));
    addGroup(labels.current,current);
    addGroup(labels.former,former);

    const factsSection = byId("profile-facts")?.closest(".profile-detail-section");
    if (factsSection) factsSection.insertAdjacentElement("afterend",section);
    else byId("profile-content")?.append(section);
  }

  function renderProfile(profile) {
    byId("profile-content").classList.remove("hidden");
    const isHindiProfile = locale === "hi";
    const displayName = isHindiProfile ? (profile.name_hi || profile.name) : profile.name;
    const displaySummary = isHindiProfile
      ? (profile.summary_hi || (profile.name + " की सार्वजनिक प्रोफ़ाइल, व्यवसाय और उपलब्ध संपत्ति अनुमान।"))
      : (profile.summary || (profile.name + " — RICHLIST billionaire profile"));
    const displayPosition = isHindiProfile ? (profile.position_hi || profile.position) : profile.position;
    const displayIndustry = isHindiProfile ? (profile.industry_hi || profile.industry) : profile.industry;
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

    const oldJsonLd = document.getElementById("richlist-person-jsonld");
    if (oldJsonLd) oldJsonLd.remove();
    const personJsonLd = {
      "@context": "https://schema.org",
      "@type": "Person",
      "name": displayName,
      "url": canonicalProfileUrl,
      "description": displaySummary,
      ...(displayPosition ? { "jobTitle": displayPosition } : {}),
      ...(profile.organization ? { "worksFor": { "@type": "Organization", "name": profile.organization } } : {}),
      ...(profile.date_of_birth ? { "birthDate": profile.date_of_birth } : {}),
      ...(profile.country ? { "nationality": { "@type": "Country", "name": profile.country } } : {}),
      ...(profile.gender ? { "gender": profile.gender } : {}),
      ...(profile.image && safeHttps(profile.image.url) ? { "image": safeHttps(profile.image.url) } : {}),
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
    setText("profile-networth",
      profile.estimated_net_worth
        ? (profile.currency || "USD") + " " + profile.estimated_net_worth
        : "",
      "Not published"
    );
    setText("profile-worth-date",
      profile.as_of_date
        ? "Estimate as of " + profile.as_of_date + (profile.as_of_time ? " · " + profile.as_of_time : "")
        : "",
      "No valuation date published"
    );
    setText("profile-wealth-scope", profile.wealth_scope, "Estimate scope not confirmed");
    setText("profile-source-wealth", profile.source_of_wealth);
    setText("profile-income-status", profile.income_status, "Personal annual income not publicly disclosed");
    setText("profile-reviewed",
      profile.reviewed_at ? "Reviewed " + profile.reviewed_at : "",
      "Review date pending"
    );
    renderWealthPanel(profile);
    renderSecFilingMonitor(profile);
    renderCompareCta(profile);
    renderPersonalAssets(profile);

    const photo = byId("profile-photo");
    const placeholder = byId("profile-photo-placeholder");
    const attribution = byId("photo-attribution");
    const portraitInitials=String(profile.name||"R").split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase();
    placeholder.textContent=portraitInitials;
    placeholder.setAttribute("role","img");
    placeholder.setAttribute("aria-label",profile.name+" — portrait not yet available from a verified reusable source");

    if (profile.image && safeHttps(profile.image.url)) {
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
    addField(facts, "Date of birth", profile.date_of_birth);
    addField(facts, "Country", profile.country);
    addField(facts, "Religion", profile.religion, "Not publicly disclosed / not confirmed");
    addField(facts, "Public business address", profile.public_business_address, "No public business address listed");
    addField(facts, "Source of wealth", profile.source_of_wealth);

    addList(
      byId("profile-education"),
      "Education & institutions",
      profile.education,
      item => {
        const box = make("div", "education-item");
        box.append(make("strong", "", item.qualification || item.degree || "Education"));
        if (item.institution) box.append(make("p", "profile-meta", item.institution));
        if (item.year) box.append(make("p", "profile-meta", item.year));
        return box;
      },
      "Education and institute details are not publicly confirmed in the sources reviewed."
    );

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

    addList(
      byId("profile-achievements"),
      "Achievements & milestones",
      profile.achievements,
      item => {
        const box = make("div", "achievement-item");
        box.append(make("strong", "", item.title || "Achievement"));
        if (item.date) box.append(make("span", "profile-meta", " · " + item.date));
        if (item.description) box.append(make("p", "profile-meta", item.description));

        const evidence = safeHttps(item.source_url);
        if (evidence) {
          const link = make("a", "text-link", "Evidence ↗");
          link.href = evidence;
          link.target = "_blank";
          link.rel = "noopener noreferrer nofollow";
          box.append(link);
        }
        return box;
      },
      "Achievements are being researched."
    );

    addSocialProfiles(byId("profile-social"), profile.social_profiles);
    renderSources(byId("profile-sources"), profile.sources);
    }
    setupShare(displayName);
    loadFollowState();
  }

  async function loadProfileRecords() {
    try {
      const response = await fetch("/api/intelligence/people?limit=500", { cache: "no-store" });
      if (!response.ok) throw new Error("First-party profile API unavailable");
      const payload = await response.json();
      if (!Array.isArray(payload.data)) throw new Error("Invalid first-party profile response");
      // Keep the curated fleet field readable from the static editorial source even
      // before the next D1 intelligence release is synchronized.
      const staticResponse = await fetch(rootPrefix + "data/billionaires.json", { cache: "no-store" }).catch(() => null);
      const staticRecords = staticResponse && staticResponse.ok
        ? await staticResponse.json().catch(() => [])
        : [];
      const staticBySlug = new Map((Array.isArray(staticRecords) ? staticRecords : []).map(item => [item.slug,item]));
      return payload.data.map(record => {
        const editorial = staticBySlug.get(record.slug);
        return editorial && Array.isArray(editorial.personal_assets)
          ? { ...record, personal_assets: editorial.personal_assets }
          : record;
      });
    } catch {
      const response = await fetch(rootPrefix + "data/billionaires.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Profile data could not be loaded.");
      return response.json();
    }
  }

  ensureAgeHelper().then(loadProfileRecords)
    .then(records => {
      const profile = records.find(item => item && item.slug === slug && item.status === "published");
      if (!profile) {
        status.textContent = "This profile is not published yet. RICHLIST only displays profiles after source review.";
        return;
      }

      renderProfile(profile);
      status.textContent = "";
    })
    .catch(() => {
      status.textContent = "The profile could not be loaded. Please try again later.";
    });
})();
