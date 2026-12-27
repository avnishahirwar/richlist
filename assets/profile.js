(() => {
  const byId = id => document.getElementById(id);
  const isPrerendered = document.body.dataset.prerendered === "true";
  const slug = document.body.dataset.profileSlug || new URLSearchParams(window.location.search).get("slug");
  const status = byId("profile-status");

  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    status.textContent = "A valid profile was not selected.";
    return;
  }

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

  function profileWealthPoints(profile) {
    const currency = profile.currency || "USD";
    return (Array.isArray(profile.wealth_history) ? profile.wealth_history : [])
      .filter(point => point && /^\d{4}-\d{2}-\d{2}$/.test(point.date || "") &&
        Number.isFinite(Number(point.value)) && Number(point.value) > 0 &&
        point.currency === currency && safeHttps(point.source_url))
      .slice()
      .sort((a,b) => Date.parse(a.date) - Date.parse(b.date));
  }

  function marketCurrencySymbol(currency) {
    return ({USD:"$",INR:"₹",EUR:"€",GBP:"£",JPY:"¥",CNY:"¥",CHF:"CHF ",CAD:"CA$",AUD:"A$"})[currency] || (currency + " ");
  }

  function marketBillions(value, currency, signed) {
    if (!Number.isFinite(value)) return "—";
    const sign = signed ? (value > 0 ? "+" : value < 0 ? "−" : "") : "";
    const digits = Math.abs(value) >= 100 ? 1 : 2;
    return sign + marketCurrencySymbol(currency) + Math.abs(value).toFixed(digits) + "B";
  }

  function marketPercentage(value) {
    if (!Number.isFinite(value)) return "";
    return (value > 0 ? "+" : value < 0 ? "−" : "") + Math.abs(value).toFixed(2) + "%";
  }

  function profileMarketChange(points, yearly) {
    if (points.length < 2) return null;
    const current = points[points.length - 1];
    let baseline = points[points.length - 2];
    if (yearly) {
      const target = Date.parse(current.date) - 365 * 24 * 60 * 60 * 1000;
      baseline = points.slice(0, -1)
        .map(point => ({point,distance:Math.abs(Date.parse(point.date) - target)}))
        .filter(item => item.distance <= 45 * 24 * 60 * 60 * 1000)
        .sort((a,b) => a.distance - b.distance)[0]?.point || null;
    }
    if (!baseline) return null;
    const amount = Number(current.value) - Number(baseline.value);
    return {amount,percent:baseline.value ? amount / baseline.value * 100 : null,from:baseline.date,to:current.date};
  }

  function profileMarketMetric(label, value, note, delta) {
    const box = make("article", "market-board-metric");
    box.append(make("span", "market-metric-label", label));
    const main = make("strong", "market-board-value", value);
    if (delta !== null) main.classList.add(delta > 0 ? "market-positive" : delta < 0 ? "market-negative" : "market-neutral");
    else main.classList.add("market-neutral");
    box.append(main, make("small", "market-metric-note", note));
    return box;
  }

  function createMarketSvgNode(tag, attributes, value) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes || {}).forEach(([key, item]) => node.setAttribute(key, String(item)));
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function profileWealthChart(points, currency) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = createMarketSvgNode("svg", {
      viewBox:"0 0 760 270",
      role:"img",
      "aria-label":points.length > 1 ? "Dated net worth estimates over time" : points.length === 1 ? "One dated net worth estimate; no trend established" : "No dated net worth history available",
      preserveAspectRatio:"xMidYMid meet"
    });
    const left = 64, right = 730, top = 24, bottom = 218;
    [0,1,2,3].forEach(index => {
      const y = top + index * (bottom - top) / 3;
      svg.append(createMarketSvgNode("line",{x1:left,y1:y,x2:right,y2:y,class:"market-gridline"}));
    });
    if (!points.length) return svg;

    const values = points.map(point => Number(point.value));
    let min = Math.min(...values), max = Math.max(...values);
    if (max === min) { min = min * 0.94; max = max * 1.06; }
    else { const pad = (max - min) * 0.12; min -= pad; max += pad; }
    const firstTime = Date.parse(points[0].date);
    const lastTime = Date.parse(points[points.length - 1].date);
    const timeSpan = lastTime - firstTime;
    const coordinates = points.map((point,index) => {
      const x = points.length === 1 ? right - 18 : left + ((Date.parse(point.date) - firstTime) / timeSpan) * (right - left);
      const y = bottom - ((Number(point.value) - min) / (max - min)) * (bottom - top);
      return {x,y,point};
    });

    const axisTop = marketBillions(max,currency,false);
    const axisBottom = marketBillions(min,currency,false);
    svg.append(createMarketSvgNode("text",{x:8,y:top+4,class:"market-axis-label"},axisTop));
    svg.append(createMarketSvgNode("text",{x:8,y:bottom,class:"market-axis-label"},axisBottom));

    if (coordinates.length > 1) {
      const positive = values[values.length - 1] >= values[0];
      const path = coordinates.map((point,index) => (index ? "L" : "M") + point.x.toFixed(2) + " " + point.y.toFixed(2)).join(" ");
      svg.append(createMarketSvgNode("path",{d:path,class:"market-chart-line " + (positive ? "market-positive-line" : "market-negative-line")}));
    }
    coordinates.forEach((point,index) => {
      const dot = createMarketSvgNode("circle",{cx:point.x,cy:point.y,r:index===coordinates.length-1?5:3.5,class:"market-chart-dot"});
      dot.append(createMarketSvgNode("title",{},point.point.date + ": " + marketBillions(Number(point.point.value),currency,false)));
      svg.append(dot);
    });
    svg.append(createMarketSvgNode("text",{x:left,y:252,class:"market-axis-date","text-anchor":"start"},points[0].date));
    svg.append(createMarketSvgNode("text",{x:right,y:252,class:"market-axis-date","text-anchor":"end"},points[points.length-1].date));
    return svg;
  }

  function renderWealthMarketBoard(profile) {
    const overview = document.querySelector(".profile-overview");
    if (!overview) return;
    let board = byId("wealth-market-board");
    if (!board) board = document.createElement("section");
    board.id = "wealth-market-board";
    board.className = "wealth-market-board";
    board.setAttribute("aria-labelledby","wealth-performance-title");
    board.replaceChildren();

    const points = profileWealthPoints(profile);
    const current = points[points.length - 1];
    const currency = profile.currency || current?.currency || "USD";
    const last = profileMarketChange(points,false);
    const yearly = profileMarketChange(points,true);
    const currentValue = current ? marketBillions(Number(current.value),currency,false) : "Not published";

    const heading = make("div","market-board-heading");
    heading.append(make("div","eyebrow","WEALTH PERFORMANCE"));
    heading.append(make("h2","detail-heading","Net Worth Movement"));
    heading.append(make("p","market-board-intro","A market-style view of dated wealth estimates. These are estimated fortunes, not stock prices or tradable quotes."));
    board.append(heading);

    const metrics = make("div","market-board-metrics");
    metrics.append(profileMarketMetric("Net Worth",currentValue,current ? "Valuation as of " + current.date + (current.time ? " · " + current.time : "") : "No dated estimate available",null));
    metrics.append(profileMarketMetric(
      "Last Change",
      last ? marketBillions(last.amount,currency,true) + (last.percent === null ? "" : " (" + marketPercentage(last.percent) + ")") : "—",
      last ? "Since previous snapshot · " + last.from : "Previous comparable snapshot unavailable",
      last ? last.amount : null
    ));
    metrics.append(profileMarketMetric(
      "Year-over-Year",
      yearly ? marketBillions(yearly.amount,currency,true) + (yearly.percent === null ? "" : " (" + marketPercentage(yearly.percent) + ")") : "—",
      yearly ? "Compared with " + yearly.from : "12-month baseline unavailable",
      yearly ? yearly.amount : null
    ));
    board.append(metrics);

    const chartPanel = make("div","market-chart-panel");
    const chartHeader = make("div","market-chart-header");
    const chartHeading = make("div");
    chartHeading.append(make("h3","","Historical wealth estimate"));
    chartHeading.append(make("p","profile-meta",points.length + (points.length === 1 ? " verified observation" : " verified observations")));
    chartHeader.append(chartHeading,make("span","market-chart-tag",points.length > 1 ? "HISTORY" : points.length === 1 ? "SNAPSHOT ONLY" : "NO HISTORY"));
    chartPanel.append(chartHeader,profileWealthChart(points,currency));

    const explanation = points.length === 1
      ? "Only one source-linked valuation is currently available. A trend line, Last Change and Year-over-Year movement will appear after additional comparable dated estimates are verified."
      : points.length > 1
        ? "Changes are calculated only between comparable observations in the same currency. They are estimated wealth movements, not investment returns."
        : "No source-linked time-series observations are available for this profile yet.";
    chartPanel.append(make("p","market-chart-explanation",explanation));

    if (current && safeHttps(current.source_url)) {
      const source = make("a","text-link","Valuation source ↗");
      source.href = safeHttps(current.source_url);
      source.target = "_blank";
      source.rel = "noopener noreferrer nofollow";
      chartPanel.append(source);
    }
    board.append(chartPanel);
    overview.after(board);
  }

  function renderProfile(profile) {
    byId("profile-content").classList.remove("hidden");
    document.title = profile.name + " — RICHLIST";
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = window.location.href.split("#")[0];
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = (profile.summary || (profile.name + " — RICHLIST billionaire profile")).slice(0, 300);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = profile.name + " — RICHLIST";
    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = (profile.summary || "").slice(0, 300);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = window.location.href.split("#")[0];
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = profile.name + " — RICHLIST";
    const twitterDescription = document.querySelector('meta[name="twitter:description"]');
    if (twitterDescription) twitterDescription.content = (profile.summary || "").slice(0, 300);

    const oldJsonLd = document.getElementById("richlist-person-jsonld");
    if (oldJsonLd) oldJsonLd.remove();
    const personJsonLd = {
      "@context": "https://schema.org",
      "@type": "Person",
      "name": profile.name,
      "url": window.location.href.split("#")[0],
      "description": profile.summary || "",
      ...(profile.position ? { "jobTitle": profile.position } : {}),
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

    setText("profile-name", profile.name, "Profile");
    setText("profile-position", profile.position);
    setText("profile-organization", profile.organization);
    setText("profile-summary", profile.summary, "This profile contains public information reviewed by the RICHLIST editorial team.");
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
    renderWealthMarketBoard(profile);

    const photo = byId("profile-photo");
    const placeholder = byId("profile-photo-placeholder");
    const attribution = byId("photo-attribution");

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

      photo.onerror = () => {
        photo.classList.add("hidden");
        placeholder.classList.remove("hidden");
        attribution.textContent = "Photo unavailable. Licence and attribution details remain in the record.";
      };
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
    setupShare(profile.name);
    loadFollowState();
  }

  fetch("./data/billionaires.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("Profile data could not be loaded.");
      return response.json();
    })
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
