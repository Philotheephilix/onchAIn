const { chromium } = require("playwright");

const BASE = "http://localhost:3777";

// Pages that include Nav (and should show the waitlist button)
const NAV_PAGES = ["/", "/demos"];
// Demo pages (no Nav, but should load without errors)
const DEMO_PAGES = [
  "/demos/chatbot",
  "/demos/classifier",
  "/demos/gate",
  "/demos/agent",
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  let failures = 0;

  // Test Nav pages — expect waitlist button (wallet connect lives in the demos)
  for (const path of NAV_PAGES) {
    const page = await ctx.newPage();
    const url = `${BASE}${path}`;
    console.log(`\n--- ${url} ---`);
    try {
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
      console.log(`  Status: ${res?.status()}`);
      await page.waitForTimeout(1500);

      const waitlistBtn = await page.$('header a:has-text("Join the waitlist")');
      if (waitlistBtn && await waitlistBtn.isVisible()) {
        console.log(`  Waitlist button: VISIBLE`);
      } else {
        console.log(`  FAIL: Waitlist button not visible`);
        failures++;
      }

      const slug = path === "/" ? "home" : path.replace(/\//g, "_").slice(1);
      await page.screenshot({ path: `/tmp/wallet-test-${slug}.png`, fullPage: false });
      console.log(`  Screenshot saved`);
    } catch (err) {
      console.log(`  ERROR: ${err.message}`);
      failures++;
    }
    await page.close();
  }

  // Test demo pages — expect load without errors, wallet context available (no button required)
  for (const path of DEMO_PAGES) {
    const page = await ctx.newPage();
    const url = `${BASE}${path}`;
    console.log(`\n--- ${url} ---`);
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    try {
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
      const status = res?.status() ?? 0;
      console.log(`  Status: ${status}`);
      if (status >= 400) { failures++; console.log(`  FAIL: bad status`); continue; }

      await page.waitForTimeout(2000);

      // Check for wallet-context errors (would appear if Provider is missing)
      const walletErrors = pageErrors.filter((e) => e.includes("useWallet") || e.includes("WalletProvider"));
      if (walletErrors.length > 0) {
        console.log(`  FAIL: Wallet context error: ${walletErrors[0]}`);
        failures++;
      } else {
        console.log(`  No wallet context errors`);
      }

      // Check for any critical React errors
      const criticalErrors = pageErrors.filter((e) => e.includes("Minified React error") || e.includes("Hydration"));
      if (criticalErrors.length > 0) {
        console.log(`  WARN: React error: ${criticalErrors[0].slice(0, 100)}`);
      }

      const slug = path.replace(/\//g, "_").slice(1);
      await page.screenshot({ path: `/tmp/wallet-test-${slug}.png`, fullPage: false });
      console.log(`  Screenshot saved`);
    } catch (err) {
      console.log(`  ERROR: ${err.message}`);
      failures++;
    }
    await page.close();
  }

  await browser.close();
  const total = NAV_PAGES.length + DEMO_PAGES.length;
  console.log(`\n=== RESULTS: ${failures} failures out of ${total} pages ===`);
  process.exit(failures > 0 ? 1 : 0);
})();
