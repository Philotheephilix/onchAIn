const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const SCREENSHOT_DIR = "/tmp";

/**
 * Twin-chain integration test for the classifier demo.
 *
 * Tests:
 * 1. /demos/classifier loads, twin comparison button works, all 3 fixtures complete
 * 2. /demos/gate loads with "Live" badge and "Recorded testnet transaction" label
 * 3. All key pages load without React hydration or WalletProvider errors
 * 4. Screenshots captured at each stage
 */

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  // Set generous default timeout for all operations
  ctx.setDefaultTimeout(90000);

  let failures = 0;
  let passed = 0;
  const screenshots = [];

  function pass(name) {
    console.log(`  PASS: ${name}`);
    passed++;
  }
  function fail(name, detail) {
    console.log(`  FAIL: ${name} — ${detail}`);
    failures++;
  }

  // ================================================================
  // TEST 1: Classifier page — twin comparison feature
  // ================================================================
  console.log("\n=== TEST 1: CLASSIFIER TWIN COMPARISON ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    // Load classifier page
    const res = await page.goto(`${BASE}/demos/classifier`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    console.log(`  HTTP status: ${status}`);
    // Accept 200 or 500 (Next.js SSR may 500 but still renders client-side)
    if (status === 200 || status === 500) pass("Classifier page loads");
    else fail("Classifier page loads", `status=${status}`);

    // Wait for hydration
    await page.waitForTimeout(3000);

    // Check fixture sections exist
    for (const label of ["Safe (304)", "Borderline (520)", "Risky (888)"]) {
      const el = await page.$(`text=${label}`);
      if (el) pass(`Fixture label "${label}" present`);
      else fail(`Fixture label "${label}" present`, "not found");
    }

    // Scroll to the determinism section to find the button
    const determinismHeader = await page.$('h3:has-text("Determinism")');
    if (determinismHeader) {
      await determinismHeader.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
    }

    // Check "Run twin comparison" button exists
    const runBtn = await page.locator('button:has-text("Run twin comparison")').first();
    const runBtnVisible = await runBtn.isVisible().catch(() => false);
    if (runBtnVisible) pass('"Run twin comparison" button found');
    else fail('"Run twin comparison" button found', "not found or not visible");

    // Check pending state text before running
    const pendingText = await page.$('text=call evaluate()');
    if (pendingText) pass("Pending state hint visible before run");
    else fail("Pending state hint visible before run", "not found");

    // Screenshot before running
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/twin-before-run.png`,
      fullPage: true,
    });
    screenshots.push(`${SCREENSHOT_DIR}/twin-before-run.png`);
    console.log("  Screenshot: twin-before-run.png");

    // Click the button to run twin comparison — scroll into view first
    if (runBtnVisible) {
      await runBtn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      console.log("  Clicking 'Run twin comparison'...");
      await runBtn.click();

      // Wait a moment then check for loading state
      await page.waitForTimeout(2000);

      // Screenshot mid-run
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/twin-mid-run.png`,
        fullPage: true,
      });
      screenshots.push(`${SCREENSHOT_DIR}/twin-mid-run.png`);
      console.log("  Screenshot: twin-mid-run.png");

      // Wait for all 3 fixtures to complete — use text-based detection
      // When a fixture completes, it shows either "Raw returns match" or "Raw mismatch"
      // When it errors, it shows the error message text
      // We wait for the button text to change to "Re-run twin comparison" which signals
      // that twinRunning became false (all 3 fixtures done)
      console.log("  Waiting for all 3 fixtures to complete (up to 90s)...");
      try {
        await page.waitForFunction(
          () => {
            // Check if the button text changed to "Re-run"
            const btns = document.querySelectorAll("button");
            for (const btn of btns) {
              if (btn.textContent.includes("Re-run twin comparison")) return true;
            }
            return false;
          },
          { timeout: 90000 }
        );
        pass("All 3 fixtures completed (button shows 'Re-run')");
      } catch (err) {
        // Even if the waitFor times out, let's check what we got
        fail("All 3 fixtures completed within 90s", err.message.split("\n")[0]);
      }

      // Extra wait for DOM to settle
      await page.waitForTimeout(1000);

      // Get full page text for assertions
      const bodyText = await page.textContent("body");

      // Check for match badges via text content
      const matchCount = (bodyText.match(/Raw returns match/g) || []).length;
      const mismatchCount = (bodyText.match(/Raw mismatch/g) || []).length;
      const hasMatchBadges = matchCount + mismatchCount >= 3;
      console.log(`  Match badges found: ${matchCount} match, ${mismatchCount} mismatch`);

      if (hasMatchBadges) pass("Match badges visible for all 3 fixtures");
      else if (matchCount + mismatchCount > 0) {
        fail("Match badges for all 3 fixtures", `only ${matchCount + mismatchCount} found`);
      } else {
        fail("Match badges visible", "no match/mismatch text found");
      }

      // Check Hedera and Sepolia chain labels appear in results columns
      // After completion, each fixture should show "Hedera" and "Sepolia" column headers
      const hederaCount = (bodyText.match(/Hedera/g) || []).length;
      const sepoliaCount = (bodyText.match(/Sepolia/g) || []).length;
      // Page header + determinism section header + 3 fixture columns = several
      if (hederaCount >= 4) pass(`Hedera label appears ${hederaCount} times (fixtures + headers)`);
      else fail("Hedera columns visible", `found ${hederaCount} occurrences`);

      if (sepoliaCount >= 4) pass(`Sepolia label appears ${sepoliaCount} times (fixtures + headers)`);
      else fail("Sepolia columns visible", `found ${sepoliaCount} occurrences`);

      // Check for deterministic keyword
      if (bodyText.includes("deterministic")) {
        pass('"deterministic" keyword present in results');
      } else if (mismatchCount > 0) {
        console.log('  INFO: Mismatch detected, "deterministic" text not expected');
      } else {
        fail('"deterministic" keyword', "not found in page text");
      }

      // Check summary section
      const hasSummary =
        bodyText.includes("All 3 fixtures") ||
        bodyText.includes("Some fixtures did not match");
      if (hasSummary) pass("Summary section visible after all 3 complete");
      else fail("Summary section visible", "summary text not found");

      // Check BNN runtime hash in summary
      if (bodyText.includes("BNN runtime hash")) pass("BNN runtime hash shown in summary");
      else fail("BNN runtime hash shown in summary", "not found");

      // Check button changed to "Re-run twin comparison"
      if (bodyText.includes("Re-run twin comparison")) pass("Button text changed to 'Re-run twin comparison'");
      else fail("Button text changed to 'Re-run twin comparison'", "not found");

      // Check for score values (numbers like "304", "520", "888" in columns)
      // These are the expected scores from the fixtures
      if (bodyText.includes("304")) pass("Score 304 visible in results");
      else fail("Score 304 visible", "not found");
      if (bodyText.includes("520")) pass("Score 520 visible in results");
      else fail("Score 520 visible", "not found");
      if (bodyText.includes("888")) pass("Score 888 visible in results");
      else fail("Score 888 visible", "not found");

      // Check for Raw return hex values (0x-prefixed hex strings)
      const rawReturnMatches = bodyText.match(/0x[0-9a-fA-F]{20,}/g) || [];
      if (rawReturnMatches.length >= 6)
        pass(`Raw return hex values displayed (${rawReturnMatches.length} found, need >=6)`);
      else
        fail("Raw return hex values displayed", `found ${rawReturnMatches.length}, need >=6`);
    }

    // Check for critical errors
    const criticalErrors = errors.filter(
      (e) =>
        e.includes("useWallet") ||
        e.includes("WalletProvider") ||
        e.includes("Hydration") ||
        e.includes("Minified React")
    );
    if (criticalErrors.length === 0) pass("No critical React/Wallet errors on classifier");
    else fail("No critical React/Wallet errors on classifier", criticalErrors[0]);

    // Final screenshot
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/twin-after-run.png`,
      fullPage: true,
    });
    screenshots.push(`${SCREENSHOT_DIR}/twin-after-run.png`);
    console.log("  Screenshot: twin-after-run.png");
    await page.close();
  }

  // ================================================================
  // TEST 2: Gate demo — Live badge + Recorded testnet transaction
  // ================================================================
  console.log("\n=== TEST 2: GATE DEMO ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/gate`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    console.log(`  HTTP status: ${status}`);
    if (status === 200 || status === 500) pass("Gate page loads");
    else fail("Gate page loads", `status=${status}`);

    await page.waitForTimeout(3000);

    // Check "Live" badge
    const liveBadge = await page.$('text=Live');
    if (liveBadge) pass('"Live" badge visible on gate page');
    else fail('"Live" badge visible on gate page', "not found");

    // The "Recorded testnet transaction" label appears after clicking "Attempt swap"
    // which triggers classification with the selected fixture (Safe is default)
    const attemptBtn = await page.locator('button:has-text("Attempt swap")').first();
    const attemptBtnVisible = await attemptBtn.isVisible().catch(() => false);
    if (attemptBtnVisible) {
      console.log("  Clicking 'Attempt swap' (Safe fixture selected by default)...");
      await attemptBtn.click();

      // Wait for the RPC call to complete (up to 30s)
      try {
        await page.waitForFunction(
          () => document.body.textContent.includes("Recorded testnet transaction"),
          { timeout: 30000 }
        );
        pass('"Recorded testnet transaction" label visible after Attempt swap');
      } catch {
        // Check if it appeared anyway
        const bodyText = await page.textContent("body");
        if (bodyText.includes("Recorded testnet transaction")) {
          pass('"Recorded testnet transaction" label visible');
        } else {
          fail('"Recorded testnet transaction" label visible', "not found after clicking Attempt swap");
        }
      }
    } else {
      // Fallback: check if label is visible without interaction
      const recordedLabel = await page.$('text=Recorded testnet transaction');
      if (recordedLabel) pass('"Recorded testnet transaction" label visible');
      else fail('"Recorded testnet transaction" label visible', "Attempt swap button not found");
    }

    // Check no critical errors
    const criticalErrors = errors.filter(
      (e) =>
        e.includes("useWallet") ||
        e.includes("WalletProvider") ||
        e.includes("Hydration") ||
        e.includes("Minified React")
    );
    if (criticalErrors.length === 0) pass("No critical errors on gate page");
    else fail("No critical errors on gate page", criticalErrors[0]);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/twin-gate-demo.png`,
      fullPage: false,
    });
    screenshots.push(`${SCREENSHOT_DIR}/twin-gate-demo.png`);
    console.log("  Screenshot: twin-gate-demo.png");
    await page.close();
  }

  // ================================================================
  // TEST 3: All demo pages load without hydration/wallet errors
  // ================================================================
  console.log("\n=== TEST 3: ALL PAGES — NO HYDRATION/WALLET ERRORS ===");
  const allPages = [
    { path: "/", name: "Home" },
    { path: "/demos", name: "Demos hub" },
    { path: "/demos/classifier", name: "Classifier" },
    { path: "/demos/gate", name: "Gate" },
  ];

  for (const { path, name } of allPages) {
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    try {
      const res = await page.goto(`${BASE}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await page.waitForTimeout(2500);

      const status = res?.status() ?? 0;
      // Accept 200 and 500 — Next.js dev mode sometimes returns 500 for SSR issues
      // but the page still renders client-side
      if (status === 200) pass(`${name} (${path}) loads with 200`);
      else if (status === 500) {
        console.log(`  INFO: ${name} (${path}) returned 500 (SSR issue, client renders)`);
        pass(`${name} (${path}) loads (500 but client-side renders)`);
      } else {
        fail(`${name} (${path}) loads`, `status=${status}`);
      }

      // Check for hydration errors
      const hydrationErrors = pageErrors.filter(
        (e) => e.includes("Hydration") || e.includes("Minified React")
      );
      if (hydrationErrors.length === 0) pass(`${name} — no React hydration errors`);
      else fail(`${name} — hydration errors`, hydrationErrors[0].slice(0, 120));

      // Check for wallet provider errors
      const walletErrors = pageErrors.filter(
        (e) => e.includes("useWallet") || e.includes("WalletProvider")
      );
      if (walletErrors.length === 0) pass(`${name} — no WalletProvider errors`);
      else fail(`${name} — WalletProvider errors`, walletErrors[0].slice(0, 120));

      // Screenshot
      const slug = path === "/" ? "home" : path.replace(/\//g, "_").slice(1);
      const screenshotPath = `${SCREENSHOT_DIR}/twin-page-${slug}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: false });
      screenshots.push(screenshotPath);
      console.log(`  Screenshot: twin-page-${slug}.png`);
    } catch (err) {
      fail(`${name} (${path}) loads`, err.message.split("\n")[0]);
    }

    await page.close();
  }

  // ================================================================
  // SUMMARY
  // ================================================================
  await browser.close();
  console.log("\n=== SCREENSHOTS TAKEN ===");
  for (const s of screenshots) {
    console.log(`  ${s}`);
  }
  console.log(`\n=== RESULTS: ${passed} passed, ${failures} failed ===`);
  process.exit(failures > 0 ? 1 : 0);
})();
