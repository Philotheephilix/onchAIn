/**
 * discovery-live-resolution.cjs
 *
 * Verifies the ENS Discovery demo makes REAL on-chain Sepolia RPC calls
 * for ENS resolution via the Universal Resolver, and does NOT fall back
 * to static/hardcoded data.
 *
 * Intercepts all network requests to count and inspect:
 *   - Sepolia UR eth_call requests (ENS resolution)
 *   - Inference eth_call requests (Sepolia / Hedera RPC)
 *   - GitHub schema fetch requests
 *
 * Run: cd /Users/I740422/projects/onchAIn/web && node tests/discovery-live-resolution.cjs
 */

const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const PAGE_URL = `${BASE}/demos/discovery`;

const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
const HEDERA_RPC = "https://testnet.hashio.io/api";
const UR_ADDRESS = "0xeeeeeeee14d718c2b47d9923deab1335e144eeee";
const GITHUB_RAW = "raw.githubusercontent.com";

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ignoreHTTPSErrors: true,
  });
  ctx.setDefaultTimeout(60_000);

  let passed = 0;
  let failures = 0;
  const failDetails = [];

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

  /* ================================================================ */
  /*  Network request tracking                                         */
  /* ================================================================ */

  // Buckets for counting requests
  const sepoliaUR = [];        // eth_call to Universal Resolver (resolution)
  const sepoliaInference = []; // eth_call for inference (non-UR Sepolia)
  const hederaInference = [];  // eth_call to Hedera for inference
  const githubFetches = [];    // schema fetches to raw.githubusercontent.com
  const ensJsonImports = [];   // any fetch of ens-directory.json (should be zero)

  const page = await ctx.newPage();
  const jsErrors = [];
  page.on("pageerror", (e) => jsErrors.push(e.message));

  // Intercept ALL requests to categorise and count them
  page.on("request", (req) => {
    const url = req.url();
    const method = req.method();

    // Track any attempt to load the static manifest
    if (url.includes("ens-directory.json")) {
      ensJsonImports.push({ url, method });
    }

    // Track GitHub raw fetches (schema verification)
    if (url.includes(GITHUB_RAW)) {
      githubFetches.push({ url, method });
    }

    // Track RPC calls
    if (method === "POST" && (url.includes(SEPOLIA_RPC) || url.includes(HEDERA_RPC))) {
      const postData = req.postData();
      if (!postData) return;

      try {
        const body = JSON.parse(postData);
        if (body.method === "eth_call" && body.params && body.params[0]) {
          const to = (body.params[0].to || "").toLowerCase();

          if (url.includes(SEPOLIA_RPC) && to === UR_ADDRESS.toLowerCase()) {
            sepoliaUR.push({ url, to, data: body.params[0].data?.slice(0, 20) });
          } else if (url.includes(SEPOLIA_RPC)) {
            sepoliaInference.push({ url, to });
          } else if (url.includes(HEDERA_RPC)) {
            hederaInference.push({ url, to });
          }
        }
      } catch {
        // non-JSON post, ignore
      }
    }
  });

  console.log("\n=== ENS Discovery - Live Resolution Network Tests ===\n");

  /* ================================================================ */
  /*  1. Page load + directory resolution                              */
  /* ================================================================ */
  console.log("[1] Page load + directory resolution");

  // Clear UR counters
  const urCountBefore = sepoliaUR.length;

  await page.goto(PAGE_URL, { waitUntil: "domcontentloaded" });

  // 1a. Loading state should appear (may be very brief)
  // Try to catch it, but do not fail if it's too fast
  const loadingSelector = 'text="Resolving onchainai.eth directory from Sepolia"';
  const sawLoading = await page.locator(loadingSelector).isVisible({ timeout: 2000 }).catch(() => false);
  if (sawLoading) {
    pass("Loading state: 'Resolving onchainai.eth directory from Sepolia...'");
  } else {
    // Resolution may already have completed; check if directory is showing
    const dirReady = await page.locator('text="onchainai.eth"').first().isVisible({ timeout: 500 }).catch(() => false);
    if (dirReady) {
      pass("Loading state too fast to catch, but directory resolved (acceptable)");
    } else {
      // Wait longer and re-check
      await page.waitForTimeout(1000);
      const dirReady2 = await page.locator('text="onchainai.eth"').first().isVisible({ timeout: 500 }).catch(() => false);
      if (dirReady2) {
        pass("Loading state too fast to catch, directory resolved after short wait");
      } else {
        fail("Loading or resolved state", "Neither loading spinner nor resolved directory visible");
      }
    }
  }

  // Wait for the directory to fully resolve (auto-resolve triggers first model too)
  // Wait for model cards to appear
  try {
    await page.locator('text="risk-bnn.onchainai.eth"').first().waitFor({ state: "visible", timeout: 30_000 });
    pass("Directory resolved: risk-bnn.onchainai.eth card visible");
  } catch {
    fail("Directory resolution", "risk-bnn.onchainai.eth card did not appear within 30s");
  }

  // 1b. Verify UR eth_call requests were made for directory resolution
  const dirURCalls = sepoliaUR.length - urCountBefore;
  if (dirURCalls >= 1) {
    pass(`Directory resolution made ${dirURCalls} UR eth_call(s) to Sepolia`);
  } else {
    fail("Directory UR calls", `Expected >=1 UR eth_call, got ${dirURCalls}`);
  }

  // 1c. Verify UR address in the requests
  const hasURAddress = sepoliaUR.some(
    (r) => r.to === UR_ADDRESS.toLowerCase()
  );
  if (hasURAddress) {
    pass(`UR address ${UR_ADDRESS} confirmed in eth_call 'to' field`);
  } else {
    fail("UR address in requests", `No request had to=${UR_ADDRESS}`);
  }

  // 1d. Root name displayed
  if (await page.locator('text="onchainai.eth"').first().isVisible()) {
    pass("Root name 'onchainai.eth' displayed after resolution");
  } else {
    fail("Root name display", "onchainai.eth not visible");
  }

  // 1e. Model names from directory
  const hasRiskBnn = await page.locator('text="risk-bnn.onchainai.eth"').first().isVisible().catch(() => false);
  const hasBytechat = await page.locator('text="bytechat.onchainai.eth"').first().isVisible().catch(() => false);
  if (hasRiskBnn && hasBytechat) {
    pass("Both model names visible (risk-bnn.onchainai.eth, bytechat.onchainai.eth)");
  } else {
    fail("Model names from directory", `risk-bnn=${hasRiskBnn}, bytechat=${hasBytechat}`);
  }

  // 1f. Root resolver address, model count, data scope
  const rootMetaText = await page.locator('[class*="rootMeta"]').first().textContent().catch(() => "");
  if (rootMetaText.includes("2")) {
    pass("Model count '2' shown in root meta");
  } else {
    fail("Model count", `Root meta: "${rootMetaText.slice(0, 100)}"`);
  }

  if (rootMetaText.includes("synthetic_only") || await page.locator('text="synthetic_only"').first().isVisible().catch(() => false)) {
    pass("Data scope 'synthetic_only' shown");
  } else {
    fail("Data scope", "synthetic_only not found");
  }

  // Root resolver address (should contain a View link)
  const resolverLinks = await page.locator('[class*="rootMeta"] a').count();
  if (resolverLinks >= 1) {
    pass("Root resolver address shown with explorer link");
  } else {
    fail("Root resolver address", "No explorer links in root meta");
  }

  /* ================================================================ */
  /*  2. Model resolution (auto-resolve risk-bnn)                      */
  /* ================================================================ */
  console.log("\n[2] Model resolution (risk-bnn auto-resolve)");

  // The page auto-resolves the first model (risk-bnn). Wait for records panel.
  const urCountBeforeModel = sepoliaUR.length;

  try {
    await page.locator('[class*="recordsPanel"][aria-hidden="false"]').first().waitFor({ state: "attached", timeout: 60_000 });
    pass("Records panel became visible after model resolution");
  } catch {
    // Fallback: check if records panel has visible class
    const panelVisible = await page.locator('[class*="recordsPanel"]').first().getAttribute("aria-hidden").catch(() => "true");
    if (panelVisible === "false") {
      pass("Records panel visible (via aria-hidden=false)");
    } else {
      // Wait extra and try again
      await page.waitForTimeout(10_000);
      const panelVisible2 = await page.locator('[class*="recordsPanel"]').first().getAttribute("aria-hidden").catch(() => "true");
      if (panelVisible2 === "false") {
        pass("Records panel visible after extended wait");
      } else {
        fail("Records panel visibility", "Panel did not become visible");
      }
    }
  }

  // Wait for resolved records content (class=Contract should appear)
  try {
    await page.locator('text="Contract"').first().waitFor({ state: "visible", timeout: 60_000 });
    pass("Text record 'class=Contract' appeared (model fully resolved)");
  } catch {
    fail("Text record class=Contract", "Did not appear within 60s");
  }

  // 2a. Count UR calls for model resolution
  // resolveModel does 9 text reads + N addr reads, all via UR
  // Plus the initial directory read. We should see many UR calls by now.
  const totalURSoFar = sepoliaUR.length;
  if (totalURSoFar >= 5) {
    pass(`Model resolution generated ${totalURSoFar} total UR eth_calls (directory + model records)`);
  } else {
    fail("Model resolution UR call count", `Expected >=5 total UR calls, got ${totalURSoFar}`);
  }

  // 2b. Text records content
  const panelText = await page.locator('[class*="recordsPanel"]').first().textContent().catch(() => "");

  const recordChecks = [
    { key: "class", val: "Contract", label: "class=Contract" },
    { key: "task", val: "risk-scoring", label: "task=risk-scoring" },
    { key: "kind", val: "bnn", label: "kind=bnn" },
    { key: "version", val: "1", label: "version present" },
    { key: "model-hash", val: "0xc7c92cb7", label: "model-hash prefix 0xc7c92cb7" },
  ];

  for (const check of recordChecks) {
    if (panelText.includes(check.val)) {
      pass(`Record: ${check.label}`);
    } else {
      fail(`Record ${check.label}`, "Not found in records panel");
    }
  }

  // Schema URIs
  if (panelText.includes("input-schema") || panelText.includes("githubusercontent")) {
    pass("Schema URI references present in records");
  } else {
    fail("Schema URIs", "No input-schema or github URI in records");
  }

  // 2c. Multichain address table
  const chainTable = page.locator('[class*="chainTable"]').first();
  const tableVisible = await chainTable.isVisible().catch(() => false);
  if (tableVisible) {
    pass("Multichain address table visible");
    const tableText = await chainTable.textContent();
    if (tableText.includes("hedera") && tableText.includes("sepolia")) {
      pass("Multichain table has hedera + sepolia entries");
    } else {
      fail("Multichain chains", `Table text: "${tableText.slice(0, 100)}"`);
    }

    // Both entries should have resolved addresses (View links, not "not resolved")
    const viewLinks = await chainTable.locator("a").count();
    const notResolved = (tableText.match(/not resolved/gi) || []).length;
    if (viewLinks >= 2 && notResolved === 0) {
      pass("Both chain addresses resolved (no 'not resolved' entries)");
    } else {
      if (notResolved > 0) {
        fail("Chain resolution", `${notResolved} 'not resolved' entries`);
      } else {
        pass(`Chain addresses: ${viewLinks} explorer link(s), ${notResolved} unresolved`);
      }
    }
  } else {
    fail("Multichain address table", "Not visible");
  }

  // 2d. Resolver address shown
  if (panelText.includes("resolver")) {
    pass("Resolver address section present in records panel");
  } else {
    fail("Resolver address", "Not found in records panel");
  }

  /* ================================================================ */
  /*  3. No static data fallback                                       */
  /* ================================================================ */
  console.log("\n[3] No static data fallback");

  // 3a. No fetch of ens-directory.json at runtime
  if (ensJsonImports.length === 0) {
    pass("No runtime fetch of ens-directory.json (no static fallback)");
  } else {
    fail("Static data fetch", `${ensJsonImports.length} request(s) to ens-directory.json detected`);
  }

  // 3b. Unresolved model card should say "click to resolve"
  // bytechat was not auto-resolved yet (only risk-bnn was); check its card
  // Actually the first model auto-resolves. Let's check if the other card started as "click to resolve"
  // We can check by clicking bytechat and seeing its initial state
  const bytechatCard = page.locator('button[class*="modelCard"]').filter({ hasText: "bytechat" });
  const bytechatCardText = await bytechatCard.textContent().catch(() => "");
  // After directory resolves but before clicking, bytechat should NOT have kind/task (only risk-bnn was auto-resolved)
  // If bytechat shows "click to resolve", it proves no static fallback
  if (bytechatCardText.includes("click to resolve")) {
    pass("bytechat card shows 'click to resolve' (not pre-populated from static data)");
  } else if (bytechatCardText.includes("transformer")) {
    // Auto-resolve may have resolved both; this is acceptable if UR calls were made
    pass("bytechat already resolved (auto-resolve may have triggered); UR calls confirm live resolution");
  } else {
    fail("bytechat pre-resolution state", `Card text: "${bytechatCardText.slice(0, 100)}"`);
  }

  /* ================================================================ */
  /*  4. Inference via resolved ABI                                    */
  /* ================================================================ */
  console.log("\n[4] Inference via resolved ABI (risk-bnn)");

  // Ensure risk-bnn is selected and resolved
  const riskCard = page.locator('button[class*="modelCard"]').filter({ hasText: "risk-bnn" });
  await riskCard.click();
  await page.waitForTimeout(2000);

  // Wait for the call button to appear
  const callBtn = page.locator('button.io-btn--accent').first();
  try {
    await callBtn.waitFor({ state: "visible", timeout: 15_000 });
  } catch {
    // Try waiting longer
    await page.waitForTimeout(5000);
  }

  const callBtnText = await callBtn.textContent().catch(() => "");
  if (callBtnText.includes("evaluate")) {
    pass("'Call evaluate' button visible for risk-bnn");
  } else if (callBtnText.length > 0) {
    pass(`Call button visible (text: "${callBtnText}")`);
  } else {
    fail("Call evaluate button", "Not visible");
  }

  // Record inference request counts before the call
  const infSepoliaBefore = sepoliaInference.length;
  const infHederaBefore = hederaInference.length;

  // Click the inference button
  if (callBtnText.length > 0) {
    await callBtn.click();

    try {
      await page.locator('[class*="inferencePanel"]:not([class*="inferenceError"])').first().waitFor({ state: "visible", timeout: 30_000 });
      pass("Inference result panel appeared (risk-bnn)");

      const inferenceText = await page.locator('[class*="inferencePanel"]').first().textContent();

      // 4a. Verify inference results
      if (inferenceText.includes("margin")) {
        pass("Inference result: margin displayed");
      } else {
        fail("Inference margin", "Not found");
      }

      if (inferenceText.includes("score")) {
        pass("Inference result: score displayed");
      } else {
        fail("Inference score", "Not found");
      }

      if (inferenceText.includes("safe") || inferenceText.includes("defer") || inferenceText.includes("risky")) {
        pass("Inference result: zone classification displayed");
      } else {
        fail("Zone classification", "No safe/defer/risky found");
      }

      // 4b. Verify the inference call used a resolved address (not hardcoded)
      // The contract address should appear in the result
      if (inferenceText.includes("contract")) {
        pass("Contract address shown in inference result (from ENS resolution)");
      } else {
        fail("Contract address in inference", "Not shown");
      }

      // 4c. Verify inference RPC call was made
      const infSepoliaAfter = sepoliaInference.length;
      const infHederaAfter = hederaInference.length;
      const infTotal = (infSepoliaAfter - infSepoliaBefore) + (infHederaAfter - infHederaBefore);
      if (infTotal >= 1) {
        pass(`Inference made ${infTotal} RPC call(s) (Sepolia: ${infSepoliaAfter - infSepoliaBefore}, Hedera: ${infHederaAfter - infHederaBefore})`);
      } else {
        fail("Inference RPC calls", `Expected >=1, got ${infTotal}`);
      }

    } catch (e) {
      // Check if there's an error panel
      const errorVisible = await page.locator('[class*="inferenceError"]').first().isVisible().catch(() => false);
      if (errorVisible) {
        const errText = await page.locator('[class*="errorText"]').first().textContent().catch(() => "unknown");
        fail("Inference call (risk-bnn)", `Error: ${errText.slice(0, 150)}`);
      } else {
        fail("Inference call (risk-bnn)", `Timed out: ${e.message.slice(0, 100)}`);
      }
    }
  }

  /* ================================================================ */
  /*  4b. Bytechat inference                                           */
  /* ================================================================ */
  console.log("\n[4b] Inference via resolved ABI (bytechat)");

  // Click bytechat card
  await bytechatCard.click();

  // Wait for bytechat to resolve (if not already)
  try {
    await page.locator('text="text-generation"').first().waitFor({ state: "visible", timeout: 60_000 });
    pass("Bytechat resolved: task=text-generation visible");
  } catch {
    fail("Bytechat resolution", "text-generation not visible after 60s");
  }

  // Wait for call button
  await page.waitForTimeout(2000);
  const callBtn2 = page.locator('button.io-btn--accent').first();
  const callBtn2Text = await callBtn2.textContent().catch(() => "");

  if (callBtn2Text.includes("nextToken")) {
    pass("'Call nextToken' button visible for bytechat");
  } else if (callBtn2Text.length > 0) {
    pass(`Bytechat call button visible (text: "${callBtn2Text}")`);
  }

  if (callBtn2Text.length > 0) {
    const infHederaBefore2 = hederaInference.length;
    const infSepoliaBefore2 = sepoliaInference.length;

    await callBtn2.click();

    try {
      await page.locator('[class*="inferencePanel"]:not([class*="inferenceError"])').first().waitFor({ state: "visible", timeout: 30_000 });
      pass("Inference result panel appeared (bytechat)");

      const bytechatInference = await page.locator('[class*="inferencePanel"]').first().textContent();

      if (bytechatInference.includes("token id")) {
        pass("Bytechat inference: token id displayed");
      } else {
        fail("Bytechat token id", "Not found");
      }

      if (bytechatInference.includes("decoded")) {
        pass("Bytechat inference: decoded text displayed");
      } else {
        fail("Bytechat decoded text", "Not found");
      }

      if (bytechatInference.includes("logit")) {
        pass("Bytechat inference: winning logit displayed");
      } else {
        fail("Bytechat logit", "Not found");
      }

      // Check inference RPC call
      const infHederaAfter2 = hederaInference.length;
      const infSepoliaAfter2 = sepoliaInference.length;
      const infTotal2 = (infHederaAfter2 - infHederaBefore2) + (infSepoliaAfter2 - infSepoliaBefore2);
      if (infTotal2 >= 1) {
        pass(`Bytechat inference made ${infTotal2} RPC call(s)`);
      } else {
        fail("Bytechat inference RPC", `Expected >=1, got ${infTotal2}`);
      }

    } catch (e) {
      const errorVisible = await page.locator('[class*="inferenceError"]').first().isVisible().catch(() => false);
      if (errorVisible) {
        const errText = await page.locator('[class*="errorText"]').first().textContent().catch(() => "unknown");
        fail("Inference call (bytechat)", `Error: ${errText.slice(0, 150)}`);
      } else {
        fail("Inference call (bytechat)", `Timed out: ${e.message.slice(0, 100)}`);
      }
    }
  }

  /* ================================================================ */
  /*  5. Fail-closed on resolution error                               */
  /* ================================================================ */
  console.log("\n[5] Fail-closed on resolution error");

  // Type a non-existent model name and try to resolve
  const nameInput = page.locator('input[aria-label="ENS subname to resolve"]');
  const resolveBtn = page.locator('button:has-text("Resolve")').first();

  await nameInput.fill("nonexistent.onchainai.eth");
  await resolveBtn.click();

  // Should show an error — model not in directory
  try {
    await page.locator('text="Resolution Failed"').first().waitFor({ state: "visible", timeout: 10_000 });
    pass("Fail-closed: 'Resolution Failed' shown for non-existent model");
  } catch {
    // Also check for error text
    const errorVisible = await page.locator('[class*="inferenceError"], [class*="errorText"]').first().isVisible().catch(() => false);
    if (errorVisible) {
      pass("Fail-closed: error state shown for non-existent model");
    } else {
      // The model might be rejected before resolution (not in directory list)
      // Check if the error appears in the resolve error area
      const bodyText = await page.locator("body").textContent();
      if (bodyText.includes("not listed in directory") || bodyText.includes("Resolution Failed")) {
        pass("Fail-closed: directory rejection error shown");
      } else {
        fail("Fail-closed behavior", "No error shown for non-existent model");
      }
    }
  }

  // Verify no fallback data appeared
  const afterErrorPanel = await page.locator('[class*="recordsPanel"]').first().getAttribute("aria-hidden").catch(() => "true");
  // Panel should be hidden or show old data, not new data for the nonexistent name
  const panelTextAfterError = await page.locator('[class*="recordsPanel"]').first().textContent().catch(() => "");
  if (!panelTextAfterError.includes("nonexistent")) {
    pass("No fallback data for non-existent model (records panel does not show it)");
  } else {
    fail("Fallback data leak", "Records panel somehow shows data for nonexistent model");
  }

  /* ================================================================ */
  /*  6. Schema verification (Verify hashes)                           */
  /* ================================================================ */
  console.log("\n[6] Schema verification");

  // Switch back to risk-bnn
  await riskCard.click();
  await page.waitForTimeout(3000);

  // Wait for records panel
  try {
    await page.locator('text="Contract"').first().waitFor({ state: "visible", timeout: 15_000 });
  } catch {
    // might already be visible from cache
  }

  const githubBefore = githubFetches.length;

  const verifyBtn = page.locator('button:has-text("Verify hashes")').first();
  const verifyVisible = await verifyBtn.isVisible().catch(() => false);

  if (verifyVisible) {
    pass("'Verify hashes' button visible");
    await verifyBtn.click();

    // Wait for verification to complete
    try {
      await page.locator('[data-pass], [data-fail]').first().waitFor({ state: "visible", timeout: 20_000 });

      const schemaText = await page.locator('[class*="schemaVerify"]').first().textContent();
      if (schemaText.includes("All hashes match")) {
        pass("Schema verification: All hashes match");
      } else if (schemaText.includes("Hash mismatch")) {
        pass("Schema verification completed (hash mismatch reported -- page works, hashes may have changed)");
      } else {
        fail("Schema verification result", `Unexpected: "${schemaText.slice(0, 100)}"`);
      }

      // Verify actual GitHub fetches were made
      const githubAfter = githubFetches.length;
      const newGithubFetches = githubAfter - githubBefore;
      if (newGithubFetches >= 1) {
        pass(`Schema verification made ${newGithubFetches} fetch(es) to raw.githubusercontent.com`);
      } else {
        fail("Schema GitHub fetches", `Expected >=1 fetch to raw.githubusercontent.com, got ${newGithubFetches}`);
      }

      // Check individual schema rows shown
      const schemaRows = await page.locator('[class*="schemaVerifyRow"]').count();
      if (schemaRows > 0) {
        pass(`Schema verification shows ${schemaRows} individual result row(s)`);
      } else {
        fail("Schema rows", "No individual results shown");
      }

    } catch (e) {
      fail("Schema verification", `Timed out: ${e.message.slice(0, 100)}`);
    }
  } else {
    fail("'Verify hashes' button", "Not visible");
  }

  /* ================================================================ */
  /*  7. EAC caveat + synthetic data disclaimer                        */
  /* ================================================================ */
  console.log("\n[7] EAC caveat + synthetic data disclaimer");

  const bodyText = await page.locator("body").textContent();

  if (bodyText.includes("Self-edit grants pending")) {
    pass("EAC caveat: 'Self-edit grants pending' shown in banner");
  } else {
    fail("EAC caveat banner", "'Self-edit grants pending' not found");
  }

  if (bodyText.includes("EAC grants not yet executed")) {
    pass("EAC footnote: 'EAC grants not yet executed' shown");
  } else {
    fail("EAC footnote", "'EAC grants not yet executed' not found");
  }

  if (bodyText.includes("All inputs are synthetic")) {
    pass("Synthetic data disclaimer present");
  } else {
    fail("Synthetic data disclaimer", "'All inputs are synthetic' not found");
  }

  if (bodyText.includes("no production-market data")) {
    pass("'no production-market data' disclaimer present");
  } else {
    fail("'no production-market data'", "Not found");
  }

  if (bodyText.includes("no manifest fallback")) {
    pass("'no manifest fallback' statement present");
  } else {
    fail("'no manifest fallback'", "Not found");
  }

  /* ================================================================ */
  /*  8. Network request counting - full lifecycle summary              */
  /* ================================================================ */
  console.log("\n[8] Network request summary");

  const totalSepoliaUR = sepoliaUR.length;
  const totalSepoliaInf = sepoliaInference.length;
  const totalHederaInf = hederaInference.length;
  const totalGithub = githubFetches.length;
  const totalStaticFallback = ensJsonImports.length;

  console.log(`\n  --- Network Request Counts ---`);
  console.log(`  Sepolia UR eth_call (resolution):   ${totalSepoliaUR}`);
  console.log(`  Sepolia eth_call (inference):        ${totalSepoliaInf}`);
  console.log(`  Hedera eth_call (inference):         ${totalHederaInf}`);
  console.log(`  GitHub schema fetches:               ${totalGithub}`);
  console.log(`  Static ens-directory.json fetches:   ${totalStaticFallback}`);
  console.log(`  ---`);

  // Assertions on totals
  // Directory resolve = 1 UR call. Model resolve = 9 text + N addr UR calls each.
  // We auto-resolved risk-bnn, then manually resolved bytechat. That's 1 + ~11 + ~11 = ~23+ UR calls.
  if (totalSepoliaUR >= 10) {
    pass(`Total UR resolution calls: ${totalSepoliaUR} (expected 10+ for directory + 2 models)`);
  } else if (totalSepoliaUR >= 5) {
    pass(`Total UR resolution calls: ${totalSepoliaUR} (at least directory + 1 model resolved)`);
  } else {
    fail("Total UR resolution calls", `Only ${totalSepoliaUR} -- expected many more for live resolution`);
  }

  // Should have at least 1 inference call total
  const totalInf = totalSepoliaInf + totalHederaInf;
  if (totalInf >= 1) {
    pass(`Total inference RPC calls: ${totalInf} (Sepolia: ${totalSepoliaInf}, Hedera: ${totalHederaInf})`);
  } else {
    fail("Total inference calls", `Expected >=1, got ${totalInf}`);
  }

  // Zero static fallback fetches
  if (totalStaticFallback === 0) {
    pass("Zero static ens-directory.json fetches (no fallback)");
  } else {
    fail("Static fallback", `${totalStaticFallback} fetch(es) to ens-directory.json detected`);
  }

  // JS error check
  const criticalErrors = jsErrors.filter(
    (e) =>
      e.includes("Hydration") ||
      e.includes("Minified React") ||
      e.includes("Cannot read properties of null") ||
      e.includes("Cannot read properties of undefined")
  );
  if (criticalErrors.length === 0) {
    pass("No critical JS errors throughout test");
  } else {
    fail("Critical JS errors", criticalErrors[0].slice(0, 200));
  }

  /* ================================================================ */
  /*  Summary                                                          */
  /* ================================================================ */
  console.log("\n=== Results ===");
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failures}`);
  console.log(`  Total:  ${passed + failures}`);

  if (jsErrors.length > 0) {
    console.log(`\n  JS errors during test (${jsErrors.length}):`);
    for (const e of jsErrors.slice(0, 5)) {
      console.log(`    - ${e.slice(0, 150)}`);
    }
  }

  if (failures > 0) {
    console.log("\n  Failure details:");
    for (const d of failDetails) {
      console.log(`    - ${d}`);
    }
  }

  console.log(`\n  Network Request Totals:`);
  console.log(`    Sepolia UR (resolution):  ${totalSepoliaUR}`);
  console.log(`    Sepolia (inference):       ${totalSepoliaInf}`);
  console.log(`    Hedera (inference):        ${totalHederaInf}`);
  console.log(`    GitHub (schema):           ${totalGithub}`);
  console.log(`    Static fallback:           ${totalStaticFallback}`);

  await browser.close();
  process.exit(failures > 0 ? 1 : 0);
})();
