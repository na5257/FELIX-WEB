#!/usr/bin/env node
/**
 * Generates an animated GIF of a stroboscopic (flickering) light for slides.
 * Pure Node — no browser or native deps. Encodes with gifenc.
 *
 * Usage:
 *   node scripts/make-strobe-gif.mjs
 *   node scripts/make-strobe-gif.mjs --theme=cream --on=90 --gap=230 --cycles=5
 *
 * Options:
 *   --theme=dark|cream   background (default dark)
 *   --on=<ms>            bright flash hold in ms (default 90)
 *   --gap=<ms>           dark gap hold in ms (default 230)
 *   --cycles=<n>         number of flashes baked into the loop (default 5)
 *   --out=<path>         output file (default assets/exports/strobe-light.gif)
 *
 * Note: PowerPoint renders very short GIF frame delays as a static image, so
 * delays are kept long (>= ~60ms) to ensure the flicker actually animates.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import gifenc from "gifenc";
const { GIFEncoder, quantize, applyPalette } = gifenc;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : def;
}

const theme = arg("theme", "dark");
// PowerPoint-safe timing: long-ish per-frame holds (short delays render as a
// static frame in PowerPoint). All delays stay well above ~6 centiseconds.
const onMs = Math.max(60, Number(arg("on", "90")));   // bright flash hold
const gapMs = Math.max(60, Number(arg("gap", "230"))); // dark gap hold
const cycles = Math.max(1, Number(arg("cycles", "5"))); // flashes baked into the loop
const outFile = path.resolve(root, arg("out", "assets/exports/strobe-light.gif"));

const W = 960;
const H = 540;
const cx = W / 2;
const cy = H / 2;

// Theme palette
const THEMES = {
  dark: { bg: [12, 12, 18], light: [255, 247, 230] },
  cream: { bg: [250, 240, 230], light: [255, 214, 120] },
};
const { bg, light } = THEMES[theme] || THEMES.dark;
const white = [255, 255, 255];

// Pre-compute static glow falloff per pixel (independent of flash intensity).
const sigmaCore = 64;
const sigmaHalo = 230;
const inv2Core = 1 / (2 * sigmaCore * sigmaCore);
const inv2Halo = 1 / (2 * sigmaHalo * sigmaHalo);
const gCore = new Float32Array(W * H);
const gHalo = new Float32Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = x - cx;
    const dy = y - cy;
    const r2 = dx * dx + dy * dy;
    const i = y * W + x;
    gCore[i] = Math.exp(-r2 * inv2Core);
    gHalo[i] = Math.exp(-r2 * inv2Halo);
  }
}

const ambient = 0.05; // faint resting glow so the lamp is visible between flashes

// Each flash cycle = bright frame, brief afterglow, then a dark gap.
// Delays are per-frame (ms); kept long enough for PowerPoint to animate reliably.
const decayMs = Math.max(60, Math.round(onMs * 0.7));
const cycle = [
  { I: 1.0, d: onMs },
  { I: 0.32, d: decayMs },
  { I: 0.0, d: gapMs },
];
const sequence = [];
for (let c = 0; c < cycles; c++) sequence.push(...cycle);
const totalFrames = sequence.length;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const gif = GIFEncoder();

for (let f = 0; f < totalFrames; f++) {
  const { I, d } = sequence[f];
  const rgba = new Uint8Array(W * H * 4);

  for (let i = 0; i < W * H; i++) {
    let lum = (I + ambient) * (gCore[i] * 1.0 + gHalo[i] * 0.55);
    if (lum > 1) lum = 1;

    const whiteMix = lum > 0.72 ? Math.min(1, (lum - 0.72) / 0.28) : 0;
    const cr = lerp(light[0], white[0], whiteMix);
    const cg = lerp(light[1], white[1], whiteMix);
    const cb = lerp(light[2], white[2], whiteMix);

    // Small per-pixel dither breaks up palette banding on the smooth gradient.
    const n = (Math.random() - 0.5) * 6;
    const o = i * 4;
    rgba[o] = Math.max(0, Math.min(255, lerp(bg[0], cr, lum) + n));
    rgba[o + 1] = Math.max(0, Math.min(255, lerp(bg[1], cg, lum) + n));
    rgba[o + 2] = Math.max(0, Math.min(255, lerp(bg[2], cb, lum) + n));
    rgba[o + 3] = 255;
  }

  const palette = quantize(rgba, 256);
  const index = applyPalette(rgba, palette);
  // delay is in ms; gifenc converts to centiseconds. repeat:0 => loop forever.
  gif.writeFrame(index, W, H, { palette, delay: d, repeat: 0, dispose: 1 });
  process.stdout.write(`\rRendered frame ${f + 1}/${totalFrames}`);
}

gif.finish();
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, gif.bytes());

const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
const periodMs = onMs + decayMs + gapMs;
console.log(`\nSaved: ${outFile} (${kb} KB)`);
console.log(
  `Theme: ${theme} | ${cycles} flashes | ${totalFrames} frames | ~${(1000 / periodMs).toFixed(1)} Hz | on ${onMs}ms / gap ${gapMs}ms`
);
