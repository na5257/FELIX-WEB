#!/usr/bin/env node
/**
 * Generates clean vector illustrations of neural-oscillation coupling concepts,
 * rendered to transparent-background PNGs (plus editable .svg sources).
 *
 *   1. phase coupling          (phase-locked vs phase drift)
 *   2. cross-frequency coupling (theta phase -> gamma amplitude)
 *   3. network synchrony        (coordinated vs dysregulated)
 *   4. gamma burst envelope     (amplitude envelope / power)
 *
 * Usage:
 *   node scripts/make-coupling-figures.mjs               (elegant dark theme)
 *   node scripts/make-coupling-figures.mjs --theme=plain (original transparent)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const svgDir = path.join(root, "assets", "coupling");
const outDir = path.join(root, "assets", "exports");

const themeArg = (process.argv.find((a) => a.startsWith("--theme=")) || "--theme=elegant").split("=")[1];
const ELEGANT = themeArg !== "plain";

const C = ELEGANT
  ? { ink: "#EAF6EE", green: "#56E0A0", teal: "#46C2EA", gold: "#E8C25A", magenta: "#D589B0", grid: "#9FE8D0" }
  : { ink: "#2C3E2D", green: "#2E7D4F", teal: "#2A8AAE", gold: "#C8960A", magenta: "#8B3A62", grid: "#2C3E2D" };

// Build an SVG polyline path for y = mid - amp(x) * sin(2*pi*cycles*t + phase),
// where t runs 0..1 across [x0, x1]. `ampFn(t)` overrides constant amp if given.
function sinePath(x0, x1, mid, amp, cycles, phase, ampFn, samples = 320) {
  let d = "";
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = x0 + (x1 - x0) * t;
    const A = ampFn ? ampFn(t) : amp;
    const y = mid - A * Math.sin(2 * Math.PI * cycles * t + phase);
    d += (i === 0 ? "M" : "L") + x.toFixed(2) + "," + y.toFixed(2) + " ";
  }
  return d.trim();
}

function wave(d, color, w = 3) {
  const glow = ELEGANT
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w * 3.2}" opacity="0.16" filter="url(#sg)"/>`
    : "";
  return glow + `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function baseline(x0, x1, y) {
  return `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${C.grid}" stroke-width="1" opacity="0.18"/>`;
}
function vguide(x, y0, y1) {
  return `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${C.grid}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.4"/>`;
}
function title(x, y, text) {
  return `<text x="${x}" y="${y}" font-family="Georgia, 'Times New Roman', serif" font-size="20" fill="${C.ink}">${text}</text>`;
}
function caption(x, y, text, anchor = "start") {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Georgia, 'Times New Roman', serif" font-size="13" fill="${C.ink}" opacity="0.72" letter-spacing="0.4">${text}</text>`;
}
function tag(x, y, text, color) {
  return `<text x="${x}" y="${y}" font-family="Georgia, 'Times New Roman', serif" font-size="13" fill="${color}">${text}</text>`;
}

function svgDoc(w, h, body) {
  if (ELEGANT) {
    const defs = `<defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#13231f"/><stop offset="1" stop-color="#0b131a"/></linearGradient>
      <radialGradient id="vig" cx="0.5" cy="0.08" r="1.05"><stop offset="0" stop-color="#234b40" stop-opacity="0.55"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>
      <filter id="sg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>`;
    const bg = `<rect width="${w}" height="${h}" rx="18" fill="url(#bg)"/><rect width="${w}" height="${h}" rx="18" fill="url(#vig)"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${bg}${body}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Figure 1 — Phase coupling: phase-locked vs phase drift
// ---------------------------------------------------------------------------
function figPhaseCoupling() {
  const w = 780, h = 320;
  const yA = 150, yB = 225, amp = 34, cyc = 3;
  const lx0 = 40, lx1 = 370, rx0 = 410, rx1 = 740;
  let b = "";
  b += title(40, 38, "Phase coupling");

  // left: phase-locked
  b += baseline(lx0, lx1, yA) + baseline(lx0, lx1, yB);
  b += wave(sinePath(lx0, lx1, yA, amp, cyc, 0), C.green);
  b += wave(sinePath(lx0, lx1, yB, amp, cyc, 0), C.teal);
  for (let k = 0; k < cyc; k++) {
    const x = lx0 + (lx1 - lx0) * (0.25 + k) / cyc; // peaks of sin
    b += vguide(x, yA - amp - 10, yB + amp + 10);
  }
  b += caption((lx0 + lx1) / 2, 290, "Phase-locked — constant \u0394\u03c6", "middle");

  // right: phase drift (slightly different frequency)
  b += baseline(rx0, rx1, yA) + baseline(rx0, rx1, yB);
  b += wave(sinePath(rx0, rx1, yA, amp, cyc, 0), C.green);
  b += wave(sinePath(rx0, rx1, yB, amp, cyc + 0.6, 0.6), C.teal);
  for (let k = 0; k < cyc; k++) {
    const x = rx0 + (rx1 - rx0) * (0.25 + k) / cyc;
    b += vguide(x, yA - amp - 10, yB + amp + 10);
  }
  b += caption((rx0 + rx1) / 2, 290, "Phase drift — no coupling", "middle");

  return { name: "wave-phase-coupling", w, h, svg: svgDoc(w, h, b) };
}

// ---------------------------------------------------------------------------
// Figure 2 — Cross-frequency coupling (phase-amplitude): theta -> gamma
// ---------------------------------------------------------------------------
function figCrossFrequency() {
  const w = 780, h = 400;
  const x0 = 40, x1 = 740;
  const yG = 170, yT = 312;
  const slowCyc = 2.5, slowPhase = 0;
  const gammaCyc = 22, gammaBase = 72, thetaAmp = 52;
  const env = (t) => gammaBase * (0.12 + 0.88 * (0.5 + 0.5 * Math.sin(2 * Math.PI * slowCyc * t + slowPhase)));

  let b = "";
  b += title(40, 36, "Cross-frequency coupling");
  b += caption(40, 58, "Theta phase modulates gamma amplitude (phase\u2013amplitude coupling)");

  // gamma (amplitude-modulated) + envelope
  b += baseline(x0, x1, yG);
  b += wave(sinePath(x0, x1, yG, 0, gammaCyc, 0, (t) => env(t)), C.green, 2.4);
  const envUp = []; const envDn = [];
  for (let i = 0; i <= 320; i++) { const t = i / 320; const x = x0 + (x1 - x0) * t; envUp.push(`${i ? "L" : "M"}${x.toFixed(1)},${(yG - env(t)).toFixed(1)}`); envDn.push(`${i ? "L" : "M"}${x.toFixed(1)},${(yG + env(t)).toFixed(1)}`); }
  b += `<path d="${envUp.join(" ")}" fill="none" stroke="${C.green}" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.5"/>`;
  b += `<path d="${envDn.join(" ")}" fill="none" stroke="${C.green}" stroke-width="1.2" stroke-dasharray="5 4" opacity="0.5"/>`;
  b += `<text x="${x1}" y="96" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-size="13" fill="${C.green}">Gamma amplitude</text>`;

  // theta (slow driver)
  b += baseline(x0, x1, yT);
  b += wave(sinePath(x0, x1, yT, thetaAmp, slowCyc, slowPhase), C.gold, 3.2);
  b += tag(x0, yT + thetaAmp + 28, "Theta phase", C.gold);

  // guides at theta peaks -> gamma amplitude maxima
  for (let k = 0; k < 3; k++) {
    const t = (0.25 + k) / slowCyc;
    if (t > 1) continue;
    const x = x0 + (x1 - x0) * t;
    b += vguide(x, yG - gammaBase - 6, yT + thetaAmp + 6);
  }
  return { name: "wave-cross-frequency-coupling", w, h, svg: svgDoc(w, h, b) };
}

// ---------------------------------------------------------------------------
// Figure 3 — Network synchrony: coordinated vs dysregulated
// ---------------------------------------------------------------------------
function figSynchrony() {
  const w = 780, h = 340;
  const lx0 = 40, lx1 = 370, rx0 = 410, rx1 = 740;
  const ys = [130, 200, 270], amp = 26;
  const cols = [C.green, C.teal, C.magenta];
  let b = "";
  b += title(40, 38, "Network synchrony");

  // left: coordinated (in phase)
  ys.forEach((y, i) => {
    b += baseline(lx0, lx1, y);
    b += wave(sinePath(lx0, lx1, y, amp, 3, 0), cols[i]);
  });
  for (let k = 0; k < 3; k++) {
    const x = lx0 + (lx1 - lx0) * (0.25 + k) / 3;
    b += vguide(x, ys[0] - amp - 8, ys[2] + amp + 8);
  }
  b += caption((lx0 + lx1) / 2, 312, "Coordinated \u2014 phase-aligned", "middle");

  // right: dysregulated (different freq + phase)
  const freqs = [3, 3.7, 2.6], phases = [0, 1.7, 3.1];
  ys.forEach((y, i) => {
    b += baseline(rx0, rx1, y);
    b += wave(sinePath(rx0, rx1, y, amp, freqs[i], phases[i]), cols[i]);
  });
  b += caption((rx0 + rx1) / 2, 312, "Dysregulated \u2014 incoherent", "middle");

  return { name: "wave-network-synchrony", w, h, svg: svgDoc(w, h, b) };
}

// ---------------------------------------------------------------------------
// Figure 4 — Gamma burst (amplitude envelope / power)
// ---------------------------------------------------------------------------
function figGammaBurst() {
  const w = 780, h = 260;
  const x0 = 40, x1 = 740, y = 140, base = 80, gammaCyc = 26;
  const sigma = 0.13, center = 0.5;
  const env = (t) => base * Math.exp(-((t - center) ** 2) / (2 * sigma * sigma));
  let b = "";
  b += title(40, 38, "Gamma burst");
  b += caption(40, 58, "Transient amplitude envelope (band-limited power)");
  b += baseline(x0, x1, y);
  b += wave(sinePath(x0, x1, y, 0, gammaCyc, 0, (t) => env(t)), C.green, 2.4);
  const up = [], dn = [];
  for (let i = 0; i <= 320; i++) { const t = i / 320; const x = x0 + (x1 - x0) * t; up.push(`${i ? "L" : "M"}${x.toFixed(1)},${(y - env(t)).toFixed(1)}`); dn.push(`${i ? "L" : "M"}${x.toFixed(1)},${(y + env(t)).toFixed(1)}`); }
  b += `<path d="${up.join(" ")}" fill="none" stroke="${C.gold}" stroke-width="1.6" stroke-dasharray="6 4" opacity="0.75"/>`;
  b += `<path d="${dn.join(" ")}" fill="none" stroke="${C.gold}" stroke-width="1.6" stroke-dasharray="6 4" opacity="0.75"/>`;
  b += tag(x1 - 150, y - base - 14, "amplitude envelope", C.gold);
  return { name: "wave-gamma-burst", w, h, svg: svgDoc(w, h, b) };
}

const figures = [figPhaseCoupling(), figCrossFrequency(), figSynchrony(), figGammaBurst()];

fs.mkdirSync(svgDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const scale = 4;

for (const fig of figures) {
  const name = ELEGANT ? fig.name + "-elegant" : fig.name;
  fs.writeFileSync(path.join(svgDir, name + ".svg"), fig.svg);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent}#wrap{width:${fig.w}px;height:${fig.h}px}</style></head><body><div id="wrap">${fig.svg}</div></body></html>`;
  await page.setViewport({ width: fig.w, height: fig.h, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  const el = await page.$("#wrap");
  await el.screenshot({ path: path.join(outDir, name + ".png"), type: "png", omitBackground: !ELEGANT });
  console.log(`Saved: assets/exports/${name}.png (${fig.w * scale}x${fig.h * scale})`);
}

await browser.close();
