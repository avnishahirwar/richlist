const SCRIPT_URL = "https://widgets.tradingview-widget.com/w/en/tv-advanced-chart.js";

function loadAdvancedChart() {
  if (customElements.get("tv-advanced-chart")) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-richlist-tv-chart]');
    if (!script) {
      script = document.createElement("script");
      script.type = "module";
      script.src = SCRIPT_URL;
      script.dataset.richlistTvChart = "true";
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", reject, { once: true });
      document.head.append(script);
      return;
    }
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener("error", reject, { once: true });
  });
}

async function mountMarketChart(host) {
  const symbol = String(host.dataset.marketSymbol || "").trim();
  if (!/^[A-Z0-9._-]+:[A-Z0-9._-]+$/.test(symbol)) return;
  const fallback = host.querySelector(".market-chart-placeholder");
  try {
    await loadAdvancedChart();
    await customElements.whenDefined("tv-advanced-chart");
    const chart = document.createElement("tv-advanced-chart");
    chart.setAttribute("symbol", symbol);
    chart.setAttribute("interval", "1D");
    chart.setAttribute("theme", "dark");
    chart.setAttribute("timezone", "exchange");
    chart.style.display = "block";
    chart.style.width = "100%";
    chart.style.height = "520px";
    host.replaceChildren(chart);
    host.dataset.marketChartLoaded = "true";
  } catch {
    if (fallback) {
      fallback.textContent = document.documentElement.lang.toLowerCase().startsWith("hi")
        ? "लाइव चार्ट अभी लोड नहीं हुआ। नीचे दिए गए TradingView लिंक से देखें।"
        : "The live chart did not load. Use the TradingView link below.";
    }
  }
}

function initializeMarketCharts() {
  const hosts = [...document.querySelectorAll("[data-market-chart-host]")];
  if (!hosts.length) return;
  if (!("IntersectionObserver" in window)) {
    hosts.forEach(host => mountMarketChart(host));
    return;
  }
  const observer = new IntersectionObserver((entries, currentObserver) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      currentObserver.unobserve(entry.target);
      mountMarketChart(entry.target);
    }
  }, { rootMargin: "300px 0px" });
  hosts.forEach(host => observer.observe(host));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeMarketCharts, { once: true });
} else {
  initializeMarketCharts();
}
