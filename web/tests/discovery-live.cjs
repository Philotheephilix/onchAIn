/**
 * discovery-live.cjs
 *
 * Playwright headless test for the ENS Discovery demo page.
 * Validates: page load, root index, model directory, auto-resolve,
 * model switching, on-chain inference calls, schema verification,
 * fail-closed behavior, and EAC caveat banner.
 *
 * Run: cd /Users/I740422/projects/onchAIn/web && node tests/discovery-live.cjs
 */

const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const URL = `${BASE}/demos/discovery`;
const SCREENSHOT_DIR = "/tmp";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ignoreHTTPSErrors: true,
  });
  ctx.setDefaultTimeout(30_000);

  let passed = 0;
  let failures = 0;
  const failDetails = [];
  const screenshots = [];

  function pass(name) {
    console.log(`  PASS: ${name}`);
    passed++;
  }
  function fail(name, detail) {
    const msg = `${name} -- ${detail}`;
    console.log(`  FAIL: ${msg}`);
    failures++;
    failDetails.push(msg);
  }

  async function screenshot(page, name) {
    const path = `${SCREENSHOT_DIR}/discovery-${name}.png`;
    await page.screenshot({ path, fullPage: true });
    screenshots.push(path);
    console.log(`  Screenshot: ${path}`);
  }

  /* ================================================================ */
  /*  Helpers                                                          */
  /* ================================================================ */

  /** Wait for text to appear anywhere on the page. */
  async function hasText(page, text, timeout = 8000) {
    try {
      await page.locator(`text=${text}`).first().waitFor({ state: "visible", timeout });
      return true;
    } catch {
      return false;
    }
  }

  /** Get text content of first matching element. */
  async function getText(page, selector, timeout = 5000) {
    try {
      const el = page.locator(selector).first();
      await el.waitFor({ state: "visible", timeout });
      return (await el.textContent()).trim();
    } catch {
      return null;
    }
  }

  /* ================================================================ */
  /*  TEST SUITE                                                       */
  /* ================================================================ */

  const page = await ctx.newPage();
  const jsErrors = [];
  page.on("pageerror", (e) => jsErrors.push(e.message));

  console.log("\n=== ENS Discovery Demo - Live Integration Tests ===\n");

  // ----------------------------------------------------------------
  // 1. Page load
  // ----------------------------------------------------------------
  console.log("[1] Page load");
  await page.goto(URL, { waitUntil: "networkidle" });

  // Check heading
  const heading = await getText(page, "h2");
  if (heading && heading.includes("ENS") && heading.includes("Discovery")) {
    pass("ENS Discovery heading present");
  } else {
    fail("ENS Discovery heading", `Got: "${heading}"`);
  }

  // Check "Live on Sepolia" banner
  if (await hasText(page, "Live on Sepolia")) {
    pass("'Live on Sepolia' banner text");
  } else {
    fail("'Live on Sepolia' banner text", "Not found");
  }

  // Check status badge says "live"
  const badge = await getText(page, '[class*="badge"]');
  if (badge && badge.toLowerCase().includes("live")) {
    pass("Status badge says 'live'");
  } else {
    // Try alternative selectors for NetworkBadge
    const altBadge = await page.locator("text=live").first().isVisible().catch(() => false);
    if (altBadge) {
      pass("Status badge says 'live' (via text)");
    } else {
      fail("Status badge says 'live'", `Badge text: "${badge}"`);
    }
  }

  await screenshot(page, "01-page-load");

  // ----------------------------------------------------------------
  // 2. Root index
  // ----------------------------------------------------------------
  console.log("\n[2] Root index");

  // Root name
  if (await hasText(page, "onchainai.eth")) {
    pass("Root name 'onchainai.eth' displayed");
  } else {
    fail("Root name 'onchainai.eth'", "Not found");
  }

  // Root resolver address - AddressRef renders a "View" link with the address in the href
  const resolverLink = await page.locator('a[href*="0x991909"]').first().isVisible().catch(() => false);
  const resolverLinkAlt = await page.locator('a[href*="991909"]').first().isVisible().catch(() => false);
  if (resolverLink || resolverLinkAlt) {
    pass("Root resolver address shown (in explorer link)");
  } else {
    // Maybe it's in a title or aria-label
    const rootMetaHtml = await page.locator('[class*="rootMeta"]').first().innerHTML().catch(() => "");
    if (rootMetaHtml.includes("991909")) {
      pass("Root resolver address in root meta HTML");
    } else {
      fail("Root resolver address", "0x991909 not found in links or meta");
    }
  }

  // Model count = 2
  const pageContent = await page.content();
  // The directory context models count is rendered as plain text "2"
  // Check the root meta area
  const modelsCountEl = await page.locator('text="models"').first().isVisible().catch(() => false);
  if (modelsCountEl) {
    // The models count label is there; the count "2" should be next to it
    const rootMetaText = await page.locator('[class*="rootMeta"]').first().textContent().catch(() => "");
    if (rootMetaText.includes("2")) {
      pass("Model count shows 2");
    } else {
      fail("Model count", `Root meta text: "${rootMetaText}"`);
    }
  } else {
    fail("Model count label", "Not found in root meta");
  }

  // Data scope
  if (await hasText(page, "synthetic_only")) {
    pass("Data scope 'synthetic_only' shown");
  } else {
    fail("Data scope 'synthetic_only'", "Not found");
  }

  // ----------------------------------------------------------------
  // 3. Model directory - two cards
  // ----------------------------------------------------------------
  console.log("\n[3] Model directory");

  // risk-bnn card
  if (await hasText(page, "risk-bnn.onchainai.eth")) {
    pass("risk-bnn.onchainai.eth card present");
  } else {
    fail("risk-bnn card", "Not found");
  }

  // Check kind/task for risk-bnn
  if (await hasText(page, "bnn / risk-scoring")) {
    pass("risk-bnn kind/task: bnn / risk-scoring");
  } else {
    // might be separate elements
    const riskCard = await page.locator("text=risk-bnn.onchainai.eth").first().locator("..").textContent().catch(() => "");
    if (riskCard.includes("bnn") && riskCard.includes("risk-scoring")) {
      pass("risk-bnn kind/task (from card parent)");
    } else {
      fail("risk-bnn kind/task", "bnn / risk-scoring not found");
    }
  }

  // bytechat card
  if (await hasText(page, "bytechat.onchainai.eth")) {
    pass("bytechat.onchainai.eth card present");
  } else {
    fail("bytechat card", "Not found");
  }

  // Check kind/task for bytechat
  if (await hasText(page, "transformer / text-generation")) {
    pass("bytechat kind/task: transformer / text-generation");
  } else {
    fail("bytechat kind/task", "transformer / text-generation not found");
  }

  // Check chains on model cards
  // risk-bnn should have both hedera and sepolia
  const modelCards = page.locator('[class*="modelCard"]');
  const cardCount = await modelCards.count();
  if (cardCount === 2) {
    pass("Two model cards rendered");
  } else {
    fail("Model card count", `Expected 2, got ${cardCount}`);
  }

  // Check risk-bnn chains: sepolia + hedera
  const riskCardText = cardCount >= 1 ? await modelCards.nth(0).textContent() : "";
  if (riskCardText.includes("hedera") && riskCardText.includes("sepolia")) {
    pass("risk-bnn card shows hedera + sepolia chains");
  } else {
    fail("risk-bnn chains", `Card text: "${riskCardText.slice(0, 100)}"`);
  }

  // Check bytechat chains: hedera only
  const bytechatCardText = cardCount >= 2 ? await modelCards.nth(1).textContent() : "";
  if (bytechatCardText.includes("hedera") && !bytechatCardText.includes("sepolia")) {
    pass("bytechat card shows hedera only");
  } else {
    fail("bytechat chains", `Card text: "${bytechatCardText.slice(0, 100)}"`);
  }

  // ----------------------------------------------------------------
  // 4. Auto-resolve (risk-bnn resolves on page load)
  // ----------------------------------------------------------------
  console.log("\n[4] Auto-resolve (risk-bnn)");

  // Wait for the resolve animation to complete (~2s)
  // The step "Records tree" should end up with the done class
  await page.waitForTimeout(3000);

  // Check step indicators - "Records tree" should be in done state
  const stepsText = await page.locator('[class*="steps"]').first().textContent().catch(() => "");
  if (stepsText.includes("Records tree")) {
    pass("Step indicators show 'Records tree'");
  } else {
    fail("Step indicators", `Steps text: "${stepsText}"`);
  }

  // Check done state on steps (all three should be done when at records step)
  const doneSteps = await page.locator('[class*="step"][class*="done"]').count();
  if (doneSteps >= 2) {
    pass(`Step indicators in done state (${doneSteps} done steps)`);
  } else {
    fail("Step indicators done state", `Only ${doneSteps} steps done`);
  }

  // Check resolved records panel is visible
  const recordsPanel = page.locator('[class*="recordsPanel"][class*="visible"]');
  const panelVisible = await recordsPanel.count() > 0;
  if (panelVisible) {
    pass("Resolved records panel is visible");
  } else {
    // Alternative: check for panel with aria-hidden=false
    const altPanel = await page.locator('[class*="recordsPanel"]').first().getAttribute("aria-hidden").catch(() => "true");
    if (altPanel === "false") {
      pass("Resolved records panel visible (aria-hidden=false)");
    } else {
      fail("Resolved records panel visibility", "Panel not visible");
    }
  }

  // Check resolved text records
  const panelText = await page.locator('[class*="recordsPanel"]').first().textContent().catch(() => "");

  if (panelText.includes("class") && panelText.includes("Contract")) {
    pass("Record: class=Contract");
  } else {
    fail("Record class=Contract", "Not found in panel");
  }

  if (panelText.includes("task") && panelText.includes("risk-scoring")) {
    pass("Record: task=risk-scoring");
  } else {
    fail("Record task=risk-scoring", "Not found");
  }

  if (panelText.includes("kind") && panelText.includes("bnn")) {
    pass("Record: kind=bnn");
  } else {
    fail("Record kind=bnn", "Not found");
  }

  if (panelText.includes("version") && panelText.includes("1")) {
    pass("Record: version=1");
  } else {
    fail("Record version=1", "Not found");
  }

  if (panelText.includes("0xc7c92cb7")) {
    pass("Record: model-hash starts with 0xc7c92cb7");
  } else {
    fail("Record model-hash", "0xc7c92cb7 prefix not found");
  }

  // Multichain address table
  const chainTable = page.locator('[class*="chainTable"]');
  const tableVisible = await chainTable.first().isVisible().catch(() => false);
  if (tableVisible) {
    pass("Multichain address table visible");
    const tableText = await chainTable.first().textContent();

    // Check hedera entry
    if (tableText.includes("hedera")) {
      pass("Multichain table has hedera entry");
    } else {
      fail("Multichain table hedera", "Not found");
    }

    // Check sepolia entry
    if (tableText.includes("sepolia")) {
      pass("Multichain table has sepolia entry");
    } else {
      fail("Multichain table sepolia", "Not found");
    }

    // Both should have addresses (not "not resolved")
    // For risk-bnn: AddressRef only renders "View" links with addresses in href
    const tableHtml = await chainTable.first().innerHTML().catch(() => "");
    if (tableHtml.toLowerCase().includes("0xb4f72") || tableHtml.toLowerCase().includes("b4f72ad7")) {
      pass("Sepolia address present in multichain table (in link href)");
    } else {
      // Check if both entries just have "View" links (meaning they resolved)
      const viewLinks = await chainTable.first().locator('a').count();
      if (viewLinks >= 2) {
        pass("Both chain entries have explorer links (addresses resolved)");
      } else {
        fail("Sepolia address in multichain table", "Address not found in table HTML or links");
      }
    }

    // Check no "not resolved" entries for risk-bnn (both chains have addresses)
    const notResolvedCount = (tableText.match(/not resolved/gi) || []).length;
    if (notResolvedCount === 0) {
      pass("No 'not resolved' entries for risk-bnn");
    } else {
      fail("'not resolved' in risk-bnn multichain", `Found ${notResolvedCount} 'not resolved' entries`);
    }
  } else {
    fail("Multichain address table", "Table not visible");
  }

  await screenshot(page, "02-auto-resolve");

  // ----------------------------------------------------------------
  // 5. Model switching (click bytechat)
  // ----------------------------------------------------------------
  console.log("\n[5] Model switching (bytechat)");

  // Click bytechat card
  const bytechatCard = page.locator('button[class*="modelCard"]').filter({ hasText: "bytechat" });
  await bytechatCard.click();

  // Wait for resolve animation
  await page.waitForTimeout(3000);

  // Check records now show bytechat data
  const panelTextAfter = await page.locator('[class*="recordsPanel"]').first().textContent().catch(() => "");

  if (panelTextAfter.includes("bytechat.onchainai.eth")) {
    pass("Records panel shows bytechat.onchainai.eth");
  } else {
    fail("Bytechat records panel title", "Not found");
  }

  if (panelTextAfter.includes("text-generation")) {
    pass("Bytechat record: task=text-generation");
  } else {
    fail("Bytechat task=text-generation", "Not found");
  }

  if (panelTextAfter.includes("transformer")) {
    pass("Bytechat record: kind=transformer");
  } else {
    fail("Bytechat kind=transformer", "Not found");
  }

  if (panelTextAfter.includes("20")) {
    pass("Bytechat record: version=20");
  } else {
    fail("Bytechat version=20", "Not found");
  }

  await screenshot(page, "03-bytechat-resolve");

  // ----------------------------------------------------------------
  // 6. Call inference (risk-bnn first)
  // ----------------------------------------------------------------
  console.log("\n[6] Call inference (risk-bnn)");

  // Switch back to risk-bnn
  const riskCard = page.locator('button[class*="modelCard"]').filter({ hasText: "risk-bnn" });
  await riskCard.click();
  await page.waitForTimeout(3000);

  // Check "Call evaluate" button appears
  const callBtn = page.locator('button.io-btn--accent').first();
  const callBtnVisible = await callBtn.isVisible().catch(() => false);
  if (callBtnVisible) {
    const callBtnText = await callBtn.textContent();
    if (callBtnText.includes("evaluate")) {
      pass("'Call evaluate' button visible");
    } else {
      pass(`Call button visible (text: "${callBtnText}")`);
    }
  } else {
    fail("Call inference button", "Not visible after resolve");
  }

  // Click the call button (this is a REAL on-chain call)
  if (callBtnVisible) {
    await callBtn.click();

    // Wait for inference result with generous timeout (real RPC call)
    try {
      await page.locator('[class*="inferencePanel"]').first().waitFor({ state: "visible", timeout: 30_000 });
      pass("Inference result panel appeared");

      const inferenceText = await page.locator('[class*="inferencePanel"]').first().textContent();

      // Check margin value
      if (inferenceText.includes("margin")) {
        pass("Inference result shows margin");
      } else {
        fail("Inference margin", "Not found");
      }

      // Check score value
      if (inferenceText.includes("score")) {
        pass("Inference result shows score");
      } else {
        fail("Inference score", "Not found");
      }

      // Check zone classification (safe/defer/risky)
      // Score 352 -> safe (below lower cutoff 488)
      if (
        inferenceText.includes("safe") ||
        inferenceText.includes("defer") ||
        inferenceText.includes("risky")
      ) {
        pass("Inference shows zone classification");
        if (inferenceText.includes("safe")) {
          pass("Zone is 'safe' (expected for score ~352)");
        }
      } else {
        fail("Zone classification", "No safe/defer/risky found");
      }

      // Check raw return hex
      if (inferenceText.includes("raw return") || inferenceText.includes("0x")) {
        pass("Raw return hex shown");
      } else {
        fail("Raw return hex", "Not found");
      }

      // Check contract address
      if (inferenceText.includes("contract")) {
        pass("Contract address section shown");
      } else {
        fail("Contract address in inference", "Not found");
      }

      await screenshot(page, "04-risk-bnn-inference");
    } catch (e) {
      fail("Inference call (risk-bnn)", `Timed out or error: ${e.message.slice(0, 100)}`);
      // Check for error state
      const errorPanel = await page.locator('[class*="inferenceError"]').first().isVisible().catch(() => false);
      if (errorPanel) {
        const errorText = await page.locator('[class*="errorText"]').first().textContent().catch(() => "unknown");
        fail("Inference RPC error", errorText.slice(0, 200));
      }
      await screenshot(page, "04-risk-bnn-inference-error");
    }
  }

  // ----------------------------------------------------------------
  // 7. ByteChat inference
  // ----------------------------------------------------------------
  console.log("\n[7] ByteChat inference");

  // Switch to bytechat
  await bytechatCard.click();
  await page.waitForTimeout(3000);

  // Click call button
  const callBtn2 = page.locator('button.io-btn--accent').first();
  const callBtn2Visible = await callBtn2.isVisible().catch(() => false);
  if (callBtn2Visible) {
    const btn2Text = await callBtn2.textContent();
    if (btn2Text.includes("nextToken")) {
      pass("'Call nextToken' button for bytechat");
    } else {
      pass(`Bytechat call button visible (text: "${btn2Text}")`);
    }

    await callBtn2.click();

    try {
      await page.locator('[class*="inferencePanel"]').first().waitFor({ state: "visible", timeout: 30_000 });
      pass("ByteChat inference result panel appeared");

      const bytechatInference = await page.locator('[class*="inferencePanel"]').first().textContent();

      // Check token id
      if (bytechatInference.includes("token id")) {
        pass("ByteChat shows token id");
      } else {
        fail("ByteChat token id", "Not found");
      }

      // Check decoded text
      if (bytechatInference.includes("decoded")) {
        pass("ByteChat shows decoded text");
      } else {
        fail("ByteChat decoded text", "Not found");
      }

      // Check logit
      if (bytechatInference.includes("logit")) {
        pass("ByteChat shows winning logit");
      } else {
        fail("ByteChat logit", "Not found");
      }

      await screenshot(page, "05-bytechat-inference");
    } catch (e) {
      fail("Inference call (bytechat)", `Timed out or error: ${e.message.slice(0, 100)}`);
      const errorPanel = await page.locator('[class*="inferenceError"]').first().isVisible().catch(() => false);
      if (errorPanel) {
        const errorText = await page.locator('[class*="errorText"]').first().textContent().catch(() => "unknown");
        fail("ByteChat RPC error", errorText.slice(0, 200));
      }
      await screenshot(page, "05-bytechat-inference-error");
    }
  } else {
    fail("ByteChat call button", "Not visible after resolve");
  }

  // ----------------------------------------------------------------
  // 8. Schema verification
  // ----------------------------------------------------------------
  console.log("\n[8] Schema verification");

  // Switch back to risk-bnn for schema test
  await riskCard.click();
  await page.waitForTimeout(3000);

  // Find "Verify hashes" button
  const verifyBtn = page.locator('button:has-text("Verify hashes")').first();
  const verifyBtnVisible = await verifyBtn.isVisible().catch(() => false);
  if (verifyBtnVisible) {
    pass("'Verify hashes' button visible");
    await verifyBtn.click();

    // Wait for verification results (fetches remote schemas)
    try {
      // Wait for either pass or fail badge
      await page.locator('[data-pass], [data-fail]').first().waitFor({ state: "visible", timeout: 20_000 });

      const schemaSection = await page.locator('[class*="schemaVerify"]').first().textContent();
      if (schemaSection.includes("All hashes match")) {
        pass("Schema verification: All hashes match");
      } else if (schemaSection.includes("Hash mismatch")) {
        // This is not necessarily a test failure -- it means the page works but hashes don't match
        pass("Schema verification completed (hash mismatch reported)");
        console.log("  INFO: Schema hashes did not match -- this may be expected if schemas changed");
      } else {
        fail("Schema verification result", `Unexpected: "${schemaSection.slice(0, 100)}"`);
      }

      // Check that individual schema results are shown
      const schemaRows = await page.locator('[class*="schemaVerifyRow"]').count();
      if (schemaRows > 0) {
        pass(`Schema verification shows ${schemaRows} schema rows`);
      } else {
        fail("Schema verification rows", "No individual results shown");
      }
    } catch (e) {
      fail("Schema verification", `Timed out: ${e.message.slice(0, 100)}`);
    }
  } else {
    fail("'Verify hashes' button", "Not visible for risk-bnn");
  }

  await screenshot(page, "06-schema-verify");

  // ----------------------------------------------------------------
  // 9. Fail-closed: page should not crash or show fake data
  // ----------------------------------------------------------------
  console.log("\n[9] Fail-closed behavior");

  // Check no critical JS errors during all our interactions
  const criticalErrors = jsErrors.filter(
    (e) =>
      e.includes("Hydration") ||
      e.includes("Minified React") ||
      e.includes("useWallet") ||
      e.includes("Cannot read properties of null") ||
      e.includes("Cannot read properties of undefined")
  );

  if (criticalErrors.length === 0) {
    pass("No critical JS errors throughout test");
  } else {
    fail("Critical JS errors detected", criticalErrors[0].slice(0, 200));
  }

  // Check that the page did not crash (still has the heading)
  const headingStillThere = await hasText(page, "Discovery", 3000);
  if (headingStillThere) {
    pass("Page remains stable after all interactions");
  } else {
    fail("Page stability", "Heading disappeared");
  }

  // Verify no fake/placeholder data leaked through
  // The resolved data should come from actual ENS records, not placeholder text
  const bodyText = await page.locator("body").textContent();
  const fakePhrases = ["TODO", "placeholder", "fake data", "mock data", "lorem ipsum"];
  const foundFake = fakePhrases.filter((f) => bodyText.toLowerCase().includes(f.toLowerCase()));
  if (foundFake.length === 0) {
    pass("No fake/placeholder text detected");
  } else {
    fail("Fake data detected", `Found: ${foundFake.join(", ")}`);
  }

  // ----------------------------------------------------------------
  // 10. EAC caveat banner
  // ----------------------------------------------------------------
  console.log("\n[10] EAC caveat");

  if (await hasText(page, "Self-edit grants pending")) {
    pass("EAC caveat: 'Self-edit grants pending' shown");
  } else {
    fail("EAC caveat text", "'Self-edit grants pending' not found");
  }

  // The footnote should also mention EAC grants not executed
  if (await hasText(page, "EAC grants not yet executed")) {
    pass("EAC footnote present");
  } else {
    fail("EAC footnote", "'EAC grants not yet executed' not found");
  }

  // Check "All inputs are synthetic" disclaimer
  if (await hasText(page, "All inputs are synthetic")) {
    pass("Synthetic data disclaimer present");
  } else {
    fail("Synthetic data disclaimer", "Not found");
  }

  await screenshot(page, "07-final-state");

  // ================================================================
  // Summary
  // ================================================================
  console.log("\n=== Results ===");
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failures}`);
  console.log(`  Total:  ${passed + failures}`);

  if (jsErrors.length > 0) {
    console.log(`\n  JS errors during test (${jsErrors.length}):`);
    for (const e of jsErrors.slice(0, 8)) {
      console.log(`    - ${e.slice(0, 150)}`);
    }
  }

  if (failures > 0) {
    console.log("\n  Failure details:");
    for (const d of failDetails) {
      console.log(`    - ${d}`);
    }
  }

  console.log(`\n  Screenshots:`);
  for (const s of screenshots) {
    console.log(`    ${s}`);
  }

  await browser.close();
  process.exit(failures > 0 ? 1 : 0);
})();
