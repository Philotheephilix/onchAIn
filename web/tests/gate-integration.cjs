const { chromium } = require("playwright");

const BASE = "http://localhost:3777";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let failures = 0;

  // ---- Test 1: Gate demo loads, has live badge, real receipt links ----
  console.log("\n=== GATE DEMO ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/gate`, { waitUntil: "domcontentloaded", timeout: 20000 });
    console.log(`  Status: ${res?.status()}`);
    await page.waitForTimeout(3000);

    // Check live badge
    const liveBadge = await page.$('text=Live');
    console.log(`  Live badge: ${liveBadge ? "FOUND" : "MISSING"}`);
    if (!liveBadge) failures++;

    // Check live banner
    const liveBanner = await page.$('text=Live on Sepolia');
    console.log(`  Live banner: ${liveBanner ? "FOUND" : "MISSING"}`);
    if (!liveBanner) failures++;

    // Check no simulation banner
    const simBanner = await page.$('text=Simulation');
    console.log(`  Simulation banner (should be gone): ${simBanner ? "STILL PRESENT" : "REMOVED"}`);
    if (simBanner) failures++;

    // Check GuardedSwapRouter address ref
    const routerRef = await page.$('text=GuardedSwapRouter on Etherscan');
    console.log(`  GuardedSwapRouter AddressRef: ${routerRef ? "FOUND" : "MISSING"}`);

    // Check RiskGuardHook address ref
    const hookRef = await page.$('text=RiskGuardHook on Etherscan');
    console.log(`  RiskGuardHook AddressRef: ${hookRef ? "FOUND" : "MISSING"}`);

    // Check fixture buttons
    const safeBtn = await page.$('button:has-text("Safe")');
    const riskyBtn = await page.$('button:has-text("Risky")');
    const borderBtn = await page.$('button:has-text("Borderline")');
    console.log(`  Fixture buttons: Safe=${!!safeBtn} Risky=${!!riskyBtn} Borderline=${!!borderBtn}`);

    // Check pipeline SVG
    const pipeline = await page.$('svg[aria-label="Swap pipeline visualization"]');
    console.log(`  Pipeline SVG: ${pipeline ? "FOUND" : "MISSING"}`);

    // Check for critical errors
    const criticalErrors = errors.filter((e) => e.includes("useWallet") || e.includes("Hydration") || e.includes("Minified React"));
    if (criticalErrors.length > 0) {
      console.log(`  CRITICAL ERRORS: ${criticalErrors.join("; ")}`);
      failures++;
    } else {
      console.log(`  No critical errors`);
    }

    await page.screenshot({ path: "/tmp/gate-live-test.png", fullPage: false });
    console.log(`  Screenshot saved`);
    await page.close();
  }

  // ---- Test 2: Wallet connect button on nav pages ----
  console.log("\n=== WALLET ON NAV PAGES ===");
  for (const path of ["/", "/demos"]) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(1500);
    const btn = await page.$('button:has-text("Connect")');
    const visible = btn ? await btn.isVisible() : false;
    console.log(`  ${path}: Connect button visible=${visible}`);
    if (!visible) failures++;
    await page.close();
  }

  // ---- Test 3: Demo hub shows gate as "live" ----
  console.log("\n=== DEMOS HUB ===");
  {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/demos`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(1500);

    // Count live badges
    const livePills = await page.$$('text=live');
    console.log(`  Live pills on hub: ${livePills.length} (expect 3: chatbot, classifier, gate)`);

    await page.screenshot({ path: "/tmp/demos-hub-live.png", fullPage: true });
    await page.close();
  }

  // ---- Test 4: All demo pages load without errors ----
  console.log("\n=== ALL DEMO PAGES ===");
  for (const path of ["/demos/chatbot", "/demos/classifier", "/demos/agent", "/demos/discovery", "/demos/ledger"]) {
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(2000);
      const walletErrors = pageErrors.filter((e) => e.includes("useWallet") || e.includes("WalletProvider"));
      console.log(`  ${path}: ${walletErrors.length === 0 ? "OK" : `FAIL: ${walletErrors[0]}`}`);
      if (walletErrors.length > 0) failures++;
    } catch (err) {
      console.log(`  ${path}: ERROR ${err.message}`);
      failures++;
    }
    await page.close();
  }

  await browser.close();
  console.log(`\n=== RESULTS: ${failures} failures ===`);
  process.exit(failures > 0 ? 1 : 0);
})();
