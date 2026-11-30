#!/usr/bin/env node
/**
 * Schematic lateral brain (hand-drawn line-art base, the same drawing used for
 * the orchestra/conductor illustrations) with sine-wave oscillations layered
 * over distinct functional-network regions. Renders a composited PNG (+ SVG).
 *
 * Usage:
 *   node scripts/make-brain-networks-waves.mjs                 (band: instruments + waves)
 *   node scripts/make-brain-networks-waves.mjs --mode=phaselock (phase locking between parts)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const svgDir = path.join(root, "assets", "cfc");
const outDir = path.join(root, "assets", "exports");

const MODE = (process.argv.find((a) => a.startsWith("--mode=")) || "--mode=band").split("=")[1];
const PHASELOCK = MODE === "phaselock";

// The schematic brain drawing (same line-art used for the orchestra figures).
const brainImg = "/Users/nikolasaasheim/.cursor/projects/Users-nikolasaasheim-Documents-DEVELOP-FELIX-WEB/assets/brain-base-schematic.png";

// Canvas matches the brain image (1536 x 1024).
const w = 1536, h = 1024;

const P = { ink: "#2C3E2D", sub: "#5a6b5a", link: "#9aa6a0" };

// Functional-network regions placed over the lobes of the drawn brain — each
// is a section of the "band" with its own instrument and rhythm.
// Coordinates are fractions of the full frame. Front of brain = left.
const REGIONS = [
  { name: "Violin",    inst: "\uD83C\uDFBB", cx: 0.180, cy: 0.430, col: "#2E7D4F", f: 3.4, p: 0.0 },
  { name: "Saxophone", inst: "\uD83C\uDFB7", cx: 0.385, cy: 0.205, col: "#2A8AAE", f: 4.2, p: 0.5 },
  { name: "Guitar",    inst: "\uD83C\uDFB8", cx: 0.615, cy: 0.220, col: "#7A5BC0", f: 2.6, p: 0.8 },
  { name: "Trumpet",   inst: "\uD83C\uDFBA", cx: 0.745, cy: 0.430, col: "#C8960A", f: 5.0, p: 0.3 },
  { name: "Drums",     inst: "\uD83E\uDD41", cx: 0.435, cy: 0.605, col: "#8B3A62", f: 3.0, p: 1.0 },
];

const rx = 140, ry = 100;
const X = (fx) => fx * w;
const Y = (fy) => fy * h;

// Wave sits in the lower portion of the ellipse, below the instrument.
function wavePathInEllipse(cxA, baseY, freq, phase, amp = 14) {
  const N = 280;
  const x0 = cxA - rx + 20, x1 = cxA + rx - 20;
  let d = "";
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = x0 + (x1 - x0) * t;
    const y = baseY - amp * Math.sin(2 * Math.PI * freq * t + phase);
    d += (i ? "L" : "M") + x.toFixed(2) + "," + y.toFixed(2) + " ";
  }
  return d.trim();
}

const defs = `<defs>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
  ${REGIONS.map((r, i) => {
    const cxA = X(r.cx), cyA = Y(r.cy);
    return `<clipPath id="clip${i}"><ellipse cx="${cxA.toFixed(1)}" cy="${cyA.toFixed(1)}" rx="${rx}" ry="${ry}"/></clipPath>`;
  }).join("")}
</defs>`;

// Phasor dial: clock face + a hand at angle (0 rad = pointing up, clockwise positive).
function phasor(cxA, cyA, radius, angle, col) {
  const tipX = cxA + radius * Math.sin(angle);
  const tipY = cyA - radius * Math.cos(angle);
  let s = "";
  s += `<circle cx="${cxA.toFixed(1)}" cy="${cyA.toFixed(1)}" r="${radius}" fill="#ffffff" fill-opacity="0.55" stroke="${col}" stroke-width="1.6" opacity="0.85"/>`;
  // faint 12-o'clock reference tick
  s += `<line x1="${cxA.toFixed(1)}" y1="${(cyA - radius).toFixed(1)}" x2="${cxA.toFixed(1)}" y2="${(cyA - radius + 6).toFixed(1)}" stroke="${col}" stroke-width="1.4" opacity="0.4"/>`;
  s += `<line x1="${cxA.toFixed(1)}" y1="${cyA.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>`;
  s += `<circle cx="${tipX.toFixed(1)}" cy="${tipY.toFixed(1)}" r="4" fill="${col}"/>`;
  s += `<circle cx="${cxA.toFixed(1)}" cy="${cyA.toFixed(1)}" r="3" fill="${col}"/>`;
  return s;
}

let b = "";

// connectivity links between region centers
const links = [[0, 1], [1, 2], [2, 3], [1, 4], [3, 4], [0, 4]];
for (const [i, j] of links) {
  const x1 = X(REGIONS[i].cx), y1 = Y(REGIONS[i].cy);
  const x2 = X(REGIONS[j].cx), y2 = Y(REGIONS[j].cy);
  if (PHASELOCK) {
    // synchronized coupling: solid glowing links
    b += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#3f7d63" stroke-width="6" opacity="0.18" filter="url(#glow)"/>`;
    b += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#3f7d63" stroke-width="2.4" opacity="0.7"/>`;
  } else {
    b += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${P.link}" stroke-width="2" stroke-dasharray="7 7" opacity="0.5"/>`;
  }
}

// Phase locking between parts: every region oscillates at the SAME phase, shown
// with an aligned phasor hand and an in-step wave.
const LOCK_ANGLE = -0.6; // shared phase for all regions (radians)
const LOCK_FREQ = 3.6;   // shared rhythm

// regions
REGIONS.forEach((r, i) => {
  const cxA = X(r.cx), cyA = Y(r.cy);
  const col = r.col;
  b += `<ellipse cx="${cxA.toFixed(1)}" cy="${cyA.toFixed(1)}" rx="${rx}" ry="${ry}" fill="${col}" opacity="0.10"/>`;
  b += `<ellipse cx="${cxA.toFixed(1)}" cy="${cyA.toFixed(1)}" rx="${rx}" ry="${ry}" fill="none" stroke="${col}" stroke-width="2" opacity="0.55"/>`;

  if (PHASELOCK) {
    // single in-step wave (shared phase + frequency) so all regions move together
    const wp = wavePathInEllipse(cxA, cyA + 60, LOCK_FREQ, LOCK_ANGLE, 12);
    b += `<g clip-path="url(#clip${i})"><path d="${wp}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/></g>`;
    // aligned phasor in the middle
    b += phasor(cxA, cyA + 2, 30, LOCK_ANGLE, col);
    // instrument glyph at top
    b += `<text x="${cxA.toFixed(1)}" y="${(cyA - 44).toFixed(1)}" text-anchor="middle" font-size="44" font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${r.inst}</text>`;
  } else {
    // Two phase-coupled oscillators: same frequency, fixed phase lag, tracking together.
    const wp1 = wavePathInEllipse(cxA, cyA + 36, r.f, r.p, 13);
    const wp2 = wavePathInEllipse(cxA, cyA + 64, r.f, r.p + 0.55, 13);
    b += `<g clip-path="url(#clip${i})">`;
    b += `<path d="${wp1}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
    b += `<path d="${wp2}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>`;
    b += `</g>`;
    b += `<text x="${cxA.toFixed(1)}" y="${(cyA - 18).toFixed(1)}" text-anchor="middle" font-size="62" font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${r.inst}</text>`;
  }
});

// Phase-circle inset: every region's vector clustered in the same direction = locked.
if (PHASELOCK) {
  const icx = 235, icy = 835, ir = 96;
  b += `<circle cx="${icx}" cy="${icy}" r="${ir}" fill="#ffffff" fill-opacity="0.7" stroke="#9aa6a0" stroke-width="1.6"/>`;
  // cross hairs
  b += `<line x1="${icx - ir}" y1="${icy}" x2="${icx + ir}" y2="${icy}" stroke="#c2cbc4" stroke-width="1"/>`;
  b += `<line x1="${icx}" y1="${icy - ir}" x2="${icx}" y2="${icy + ir}" stroke="#c2cbc4" stroke-width="1"/>`;
  REGIONS.forEach((r, i) => {
    const a = LOCK_ANGLE + (i - 2) * 0.06; // tight cluster → high phase locking
    const tx = icx + (ir - 10) * Math.sin(a);
    const ty = icy - (ir - 10) * Math.cos(a);
    b += `<line x1="${icx}" y1="${icy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${r.col}" stroke-width="3" stroke-linecap="round" opacity="0.9"/>`;
    b += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="4.5" fill="${r.col}"/>`;
  });
  b += `<circle cx="${icx}" cy="${icy}" r="4" fill="#6b776f"/>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${b}</svg>`;

fs.mkdirSync(svgDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });
const name = PHASELOCK ? "brain-functional-networks-phaselock" : "brain-functional-networks-waves";
fs.writeFileSync(path.join(svgDir, name + ".svg"), svg);

const imgB64 = fs.readFileSync(brainImg).toString("base64");

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const scale = 2;
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#fff}
#wrap{position:relative;width:${w}px;height:${h}px;background:#fff}
#wrap img{position:absolute;inset:0;width:${w}px;height:${h}px}
#wrap svg{position:absolute;inset:0}
</style></head><body><div id="wrap">
<img src="data:image/png;base64,${imgB64}"/>
${svg}
</div></body></html>`;
await page.setViewport({ width: w, height: h, deviceScaleFactor: scale });
await page.setContent(html, { waitUntil: "domcontentloaded" });
await new Promise((r) => setTimeout(r, 300));
const el = await page.$("#wrap");
await el.screenshot({ path: path.join(outDir, name + ".png"), type: "png" });
await browser.close();
console.log(`Saved: assets/exports/${name}.png (${w * scale}x${h * scale})`);
