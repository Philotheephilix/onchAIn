const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const PAGES = [
  { path: "/", name: "Landing", expect: ["onchAIn", "BNN"] },
  { path: "/demos", name: "Live examples", expect: ["Live examples", "classifier"] },
  { path: "/demos/discovery", name: "ENS Discovery", expect: ["onchainai.eth", "Universal Resolver"] },
  { path: "/demos/classifier", name: "BNN Classifier", expect: ["classifier", "RiskGuard"] },
  { path: "/demos/gate", name: "Uniswap Gate", expect: ["RiskGuard", "swap"] },
  { path: "/demos/chatbot", name: "ByteChat", expect: ["ByteChat"] },
  { path: "/demos/agent", name: "Agent Loop", expect: ["agent", "loop"] },
  { path: "/demos/ledger", name: "HCS Ledger", expect: ["ledger", "simulated"] },
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const page of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const tab = await ctx.newPage();
    const errors = [];
    tab.on("pageerror", (e) => errors.push(e.message));

    try {
      const resp = await tab.goto(`${BASE}${page.path}`, { waitUntil: "networkidle", timeout: 30000 });
      const status = resp?.status() ?? 0;
      const text = await tab.textContent("body");
      const missing = page.expect.filter((kw) => !text.toLowerCase().includes(kw.toLowerCase()));

      results.push({
        name: page.name,
        path: page.path,
        status,
        ok: status === 200 && missing.length === 0 && errors.length === 0,
        missing: missing.length > 0 ? missing : undefined,
        jsErrors: errors.length > 0 ? errors : undefined,
      });
    } catch (err) {
      results.push({ name: page.name, path: page.path, status: 0, ok: false, error: err.message });
    }
    await ctx.close();
  }

  await browser.close();

  let allOk = true;
  for (const r of results) {
    const mark = r.ok ? "PASS" : "FAIL";
    if (!r.ok) allOk = false;
    console.log(`[${mark}] ${r.name} (${r.path}) — HTTP ${r.status}`);
    if (r.missing) console.log(`       Missing keywords: ${r.missing.join(", ")}`);
    if (r.jsErrors) console.log(`       JS errors: ${r.jsErrors.join("; ")}`);
    if (r.error) console.log(`       Error: ${r.error}`);
  }

  console.log(`\n${allOk ? "ALL PASS" : "SOME FAILURES"} (${results.filter((r) => r.ok).length}/${results.length})`);
  process.exit(allOk ? 0 : 1);
})();
