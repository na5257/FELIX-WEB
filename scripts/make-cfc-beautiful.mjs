#!/usr/bin/env node
/**
 * Beautiful cross-frequency coupling illustrations:
 *   1. theta-gamma coupling  — gamma nested on the theta wave
 *   2. frequency synergy      — many bands weaving cross-frequency "chords"
 *
 * Renders PNGs (+ editable SVGs).
 * Usage:
 *   node scripts/make-cfc-beautiful.mjs                (dark luminous theme)
 *   node scripts/make-cfc-beautiful.mjs --theme=light  (white background)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const svgDir = path.join(root, "assets", "cfc");
const outDir = path.join(root, "assets", "exports");

const themeArg = (process.argv.find((a) => a.startsWith("--theme=")) || "--theme=dark").split("=")[1];
const LIGHT = themeArg === "light";

const P = LIGHT
  ? {
      ink: "#2C3E2D",
      sub: "#5a6b5a",
      theta: "#C8960A",
      thetaFillTop: 0.22,
      gam: ["#2E7D4F", "#2FA46A", "#2A8AAE"],
      bands: ["#C8960A", "#C9702A", "#2E7D4F", "#2A8AAE", "#3E5BA0", "#7B4FB0"],
      beam: "#2C3E2D",
      beamOpHalo: 0.0,
      beamOp: 0.16,
      nodeCore: "#ffffff",
      glow: false,
      grid: "#2C3E2D",
    }
  : {
      ink: "#EAF6EE",
      sub: "#EAF6EE",
      theta: "#E8C25A",
      thetaFillTop: 0.28,
      gam: ["#3DBF77", "#56E0A0", "#3FB6E0"],
      bands: ["#E0B23C", "#E08A3C", "#56E0A0", "#3FB6E0", "#5B8BE0", "#9B6BD0"],
      beam: "#CFEFE2",
      beamOpHalo: 0.06,
      beamOp: 0.28,
      nodeCore: "#ffffff",
      glow: true,
      grid: "#9FE8D0",
    };

function svgDoc(w, h, body, defs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`;
}
function txt(x, y, s, { size = 14, fill = P.ink, anchor = "start", op = 1 } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" fill="${fill}" opacity="${op}">${s}</text>`;
}
function commonDefs() {
  const bg = LIGHT
    ? `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff"/></linearGradient>`
    : `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1c19"/><stop offset="1" stop-color="#0a1016"/></linearGradient>`;
  return `${bg}
    <filter id="softglow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>`;
}
function bgRect(w, h) {
  return `<rect width="${w}" height="${h}" fill="url(#bg)"/>`;
}
// optional soft glow underlay
function glowU(d, color, width) {
  return P.glow ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="0.24" filter="url(#softglow)"/>` : "";
}

// ---------------------------------------------------------------------------
// 1. Theta-gamma coupling — gamma riding on the theta wave
// ---------------------------------------------------------------------------
function figThetaGamma() {
  const w = 1100, h = 480;
  const x0 = 60, x1 = 1040, mid = 268;
  const thetaAmp = 96, fTheta = 3.5, fGamma = 46, gammaBase = 46;
  const thetaY = (t) => mid - thetaAmp * Math.sin(2 * Math.PI * fTheta * t);
  const env = (t) => gammaBase * (0.12 + 0.88 * (0.5 + 0.5 * Math.sin(2 * Math.PI * fTheta * t)));
  const signal = (t) => thetaY(t) - env(t) * Math.sin(2 * Math.PI * fGamma * t);

  const N = 2600;
  let thetaPath = "", sigPath = "";
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = x0 + (x1 - x0) * t;
    thetaPath += (i ? "L" : "M") + x.toFixed(2) + "," + thetaY(t).toFixed(2) + " ";
    sigPath += (i ? "L" : "M") + x.toFixed(2) + "," + signal(t).toFixed(2) + " ";
  }
  const baseY = mid + thetaAmp + 70;
  const thetaFill = `M${x0},${baseY} ` + thetaPath.replace(/^M/, "L") + ` L${x1},${baseY} Z`;

  const defs = `<defs>${commonDefs()}
    <linearGradient id="gam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${P.gam[0]}"/><stop offset="0.5" stop-color="${P.gam[1]}"/><stop offset="1" stop-color="${P.gam[2]}"/></linearGradient>
    <linearGradient id="thetaFillG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.theta}" stop-opacity="${P.thetaFillTop}"/><stop offset="1" stop-color="${P.theta}" stop-opacity="0"/></linearGradient></defs>`;

  let b = bgRect(w, h);
  b += txt(40, 50, "Theta\u2013gamma coupling", { size: 26 });
  b += txt(40, 76, "Fast gamma bursts ride the phase of the slow theta rhythm", { size: 14, op: 0.7, fill: P.sub });
  b += `<path d="${thetaFill}" fill="url(#thetaFillG)"/>`;
  b += glowU(thetaPath, P.theta, 10);
  b += `<path d="${thetaPath}" fill="none" stroke="${P.theta}" stroke-width="2.6" opacity="0.95"/>`;
  b += glowU(sigPath, P.gam[1], 7);
  b += `<path d="${sigPath}" fill="none" stroke="url(#gam)" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`;
  for (let k = 0; k < Math.round(fTheta); k++) {
    const t = (0.25 + k) / fTheta; if (t > 1) continue;
    const x = x0 + (x1 - x0) * t;
    b += `<circle cx="${x.toFixed(1)}" cy="${(thetaY(t) - env(t) - 14).toFixed(1)}" r="2.6" fill="${P.gam[1]}" opacity="0.85"/>`;
  }
  b += txt(x1, 110, "gamma amplitude peaks at theta peaks", { size: 12, op: 0.55, anchor: "end", fill: P.sub });
  return { name: "cfc-theta-gamma-beautiful", w, h, svg: svgDoc(w, h, b, defs) };
}

// ---------------------------------------------------------------------------
// 2. Frequency synergy — many bands weaving cross-frequency "chords"
// ---------------------------------------------------------------------------
function figSynergy() {
  const w = 1100, h = 660;
  const x0 = 70, x1 = 1030;
  const fr = [2, 3.5, 6, 10, 16, 26];
  const amps = [24, 24, 24, 22, 20, 18];
  const ph = [0.0, 0.8, 1.6, 2.3, 0.5, 1.1];
  const bands = fr.map((f, i) => ({ f, col: P.bands[i], amp: amps[i], p: ph[i] }));
  const top = 150, gap = 78;
  const laneY = (i) => top + i * gap;
  const yOf = (i, t) => laneY(i) - bands[i].amp * Math.sin(2 * Math.PI * bands[i].f * t + bands[i].p);

  const defs = `<defs>${commonDefs()}</defs>`;
  let b = bgRect(w, h);
  b += txt(40, 50, "A melody across frequencies", { size: 26 });
  b += txt(40, 76, "Cross-frequency synergy \u2014 rhythms at many scales weaving into one", { size: 14, op: 0.7, fill: P.sub });

  const beats = 13;
  for (let bi = 0; bi < beats; bi++) {
    const t = (bi + 0.5) / beats;
    const x = x0 + (x1 - x0) * t;
    let d = "";
    bands.forEach((band, i) => { d += (i ? "L" : "M") + x.toFixed(1) + "," + yOf(i, t).toFixed(1) + " "; });
    if (P.beamOpHalo > 0) b += `<path d="${d}" fill="none" stroke="${P.beam}" stroke-width="6" opacity="${P.beamOpHalo}" filter="url(#softglow)"/>`;
    b += `<path d="${d}" fill="none" stroke="${P.beam}" stroke-width="1" opacity="${P.beamOp}"/>`;
  }

  const N = 1400;
  bands.forEach((band, i) => {
    let p = "";
    for (let k = 0; k <= N; k++) { const t = k / N, x = x0 + (x1 - x0) * t; p += (k ? "L" : "M") + x.toFixed(2) + "," + yOf(i, t).toFixed(2) + " "; }
    b += glowU(p, band.col, 6.5);
    b += `<path d="${p}" fill="none" stroke="${band.col}" stroke-width="2.3" stroke-linecap="round"/>`;
  });

  for (let bi = 0; bi < beats; bi++) {
    const t = (bi + 0.5) / beats;
    const x = x0 + (x1 - x0) * t;
    bands.forEach((band, i) => {
      const y = yOf(i, t);
      if (P.glow) b += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${band.col}" opacity="0.5" filter="url(#softglow)"/>`;
      b += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${LIGHT ? band.col : P.nodeCore}" opacity="${LIGHT ? 0.95 : 0.9}"/>`;
      if (LIGHT) b += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="#ffffff" opacity="0.9"/>`;
    });
  }

  const names = ["\u03b4", "", "\u03b8", "\u03b1", "\u03b2", "\u03b3"];
  bands.forEach((band, i) => { if (names[i]) b += txt(46, laneY(i) + 5, names[i], { size: 16, fill: band.col }); });
  return { name: "cfc-frequency-synergy", w, h, svg: svgDoc(w, h, b, defs) };
}

const figures = [figThetaGamma(), figSynergy()];
fs.mkdirSync(svgDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const scale = 3;
for (const fig of figures) {
  const name = LIGHT ? fig.name + "-light" : fig.name;
  fs.writeFileSync(path.join(svgDir, name + ".svg"), fig.svg);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}#wrap{width:${fig.w}px;height:${fig.h}px}</style></head><body><div id="wrap">${fig.svg}</div></body></html>`;
  await page.setViewport({ width: fig.w, height: fig.h, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  const el = await page.$("#wrap");
  await el.screenshot({ path: path.join(outDir, name + ".png"), type: "png" });
  console.log(`Saved: assets/exports/${name}.png (${fig.w * scale}x${fig.h * scale})`);
}
await browser.close();
