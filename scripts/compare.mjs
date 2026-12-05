import { chromium } from 'playwright';
const out = '/tmp/io';
import { mkdirSync } from 'fs';
mkdirSync(out, { recursive: true });

async function grab(url, tag, collect) {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport:{width:1280,height:900}, deviceScaleFactor:1 })).newPage();
  const errs = [], failed = [];
  p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  p.on('requestfailed', r => failed.push(`${r.failure()?.errorText} ${r.url()}`));
  p.on('response', r => { if (r.status()>=400) failed.push(`HTTP ${r.status()} ${r.url()}`); });
  try { await p.goto(url, { waitUntil:'networkidle', timeout:30000 }); }
  catch(e){ try{ await p.goto(url,{waitUntil:'domcontentloaded',timeout:15000}); }catch(_){} }
  await p.waitForTimeout(2500);
  const dims = await p.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,title:document.title,bodyText:document.body.innerText.slice(0,200)}));
  await p.screenshot({ path:`${out}/${tag}.png`, fullPage:true });
  await b.close();
  if (collect) console.log(`\n[${tag}] ${url}\n  dims=${dims.w}x${dims.h} title="${dims.title}"\n  errors(${errs.length}): ${errs.slice(0,8).join(' | ')||'none'}\n  failed(${failed.length}): ${failed.slice(0,12).join('\n    ')||'none'}`);
  return dims;
}
const clone = await grab('http://localhost:8099/index.html','clone',true);
const live  = await grab('https://insideout.sh/','live',true);
console.log(`\nSUMMARY clone=${clone.w}x${clone.h}  live=${live.w}x${live.h}`);
