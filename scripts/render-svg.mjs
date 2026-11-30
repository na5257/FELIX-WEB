#!/usr/bin/env node
/**
 * Renders an SVG file to a transparent-background PNG via headless Chrome.
 * Usage: node scripts/render-svg.mjs --in=assets/ei-circuit.svg --out=assets/exports/ei-circuit.png --scale=4
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=")[1] : def;
}

const inFile = path.resolve(root, arg("in", "assets/ei-circuit.svg"));
const outFile = path.resolve(root, arg("out", "assets/exports/ei-circuit.png"));
const scale = Number(arg("scale", "4"));

const svg = fs.readFileSync(inFile, "utf8");
const widthMatch = svg.match(/width="(\d+(?:\.\d+)?)"/);
const heightMatch = svg.match(/height="(\d+(?:\.\d+)?)"/);
const w = widthMatch ? Number(widthMatch[1]) : 300;
const h = heightMatch ? Number(heightMatch[1]) : 300;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:transparent}#wrap{width:${w}px;height:${h}px}</style>
</head><body><div id="wrap">${svg}</div></body></html>`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: Math.ceil(w), height: Math.ceil(h), deviceScaleFactor: scale });
await page.setContent(html, { waitUntil: "networkidle0" });
const el = await page.$("#wrap");
await el.screenshot({ path: outFile, type: "png", omitBackground: true });
await browser.close();

const kb = (fs.statSync(outFile).size / 1024).toFixed(0);
console.log(`Saved: ${outFile} (${kb} KB, ${Math.round(w * scale)}x${Math.round(h * scale)})`);
