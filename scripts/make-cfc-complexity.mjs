#!/usr/bin/env node
/**
 * "Crazy" cross-frequency-coupling complexity visualizations.
 * Renders transparent-background PNGs (+ editable SVGs):
 *
 *   1. nested multi-band signal escalating with cognitive load
 *   2. cross-frequency coupling network (chord diagram)
 *   3. comodulogram heatmap (phase-freq x amplitude-freq)
 *
 * Usage: node scripts/make-cfc-complexity.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const svgDir = path.join(root, "assets", "cfc");
const outDir = path.join(root, "assets", "exports");

const C = {
  ink: "#2C3E2D",
  gold: "#C8960A",
  green: "#2E7D4F",
  green2: "#1F6E3C",
  teal: "#2A8AAE",
  magenta: "#8B3A62",
  slate: "#5B6BB0",
  cream: "#FAF0E6",
};

function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function svgDoc(w, h, body, defs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`;
}
function txt(x, y, s, { size = 13, fill = C.ink, anchor = "start", op = 1, weight = 400, family = "Georgia, 'Times New Roman', serif" } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" opacity="${op}">${s}</text>`;
}

// ---------------------------------------------------------------------------
// 1. Nested multi-band signal, escalating with cognitive demand
// ---------------------------------------------------------------------------
function figNested() {
  const w = 1060, h = 780;
  const x0 = 220, x1 = 1030;
  // band cycles across window + weights + phases
  const BANDS = {
    delta: { f: 1.5, w: 1.0, p: 0.0 },
    theta: { f: 5, w: 0.85, p: 0.6 },
    alpha: { f: 9, w: 0.62, p: 1.2 },
    beta: { f: 17, w: 0.5, p: 2.1 },
    gamma: { f: 34, w: 0.4, p: 0.3 },
    high: { f: 60, w: 0.3, p: 1.7 },
  };
  const rows = [
    { y: 150, label: "Rest / idle", sub: "\u03b4 \u00b7 \u03b8", bands: ["delta", "theta"] },
    { y: 320, label: "Light attention", sub: "\u03b4 \u00b7 \u03b8 \u00b7 \u03b3", bands: ["delta", "theta", "gamma"] },
    { y: 490, label: "Working memory", sub: "\u03b4 \u00b7 \u03b8 \u00b7 \u03b1 \u00b7 \u03b3", bands: ["delta", "theta", "alpha", "gamma"] },
    { y: 660, label: "Complex cognition", sub: "\u03b4 \u00b7 \u03b8 \u00b7 \u03b1 \u00b7 \u03b2 \u00b7 \u03b3 \u00b7 h\u03b3", bands: ["delta", "theta", "alpha", "beta", "gamma", "high"] },
  ];

  // composite with nested amplitude modulation (each band modulated by the next-lower band's phase)
  function signal(t, bandKeys) {
    let acc = 0, wsum = 0;
    for (let i = 0; i < bandKeys.length; i++) {
      const b = BANDS[bandKeys[i]];
      let mod = 1;
      if (i > 0) {
        const lower = BANDS[bandKeys[i - 1]];
        mod = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(2 * Math.PI * lower.f * t + lower.p));
      }
      acc += b.w * mod * Math.sin(2 * Math.PI * b.f * t + b.p);
      wsum += b.w;
    }
    return acc / wsum;
  }

  function rowPath(bandKeys, yMid, amp) {
    const samples = 2200;
    let d = "";
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = x0 + (x1 - x0) * t;
      const y = yMid - amp * signal(t, bandKeys);
      d += (i === 0 ? "M" : "L") + x.toFixed(2) + "," + y.toFixed(2) + " ";
    }
    return d.trim();
  }

  const defs = `<linearGradient id="cfcgrad" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.gold}"/>
    <stop offset="0.4" stop-color="${C.green}"/>
    <stop offset="0.72" stop-color="${C.teal}"/>
    <stop offset="1" stop-color="${C.magenta}"/>
  </linearGradient>`;

  let b = "";
  b += txt(40, 44, "Cross-frequency coupling &amp; cognitive complexity", { size: 24 });
  b += txt(40, 70, "Nested multi-band coupling intensifies with cognitive demand", { size: 14, op: 0.7 });

  for (const r of rows) {
    b += `<line x1="${x0}" y1="${r.y}" x2="${x1}" y2="${r.y}" stroke="${C.ink}" stroke-width="1" opacity="0.12"/>`;
    const d = rowPath(r.bands, r.y, 66);
    b += `<path d="${d}" fill="none" stroke="url(#cfcgrad)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.16"/>`;
    b += `<path d="${d}" fill="none" stroke="url(#cfcgrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    b += txt(40, r.y - 4, r.label, { size: 16 });
    b += txt(40, r.y + 18, r.sub, { size: 14, op: 0.75, fill: C.green2 });
  }

  // arrow showing increasing complexity
  b += `<line x1="180" y1="120" x2="180" y2="708" stroke="${C.ink}" stroke-width="1.4" opacity="0.35" marker-end="url(#ar)"/>`;
  const defs2 = defs + `<marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="${C.ink}" opacity="0.5"/></marker>`;
  b += `<text x="165" y="415" text-anchor="middle" font-family="Georgia, serif" font-size="12" fill="${C.ink}" opacity="0.5" transform="rotate(-90 165 415)">increasing cognitive load</text>`;

  return { name: "cfc-nested-complexity", w, h, svg: svgDoc(w, h, b, defs2) };
}

// ---------------------------------------------------------------------------
// 2. Cross-frequency coupling network (chord diagram)
// ---------------------------------------------------------------------------
function figChord() {
  const w = 760, h = 780;
  const cx = 380, cy = 410, R = 250;
  const nodes = [
    { k: "\u03b4", hz: "1\u20134 Hz", col: C.gold },
    { k: "\u03b8", hz: "4\u20138 Hz", col: C.green },
    { k: "\u03b1", hz: "8\u201313 Hz", col: C.teal },
    { k: "\u03b2", hz: "13\u201330 Hz", col: C.magenta },
    { k: "\u03b3", hz: "30\u201380 Hz", col: C.green2 },
    { k: "h\u03b3", hz: "80\u2013150 Hz", col: C.slate },
  ];
  const n = nodes.length;
  const ang = (i) => -Math.PI / 2 + (i / n) * 2 * Math.PI;
  const pos = (i, r = R) => ({ x: cx + r * Math.cos(ang(i)), y: cy + r * Math.sin(ang(i)) });

  const rand = lcg(7);
  let b = "";
  b += txt(40, 44, "Cross-frequency coupling network", { size: 24 });
  b += txt(40, 70, "Complex cognition: dense coupling across many band pairs", { size: 14, op: 0.7 });

  // arcs for all pairs (both directions get a curve for richness)
  const arcs = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (i !== j) {
        const strength = rand();
        if (strength < 0.32) continue; // prune weakest
        arcs.push({ i, j, s: strength });
      }
  arcs.sort((a, c) => a.s - c.s); // strong on top
  for (const a of arcs) {
    const p = pos(a.i), q = pos(a.j);
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const ctrlX = cx + (mx - cx) * 0.12, ctrlY = cy + (my - cy) * 0.12;
    const lw = 1 + a.s * 7;
    b += `<path d="M${p.x.toFixed(1)},${p.y.toFixed(1)} Q${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}" fill="none" stroke="${nodes[a.i].col}" stroke-width="${(lw + 3).toFixed(1)}" opacity="0.10" stroke-linecap="round"/>`;
    b += `<path d="M${p.x.toFixed(1)},${p.y.toFixed(1)} Q${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}" fill="none" stroke="${nodes[a.i].col}" stroke-width="${lw.toFixed(1)}" opacity="${(0.18 + a.s * 0.5).toFixed(2)}" stroke-linecap="round"/>`;
  }
  // nodes
  nodes.forEach((nd, i) => {
    const p = pos(i);
    b += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="26" fill="#fff" stroke="${nd.col}" stroke-width="3.5"/>`;
    b += txt(p.x, p.y + 7, nd.k, { size: 22, anchor: "middle", fill: nd.col });
    const lp = pos(i, R + 50);
    b += txt(lp.x, lp.y + 4, nd.hz, { size: 12, anchor: "middle", op: 0.65 });
  });
  return { name: "cfc-coupling-network", w, h, svg: svgDoc(w, h, b) };
}

// ---------------------------------------------------------------------------
// 3. Comodulogram heatmap
// ---------------------------------------------------------------------------
function lerpC(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function heat(v) {
  // 0..1 -> cream -> gold -> green -> deep ink-green
  const stops = [
    [0.0, [250, 240, 230]],
    [0.35, [200, 150, 10]],
    [0.7, [46, 125, 79]],
    [1.0, [16, 48, 32]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    if (v <= stops[i + 1][0]) {
      const t = (v - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
      const c = lerpC(stops[i][1], stops[i + 1][1], t);
      return `rgb(${c.map((x) => Math.round(x)).join(",")})`;
    }
  }
  return "rgb(16,48,32)";
}
function figComodulogram() {
  const w = 760, h = 600;
  const px0 = 130, py0 = 90, pw = 560, ph = 420;
  const nx = 28, ny = 26;
  // hotspots: [phaseFreqHz, ampFreqHz, strength, spread]
  const phaseRange = [2, 14], ampRange = [20, 150];
  const hotspots = [
    [6, 60, 1.0, 1.2], // theta-gamma
    [10, 95, 0.8, 1.5], // alpha-high gamma
    [3, 28, 0.7, 1.0], // delta-beta
    [7.5, 120, 0.6, 1.6], // theta-high gamma
    [11.5, 45, 0.5, 1.2],
  ];
  function val(pf, af) {
    let s = 0;
    for (const [hp, ha, st, sp] of hotspots) {
      const dp = (pf - hp) / (1.4 * sp), da = (af - ha) / (16 * sp);
      s += st * Math.exp(-(dp * dp + da * da));
    }
    return Math.min(1, s);
  }
  let b = "";
  b += txt(40, 44, "Comodulogram", { size: 24 });
  b += txt(40, 70, "Phase\u2013amplitude coupling strength across band pairs", { size: 14, op: 0.7 });

  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const pf = phaseRange[0] + (phaseRange[1] - phaseRange[0]) * (ix + 0.5) / nx;
      const af = ampRange[0] + (ampRange[1] - ampRange[0]) * (iy + 0.5) / ny;
      const v = val(pf, af);
      const rx = px0 + (pw / nx) * ix;
      const ry = py0 + ph - (ph / ny) * (iy + 1);
      b += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${(pw / nx + 0.6).toFixed(1)}" height="${(ph / ny + 0.6).toFixed(1)}" fill="${heat(v)}"/>`;
    }
  }
  // axes
  b += `<rect x="${px0}" y="${py0}" width="${pw}" height="${ph}" fill="none" stroke="${C.ink}" stroke-width="1.2" opacity="0.5"/>`;
  for (let t = 0; t <= 6; t++) {
    const hz = phaseRange[0] + (phaseRange[1] - phaseRange[0]) * t / 6;
    const x = px0 + (pw * t) / 6;
    b += `<line x1="${x}" y1="${py0 + ph}" x2="${x}" y2="${py0 + ph + 5}" stroke="${C.ink}" stroke-width="1" opacity="0.5"/>`;
    b += txt(x, py0 + ph + 20, hz.toFixed(0), { size: 11, anchor: "middle", op: 0.7 });
  }
  for (let t = 0; t <= 5; t++) {
    const hz = ampRange[0] + (ampRange[1] - ampRange[0]) * t / 5;
    const y = py0 + ph - (ph * t) / 5;
    b += `<line x1="${px0 - 5}" y1="${y}" x2="${px0}" y2="${y}" stroke="${C.ink}" stroke-width="1" opacity="0.5"/>`;
    b += txt(px0 - 10, y + 4, hz.toFixed(0), { size: 11, anchor: "end", op: 0.7 });
  }
  b += txt(px0 + pw / 2, py0 + ph + 44, "Phase frequency (Hz)", { size: 13, anchor: "middle", op: 0.8 });
  b += `<text x="40" y="${py0 + ph / 2}" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="${C.ink}" opacity="0.8" transform="rotate(-90 40 ${py0 + ph / 2})">Amplitude frequency (Hz)</text>`;
  return { name: "cfc-comodulogram", w, h, svg: svgDoc(w, h, b) };
}

const figures = [figNested(), figChord(), figComodulogram()];

fs.mkdirSync(svgDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const scale = 3;
for (const fig of figures) {
  fs.writeFileSync(path.join(svgDir, fig.name + ".svg"), fig.svg);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent}#wrap{width:${fig.w}px;height:${fig.h}px}</style></head><body><div id="wrap">${fig.svg}</div></body></html>`;
  await page.setViewport({ width: fig.w, height: fig.h, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  const el = await page.$("#wrap");
  await el.screenshot({ path: path.join(outDir, fig.name + ".png"), type: "png", omitBackground: true });
  console.log(`Saved: assets/exports/${fig.name}.png (${fig.w * scale}x${fig.h * scale})`);
}
await browser.close();
