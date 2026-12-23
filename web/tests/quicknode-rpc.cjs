const { chromium } = require("playwright");

const BASE = "http://localhost:3777";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let failures = 0;

  function check(label, ok) {
    console.log(`  ${ok ? "PASS" : "FAIL"}: ${label}`);
    if (!ok) failures++;
  }

  // ---- Test 1: Gate page loads, shows pipeline ----
  console.log("\n=== GATE LOAD ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/gate`, { waitUntil: "domcontentloaded", timeout: 20000 });
    check("Status 200", res?.status() === 200);
    await page.waitForTimeout(3000);

    const liveBadge = await page.$("text=Live");
    check("Live badge present", !!liveBadge);

    const title = await page.$("text=Allow, or");
    check("Title rendered", !!title);

    const sepoliaNode = await page.$("text=Sepolia");
    check("Sepolia chain node", !!sepoliaNode);

    const hederaNode = await page.$("text=Hedera");
    check("Hedera chain node", !!hederaNode);

    const svg = await page.$("svg");
    check("Pipeline SVG present", !!svg);

    const connectBtn = await page.$('button:has-text("Connect")');
    check("Connect button visible", !!connectBtn);

    const criticalErrors = errors.filter(
      (e) => e.includes("useWallet") || e.includes("Hydration") || e.includes("Minified React")
    );
    check("No critical errors", criticalErrors.length === 0);
    if (criticalErrors.length > 0) console.log("    Errors:", criticalErrors);

    await page.screenshot({ path: "/tmp/gate-load.png", fullPage: false });
    await page.close();
  }

  // ---- Test 2: RPC routing — QuickNode for Hedera, Alchemy for Sepolia ----
  console.log("\n=== RPC ROUTING (classifier twin eval uses both chains) ===");
  {
    const page = await ctx.newPage();
    const rpcHosts = new Map();
    page.on("request", (req) => {
      try {
        const url = req.url();
        if (url.includes("quiknode") || url.includes("hashio") || url.includes("alchemy")) {
          const host = new URL(url).hostname;
          rpcHosts.set(host, (rpcHosts.get(host) || 0) + 1);
        }
      } catch {}
    });

    await page.goto(`${BASE}/demos/classifier`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(3000);

    // Populate form with safe fixture
    const safeBtn = await page.$('button:has-text("Safe")');
    if (safeBtn) await safeBtn.click();
    await page.waitForTimeout(500);

    // Classify triggers Hedera predict
    const classifyBtn = await page.$('button:has-text("Classify on-chain")');
    if (classifyBtn) {
      await classifyBtn.click();
      await page.waitForTimeout(8000);
    }

    // Twin comparison triggers both Hedera + Sepolia evaluate
    const twinBtn = await page.$('button:has-text("Run twin comparison")');
    if (twinBtn) {
      await twinBtn.click();
      await page.waitForTimeout(8000);
    }

    console.log("  RPC hosts seen:");
    for (const [host, count] of rpcHosts) console.log(`    ${host}: ${count} calls`);

    const hasQuickNode = [...rpcHosts.keys()].some((h) => h.includes("quiknode"));
    const hasAlchemy = [...rpcHosts.keys()].some((h) => h.includes("alchemy"));
    check("QuickNode used for Hedera", hasQuickNode);
    check("Alchemy used for Sepolia", hasAlchemy);
    const noHashio = ![...rpcHosts.keys()].some((h) => h.includes("hashio"));
    check("Hashio NOT used (replaced by QuickNode)", noHashio);

    await page.close();
  }

  // ---- Test 3: Chatbot page uses QuickNode for Hedera ----
  console.log("\n=== CHATBOT RPC ===");
  {
    const page = await ctx.newPage();
    const rpcHosts = new Set();
    page.on("request", (req) => {
      try {
        const url = new URL(req.url());
        if (req.url().includes("quiknode") || req.url().includes("hashio")) {
          rpcHosts.add(url.hostname);
        }
      } catch {}
    });

    await page.goto(`${BASE}/demos/chatbot`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(3000);

    // Type something in chatbot to trigger Hedera eth_call
    const input = await page.$("input[type=text], textarea");
    if (input) {
      await input.fill("hi");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(10000);
    }

    console.log("  RPC hosts seen:", [...rpcHosts].join(", "));
    const hasQuickNode = [...rpcHosts].some((h) => h.includes("quiknode"));
    check("QuickNode used for chatbot Hedera calls", hasQuickNode);

    await page.close();
  }

  // ---- Test 4: All demo pages load without errors ----
  console.log("\n=== ALL DEMO PAGES ===");
  for (const path of ["/demos/chatbot", "/demos/classifier", "/demos/gate", "/demos/discovery", "/demos/ledger"]) {
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(2000);
      const walletErrors = pageErrors.filter((e) => e.includes("useWallet") || e.includes("WalletProvider"));
      check(`${path} loads cleanly`, walletErrors.length === 0);
      if (walletErrors.length > 0) console.log(`    ${walletErrors[0]}`);
    } catch (err) {
      check(`${path} loads`, false);
      console.log(`    ${err.message}`);
    }
    await page.close();
  }

  await browser.close();
  console.log(`\n=== RESULTS: ${failures} failure(s) ===`);
  process.exit(failures > 0 ? 1 : 0);
})();
