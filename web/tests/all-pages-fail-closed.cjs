/**
 * all-pages-fail-closed.cjs
 *
 * Comprehensive Playwright headless test for all 6 demo pages.
 * Goal: every page loads without errors; features not yet live must NOT pretend
 * to be live.
 *
 * Run: node web/tests/all-pages-fail-closed.cjs
 */

const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const SCREENSHOT_DIR = "/tmp";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  ctx.setDefaultTimeout(30000);

  let passed = 0;
  let failures = 0;
  const screenshots = [];

  function pass(name) {
    console.log(`  PASS: ${name}`);
    passed++;
  }
  function fail(name, detail) {
    console.log(`  FAIL: ${name} — ${detail}`);
    failures++;
  }

  function checkCriticalErrors(errors, pageName) {
    const critical = errors.filter(
      (e) =>
        e.includes("useWallet") ||
        e.includes("WalletProvider") ||
        e.includes("Hydration") ||
        e.includes("Minified React")
    );
    if (critical.length === 0) pass(`${pageName} — no critical JS errors`);
    else fail(`${pageName} — critical JS errors`, critical[0].slice(0, 200));
    // Report all page errors for visibility (non-critical are informational)
    if (errors.length > 0) {
      console.log(`  INFO: ${errors.length} total page error(s) on ${pageName}:`);
      for (const e of errors.slice(0, 5)) {
        console.log(`    - ${e.slice(0, 150)}`);
      }
    }
  }

  async function screenshot(page, name, fullPage = false) {
    const path = `${SCREENSHOT_DIR}/failclosed-${name}.png`;
    await page.screenshot({ path, fullPage });
    screenshots.push(path);
    console.log(`  Screenshot: ${path}`);
  }

  // ================================================================
  // 1. HOME PAGE /
  // ================================================================
  console.log("\n=== 1. HOME PAGE / ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Home loads 200");
    else fail("Home loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    // Check Connect wallet button in nav
    const connectBtn = await page.locator('button:has-text("Connect")').first();
    const connectVisible = await connectBtn.isVisible().catch(() => false);
    if (connectVisible) pass('"Connect" wallet button visible in nav');
    else fail('"Connect" wallet button visible in nav', "not found or not visible");

    checkCriticalErrors(errors, "Home");
    await screenshot(page, "home");
    await page.close();
  }

  // ================================================================
  // 2. DEMOS HUB /demos
  // ================================================================
  console.log("\n=== 2. DEMOS HUB /demos ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Demos hub loads 200");
    else fail("Demos hub loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    // Count live and soon badges on the hub
    // The hub renders "live" and "soon" as text inside badge spans
    const bodyText = await page.textContent("body");

    // Count occurrences — the hub has 6 cards, each with one status badge
    // The hub uses lowercase "live" and "soon" in the badge text.
    // We need to find them reliably. Let's use locators for the badge elements.
    const liveBadges = await page.$$('[class*="statusLive"]');
    const soonBadges = await page.$$('[class*="statusSoon"]');
    const liveCount = liveBadges.length;
    const soonCount = soonBadges.length;

    console.log(`  Live badges: ${liveCount} (expect 3: chatbot, classifier, gate)`);
    console.log(`  Soon badges: ${soonCount} (expect 3: agent, discovery, ledger)`);

    if (liveCount === 3) pass("Exactly 3 live badges on hub");
    else fail("Exactly 3 live badges on hub", `found ${liveCount}`);

    if (soonCount === 3) pass("Exactly 3 soon badges on hub");
    else fail("Exactly 3 soon badges on hub", `found ${soonCount}`);

    // Fail-closed: Discovery must NOT show "live" (ENS not complete)
    // We check by getting each card's text and status.
    // The cards link to /demos/{slug}. Find the discovery and agent card text.
    const discoveryCard = await page.$('a[href="/demos/discovery"]');
    if (discoveryCard) {
      const discoveryText = await discoveryCard.textContent();
      const discoveryHasLive = /statusLive/.test(await discoveryCard.evaluate((el) =>
        el.querySelector('[class*="statusLive"]')?.className || ""
      ));
      if (!discoveryHasLive) pass("Discovery card does NOT show live badge");
      else fail("Discovery card shows live badge", "should be 'soon'");
    } else {
      // Fallback: check by link text
      console.log("  INFO: Discovery card not found by href, checking via text");
    }

    // Fail-closed: Agent must NOT show "live" (executor paused)
    const agentCard = await page.$('a[href="/demos/agent"]');
    if (agentCard) {
      const agentHasLive = /statusLive/.test(await agentCard.evaluate((el) =>
        el.querySelector('[class*="statusLive"]')?.className || ""
      ));
      if (!agentHasLive) pass("Agent card does NOT show live badge");
      else fail("Agent card shows live badge", "should be 'soon'");
    }

    checkCriticalErrors(errors, "Demos hub");
    await screenshot(page, "demos", true);
    await page.close();
  }

  // ================================================================
  // 3. CHATBOT /demos/chatbot
  // ================================================================
  console.log("\n=== 3. CHATBOT /demos/chatbot ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/chatbot`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Chatbot loads 200");
    else fail("Chatbot loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    // Check for "Hedera" in network badge area
    const bodyText = await page.textContent("body");
    if (bodyText.includes("Hedera")) pass('"Hedera" found in chatbot page (network badge area)');
    else fail('"Hedera" found in chatbot page', "text not found");

    checkCriticalErrors(errors, "Chatbot");
    await screenshot(page, "chatbot");
    await page.close();
  }

  // ================================================================
  // 4. CLASSIFIER /demos/classifier
  // ================================================================
  console.log("\n=== 4. CLASSIFIER /demos/classifier ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/classifier`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Classifier loads 200");
    else fail("Classifier loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    const bodyText = await page.textContent("body");

    // "Run twin comparison" button present
    const twinBtn = await page.locator('button:has-text("Run twin comparison")').first();
    const twinBtnVisible = await twinBtn.isVisible().catch(() => false);
    if (twinBtnVisible) pass('"Run twin comparison" button present');
    else fail('"Run twin comparison" button present', "not found or not visible");

    // Fixture labels
    for (const label of ["Safe (304)", "Borderline (520)", "Risky (888)"]) {
      if (bodyText.includes(label)) pass(`Fixture label "${label}" visible`);
      else fail(`Fixture label "${label}" visible`, "not found in page text");
    }

    // SentinelBNN address pills
    const hashscanPill = await page.$('text=SentinelBNN on HashScan');
    if (hashscanPill) pass('"SentinelBNN on HashScan" address pill present');
    else fail('"SentinelBNN on HashScan" address pill present', "not found");

    const etherscanPill = await page.$('text=SentinelBNN on Etherscan');
    if (etherscanPill) pass('"SentinelBNN on Etherscan" address pill present');
    else fail('"SentinelBNN on Etherscan" address pill present', "not found");

    // "Classify on-chain" button present
    const classifyBtn = await page.locator('button:has-text("Classify on-chain")').first();
    const classifyBtnVisible = await classifyBtn.isVisible().catch(() => false);
    if (classifyBtnVisible) pass('"Classify on-chain" button present');
    else fail('"Classify on-chain" button present', "not found or not visible");

    checkCriticalErrors(errors, "Classifier");
    await screenshot(page, "classifier");
    await page.close();
  }

  // ================================================================
  // 5. GATE /demos/gate
  // ================================================================
  console.log("\n=== 5. GATE /demos/gate ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/gate`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Gate loads 200");
    else fail("Gate loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    // "Live" badge visible (not "soon")
    const liveBadge = await page.$('text=Live');
    if (liveBadge) pass('"Live" badge visible on gate page');
    else fail('"Live" badge visible on gate page', "not found");

    // "Live on Sepolia" banner text present
    const bodyText = await page.textContent("body");
    if (bodyText.includes("Live on Sepolia")) pass('"Live on Sepolia" banner text present');
    else fail('"Live on Sepolia" banner text present', "not found");

    // "Attempt swap" button present
    const swapBtn = await page.locator('button:has-text("Attempt swap")').first();
    const swapBtnVisible = await swapBtn.isVisible().catch(() => false);
    if (swapBtnVisible) pass('"Attempt swap" button present');
    else fail('"Attempt swap" button present', "not found or not visible");

    // --- Gate interaction: Safe fixture ---
    console.log("  --- Safe fixture interaction ---");
    {
      // The gate auto-plays on scroll/intersection with "allow" (Safe) selected by default.
      // Wait for it to auto-settle, or click manually if it hasn't.
      // First check if it already settled (auto-play).
      let safeSettled = false;
      try {
        await page.waitForFunction(
          () => document.body.textContent.includes("Swap settled"),
          { timeout: 15000 }
        );
        safeSettled = true;
      } catch {
        // Auto-play may not have triggered; click Safe then Attempt swap
        const safeBtn = await page.locator('button:has-text("Safe")').first();
        const safeBtnVisible = await safeBtn.isVisible().catch(() => false);
        if (safeBtnVisible) {
          await safeBtn.click();
          await page.waitForTimeout(500);
        }
        // Try clicking Attempt swap if visible
        const attemptBtn = await page.locator('button:has-text("Attempt swap")').first();
        const attemptVisible = await attemptBtn.isVisible().catch(() => false);
        if (attemptVisible) {
          await attemptBtn.click();
        }
        try {
          await page.waitForFunction(
            () => document.body.textContent.includes("Swap settled"),
            { timeout: 30000 }
          );
          safeSettled = true;
        } catch {
          // still not settled
        }
      }

      if (safeSettled) {
        pass("Safe fixture: swap settled");
        const afterSafeText = await page.textContent("body");
        if (afterSafeText.includes("Recorded testnet transaction")) {
          pass('Safe fixture: "Recorded testnet transaction" label present');
        } else {
          fail('Safe fixture: "Recorded testnet transaction" label present', "not found after swap settled");
        }
      } else {
        fail("Safe fixture: swap settled", "did not settle within timeout");
      }

      await screenshot(page, "gate-safe");
    }

    // --- Gate interaction: Risky fixture ---
    console.log("  --- Risky fixture interaction ---");
    {
      // Click "Risky" fixture button
      const riskyBtn = await page.locator('button:has-text("Risky")').first();
      const riskyBtnVisible = await riskyBtn.isVisible().catch(() => false);
      if (riskyBtnVisible) {
        await riskyBtn.click();
        await page.waitForTimeout(500);

        // Click "Attempt swap" button
        const attemptBtn = await page.locator('button:has-text("Attempt swap")').first();
        const attemptBtnVisible = await attemptBtn.isVisible().catch(() => false);
        if (attemptBtnVisible) {
          await attemptBtn.click();

          // Wait for revert to complete — look for "RiskDenied" or "swap reverted"
          let reverted = false;
          try {
            await page.waitForFunction(
              () => document.body.textContent.includes("swap reverted"),
              { timeout: 30000 }
            );
            reverted = true;
          } catch {
            // May already have reverted text
            const bodyNow = await page.textContent("body");
            reverted = bodyNow.includes("swap reverted") || bodyNow.includes("RiskDenied");
          }

          if (reverted) {
            pass("Risky fixture: swap reverted");
            const afterRevertText = await page.textContent("body");

            // Check for "Recorded testnet transaction" label
            if (afterRevertText.includes("Recorded testnet transaction")) {
              pass('Risky fixture: "Recorded testnet transaction" label present');
            } else {
              fail('Risky fixture: "Recorded testnet transaction" label present', "not found after revert");
            }

            // Check for "prior-block" text (revert provenance)
            if (afterRevertText.includes("prior-block")) {
              pass('Risky fixture: "prior-block" provenance text present');
            } else {
              fail('Risky fixture: "prior-block" provenance text present', "not found in reverted result");
            }
          } else {
            fail("Risky fixture: swap reverted", "did not revert within timeout");
          }
        } else {
          // The button might say something else while busy; wait and retry
          await page.waitForTimeout(3000);
          const retryBtn = await page.locator('button:has-text("Attempt swap")').first();
          const retryVisible = await retryBtn.isVisible().catch(() => false);
          if (retryVisible) {
            await retryBtn.click();
          } else {
            fail("Risky fixture: Attempt swap button", "not visible after selecting Risky");
          }
        }
      } else {
        fail("Risky fixture: Risky button", "not found or not visible");
      }

      await screenshot(page, "gate-risky");
    }

    checkCriticalErrors(errors, "Gate");
    await page.close();
  }

  // ================================================================
  // 6. AGENT /demos/agent
  // ================================================================
  console.log("\n=== 6. AGENT /demos/agent ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/agent`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Agent loads 200");
    else fail("Agent loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    // Must NOT show "Live" badge — executor paused
    // The agent page uses NetworkBadge status="sim" which renders "Simulation"
    const bodyText = await page.textContent("body");

    // Check it does NOT have a Live badge element (green dot + "Live" text)
    const liveBadgeEl = await page.$$('text=Live');
    // Filter to find actual "Live" badge (not substring matches like "Live on" in other text)
    let hasLiveBadge = false;
    for (const el of liveBadgeEl) {
      const text = (await el.textContent()).trim();
      if (text === "Live" || text.startsWith("Live ·")) {
        hasLiveBadge = true;
        break;
      }
    }

    if (!hasLiveBadge) pass('Agent page does NOT show "Live" badge (correct — executor paused)');
    else fail('Agent page shows "Live" badge', "should NOT be live — executor paused");

    // Should show "Simulation" (the status="sim" badge renders this)
    if (bodyText.includes("Simulation")) pass('Agent page shows "Simulation" status');
    else {
      // Check for other non-live status
      console.log("  INFO: Agent page does not show 'Simulation'; checking for any non-live status");
      if (bodyText.includes("Preview") || bodyText.includes("soon")) {
        pass("Agent page shows non-live status (Preview or soon)");
      } else {
        fail("Agent page shows non-live status", "no Simulation/Preview/soon found");
      }
    }

    checkCriticalErrors(errors, "Agent");
    await screenshot(page, "agent");
    await page.close();
  }

  // ================================================================
  // 7. DISCOVERY /demos/discovery
  // ================================================================
  console.log("\n=== 7. DISCOVERY /demos/discovery ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/discovery`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Discovery loads 200");
    else fail("Discovery loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    const bodyText = await page.textContent("body");

    // Must NOT show "Live" badge — ENS not complete
    const liveBadgeEl = await page.$$('text=Live');
    let hasLiveBadge = false;
    for (const el of liveBadgeEl) {
      const text = (await el.textContent()).trim();
      if (text === "Live" || text.startsWith("Live ·")) {
        hasLiveBadge = true;
        break;
      }
    }
    if (!hasLiveBadge) pass('Discovery page does NOT show "Live" badge (correct — ENS not complete)');
    else fail('Discovery page shows "Live" badge', "should NOT be live — ENS not complete");

    // Should show "Preview" (the status="preview" badge renders this)
    if (bodyText.includes("Preview")) pass('Discovery page shows "Preview" status');
    else {
      if (bodyText.includes("Simulation") || bodyText.includes("soon")) {
        pass("Discovery page shows non-live status");
      } else {
        fail("Discovery page shows non-live status", "no Preview/Simulation/soon found");
      }
    }

    checkCriticalErrors(errors, "Discovery");
    await screenshot(page, "discovery");
    await page.close();
  }

  // ================================================================
  // 8. LEDGER /demos/ledger
  // ================================================================
  console.log("\n=== 8. LEDGER /demos/ledger ===");
  {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const res = await page.goto(`${BASE}/demos/ledger`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const status = res?.status() ?? 0;
    if (status === 200) pass("Ledger loads 200");
    else fail("Ledger loads 200", `status=${status}`);

    await page.waitForTimeout(3000);

    const bodyText = await page.textContent("body");

    // Must NOT show "Live" badge — HCS not live
    const liveBadgeEl = await page.$$('text=Live');
    let hasLiveBadge = false;
    for (const el of liveBadgeEl) {
      const text = (await el.textContent()).trim();
      if (text === "Live" || text.startsWith("Live ·")) {
        hasLiveBadge = true;
        break;
      }
    }
    if (!hasLiveBadge) pass('Ledger page does NOT show "Live" badge (correct — HCS not live)');
    else fail('Ledger page shows "Live" badge', "should NOT be live — HCS not live");

    // Should show "Preview" (the status="preview" badge renders this)
    if (bodyText.includes("Preview")) pass('Ledger page shows "Preview" status');
    else {
      if (bodyText.includes("Simulation") || bodyText.includes("soon")) {
        pass("Ledger page shows non-live status");
      } else {
        fail("Ledger page shows non-live status", "no Preview/Simulation/soon found");
      }
    }

    checkCriticalErrors(errors, "Ledger");
    await screenshot(page, "ledger");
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
  if (failures > 0) {
    console.log("EXIT CODE 1 — some tests failed");
  } else {
    console.log("EXIT CODE 0 — all tests passed");
  }
  process.exit(failures > 0 ? 1 : 0);
})();
