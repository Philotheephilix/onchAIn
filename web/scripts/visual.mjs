import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const OUT = "/tmp/io";
mkdirSync(OUT, { recursive: true });
const URL = "http://localhost:3000/";
const SECTIONS = ["#top", "#start", "#how", "#more", "#trust", "#faq"];

const viewports = [
  { tag: "desktop", width: 1280, height: 900 },
  { tag: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch();
let hadError = false;

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  page.on("requestfailed", (r) => { const u = r.url(); if (!/fonts|fontshare|jsdelivr|gstatic/.test(u)) failed.push(`${r.failure()?.errorText} ${u}`); });
  page.on("response", (r) => { if (r.status() >= 400) { const u = r.url(); if (!/fonts|fontshare|jsdelivr|gstatic/.test(u)) failed.push(`HTTP ${r.status()} ${u}`); } });

  try { await page.goto(URL, { waitUntil: "networkidle", timeout: 30000 }); }
  catch { await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 15000 }); }
  await page.waitForTimeout(1800);

  const info = await page.evaluate((sections) => {
    const present = {};
    for (const s of sections) present[s] = !!document.querySelector(s);
    return {
      title: document.title,
      hasNav: !!document.querySelector("header"),
      hasFooter: !!document.querySelector("footer"),
      logos: document.querySelectorAll('img[src^="/logos/"]').length,
      present,
      scrollH: document.documentElement.scrollHeight,
    };
  }, SECTIONS);

  await page.screenshot({ path: `${OUT}/clone-${vp.tag}.png`, fullPage: true });

  const missing = SECTIONS.filter((s) => !info.present[s]);
  if (errors.length || failed.length || missing.length) hadError = true;
  console.log(`\n[${vp.tag}] ${vp.width}x${vp.height}  title="${info.title}"`);
  console.log(`  nav=${info.hasNav} footer=${info.hasFooter} logos=${info.logos} scrollH=${info.scrollH}`);
  console.log(`  sections missing: ${missing.length ? missing.join(", ") : "none"}`);
  console.log(`  console errors (${errors.length}): ${errors.slice(0, 10).join(" | ") || "none"}`);
  console.log(`  failed requests (${failed.length}): ${failed.slice(0, 10).join(" | ") || "none"}`);
  await ctx.close();
}

await browser.close();
console.log(`\nRESULT: ${hadError ? "ISSUES FOUND" : "CLEAN"}`);
