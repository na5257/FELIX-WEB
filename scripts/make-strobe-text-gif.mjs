#!/usr/bin/env node
/**
 * Animated GIF of a stroboscopic (flickering) light with a single in-line
 * title baked in. The title pulses in sync with the flash, so the words
 * "flicker with the light".
 *
 * Frames are drawn on a canvas in headless Chrome (for crisp font rendering),
 * pixels pulled back as raw RGBA, and encoded to GIF with gifenc.
 *
 * Usage:
 *   node scripts/make-strobe-text-gif.mjs
 *   node scripts/make-strobe-text-gif.mjs --theme=cream --text="RHYTHMIC FLICKERING LIGHT" --cycles=5
 *
 * Options:
 *   --theme=dark|cream   background (default dark)
 *   --text=<string>      title baked into the frame (default RHYTHMIC FLICKERING LIGHT)
 *   --on=<ms>            bright flash hold in ms (default 90)
 *   --gap=<ms>           dark gap hold in ms (default 230)
 *   --cycles=<n>         number of flashes baked into the loop (default 5)
 *   --out=<path>         output file (default assets/exports/strobe-light-text.gif)
 *
 * Note: PowerPoint renders very short GIF frame delays as a static image, so
 * delays are kept long (>= ~60ms) to ensure the flicker actually animates.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";
import gifenc from "gifenc";
const { GIFEncoder, quantize, applyPalette } = gifenc;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : def;
}

const theme = arg("theme", "dark");
const text = arg("text", "RHYTHMIC FLICKERING LIGHT");
const onMs = Math.max(60, Number(arg("on", "90")));
const gapMs = Math.max(60, Number(arg("gap", "230")));
const cycles = Math.max(1, Number(arg("cycles", "5")));
const outFile = path.resolve(root, arg("out", "assets/exports/strobe-light-text.gif"));

const W = 960;
const H = 540;

const THEMES = {
  dark: { bg: [12, 12, 18], light: [255, 247, 230] },
  cream: { bg: [250, 240, 230], light: [255, 214, 120] },
};
const { bg, light } = THEMES[theme] || THEMES.dark;

const ambient = 0.05; // faint resting glow so the lamp is visible between flashes

// Each flash cycle = bright frame, brief afterglow, then a dark gap.
const decayMs = Math.max(60, Math.round(onMs * 0.7));
const cycle = [
  { I: 1.0, d: onMs },
  { I: 0.32, d: decayMs },
  { I: 0.0, d: gapMs },
];
const sequence = [];
for (let c = 0; c < cycles; c++) sequence.push(...cycle);
const totalFrames = sequence.length;

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.setContent(
  `<!DOCTYPE html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0}</style></head><body><canvas id=c width=${W} height=${H}></canvas></body></html>`,
  { waitUntil: "domcontentloaded" }
);

await page.evaluate(
  (W, H, bg, light, ambient, text) => {
    const canvas = document.getElementById("c");
    const ctx = canvas.getContext("2d");
    const cx = W / 2;
    const cy = H / 2;

    const rgb = (a) => `rgb(${a[0]},${a[1]},${a[2]})`;

    window.__draw = (I) => {
      // overall brightness of this frame (flash + resting ambient)
      const lum = Math.min(1, I + ambient);

      // background
      ctx.fillStyle = rgb(bg);
      ctx.fillRect(0, 0, W, H);

      // halo (wide, soft)
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, 380);
      const haloA = 0.55 * lum;
      halo.addColorStop(0, `rgba(${light[0]},${light[1]},${light[2]},${haloA})`);
      halo.addColorStop(0.5, `rgba(${light[0]},${light[1]},${light[2]},${haloA * 0.35})`);
      halo.addColorStop(1, `rgba(${light[0]},${light[1]},${light[2]},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // bright core -> white hot at full flash
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 150);
      const whiteMix = Math.min(1, Math.max(0, (lum - 0.5) / 0.5));
      const cr = Math.round(light[0] + (255 - light[0]) * whiteMix);
      const cg = Math.round(light[1] + (255 - light[1]) * whiteMix);
      const cb = Math.round(light[2] + (255 - light[2]) * whiteMix);
      core.addColorStop(0, `rgba(${cr},${cg},${cb},${Math.min(1, lum * 1.0)})`);
      core.addColorStop(0.55, `rgba(${cr},${cg},${cb},${Math.min(1, lum * 0.6)})`);
      core.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, H);

      // in-line title that flickers WITH the light
      // alpha tracks the flash so the words pulse on each flash, fading to a
      // faint ghost during the dark gap.
      const textAlpha = 0.10 + 0.90 * lum;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font =
        '700 46px "Helvetica Neue", Helvetica, Arial, sans-serif';
      // glow grows with the flash
      ctx.shadowColor = `rgba(${light[0]},${light[1]},${light[2]},${0.85 * lum})`;
      ctx.shadowBlur = 8 + 26 * lum;
      // letter spacing for a clean, in-line headline
      ctx.letterSpacing = "6px";
      ctx.fillStyle = `rgba(255,255,255,${textAlpha})`;
      ctx.fillText(text, cx, 84);
      ctx.restore();
    };
  },
  W,
  H,
  bg,
  light,
  ambient,
  text
);

async function frameRGBA(I) {
  const b64 = await page.evaluate((I) => {
    window.__draw(I);
    const cnv = document.getElementById("c");
    const d = cnv.getContext("2d").getImageData(0, 0, cnv.width, cnv.height).data;
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < d.length; i += chunk)
      bin += String.fromCharCode.apply(null, d.subarray(i, i + chunk));
    return btoa(bin);
  }, I);
  return new Uint8Array(Buffer.from(b64, "base64"));
}

const gif = GIFEncoder();
for (let f = 0; f < totalFrames; f++) {
  const { I, d } = sequence[f];
  const rgba = await frameRGBA(I);
  const palette = quantize(rgba, 256);
  const index = applyPalette(rgba, palette);
  gif.writeFrame(index, W, H, { palette, delay: d, repeat: 0, dispose: 1 });
  process.stdout.write(`\rRendered frame ${f + 1}/${totalFrames}`);
}
gif.finish();

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, gif.bytes());
await browser.close();

const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
const periodMs = onMs + decayMs + gapMs;
console.log(`\nSaved: ${outFile} (${kb} KB)`);
console.log(
  `Theme: ${theme} | "${text}" | ${cycles} flashes | ${totalFrames} frames | ~${(
    1000 / periodMs
  ).toFixed(1)} Hz`
);
