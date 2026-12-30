const TEXT = value => String(value == null ? "" : value).trim();

function isMeaningful(value, labels) {
  const text = TEXT(value);
  if (!text) return false;
  const excluded = [
    labels.notEntered,
    labels.notAvailable,
    labels.notPublished,
    labels.noReference,
    labels.notIndividual,
    labels.referenceNotIndividual,
    labels.referenceCurrencyMismatch
  ].filter(Boolean).map(TEXT);
  return !excluded.includes(text);
}

function sourceDomain(value) {
  try {
    return new URL(value).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

/**
 * Build a clean, display-ready model for the shareable report image.
 * Incomplete/empty metrics are omitted; reference-only estimates keep their
 * publisher and attribution note and are never presented as personal wealth.
 */
export function buildReportImageModel(report, labels = {}) {
  if (!report || !Array.isArray(report.comparisons) || !report.comparisons.length) {
    throw new TypeError("A completed comparison report is required.");
  }

  const summary = [
    { label: labels.ownWorth || "Your net worth", value: report.ownFormatted, featured: true },
    { label: labels.salary || "Monthly salary", value: report.salaryFormatted },
    { label: labels.savings || "Monthly savings", value: report.savingsFormatted },
    { label: labels.savingsRate || "Savings rate", value: report.savingsRateFormatted }
  ].filter(item => isMeaningful(item.value, labels));

  const cards = report.comparisons.map(item => {
    const metrics = [];
    if (item.sameCurrency && isMeaningful(item.gapText, labels)) {
      metrics.push({ label: labels.difference || "Difference", value: item.gapText });
    }
    if (item.sameCurrency && isMeaningful(item.ratioText, labels)) {
      metrics.push({ label: labels.ratio || "Ratio", value: item.ratioText });
    }

    const finance = Array.isArray(item.financeDetails)
      ? item.financeDetails.filter(metric => isMeaningful(metric.value, labels))
      : [];
    const referenceFinance = Array.isArray(item.referenceFinanceDetails)
      ? item.referenceFinanceDetails.filter(metric => isMeaningful(metric.value, labels))
      : [];

    const references = (Array.isArray(item.references) ? item.references : []).map(reference => ({
      amount: TEXT(reference.amountText),
      category: TEXT(reference.categoryText),
      details: TEXT(reference.detailsText),
      scope: TEXT(reference.scope),
      note: TEXT(reference.note),
      publisher: TEXT(reference.publisher),
      sourceDomain: sourceDomain(reference.sourceUrl),
      relatedSources: (Array.isArray(reference.relatedSources) ? reference.relatedSources : [])
        .map(source => sourceDomain(source.url))
        .filter(Boolean)
    })).filter(reference => reference.amount);

    const sources = (Array.isArray(item.sources) ? item.sources : [])
      .map(source => ({
        title: TEXT(source.title),
        domain: sourceDomain(source.url)
      }))
      .filter(source => source.domain)
      .slice(0, 3);

    return {
      name: TEXT(item.name) || "Profile",
      company: TEXT(item.companies?.join(", ") || item.industry),
      rank: item.rank == null ? TEXT(item.rankScope) : "#" + item.rank + (item.rankScope ? " · " + TEXT(item.rankScope) : ""),
      estimate: TEXT(item.formatted),
      estimateScope: TEXT(item.wealthScope),
      metrics,
      finance,
      referenceFinance,
      references,
      sources
    };
  });

  return {
    locale: labels.locale === "hi" ? "hi" : "en",
    brand: "RICHLIST",
    eyebrow: labels.eyebrow || "WEALTH INTELLIGENCE",
    title: labels.reportTitle || "Personal Wealth Comparison",
    createdLabel: labels.created || "Report generated",
    created: TEXT(report.created),
    comparedLabel: labels.profileResults || "Compared profiles",
    summary,
    cards,
    footer: [
      TEXT(labels.assumptions),
      TEXT(labels.projectionAssumptions),
      TEXT(labels.disclaimer)
    ].filter(Boolean),
    website: labels.website || "richlist.pages.dev"
  };
}

function roundedRect(ctx, x, y, width, height, radius, fill, stroke) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function wrapText(ctx, value, maxWidth, maxLines = 3) {
  const words = TEXT(value).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = candidate;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  const represented = lines.join(" ");
  if (represented.length < words.join(" ").length && lines.length) {
    let last = lines.length - 1;
    let shortened = lines[last];
    while (shortened && ctx.measureText(shortened + "…").width > maxWidth) {
      shortened = shortened.slice(0, -1);
    }
    lines[last] = shortened.trimEnd() + "…";
  }
  return lines;
}

function drawLines(ctx, value, x, y, width, lineHeight, maxLines = 3) {
  const lines = wrapText(ctx, value, width, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length * lineHeight;
}

function measureCardHeight(card, ctx, width) {
  let height = 174;
  const detailWidth = width - 72;
  if (card.company) {
    ctx.font = "24px Arial, sans-serif";
    height += wrapText(ctx, card.company, detailWidth, 2).length * 31;
  }
  const statCount = card.metrics.length + card.finance.length + card.referenceFinance.length;
  if (statCount) height += Math.ceil(statCount / 2) * 86 + 20;
  if (card.estimateScope) {
    ctx.font = "18px Arial, sans-serif";
    height += Math.max(42, wrapText(ctx, card.estimateScope, detailWidth, 2).length * 25);
  }
  if (card.references.length) {
    height += 46;
    for (const reference of card.references) {
      ctx.font = "18px Arial, sans-serif";
      height += 38 + wrapText(ctx, [reference.details, reference.scope, reference.note].filter(Boolean).join(" · "), detailWidth, 3).length * 24;
    }
  }
  if (card.sources.length) height += 48;
  return Math.max(250, height);
}

function drawMetric(ctx, item, x, y, width, height) {
  roundedRect(ctx, x, y, width, height, 14, "#172437", "#293A51");
  ctx.fillStyle = "#AFBAC8";
  ctx.font = "17px Arial, sans-serif";
  drawLines(ctx, item.label, x + 18, y + 27, width - 36, 21, 2);
  ctx.fillStyle = "#F3E4C5";
  ctx.font = "bold 24px Arial, sans-serif";
  drawLines(ctx, item.value, x + 18, y + 65, width - 36, 28, 2);
}

export async function createReportPngBlob(model) {
  if (!model || !Array.isArray(model.cards) || !model.cards.length) {
    throw new TypeError("A complete report image model is required.");
  }
  if (typeof document === "undefined") throw new Error("Canvas export is only available in a browser.");

  const width = 1600;
  const margin = 76;
  const gap = 24;
  const contentWidth = width - margin * 2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image canvas is not available in this browser.");

  const summaryRows = model.summary.filter(item => isMeaningful(item.value, {}));
  const summaryHeight = 182 + Math.max(0, Math.ceil((summaryRows.length - 1) / 3) - 1) * 80;
  const measuringContext = ctx;
  const cardHeights = model.cards.map(card => measureCardHeight(card, measuringContext, contentWidth));
  const footerHeight = 120 + model.footer.reduce((sum, note) => {
    ctx.font = "17px Arial, sans-serif";
    return sum + wrapText(ctx, note, contentWidth, 3).length * 23 + 12;
  }, 0);
  const cardsHeight = cardHeights.reduce((sum, height) => sum + height, 0) + gap * (cardHeights.length - 1);
  const height = 340 + summaryHeight + 100 + cardsHeight + footerHeight + 90;
  canvas.width = width;
  canvas.height = height;

  ctx.fillStyle = "#F3F0E8";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#111C2D";
  ctx.fillRect(0, 0, width, 340);
  ctx.fillStyle = "#C8A45D";
  ctx.fillRect(0, 328, width, 12);

  ctx.fillStyle = "#D8B56F";
  ctx.font = "bold 23px Arial, sans-serif";
  ctx.fillText(model.eyebrow.toUpperCase(), margin, 72);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 56px Arial, sans-serif";
  drawLines(ctx, model.brand, margin, 145, 1000, 64, 1);
  ctx.fillStyle = "#E8DCC4";
  ctx.font = "30px Arial, sans-serif";
  drawLines(ctx, model.title, margin, 208, 1320, 42, 2);
  ctx.fillStyle = "#BAC5D2";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText([model.createdLabel, model.created].filter(Boolean).join(" · "), margin, 282);

  const summaryY = 300;
  const summaryPanelHeight = summaryHeight;
  roundedRect(ctx, margin, summaryY, contentWidth, summaryPanelHeight, 22, "#FFFFFF", "#E1D8C8");
  const featured = summaryRows.find(row => row.featured) || summaryRows[0];
  if (featured) {
    ctx.fillStyle = "#647184";
    ctx.font = "bold 18px Arial, sans-serif";
    ctx.fillText(featured.label.toUpperCase(), margin + 34, summaryY + 46);
    ctx.fillStyle = "#172437";
    ctx.font = "bold 46px Arial, sans-serif";
    drawLines(ctx, featured.value, margin + 34, summaryY + 105, contentWidth - 68, 54, 2);
  }
  const otherSummary = summaryRows.filter(row => row !== featured);
  const summaryTop = summaryY + 138;
  const summaryColumns = 3;
  const summaryCellWidth = (contentWidth - 68 - gap * (summaryColumns - 1)) / summaryColumns;
  otherSummary.forEach((item, index) => {
    const column = index % summaryColumns;
    const row = Math.floor(index / summaryColumns);
    const x = margin + 34 + column * (summaryCellWidth + gap);
    const y = summaryTop + row * 76;
    ctx.fillStyle = "#768294";
    ctx.font = "16px Arial, sans-serif";
    ctx.fillText(item.label, x, y);
    ctx.fillStyle = "#172437";
    ctx.font = "bold 22px Arial, sans-serif";
    drawLines(ctx, item.value, x, y + 32, summaryCellWidth, 25, 2);
  });

  let cursorY = summaryY + summaryPanelHeight + 74;
  ctx.fillStyle = "#172437";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText(model.comparedLabel, margin, cursorY);
  cursorY += 30;

  model.cards.forEach((card, index) => {
    const cardHeight = cardHeights[index];
    roundedRect(ctx, margin, cursorY, contentWidth, cardHeight, 20, "#111C2D", "#26364B");
    ctx.fillStyle = "#C8A45D";
    roundedRect(ctx, margin, cursorY, 10, cardHeight, 6, "#C8A45D", null);

    const x = margin + 32;
    let y = cursorY + 48;
    ctx.fillStyle = "#D8B56F";
    ctx.font = "bold 17px Arial, sans-serif";
    ctx.fillText(card.rank || "", x, y);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 33px Arial, sans-serif";
    const nameX = x + 160;
    drawLines(ctx, card.name, nameX, y, 730, 38, 2);

    ctx.textAlign = "right";
    ctx.fillStyle = "#F0D9A8";
    ctx.font = "bold 31px Arial, sans-serif";
    drawLines(ctx, card.estimate, width - margin - 34, y, 440, 38, 2);
    ctx.textAlign = "left";
    y += 42;

    if (card.company) {
      ctx.fillStyle = "#AEBAC9";
      ctx.font = "19px Arial, sans-serif";
      y += drawLines(ctx, card.company, x + 160, y, contentWidth - 240, 25, 2) + 8;
    }
    if (card.estimateScope) {
      ctx.fillStyle = "#8F9DAF";
      ctx.font = "16px Arial, sans-serif";
      y += drawLines(ctx, card.estimateScope, x + 160, y, contentWidth - 240, 22, 2) + 8;
    }

    const metrics = [...card.metrics, ...card.finance, ...card.referenceFinance];
    if (metrics.length) {
      const columns = 2;
      const cellWidth = (contentWidth - 64 - 18) / columns;
      const cellHeight = 78;
      const startX = x;
      metrics.forEach((metric, metricIndex) => {
        const column = metricIndex % columns;
        const row = Math.floor(metricIndex / columns);
        drawMetric(ctx, metric, startX + column * (cellWidth + 18), y + row * (cellHeight + 12), cellWidth, cellHeight);
      });
      y += Math.ceil(metrics.length / columns) * (cellHeight + 12) + 12;
    }

    if (card.references.length) {
      ctx.fillStyle = "#E5C98E";
      ctx.font = "bold 18px Arial, sans-serif";
      ctx.fillText(model.locale === "hi" ? "प्रकाशित संदर्भ अनुमान" : "PUBLISHED REFERENCE ESTIMATES", x, y + 20);
      y += 42;
      card.references.forEach(reference => {
        ctx.fillStyle = "#F4E9D4";
        ctx.font = "bold 18px Arial, sans-serif";
        ctx.fillText(reference.amount, x, y + 18);
        ctx.fillStyle = "#B9C5D2";
        ctx.font = "16px Arial, sans-serif";
        const meta = [reference.category, reference.details, reference.publisher, reference.sourceDomain, ...reference.relatedSources]
          .filter(Boolean).join(" · ");
        y += 29 + drawLines(ctx, meta, x, y + 17, contentWidth - 80, 22, 2);
        const scope = [reference.scope, reference.note].filter(Boolean).join(" · ");
        if (scope) {
          ctx.fillStyle = "#8E9CAF";
          ctx.font = "14px Arial, sans-serif";
          y += drawLines(ctx, scope, x, y + 10, contentWidth - 80, 19, 3) + 8;
        }
      });
    }

    if (card.sources.length) {
      ctx.fillStyle = "#8E9CAF";
      ctx.font = "14px Arial, sans-serif";
      ctx.fillText((model.locale === "hi" ? "स्रोत: " : "SOURCES: ") + card.sources.map(source => source.domain).join(" · "), x, y + 22);
    }
    cursorY += cardHeight + gap;
  });

  cursorY += 34;
  ctx.fillStyle = "#172437";
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText(model.locale === "hi" ? "मान्यताएँ और सीमाएँ" : "ASSUMPTIONS & LIMITATIONS", margin, cursorY);
  cursorY += 34;
  ctx.fillStyle = "#5D6878";
  ctx.font = "16px Arial, sans-serif";
  for (const note of model.footer) {
    cursorY += drawLines(ctx, note, margin, cursorY, contentWidth, 23, 3) + 10;
  }
  ctx.fillStyle = "#9A7A42";
  ctx.font = "bold 17px Arial, sans-serif";
  ctx.fillText(model.website, margin, height - 44);
  ctx.textAlign = "right";
  ctx.fillStyle = "#8993A0";
  ctx.font = "14px Arial, sans-serif";
  ctx.fillText("© RICHLIST", width - margin, height - 44);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("The browser could not encode the report image."));
      }, "image/png");
    } catch (error) {
      reject(error);
    }
  });
}
