/**
 * Sanchaya Smart — Member 4 Pure Vanilla JS SVG Charts
 * Zero external library dependencies; renders responsive SVG charts for the Emergency Simulator.
 */
(function (global) {
  'use strict';

  function fmtShortINR(val) {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
    return `${sign}₹${Math.round(abs)}`;
  }

  function fmtFullINR(val) {
    const num = Math.round(Number(val) || 0);
    return `${num < 0 ? '-' : ''}₹${Math.abs(num).toLocaleString('en-IN')}`;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderCashflowProjectionChart(container, timeline = [], adjustedTimeline = null) {
    if (!container) return;
    if (!timeline.length) {
      container.innerHTML = '<p class="card-subtitle">Run a simulation to view the savings trajectory.</p>';
      return;
    }

    const W = 640;
    const H = 270;
    const pad = { top: 20, right: 24, bottom: 38, left: 62 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const allValues = [0];
    timeline.forEach((pt) => {
      allValues.push(pt.baselineClosingSavings, pt.shockedClosingSavings);
    });
    if (adjustedTimeline) {
      adjustedTimeline.forEach((pt) => allValues.push(pt.shockedClosingSavings));
    }

    let minY = Math.min(...allValues);
    let maxY = Math.max(...allValues);
    if (minY === maxY) {
      minY -= 5000;
      maxY += 5000;
    }
    const paddingY = (maxY - minY) * 0.1;
    minY -= paddingY;
    maxY += paddingY;

    const xFor = (idx) =>
      timeline.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (timeline.length - 1)) * plotW;
    const yFor = (val) => pad.top + ((maxY - val) / (maxY - minY)) * plotH;
    const zeroY = yFor(0);

    const buildPath = (series, key) =>
      series
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt[key]).toFixed(1)}`)
        .join(' ');

    const baselinePath = buildPath(timeline, 'baselineClosingSavings');
    const shockedPath = buildPath(timeline, 'shockedClosingSavings');
    const adjustedPath = adjustedTimeline ? buildPath(adjustedTimeline, 'shockedClosingSavings') : null;

    const ticks = 5;
    let gridSvg = '';
    for (let t = 0; t <= ticks; t += 1) {
      const val = minY + ((maxY - minY) * t) / ticks;
      const y = yFor(val);
      gridSvg += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" stroke="#E8EFE8" stroke-width="1" />
        <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#4A635A">${fmtShortINR(val)}</text>
      `;
    }

    const shortfallZone = zeroY < H - pad.bottom
      ? `<rect x="${pad.left}" y="${Math.max(pad.top, zeroY).toFixed(1)}" width="${plotW}" height="${Math.max(0, H - pad.bottom - Math.max(pad.top, zeroY)).toFixed(1)}" fill="rgba(220, 38, 38, 0.08)" />
         <line x1="${pad.left}" y1="${zeroY.toFixed(1)}" x2="${W - pad.right}" y2="${zeroY.toFixed(1)}" stroke="#DC2626" stroke-dasharray="4 4" stroke-width="1.2" />`
      : '';

    const xLabels = timeline
      .map((pt, i) => `<text x="${xFor(i).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#4A635A">${escapeXml(pt.label)}</text>`)
      .join('');

    const shockedDots = timeline
      .map((pt, i) => {
        const cx = xFor(i).toFixed(1);
        const cy = yFor(pt.shockedClosingSavings).toFixed(1);
        const tip = `${pt.label} Emergency Balance: ${fmtFullINR(pt.shockedClosingSavings)} (Net: ${fmtFullINR(pt.monthlyNetCashflow)})`;
        return `<circle cx="${cx}" cy="${cy}" r="4.5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"><title>${escapeXml(tip)}</title></circle>`;
      })
      .join('');

    const adjustedDots = adjustedTimeline
      ? adjustedTimeline
          .map((pt, i) => {
            const cx = xFor(i).toFixed(1);
            const cy = yFor(pt.shockedClosingSavings).toFixed(1);
            const tip = `${pt.label} Adjusted Balance: ${fmtFullINR(pt.shockedClosingSavings)}`;
            return `<circle cx="${cx}" cy="${cy}" r="4.5" fill="#176B50" stroke="#FFFFFF" stroke-width="1.5"><title>${escapeXml(tip)}</title></circle>`;
          })
          .join('')
      : '';

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Savings depletion projection chart">
        ${gridSvg}
        ${shortfallZone}
        <path d="${baselinePath}" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-dasharray="5 4" />
        <path d="${shockedPath}" fill="none" stroke="#DC2626" stroke-width="2.8" />
        ${adjustedPath ? `<path d="${adjustedPath}" fill="none" stroke="#176B50" stroke-width="2.8" />` : ''}
        ${shockedDots}
        ${adjustedDots}
        ${xLabels}
      </svg>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#2563EB"></span>Baseline (No Emergency)</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#DC2626"></span>Emergency Shock</span>
        ${adjustedPath ? '<span class="legend-item"><span class="legend-swatch" style="background:#176B50"></span>With Budget Adjustments</span>' : ''}
      </div>
    `;
  }

  function renderShortfallBreakdownChart(container, summary) {
    if (!container || !summary) return;
    const bars = [
      { label: 'Starting Buffer', value: summary.startingSavings, color: '#176B50' },
      { label: 'Income Lost', value: summary.totalIncomeLost, color: '#D97706' },
      { label: 'Emergency Cost', value: summary.totalEmergencyCost, color: '#2563EB' },
      { label: 'Peak Shortfall', value: summary.peakShortfall, color: summary.peakShortfall > 0 ? '#DC2626' : '#173A32' },
    ];

    const W = 420;
    const H = 250;
    const pad = { top: 24, right: 20, bottom: 44, left: 54 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;
    const maxVal = Math.max(1000, ...bars.map((b) => b.value)) * 1.15;
    const slotW = plotW / bars.length;
    const barW = Math.min(48, slotW * 0.56);

    const barsSvg = bars
      .map((b, i) => {
        const barH = (b.value / maxVal) * plotH;
        const x = pad.left + i * slotW + (slotW - barW) / 2;
        const y = pad.top + plotH - barH;
        return `
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, barH).toFixed(1)}" rx="7" fill="${b.color}">
            <title>${escapeXml(`${b.label}: ${fmtFullINR(b.value)}`)}</title>
          </rect>
          <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#173A32">${fmtShortINR(b.value)}</text>
          <text x="${(x + barW / 2).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="11" fill="#4A635A">${escapeXml(b.label)}</text>
        `;
      })
      .join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Emergency cost vs savings breakdown chart">
        <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${W - pad.right}" y2="${pad.top + plotH}" stroke="#D4E2D5" stroke-width="1.2" />
        <text x="${pad.left - 8}" y="${pad.top + 8}" text-anchor="end" font-size="10" fill="#4A635A">${fmtShortINR(maxVal)}</text>
        <text x="${pad.left - 8}" y="${pad.top + plotH}" text-anchor="end" font-size="10" fill="#4A635A">₹0</text>
        ${barsSvg}
      </svg>
    `;
  }

  global.SanchayaCharts = {
    renderCashflowProjectionChart,
    renderShortfallBreakdownChart,
  };
})(window);
