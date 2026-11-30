#!/usr/bin/env node
/**
 * "Live" animated GIF of evolving complex cross-frequency coupling.
 * Renders an oscilloscope-style scrolling multi-band nested signal that
 * loops seamlessly. Frames are drawn on a canvas in headless Chrome, pixels
 * pulled back as raw RGBA, and encoded to GIF with gifenc.
 *
 * Usage: node scripts/make-cfc-live-gif.mjs
 *   --frames=40  --on= (frame delay ms, default 60)
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";
import gifenc from "gifenc";
const { GIFEncoder, quantize, applyPalette } = gifenc;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const outFile = path.join(root, "assets", "exports", "cfc-live.gif");

function arg(n, d) { const h = process.argv.find((a) => a.startsWith(`--${n}=`)); return h ? h.split("=")[1] : d; }
const FRAMES = Number(arg("frames", "40"));
const delayMs = Math.max(60, Number(arg("delay", "70")));
const W = 960, H = 380;

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.setContent(
  `<!DOCTYPE html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0}</style></head><body><canvas id=c width=${W} height=${H}></canvas></body></html>`,
  { waitUntil: "domcontentloaded" }
);

// All band cycles are INTEGERS across the window so the signal has period 1 in
// t; shifting phase by delta over [0,1] therefore loops seamlessly.
await page.evaluate((W, H) => {
  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d");
  const BANDS = [
    { f: 2, w: 1.0, p: 0.0 },
    { f: 6, w: 0.85, p: 0.6 },
    { f: 10, w: 0.62, p: 1.2 },
    { f: 18, w: 0.5, p: 2.1 },
    { f: 34, w: 0.4, p: 0.3 },
    { f: 60, w: 0.3, p: 1.7 },
  ];
  const wsum = BANDS.reduce((s, b) => s + b.w, 0);
  function signal(t) {
    let acc = 0;
    for (let i = 0; i < BANDS.length; i++) {
      const b = BANDS[i];
      let mod = 1;
      if (i > 0) { const lo = BANDS[i - 1]; mod = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(2 * Math.PI * lo.f * t + lo.p)); }
      acc += b.w * mod * Math.sin(2 * Math.PI * b.f * t + b.p);
    }
    return acc / wsum;
  }
  window.__draw = (delta) => {
    const mid = H / 2 + 6, amp = H * 0.34;
    ctx.clearRect(0, 0, W, H);
    // dark scope background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0c1a17"); bg.addColorStop(1, "#0a1412");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = "rgba(120,180,150,0.08)"; ctx.lineWidth = 1;
    for (let gx = 0; gx <= W; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 0; gy <= H; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    // baseline
    ctx.strokeStyle = "rgba(180,220,200,0.18)"; ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();

    const samples = 1100;
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, "#E0B23C"); grad.addColorStop(0.4, "#3DBF77"); grad.addColorStop(0.72, "#3FB6E0"); grad.addColorStop(1, "#C56AA0");

    // glow pass + crisp pass
    for (const pass of [{ w: 7, a: 0.22, blur: 16 }, { w: 2.4, a: 1, blur: 0 }]) {
      ctx.save();
      ctx.globalAlpha = pass.a;
      ctx.shadowColor = "rgba(80,220,160,0.7)";
      ctx.shadowBlur = pass.blur;
      ctx.strokeStyle = grad; ctx.lineWidth = pass.w; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const x = t * W;
        const y = mid - amp * signal(t + delta);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    // leading highlight dot
    const ty = mid - amp * signal(1 + delta);
    ctx.fillStyle = "#eafff5"; ctx.shadowColor = "rgba(120,255,200,0.9)"; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(W - 2, ty, 4, 0, Math.PI * 2); ctx.fill();
  };
}, W, H);

async function frameRGBA(delta) {
  const b64 = await page.evaluate((delta) => {
    window.__draw(delta);
    const cnv = document.getElementById("c");
    const d = cnv.getContext("2d").getImageData(0, 0, cnv.width, cnv.height).data;
    let bin = ""; const chunk = 0x8000;
    for (let i = 0; i < d.length; i += chunk) bin += String.fromCharCode.apply(null, d.subarray(i, i + chunk));
    return btoa(bin);
  }, delta);
  return new Uint8Array(Buffer.from(b64, "base64"));
}

const gif = GIFEncoder();
for (let f = 0; f < FRAMES; f++) {
  const delta = f / FRAMES; // 0..1 -> seamless loop
  const rgba = await frameRGBA(delta);
  const palette = quantize(rgba, 256);
  const index = applyPalette(rgba, palette);
  gif.writeFrame(index, W, H, { palette, delay: delayMs, repeat: 0, dispose: 1 });
  process.stdout.write(`\rRendered frame ${f + 1}/${FRAMES}`);
}
gif.finish();

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, gif.bytes());
await browser.close();

const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
console.log(`\nSaved: ${outFile} (${kb} KB, ${W}x${H}, ${FRAMES} frames @ ${delayMs}ms)`);
