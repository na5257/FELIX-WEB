#!/usr/bin/env node
/**
 * Renders assets/gamma-export.html to a high-res PNG for PowerPoint.
 * Usage: node scripts/export-brain-figure.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import http from "http";
import puppeteer from "puppeteer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const assetsDir = path.join(root, "assets");
const htmlPath = path.join(assetsDir, "gamma-export.html");
const outDir = path.join(assetsDir, "exports");
const outFile = path.join(outDir, "brain-network-functioning-vs-chaotic.png");

if (!fs.existsSync(htmlPath)) {
  console.error("Missing:", htmlPath);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  let filePath = path.join(assetsDir, decodeURIComponent(url.pathname.replace(/^\//, "")));
  if (url.pathname === "/" || url.pathname === "/gamma-export.html") {
    filePath = htmlPath;
  }
  if (!filePath.startsWith(assetsDir)) {
    res.writeHead(403);
    res.end();
    return;
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    ".html": "text/html",
    ".png": "image/png",
    ".js": "text/javascript",
  };
  res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 920, deviceScaleFactor: 3 });

await page.goto(`http://127.0.0.1:${port}/gamma-export.html`, { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 2800));

await page.evaluate(() => {
  document.getElementById("bgSelect").value = "white";
  document.getElementById("figure").className = "bg-white";
  document.getElementById("leftLabel").value = "Functioning network";
  document.getElementById("rightLabel").value = "Chaotic / dysregulated";
  document.getElementById("leftLabelDisplay").textContent = "Functioning network";
  document.getElementById("rightLabelDisplay").textContent = "Chaotic / dysregulated";
});

const figure = await page.$("#figure");
if (!figure) {
  console.error("Could not find #figure");
  process.exit(1);
}

await figure.screenshot({ path: outFile, type: "png" });
console.log("Saved:", outFile);

await browser.close();
server.close();
