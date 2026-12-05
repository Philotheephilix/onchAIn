import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" style="width:100%;height:100%;display:block">
<g stroke="#18181B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M 35 13.8 L 51 23 L 51 41.5"/><path d="M 48 46.8 L 32 56 L 16 46.8"/><path d="M 13 41.5 L 13 23 L 29 13.8"/></g>
<g stroke="#18181B" stroke-width="2.5"><circle cx="32" cy="12" r="3.5"/><circle cx="51" cy="45" r="3.5"/><circle cx="13" cy="45" r="3.5"/></g>
<g stroke="#18181B" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 5"><line x1="13" y1="23" x2="22.5" y2="28.5"/><line x1="51" y1="23" x2="41.5" y2="28.5"/><line x1="32" y1="56" x2="32" y2="45"/></g>
<circle cx="32" cy="34" r="6" fill="#F04E23"/></svg>`;
const targets = [[180, "public/brand/logo/apple-touch-icon.png"], [512, "public/brand/logo/icon-512.png"]];
const b = await chromium.launch();
for (const [s, path] of targets) {
  const ctx = await b.newContext({ viewport: { width: s, height: s }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const pad = Math.round(s * 0.17);
  await p.setContent(`<!doctype html><html><body style="margin:0;width:${s}px;height:${s}px;background:#F7F6F3;display:flex;align-items:center;justify-content:center"><div style="width:${s - 2 * pad}px;height:${s - 2 * pad}px">${ICON}</div></body></html>`);
  await p.waitForTimeout(120);
  writeFileSync(path, await p.screenshot({ clip: { x: 0, y: 0, width: s, height: s } }));
  await ctx.close();
  console.log("wrote", path, s + "px");
}
await b.close();
