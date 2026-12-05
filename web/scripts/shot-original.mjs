import { chromium } from "playwright";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })).newPage();
try { await p.goto("https://insideout.sh/", { waitUntil: "networkidle", timeout: 45000 }); }
catch { await p.goto("https://insideout.sh/", { waitUntil: "domcontentloaded", timeout: 20000 }); }
await p.waitForTimeout(3500); // let splash finish
await p.screenshot({ path: "/tmp/io/original-full.png", fullPage: true });
await p.screenshot({ path: "/tmp/io/original-fold.png", fullPage: false });
const h = await p.evaluate(() => document.documentElement.scrollHeight);
console.log("original scrollHeight:", h);
await b.close();
