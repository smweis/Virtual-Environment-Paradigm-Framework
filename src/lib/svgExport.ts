import {
  SECTIONS,
  TYPE_NAMES,
  categorySet,
  downloadBlob,
  escXml,
  frac,
  hasValue,
  isRange,
  normRange,
  valueText,
  wrapText,
  type ComparisonLayout,
  type Dimension,
  type Paradigm,
  type VepfState,
} from './vepf.ts';

const COLORS = {
  ink: '#0f172a',
  muted: '#526074',
  paper: '#f6f7f9',
  card: '#ffffff',
  band: '#f1f4f8',
  soft: '#edf2ff',
  rule: '#e2e6ee',
  strong: '#b8c4d4',
  accent: '#1d4ed8',
};

function tx(
  x: number,
  y: number,
  s: string,
  cls = '',
  anchor: 'start' | 'middle' | 'end' = 'middle',
  max = 0,
  lineH = 16,
): string {
  const lines = max ? wrapText(s, max) : String(s).split('\n');
  const start = y - ((lines.length - 1) * lineH) / 2;
  return `<text x="${x}" y="${start}" class="${cls}" text-anchor="${anchor}" dominant-baseline="middle">${lines
    .map((v, i) => `<tspan x="${x}" y="${start + i * lineH}">${escXml(v)}</tspan>`)
    .join('')}</text>`;
}

function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  fill = COLORS.card,
  stroke = COLORS.rule,
  rx = 6,
): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
}

function ln(x1: number, y1: number, x2: number, y2: number, stroke = COLORS.rule, w = 1): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
}

function ci(x: number, y: number, r: number, fill: string, stroke = '#fff', sw = 1.6): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function svgWrap(body: string, w: number, h: number, label: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escXml(label)}">
<style>
  text{font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;fill:#0f172a}
  .title{font-family:"Fraunces",Georgia,"Times New Roman",serif;font-size:30px;font-weight:600;letter-spacing:-0.45px}
  .section{font-size:14px;font-weight:700;fill:#1d4ed8;letter-spacing:0.015em}
  .group{font-size:16.5px;font-weight:600}
  .label{font-size:16px;font-weight:500}
  .small-svg{font-size:13.5px;fill:#526074}
  .rowlabel{font-size:14px;font-weight:600}
  .rowtype{font-size:11px;fill:#526074}
  .anchor{font-size:11.5px;fill:#475569}
  .mini-title{font-size:14.5px;font-weight:600}
  .mini-anchor{font-size:11.5px;fill:#475569}
  .legend{font-size:13.5px;font-weight:600}
</style>
<rect width="${w}" height="${h}" fill="#ffffff"/>
${body}
</svg>`;
}

export function buildOverviewSvgString(state: VepfState): string {
  const W = 1240;
  const M = 24;
  const RW = W - M * 2;
  const LW = 285;
  const titleLines = wrapText(state.title, 64).length;
  let y = 76 + (titleLines - 1) * 36;
  let body = tx(W / 2, 38 + (titleLines - 1) * 18, state.title, 'title', 'middle', 64, 36);

  const sectionGroups = (k: 'purpose' | 'core' | 'secondary') =>
    state.groups.filter((g) => g.section === k);
  const dimsFor = (gid: string) => state.dimensions.filter((d) => d.groupId === gid);

  for (const section of ['purpose', 'core', 'secondary'] as const) {
    const gs = sectionGroups(section).filter((g) => dimsFor(g.id).length);
    if (!gs.length) continue;
    if (section !== 'purpose') {
      body += tx(M, y + 10, SECTIONS[section], 'section', 'start');
      y += 28;
    }
    if (section === 'secondary') {
      const ds = gs.flatMap((g) => dimsFor(g.id));
      const cw = (RW - (ds.length - 1) * 14) / Math.max(1, ds.length);
      const h = Math.max(66, Math.ceil(45 / Math.max(1, cw / 10)) * 18 + 24);
      ds.forEach((d, i) => {
        const x = M + i * (cw + 14);
        body += rect(x, y, cw, h, COLORS.band, COLORS.rule, 6);
        body += tx(x + cw / 2, y + h / 2, d.label, 'group', 'middle', Math.max(10, Math.floor(cw / 9.5)), 20);
      });
      y += h + 16;
      continue;
    }
    for (const g of gs) {
      const ds = dimsFor(g.id);
      const cw = (RW - LW) / ds.length;
      const widest = Math.max(
        1,
        ...ds.map((d) => wrapText(d.label, Math.max(10, Math.floor((cw - 24) / 9.6))).length),
      );
      const h = section === 'purpose' && ds.length === 1 ? 80 : Math.max(92, widest * 21 + 32);
      body += rect(M, y, RW, h, COLORS.card, COLORS.rule, 6);
      body += rect(M, y, LW, h, section === 'purpose' ? COLORS.soft : COLORS.band, 'none', 6);
      body += `<rect x="${M + LW - 7}" y="${y}" width="7" height="${h}" fill="${section === 'purpose' ? COLORS.soft : COLORS.band}"/>`;
      body += ln(M + LW, y, M + LW, y + h, COLORS.strong, 1);
      body += tx(M + 22, y + h / 2, g.name, 'group', 'start', 24, 20);
      ds.forEach((d, i) => {
        const x = M + LW + cw * i;
        if (section === 'purpose' && ds.length === 1 && d.type === 'continuum' && d.anchors.length === 2) {
          const cx = x + cw / 2;
          const cy = y + h / 2;
          body += tx(x + cw * 0.2, cy, d.anchors[0], 'label', 'middle', 27, 19);
          body += ln(cx - 112, cy, cx + 112, cy, COLORS.accent, 2);
          body += ci(cx - 112, cy, 5, '#fff', COLORS.accent, 1.7);
          body += ci(cx + 112, cy, 5, '#fff', COLORS.accent, 1.7);
          body += tx(x + cw * 0.8, cy, d.anchors[1], 'label', 'middle', 27, 19);
        } else if (section === 'purpose' && ds.length === 1 && (d.type === 'multi' || d.type === 'category')) {
          const catW = cw / d.anchors.length;
          d.anchors.forEach((cat, idx) => {
            const cx = x + catW * idx;
            body += tx(cx + catW / 2, y + h / 2, cat, 'label', 'middle', Math.max(12, Math.floor((catW - 24) / 9.8)), 19);
            if (idx) body += ln(cx, y + 12, cx, y + h - 12, COLORS.rule, 1);
          });
        } else {
          body += tx(x + cw / 2, y + h / 2, d.label, 'label', 'middle', Math.max(10, Math.floor((cw - 24) / 9.6)), 21);
        }
        if (i > 0) body += ln(x, y + 12, x, y + h - 12, COLORS.rule, 1);
      });
      y += h + 10;
    }
    y += 12;
  }
  return svgWrap(body, W, y + 8, `Overview of ${state.title}`);
}

function buildDetailedComparisonSvgString(state: VepfState): string {
  const W = 1240;
  const M = 24;
  const RW = W - 2 * M;
  const X0 = 280;
  const X1 = 1192;
  const TW = X1 - X0;
  const titleLines = wrapText(state.comparisonTitle, 68).length;
  let body = tx(M, 36 + (titleLines - 1) * 16, state.comparisonTitle, 'title', 'start', 68, 34);
  let y = 72 + (titleLines - 1) * 34;

  const subs = [
    state.subtitle,
    state.note,
    'Connected tracks denote continua; separate cells indicate discrete levels or categories.',
  ].filter(Boolean);
  for (const s of subs) {
    const lines = wrapText(s, 142);
    body += tx(M, y + (lines.length - 1) * 8, s, 'small-svg', 'start', 142, 17);
    y += lines.length * 17 + 7;
  }

  let lx = M;
  let ly = y + 12;
  for (const p of state.paradigms) {
    const w = Math.max(115, p.name.length * 8.2 + 44);
    if (lx + w > W - M && lx > M) {
      lx = M;
      ly += 24;
    }
    body += ci(lx + 7, ly, 6, p.color, '#fff', 1) + tx(lx + 19, ly, p.name, 'legend', 'start');
    lx += w;
  }
  y = ly + 30;

  for (const section of ['purpose', 'core'] as const) {
    if (section === 'core') {
      body += tx(M, y + 6, 'Core properties', 'section', 'start');
      y += 26;
    }
    for (const g of state.groups.filter((x) => x.section === section)) {
      const ds = state.dimensions.filter((d) => d.groupId === g.id && d.type !== 'evidence');
      if (!ds.length) continue;
      body += tx(M, y + 12, g.name, 'section', 'start', 65, 20);
      y += 30;
      for (const d of ds) {
        const n = d.anchors.length;
        const ordered = d.type === 'ordinal' || d.type === 'continuum';
        const num = state.paradigms.length;
        const dotRegion = Math.max(24, num * 14 + 8);
        const labelMax = d.type === 'continuum' ? 30 : Math.max(8, Math.floor(TW / Math.max(n, 1) / 6.7));
        const labelLines = Math.max(1, ...d.anchors.map((a) => wrapText(a, labelMax).length));
        const labelY = y + dotRegion + 20;
        const h = Math.max(76, dotRegion + labelLines * 14 + 30, wrapText(d.label, 26).length * 17 + 38);

        body += rect(M, y, RW, h, '#fff', COLORS.rule, 5);
        body += rect(M, y, 236, h, COLORS.band, 'none', 5);
        body += `<rect x="${M + 229}" y="${y}" width="7" height="${h}" fill="${COLORS.band}"/>`;
        body += ln(M + 236, y, M + 236, y + h, COLORS.rule, 1);
        body += tx(M + 14, y + h / 2 - 8, d.label, 'rowlabel', 'start', 26, 16);
        body += tx(
          M + 14,
          y + h / 2 + Math.max(13, wrapText(d.label, 26).length * 8),
          TYPE_NAMES[d.type],
          'rowtype',
          'start',
          28,
          13,
        );

        const cy = y + dotRegion / 2 + 6;
        if (d.type === 'continuum') {
          body += ln(X0, cy, X1, cy, COLORS.strong, 1.5);
          for (let i = 1; i <= 7; i++) {
            const xx = X0 + frac(d, i) * TW;
            body += ln(xx, cy - 4, xx, cy + 4, COLORS.strong, 0.9);
          }
        } else {
          for (let i = 1; i < n; i++) {
            const x = X0 + (d.type === 'ordinal' ? (i - 0.5) / (n - 1) : i / n) * TW;
            body += ln(x, y + 7, x, y + h - 7, COLORS.rule, 0.8);
          }
        }
        d.anchors.forEach((a, i) => {
          const f = d.type === 'continuum' ? i / (n - 1) : frac(d, i);
          const xx = X0 + f * TW;
          const align = ordered && i === 0 ? 'start' : ordered && i === n - 1 ? 'end' : 'middle';
          body += tx(xx, labelY + (labelLines - 1) * 7, a, 'anchor', align, labelMax, 14);
        });

        state.paradigms.forEach((p, pi) => {
          const v = state.values[p.id]?.[d.id];
          if (!hasValue(v)) return;
          const py = cy + (pi - (num - 1) / 2) * 14;
          if (d.type === 'continuum' && isRange(v)) {
            const r = normRange(v);
            const a = X0 + frac(d, r.min) * TW;
            const b = X0 + frac(d, r.max) * TW;
            body += `<rect x="${a}" y="${py - 6}" width="${Math.max(4, b - a)}" height="12" rx="6" fill="${p.color}" fill-opacity="0.2"/>`;
            body += ln(a, py, b, py, p.color, 2.8);
            body += ci(a, py, 5, p.color, '#fff', 1.5);
            body += ci(b, py, 5, p.color, '#fff', 1.5);
          } else if (d.type === 'multi') {
            for (const cat of categorySet(v)) {
              if (cat >= 0 && cat < n) {
                body += ci(X0 + frac(d, cat) * TW, py, 5.6, p.color, '#fff', 1.3);
              }
            }
          } else if (typeof v === 'number') {
            body += `<title>${escXml(`${p.name}: ${valueText(d, v)}`)}</title>` + ci(X0 + frac(d, v) * TW, py, 6, p.color, '#fff', 1.5);
          }
        });
        y += h + 6;
      }
      y += 18;
    }
  }
  return svgWrap(body, W, y + 8, 'Comparison of VEP properties');
}

function buildFrameworkPlotSvg(
  state: VepfState,
  d: Dimension,
  x: number,
  y: number,
  cw: number,
  h: number,
): string {
  const headerH = 64;
  const top = y + headerH + 15;
  const bottom = y + h - 16;
  const n = state.paradigms.length;
  const mid = x + cw * 0.76;
  const spacing = Math.min(13, Math.max(3, (cw * 0.33 - 15) / Math.max(n - 1, 1)));
  const lane = (i: number) => mid + (i - (n - 1) / 2) * spacing;
  const anchorX = x + 12;
  const anchorWidth = Math.max(50, mid - x - (n * spacing) / 2 - 20);
  const anchorMax = Math.max(8, Math.floor(anchorWidth / 6.9));
  const yy = (v: number) => top + frac(d, v) * (bottom - top);
  let body = tx(x + cw / 2, y + headerH / 2, d.label, 'mini-title', 'middle', Math.max(10, Math.floor((cw - 20) / 9.2)), 19);
  body += ln(x + 10, y + headerH, x + cw - 10, y + headerH, COLORS.rule, 0.8);
  if (d.type === 'continuum') {
    body += ln(mid, top, mid, bottom, COLORS.strong, 1.2);
    for (let v = 1; v <= 7; v++) {
      const cy = yy(v);
      body += ln(mid - 8, cy, mid + 8, cy, COLORS.strong, 0.85);
    }
  } else {
    for (let i = 1; i < d.anchors.length; i++) {
      const cy =
        top +
        (d.type === 'ordinal' ? (i - 0.5) / (d.anchors.length - 1) : i / d.anchors.length) *
          (bottom - top);
      body += ln(x + 10, cy, x + cw - 10, cy, COLORS.rule, 0.75);
    }
  }
  d.anchors.forEach((a, i) => {
    const pt = d.type === 'continuum' ? (i === 0 ? 1 : 7) : i;
    body += tx(anchorX, yy(pt), a, 'mini-anchor', 'start', anchorMax, 13.5);
  });
  state.paradigms.forEach((p, i) => {
    const v = state.values[p.id]?.[d.id];
    if (!hasValue(v)) return;
    const px = lane(i);
    if (d.type === 'continuum' && isRange(v)) {
      const r = normRange(v);
      const a = yy(r.min);
      const b = yy(r.max);
      body += `<rect x="${px - 6}" y="${a}" width="12" height="${Math.max(4, b - a)}" rx="6" fill="${p.color}" fill-opacity="0.2"/>`;
      body += ln(px, a, px, b, p.color, 2.8);
      body += ci(px, a, 5, p.color, '#fff', 1.5);
      body += ci(px, b, 5, p.color, '#fff', 1.5);
    } else if (d.type === 'multi') {
      for (const cat of categorySet(v)) {
        if (cat >= 0 && cat < d.anchors.length) {
          body += ci(px, yy(cat), 5.6, p.color, '#fff', 1.3);
        }
      }
    } else if (typeof v === 'number') {
      body += ci(px, yy(v), 6, p.color, '#fff', 1.4);
    }
  });
  return body;
}

export function buildComparisonSvgString(state: VepfState, layout: ComparisonLayout): string {
  if (layout === 'detailed') return buildDetailedComparisonSvgString(state);

  const W = 1440;
  const M = 24;
  const RW = W - 2 * M;
  const LW = 330;
  const CW = RW - LW;
  const titleLines = wrapText(state.comparisonTitle, 76).length;
  let body = tx(W / 2, 36 + (titleLines - 1) * 16, state.comparisonTitle, 'title', 'middle', 76, 34);
  let y = 74 + (titleLines - 1) * 34;

  const subs = [
    state.subtitle,
    state.note,
    'Connected tracks denote continua; separate cells indicate discrete levels or categories.',
  ].filter(Boolean);
  for (const s of subs) {
    const lines = wrapText(s, 162);
    body += tx(M, y + (lines.length - 1) * 8, s, 'small-svg', 'start', 162, 17);
    y += lines.length * 17 + 6;
  }

  let lx = M;
  let ly = y + 13;
  for (const p of state.paradigms) {
    const w = Math.max(115, p.name.length * 8.2 + 44);
    if (lx + w > W - M && lx > M) {
      lx = M;
      ly += 25;
    }
    body += ci(lx + 7, ly, 6, p.color, '#fff', 1) + tx(lx + 19, ly, p.name, 'legend', 'start');
    lx += w;
  }
  y = ly + 32;

  for (const section of ['purpose', 'core', 'secondary'] as const) {
    const gs = state.groups.filter(
      (g) => g.section === section && state.dimensions.some((d) => d.groupId === g.id),
    );
    if (!gs.length) continue;
    if (section !== 'purpose') {
      body += tx(M, y + 10, SECTIONS[section], 'section', 'start');
      y += 30;
    }
    if (section === 'secondary') {
      const ds = gs.flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));
      const cw = (RW - (ds.length - 1) * 14) / Math.max(1, ds.length);
      const h = 70;
      ds.forEach((d, i) => {
        const x = M + i * (cw + 14);
        body += rect(x, y, cw, h, COLORS.band, COLORS.rule, 6);
        body += tx(x + cw / 2, y + h / 2, d.label, 'group', 'middle', Math.max(10, Math.floor(cw / 10)), 20);
      });
      y += h + 14;
      continue;
    }
    for (const g of gs) {
      const ds = state.dimensions.filter((d) => d.groupId === g.id && d.type !== 'evidence');
      if (!ds.length) continue;
      const special =
        section === 'purpose' &&
        ds.length === 1 &&
        ['continuum', 'multi', 'category'].includes(ds[0].type);
      const cw = CW / ds.length;
      const maxLevels = Math.max(5, ...ds.map((d) => (d.type === 'continuum' ? 7 : d.anchors.length)));
      const h = special
        ? Math.max(98, state.paradigms.length * 14 + 56)
        : Math.max(236, 64 + maxLevels * 32 + 18);
      body += rect(M, y, RW, h, COLORS.card, COLORS.rule, 6);
      body += rect(M, y, LW, h, section === 'purpose' ? COLORS.soft : COLORS.band, 'none', 6);
      body += `<rect x="${M + LW - 7}" y="${y}" width="7" height="${h}" fill="${section === 'purpose' ? COLORS.soft : COLORS.band}"/>`;
      body += ln(M + LW, y, M + LW, y + h, COLORS.strong, 1);
      body += tx(M + 22, y + h / 2, g.name, 'group', 'start', 28, 21);

      ds.forEach((d, i) => {
        const x = M + LW + cw * i;
        if (special) {
          const num = d.anchors.length;
          const cellW = cw / num;
          const cy = y + (h + 36) / 2;
          const sp = Math.min(13, (cellW - 20) / Math.max(1, state.paradigms.length));
          const xx = (v: number) => x + frac(d, v) * cw;
          if (d.type === 'multi' || d.type === 'category') {
            d.anchors.forEach((a, idx) => {
              if (idx) body += ln(x + cellW * idx, y + 10, x + cellW * idx, y + h - 10, COLORS.rule, 1);
              body += tx(xx(idx), y + 26, a, 'mini-title', 'middle', Math.max(12, Math.floor((cellW - 20) / 9.2)), 18);
            });
            state.paradigms.forEach((p, pi) => {
              const v = state.values[p.id]?.[d.id];
              if (!hasValue(v)) return;
              const py = cy + (pi - (state.paradigms.length - 1) / 2) * sp;
              categorySet(v).forEach((cat) => {
                if (cat >= 0 && cat < num) {
                  body += ci(xx(cat), py, 6, p.color, '#fff', 1.4);
                }
              });
            });
          } else {
            const s = x + cw * 0.3;
            const e = x + cw * 0.7;
            const midY = y + h / 2;
            const lx2 = (v: number) => s + frac(d, v) * (e - s);
            body += ln(s, midY, e, midY, COLORS.strong, 1.3);
            for (let v = 1; v <= 7; v++) {
              body += ln(lx2(v), midY - 4, lx2(v), midY + 4, COLORS.strong, 0.8);
            }
            body += tx(x + cw * 0.14, midY, d.anchors[0], 'label', 'middle', 22, 18);
            body += tx(x + cw * 0.86, midY, d.anchors[1], 'label', 'middle', 22, 18);
            state.paradigms.forEach((p, pi) => {
              const v = state.values[p.id]?.[d.id];
              if (!hasValue(v)) return;
              const py = midY + (pi - (state.paradigms.length - 1) / 2) * 13;
              if (isRange(v)) {
                const r = normRange(v);
                const a = lx2(r.min);
                const b = lx2(r.max);
                body += `<rect x="${a}" y="${py - 6}" width="${Math.max(4, b - a)}" height="12" rx="6" fill="${p.color}" fill-opacity="0.2"/>`;
                body += ln(a, py, b, py, p.color, 2.8);
                body += ci(a, py, 5, p.color, '#fff', 1.5);
                body += ci(b, py, 5, p.color, '#fff', 1.5);
              } else if (typeof v === 'number') {
                body += ci(lx2(v), py, 6, p.color, '#fff', 1.5);
              }
            });
          }
        } else {
          body += buildFrameworkPlotSvg(state, d, x, y, cw, h);
        }
        if (i > 0) body += ln(x, y + 12, x, y + h - 12, COLORS.rule, 1);
      });
      y += h + 10;
    }
    y += 10;
  }
  return svgWrap(body, W, y + 6, 'Framework-aligned comparison');
}

export function buildProfileSvgString(
  state: VepfState,
  paradigm: Paradigm,
  includeUnclassified = true,
): string {
  const W = 1120;
  const M = 28;
  const RW = W - M * 2;
  const LW = 232;
  const VALW = 148;
  const TRACK_X = M + LW + 20;
  const TRACK_W = RW - LW - VALW - 40;
  const VAL_X = M + RW - 16;

  const coreDims = state.dimensions.filter((d) => d.type !== 'evidence');
  const classifiedCount = coreDims.filter((d) => hasValue(state.values[paradigm.id]?.[d.id])).length;
  const coveragePct = coreDims.length ? Math.round((classifiedCount / coreDims.length) * 100) : 0;

  const secondaryDims = state.groups
    .filter((g) => g.section === 'secondary')
    .flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));
  const totalEvidenceRecords = secondaryDims.reduce(
    (sum, d) => sum + (state.evidence[paradigm.id]?.[d.id]?.length ?? 0),
    0,
  );

  let y = M;
  let body = '';

  // Outer card top header band
  const titleLines = wrapText(paradigm.name, 46);
  const bannerH = 118 + Math.max(0, titleLines.length - 1) * 34;
  body += rect(M, y, RW, bannerH, '#ffffff', COLORS.rule, 8);
  body += `<rect x="${M}" y="${y}" width="${RW}" height="${bannerH}" rx="8" fill="${paradigm.color}" fill-opacity="0.07"/>`;
  body += ci(M + 26, y + 26, 6, paradigm.color, '#fff', 1.4);
  body += tx(M + 40, y + 26, state.title, 'small-svg', 'start');
  body += tx(
    M + 22,
    y + 58 + ((titleLines.length - 1) * 34) / 2,
    paradigm.name,
    'title',
    'start',
    46,
    34,
  );
  const statsY = y + 84 + (titleLines.length - 1) * 34;
  body += tx(
    M + 22,
    statsY,
    `${classifiedCount} of ${coreDims.length} core dimensions classified (${coveragePct}%) · ${totalEvidenceRecords} evidence ${
      totalEvidenceRecords === 1 ? 'record' : 'records'
    }`,
    'small-svg',
    'start',
  );

  // Coverage progress bar
  const barY = bannerH + y - 20;
  const barW = RW - 44;
  body += `<rect x="${M + 22}" y="${barY}" width="${barW}" height="6" rx="3" fill="${COLORS.band}"/>`;
  if (coveragePct > 0) {
    body += `<rect x="${M + 22}" y="${barY}" width="${Math.max(6, (barW * coveragePct) / 100)}" height="6" rx="3" fill="${paradigm.color}"/>`;
  }
  y += bannerH + 22;

  const renderRow = (d: Dimension) => {
    const v = state.values[paradigm.id]?.[d.id];
    const filled = hasValue(v);
    if (!includeUnclassified && !filled) return;

    const labelLines = wrapText(d.label, 28);
    let rowH = Math.max(68, labelLines.length * 17 + 34);

    // Pre-calculate height for wrapped multi/category lists
    const itemPositions: Array<{ text: string; selected: boolean; x: number; row: number }> = [];
    if (d.type === 'multi' || d.type === 'category') {
      const selSet = categorySet(v);
      let cx = 0;
      let rowIdx = 0;
      d.anchors.forEach((a, idx) => {
        const isSelected = filled && selSet.includes(idx);
        if (!includeUnclassified && !isSelected) return;
        const estW = Math.min(TRACK_W, Math.max(68, a.length * 6.8 + 28));
        if (cx + estW > TRACK_W && cx > 0) {
          cx = 0;
          rowIdx += 1;
        }
        itemPositions.push({ text: a, selected: isSelected, x: cx, row: rowIdx });
        cx += estW + 14;
      });
      rowH = Math.max(rowH, (rowIdx + 1) * 24 + 28);
    } else if (d.type === 'ordinal') {
      const cellW = TRACK_W / Math.max(1, d.anchors.length);
      const maxChars = Math.max(8, Math.floor((cellW - 10) / 6.2));
      const maxLines = Math.max(1, ...d.anchors.map((a) => wrapText(a, maxChars).length));
      rowH = Math.max(rowH, maxLines * 14 + 44);
    } else if (d.type === 'continuum') {
      const maxLines = Math.max(1, ...d.anchors.map((a) => wrapText(a, 28).length));
      rowH = Math.max(rowH, maxLines * 14 + 54);
    }

    body += rect(M, y, RW, rowH, filled ? '#ffffff' : '#fafbfc', COLORS.rule, 4);
    body += rect(M, y, LW, rowH, filled ? '#f8fafc' : '#f4f6f9', 'none', 4);
    body += `<rect x="${M + LW - 5}" y="${y}" width="5" height="${rowH}" fill="${filled ? '#f8fafc' : '#f4f6f9'}"/>`;
    body += ln(M + LW, y, M + LW, y + rowH, COLORS.rule, 1);

    // Label & scale type
    body += tx(
      M + 16,
      y + rowH / 2 - 8,
      d.label,
      'rowlabel',
      'start',
      28,
      16,
    );
    body += tx(
      M + 16,
      y + rowH / 2 + Math.max(12, labelLines.length * 8),
      TYPE_NAMES[d.type],
      'rowtype',
      'start',
      28,
      13,
    );

    // Visual track
    if (d.type === 'continuum') {
      const cy = y + 24;
      body += ln(TRACK_X, cy, TRACK_X + TRACK_W, cy, COLORS.rule, 2);
      for (let t = 1; t <= 7; t++) {
        const txPos = TRACK_X + ((t - 1) / 6) * TRACK_W;
        body += ln(txPos, cy - 5, txPos, cy + 5, COLORS.strong, 1.2);
      }
      if (filled && isRange(v)) {
        const r = normRange(v);
        const a = TRACK_X + frac(d, r.min) * TRACK_W;
        const b = TRACK_X + frac(d, r.max) * TRACK_W;
        body += `<rect x="${a}" y="${cy - 7}" width="${Math.max(6, b - a)}" height="14" rx="7" fill="${paradigm.color}" fill-opacity="0.22"/>`;
        body += ln(a, cy, b, cy, paradigm.color, 3);
        body += ci(a, cy, 5.5, paradigm.color, '#fff', 1.6);
        body += ci(b, cy, 5.5, paradigm.color, '#fff', 1.6);
      } else if (filled && typeof v === 'number') {
        body += ci(TRACK_X + frac(d, v) * TRACK_W, cy, 6.5, paradigm.color, '#fff', 1.8);
      }
      body += tx(TRACK_X, y + 48, d.anchors[0] ?? '', 'anchor', 'start', 28, 13);
      body += tx(
        TRACK_X + TRACK_W / 2,
        y + 48,
        '1 · 2 · 3 · 4 · 5 · 6 · 7',
        'rowtype',
        'middle',
      );
      body += tx(TRACK_X + TRACK_W, y + 48, d.anchors[1] ?? '', 'anchor', 'end', 28, 13);
    } else if (d.type === 'ordinal') {
      const n = Math.max(1, d.anchors.length);
      const gap = 6;
      const cellW = (TRACK_W - gap * (n - 1)) / n;
      const barTop = y + 18;
      const maxChars = Math.max(8, Math.floor((cellW - 8) / 6.2));
      d.anchors.forEach((a, idx) => {
        const isSelected = filled && v === idx;
        const cx = TRACK_X + idx * (cellW + gap);
        body += `<rect x="${cx}" y="${barTop}" width="${cellW}" height="8" rx="4" fill="${
          isSelected ? paradigm.color : COLORS.band
        }"/>`;
        body += tx(
          cx + cellW / 2,
          barTop + 26,
          a,
          isSelected ? 'rowtype' : 'anchor',
          'middle',
          maxChars,
          13,
        ).replace(
          'class="rowtype"',
          'class="anchor" style="font-weight:700;fill:#0f172a"',
        );
      });
    } else if (d.type === 'multi' || d.type === 'category') {
      const totalRows = itemPositions.length
        ? itemPositions[itemPositions.length - 1].row + 1
        : 1;
      const startY = y + rowH / 2 - ((totalRows - 1) * 24) / 2;
      itemPositions.forEach((item) => {
        const ix = TRACK_X + item.x;
        const iy = startY + item.row * 24;
        body += ci(
          ix + 5,
          iy,
          4.5,
          item.selected ? paradigm.color : '#ffffff',
          item.selected ? paradigm.color : COLORS.strong,
          1.4,
        );
        body += `<text x="${ix + 16}" y="${iy}" class="anchor" text-anchor="start" dominant-baseline="middle" style="${
          item.selected ? 'font-weight:600;fill:#0f172a' : 'fill:#64748b'
        }">${escXml(item.text)}</text>`;
      });
    }

    // Exact readout on the right
    const readout = filled
      ? d.type === 'multi'
        ? `${categorySet(v).length} selected`
        : valueText(d, v)
      : 'Unclassified';
    body += tx(
      VAL_X,
      y + rowH / 2,
      readout,
      'rowtype',
      'end',
      20,
      14,
    ).replace(
      'class="rowtype"',
      `class="rowtype" style="font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:11px;${
        filled ? 'font-weight:600;fill:#0f172a' : 'fill:#94a3b8'
      }"`,
    );

    y += rowH + 6;
  };

  // Purpose section
  const purposeGroup = state.groups.find((g) => g.section === 'purpose');
  const purposeDims = purposeGroup
    ? state.dimensions.filter((d) => d.groupId === purposeGroup.id && d.type !== 'evidence')
    : [];
  const visiblePurpose = purposeDims.filter(
    (d) => includeUnclassified || hasValue(state.values[paradigm.id]?.[d.id]),
  );
  if (visiblePurpose.length) {
    body += tx(M, y + 10, 'Purpose', 'section', 'start');
    y += 26;
    visiblePurpose.forEach(renderRow);
    y += 14;
  }

  // Core property groups
  const coreGroups = state.groups.filter(
    (g) =>
      g.section === 'core' &&
      state.dimensions.some((d) => d.groupId === g.id && d.type !== 'evidence'),
  );
  coreGroups.forEach((g, gIdx) => {
    const dims = state.dimensions.filter(
      (d) =>
        d.groupId === g.id &&
        d.type !== 'evidence' &&
        (includeUnclassified || hasValue(state.values[paradigm.id]?.[d.id])),
    );
    if (!dims.length) return;
    body += tx(M, y + 10, `0${gIdx + 1}  ${g.name}`, 'section', 'start');
    y += 26;
    dims.forEach(renderRow);
    y += 14;
  });

  // Secondary evidence cards
  const visibleSecondary = secondaryDims.filter(
    (d) => includeUnclassified || (state.evidence[paradigm.id]?.[d.id]?.length ?? 0) > 0,
  );
  if (visibleSecondary.length) {
    y += 4;
    body += tx(M, y + 10, 'Secondary evidence', 'section', 'start');
    y += 28;
    const colGap = 16;
    const cardW = (RW - colGap) / 2;
    const maxChars = Math.max(24, Math.floor((cardW - 36) / 6.6));
    for (let i = 0; i < visibleSecondary.length; i += 2) {
      const pair = visibleSecondary.slice(i, i + 2);
      const cardMeta = pair.map((d) => {
        const records = state.evidence[paradigm.id]?.[d.id] ?? [];
        const lines: Array<{ text: string; kind: 'label' | 'value' | 'empty' }> = [];
        if (!records.length) {
          lines.push({ text: 'No evidence recorded yet.', kind: 'empty' });
        } else {
          records.forEach((rec, rIdx) => {
            const entries = d.fields.filter((f) => rec[f.id]?.trim());
            if (!entries.length) {
              lines.push({ text: `Empty record ${rIdx + 1}`, kind: 'empty' });
            } else {
              entries.forEach((f) => {
                lines.push({ text: f.label, kind: 'label' });
                wrapText(rec[f.id], maxChars).forEach((lnText) =>
                  lines.push({ text: lnText, kind: 'value' }),
                );
              });
            }
            if (rIdx < records.length - 1) lines.push({ text: '', kind: 'empty' });
          });
        }
        return { d, records, lines, h: Math.max(82, 54 + lines.length * 16 + 14) };
      });
      const rowH = Math.max(...cardMeta.map((c) => c.h));
      cardMeta.forEach((c, idx) => {
        const cx = M + idx * (cardW + colGap);
        body += rect(cx, y, cardW, rowH, '#ffffff', COLORS.rule, 6);
        body += tx(cx + 16, y + 22, c.d.label, 'rowlabel', 'start', maxChars, 16);
        body += tx(
          cx + cardW - 16,
          y + 22,
          `${c.records.length} ${c.records.length === 1 ? 'record' : 'records'}`,
          'rowtype',
          'end',
        );
        body += ln(cx + 16, y + 38, cx + cardW - 16, y + 38, COLORS.rule, 0.9);
        let ly = y + 54;
        c.lines.forEach((item) => {
          if (!item.text) {
            ly += 8;
            return;
          }
          const style =
            item.kind === 'label'
              ? 'font-size:10.5px;font-weight:700;fill:#526074'
              : item.kind === 'empty'
                ? 'font-size:11.5px;fill:#94a3b8;font-style:italic'
                : 'font-size:11.5px;fill:#0f172a';
          body += `<text x="${cx + 16}" y="${ly}" text-anchor="start" dominant-baseline="middle" style="${style}">${escXml(item.text)}</text>`;
          ly += 16;
        });
      });
      y += rowH + 14;
    }
  }

  return svgWrap(body, W, y + 16, `Profile of ${paradigm.name}`);
}

export function exportGraphic(
  svgMarkup: string,
  baseName: string,
  format: 'svg' | 'png',
  onError: (msg: string) => void,
): void {
  if (format === 'svg') {
    downloadBlob(
      `${baseName}.svg`,
      new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', svgMarkup], {
        type: 'image/svg+xml;charset=utf-8',
      }),
    );
    return;
  }
  const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }));
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    const scale = 3;
    c.width = im.width * scale;
    c.height = im.height * scale;
    const ctx = c.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(url);
      onError('PNG export failed; download SVG instead.');
      return;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(im, 0, 0, c.width, c.height);
    c.toBlob((blob) => {
      if (blob) downloadBlob(`${baseName}.png`, blob);
      else onError('PNG export failed; download SVG instead.');
      URL.revokeObjectURL(url);
    }, 'image/png');
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    onError('PNG export failed; download SVG instead.');
  };
  im.src = url;
}
