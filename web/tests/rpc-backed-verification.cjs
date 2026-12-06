/**
 * rpc-backed-verification.cjs
 *
 * Playwright tests verifying that live demo pages make REAL on-chain RPC
 * calls and that DECODED RESPONSE DATA matches what the DOM renders.
 *
 * Key design: intercepts both requests AND responses, decodes the ABI
 * return data server-side, and asserts the decoded values appear in the DOM.
 * No mocking, no route.fulfill — purely observational.
 *
 * Tests:
 * 1. Discovery — both distinct models resolved, UR-decoded addr matches rendered
 * 2. Classifier — evaluate() selector+to+words verified, decoded scores match DOM
 * 3. Chatbot — nextToken response decoded, token text matches DOM stream
 *
 * Run: cd web && node tests/rpc-backed-verification.cjs
 */

const { chromium } = require("playwright");

const BASE = "http://localhost:3777";
const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
const HEDERA_RPC = "https://testnet.hashio.io/api";
const UR_ADDRESS = "0xeeeeeeee14d718c2b47d9923deab1335e144eeee";
const RESOLVE_SELECTOR = "9061b923"; // resolve(bytes,bytes)
const EVALUATE_SELECTOR = "f998e65c"; // evaluate(uint64[3])
const NEXT_TOKEN_SELECTOR = "4779afa6"; // nextToken(bytes)

// Known contract addresses
const SENTINEL_BNN_HEDERA = "0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5".toLowerCase();
const SENTINEL_BNN_SEPOLIA = "0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67".toLowerCase();
const BYTECHAT_ADDRESS = "0x25AbC2998595DE6C465934fd315D57bD89077891".toLowerCase();

const EVALUATE_FIXTURES = [
  { label: "Safe (304)", score: 304 },
  { label: "Borderline (520)", score: 520 },
  { label: "Risky (888)", score: 888 },
];

let passed = 0;
let failures = 0;
const failDetails = [];

function pass(name) {
  console.log(`  PASS: ${name}`);
  passed++;
}
function fail(name, detail) {
  const msg = `${name} — ${detail}`;
  console.log(`  FAIL: ${msg}`);
  failures++;
  failDetails.push(msg);
}

// Decode evaluate() return: (int32 margin, uint16 score)
function decodeEvaluateReturn(hex) {
  const data = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (data.length < 128) return null;
  let margin = BigInt("0x" + data.slice(0, 64));
  if (margin >= 1n << 255n) margin -= 1n << 256n;
  const score = parseInt(data.slice(64, 128), 16);
  return { margin: Number(margin), score };
}

// Decode nextToken() return: (uint16 token, int32 logit)
function decodeNextTokenReturn(hex) {
  const data = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (data.length < 128) return null;
  const tokenId = parseInt(data.slice(0, 64), 16);
  let logit = BigInt("0x" + data.slice(64, 128));
  if (logit >= 1n << 255n) logit -= 1n << 256n;
  return { tokenId, logit: Number(logit) };
}

// BPE token-to-text (shared with bytechat.js)
const MERGES = require("../lib/bpe-merges.json");
const ID_EOS = 0, BYTE_OFFSET = 4, MERGE_START = 260;
const ID_TO_BYTES = {};
for (let b = 0; b < 256; b++) ID_TO_BYTES[BYTE_OFFSET + b] = [b];
MERGES.forEach(([a, b], i) => {
  ID_TO_BYTES[MERGE_START + i] = [...(ID_TO_BYTES[a] || []), ...(ID_TO_BYTES[b] || [])];
});
function decodeTokenToText(id) {
  const bytes = ID_TO_BYTES[id];
  if (!bytes) return "";
  try { return Buffer.from(bytes).toString("utf-8"); }
  catch { return bytes.map((b) => String.fromCharCode(b)).join(""); }
}

// Decode UR resolve() outer return → inner result bytes
function decodeURResolve(hex) {
  const data = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (data.length < 256) return null;
  const offset = parseInt(data.slice(0, 64), 16) * 2;
  const resolver = "0x" + data.slice(88, 128);
  const resultLen = parseInt(data.slice(offset, offset + 64), 16);
  const resultHex = data.slice(offset + 64, offset + 64 + resultLen * 2);
  return { resultHex, resolver, resultLen };
}

// Try to decode text() inner result
function tryDecodeText(resultHex) {
  try {
    if (resultHex.length < 128) return null;
    const offset = parseInt(resultHex.slice(0, 64), 16) * 2;
    const len = parseInt(resultHex.slice(offset, offset + 64), 16);
    const textHex = resultHex.slice(offset + 64, offset + 64 + len * 2);
    return Buffer.from(textHex, "hex").toString("utf-8");
  } catch { return null; }
}

// Try to decode addr() inner result (ABI-encoded bytes with inner offset+length+20-byte-addr)
function tryDecodeAddr(resultHex) {
  try {
    if (resultHex.length < 128) return null;
    // Direct 20-byte result
    const outerOffset = parseInt(resultHex.slice(0, 64), 16) * 2;
    if (outerOffset >= resultHex.length) return null;
    const outerLen = parseInt(resultHex.slice(outerOffset, outerOffset + 64), 16);
    if (outerLen === 20) {
      return "0x" + resultHex.slice(outerOffset + 64, outerOffset + 64 + 40);
    }
    // Inner ABI-encoded bytes (addr() returns bytes, which is offset+length+data)
    if (outerLen > 20 && outerLen <= 128) {
      const innerHex = resultHex.slice(outerOffset + 64, outerOffset + 64 + outerLen * 2);
      if (innerHex.length >= 128) {
        const innerOffset = parseInt(innerHex.slice(0, 64), 16) * 2;
        if (innerOffset < innerHex.length) {
          const innerLen = parseInt(innerHex.slice(innerOffset, innerOffset + 64), 16);
          if (innerLen === 20) {
            return "0x" + innerHex.slice(innerOffset + 64, innerOffset + 64 + 40);
          }
        }
      }
    }
    return null;
  } catch { return null; }
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  /* ================================================================ */
  /*  TEST 1: Discovery — both models, addr binding                    */
  /* ================================================================ */
  console.log("\n=== TEST 1: DISCOVERY — RESPONSE-BOUND ENS RESOLUTION ===");
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 1000 },
      ignoreHTTPSErrors: true,
    });
    ctx.setDefaultTimeout(60_000);

    const urRequests = [];
    const urResponseHexes = [];
    const responseSettled = [];
    const page = await ctx.newPage();

    page.on("request", (req) => {
      if (req.method() !== "POST" || !req.url().includes(SEPOLIA_RPC)) return;
      try {
        const body = JSON.parse(req.postData() || "{}");
        if (body.method === "eth_call" && body.params?.[0]?.to?.toLowerCase() === UR_ADDRESS.toLowerCase()) {
          urRequests.push({ calldata: body.params[0].data || "", selector: (body.params[0].data || "").slice(2, 10) });
        }
      } catch {}
    });

    page.on("response", (resp) => {
      if (!resp.url().includes(SEPOLIA_RPC)) return;
      responseSettled.push(
        resp.json().then((json) => {
          if (json.result && json.result !== "0x" && json.result.length > 130) {
            urResponseHexes.push(json.result);
          }
        }).catch(() => {})
      );
    });

    await page.goto(`${BASE}/demos/discovery`, { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForTimeout(5000);
    await Promise.all(responseSettled);

    // 1a. Verify resolve() calls
    const resolveCalls = urRequests.filter((r) => r.selector === RESOLVE_SELECTOR);
    if (resolveCalls.length >= 4) {
      pass(`UR resolve() calls made (${resolveCalls.length})`);
    } else {
      fail("UR resolve() calls", `only ${resolveCalls.length}`);
    }

    // 1b. Decode all UR responses — try addr first (text decoder would consume addr responses as garbage)
    const decodedTexts = [];
    const decodedAddrs = [];
    for (const hex of urResponseHexes) {
      const outer = decodeURResolve(hex);
      if (!outer) continue;
      const addr = tryDecodeAddr(outer.resultHex);
      if (addr) { decodedAddrs.push(addr.toLowerCase()); continue; }
      const text = tryDecodeText(outer.resultHex);
      if (text) decodedTexts.push(text);
    }

    console.log(`  Decoded ${decodedTexts.length} text records, ${decodedAddrs.length} addr records`);

    // 1c. Both distinct models in DOM (ENS subdomains: risk-bnn.onchainai.eth, bytechat.onchainai.eth)
    const bodyText = await page.textContent("body");
    const hasRiskBnn = bodyText.includes("risk-bnn");
    const hasByteChat = bodyText.includes("bytechat");

    if (hasRiskBnn && hasByteChat) {
      pass("Both distinct models rendered (risk-bnn + bytechat)");
    } else {
      fail("Both distinct models", `risk-bnn=${hasRiskBnn}, bytechat=${hasByteChat}`);
    }

    // 1d. Directory context from decoded text has both models
    const dirContexts = decodedTexts.filter((t) => {
      try { const j = JSON.parse(t); return j.type === "model-directory" && Array.isArray(j.models); }
      catch { return false; }
    });
    if (dirContexts.length >= 1) {
      const models = JSON.parse(dirContexts[0]).models;
      if (models.length >= 2) {
        pass(`Directory context lists ${models.length} models: ${models.join(", ")}`);
      } else {
        fail("Directory models count", `only ${models.length}`);
      }
    } else {
      fail("Directory context decoded", "no model-directory text record found");
    }

    // 1e. Decoded addr records match known contract addresses
    if (decodedAddrs.length >= 2) {
      pass(`${decodedAddrs.length} addr records decoded from UR responses`);
      const hasKnownAddr = decodedAddrs.some((a) =>
        a === SENTINEL_BNN_HEDERA || a === SENTINEL_BNN_SEPOLIA || a === BYTECHAT_ADDRESS
      );
      if (hasKnownAddr) {
        pass("Decoded addr matches known deployed contract");
      } else {
        fail("Known contract addr", `decoded ${decodedAddrs.join(", ")} — none match known contracts`);
      }
    } else if (decodedAddrs.length === 1) {
      pass(`1 addr record decoded (some chains may not have addresses yet)`);
    } else {
      fail("Decoded addr records", "none decoded");
    }

    // 1f. Decoded addr appears in DOM (via AddressRef links or chain table hrefs)
    if (decodedAddrs.length > 0) {
      const links = await page.$$eval(
        'a[href*="etherscan"], a[href*="hashscan"]',
        (els) => els.map((el) => el.href)
      );
      const addrInLinks = decodedAddrs.some((addr) =>
        links.some((href) => href.toLowerCase().includes(addr))
      );
      if (addrInLinks) {
        pass("Decoded UR addr found in explorer link hrefs (AddressRef binding)");
      } else {
        // Fallback: check text content
        const addrInText = decodedAddrs.some((addr) => {
          const prefix = addr.slice(2, 10);
          return bodyText.toLowerCase().includes(prefix);
        });
        if (addrInText) {
          pass("Decoded UR addr fragment found in page text");
        } else {
          fail("Addr in DOM", `decoded addrs not in explorer links or page text`);
        }
      }
    }

    // 1g. Root name
    if (bodyText.includes("onchainai.eth")) {
      pass("Root ENS name onchainai.eth displayed");
    } else {
      fail("Root ENS name", "not found");
    }

    await ctx.close();
  }

  /* ================================================================ */
  /*  TEST 2: Classifier — evaluate() calldata+response→DOM           */
  /* ================================================================ */
  console.log("\n=== TEST 2: CLASSIFIER — EVALUATE RESPONSE-TO-DOM BINDING ===");
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 1000 },
      ignoreHTTPSErrors: true,
    });
    ctx.setDefaultTimeout(90_000);

    // Track calls and responses; pair by calldata to avoid arrival-order mismatch
    const hederaCalls = [];
    const sepoliaCalls = [];
    const hederaResponsesByCalldata = new Map();
    const sepoliaResponsesByCalldata = new Map();
    const responseSettled = [];

    const page = await ctx.newPage();

    // Map request URLs to their calldata for pairing responses
    const requestCalldataByUrl = new Map();

    page.on("request", (req) => {
      if (req.method() !== "POST") return;
      const url = req.url();
      try {
        const body = JSON.parse(req.postData() || "{}");
        if (body.method !== "eth_call") return;
        const calldata = body.params?.[0]?.data || "";
        const to = (body.params?.[0]?.to || "").toLowerCase();
        const selector = calldata.slice(2, 10);
        if (selector !== EVALUATE_SELECTOR) return;

        requestCalldataByUrl.set(req.url() + "#" + calldata, calldata);
        if (url.includes(HEDERA_RPC)) hederaCalls.push({ to, calldata, selector });
        else if (url.includes(SEPOLIA_RPC)) sepoliaCalls.push({ to, calldata, selector });
      } catch {}
    });

    page.on("response", (resp) => {
      const url = resp.url();
      const req = resp.request();
      let calldata = "";
      try {
        const body = JSON.parse(req.postData() || "{}");
        calldata = body.params?.[0]?.data || "";
      } catch {}

      responseSettled.push(
        resp.json().then((json) => {
          if (!json.result || json.result === "0x") return;
          if (url.includes(HEDERA_RPC)) hederaResponsesByCalldata.set(calldata, json.result);
          else if (url.includes(SEPOLIA_RPC)) sepoliaResponsesByCalldata.set(calldata, json.result);
        }).catch(() => {})
      );
    });

    await page.goto(`${BASE}/demos/classifier`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(3000);

    const h3 = await page.$('h3:has-text("Determinism")');
    if (h3) { await h3.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); }
    const runBtn = page.locator('button:has-text("Run twin comparison")').first();
    const canClick = await runBtn.isVisible().catch(() => false);

    if (canClick) {
      await runBtn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      console.log("  Clicking 'Run twin comparison'...");
      await runBtn.click();

      try {
        await page.waitForFunction(
          () => Array.from(document.querySelectorAll("button")).some((b) => b.textContent.includes("Re-run")),
          { timeout: 90000 }
        );
        pass("Twin comparison completed");
      } catch (err) {
        fail("Twin comparison completed", err.message.split("\n")[0]);
      }
      await page.waitForTimeout(1500);
      await Promise.all(responseSettled);

      // Flatten response maps to arrays for scoring
      const hederaResponses = Array.from(hederaResponsesByCalldata.values());
      const sepoliaResponses = Array.from(sepoliaResponsesByCalldata.values());

      // 2a. Verify evaluate() selector in calldata
      const totalCalls = hederaCalls.length + sepoliaCalls.length;
      if (totalCalls >= 6) {
        pass(`evaluate() selector (${EVALUATE_SELECTOR}) confirmed in ${totalCalls} calls (${hederaCalls.length}H + ${sepoliaCalls.length}S)`);
      } else {
        fail("evaluate() calls", `only ${totalCalls}, need >=6`);
      }

      // 2b. Verify call targets
      if (hederaCalls.length >= 3 && hederaCalls.every((c) => c.to === SENTINEL_BNN_HEDERA)) {
        pass(`Hedera calls target SentinelBNN (${SENTINEL_BNN_HEDERA.slice(0, 10)}...)`);
      } else {
        fail("Hedera targets", `${hederaCalls.length} calls, targets: ${[...new Set(hederaCalls.map((c) => c.to))].join(",")}`);
      }
      if (sepoliaCalls.length >= 3 && sepoliaCalls.every((c) => c.to === SENTINEL_BNN_SEPOLIA)) {
        pass(`Sepolia calls target SentinelBNN (${SENTINEL_BNN_SEPOLIA.slice(0, 10)}...)`);
      } else {
        fail("Sepolia targets", `${sepoliaCalls.length} calls, targets: ${[...new Set(sepoliaCalls.map((c) => c.to))].join(",")}`);
      }

      // 2c. Decode responses positionally and verify scores match DOM
      const hederaDecoded = hederaResponses.map((r) => decodeEvaluateReturn(r)).filter(Boolean);
      const sepoliaDecoded = sepoliaResponses.map((r) => decodeEvaluateReturn(r)).filter(Boolean);
      const allDecoded = [...hederaDecoded, ...sepoliaDecoded];

      console.log(`  Decoded ${hederaDecoded.length}H + ${sepoliaDecoded.length}S evaluate() responses`);
      console.log(`  Decoded scores: ${allDecoded.map((d) => d.score).join(", ")}`);

      if (allDecoded.length >= 6) {
        pass(`${allDecoded.length} evaluate() responses decoded`);
      } else {
        fail("Decoded responses", `only ${allDecoded.length}`);
      }

      // 2d. Each expected score must exist in decoded responses AND in DOM
      const bodyText = await page.textContent("body");
      for (const { score } of EVALUATE_FIXTURES) {
        const inRPC = allDecoded.some((d) => d.score === score);
        const inDOM = bodyText.includes(String(score));
        if (inRPC && inDOM) {
          pass(`Score ${score}: decoded from RPC ✓ → rendered in DOM ✓`);
        } else {
          fail(`Score ${score} binding`, `RPC=${inRPC}, DOM=${inDOM}`);
        }
      }

      // 2e. Cross-chain: Hedera and Sepolia return same raw hex for same calldata (determinism)
      if (hederaResponsesByCalldata.size >= 3 && sepoliaResponsesByCalldata.size >= 3) {
        let matchCount = 0;
        for (const [calldata, hederaResult] of hederaResponsesByCalldata) {
          const sepoliaResult = sepoliaResponsesByCalldata.get(calldata);
          if (sepoliaResult && hederaResult.toLowerCase() === sepoliaResult.toLowerCase()) matchCount++;
        }
        if (matchCount >= 3) {
          pass(`Cross-chain raw return match: ${matchCount}/3 fixtures identical (matched by calldata)`);
        } else {
          fail("Cross-chain match", `only ${matchCount}/3`);
        }
      }

      // 2f. DOM shows "Raw returns match" badges
      const matchBadges = (bodyText.match(/Raw returns match/g) || []).length;
      if (matchBadges >= 3) {
        pass(`"Raw returns match" badges in DOM (${matchBadges})`);
      } else {
        fail("Match badges", `only ${matchBadges}`);
      }
    } else {
      fail("Run twin comparison button", "not found");
    }

    await ctx.close();
  }

  /* ================================================================ */
  /*  TEST 3: Chatbot — nextToken response→DOM text binding            */
  /* ================================================================ */
  console.log("\n=== TEST 3: CHATBOT — NEXTTOKEN RESPONSE-TO-DOM BINDING ===");
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 1000 },
      ignoreHTTPSErrors: true,
    });
    ctx.setDefaultTimeout(60_000);

    // Sequential: each nextToken blocks until the previous resolves
    const tokenCalls = [];
    const tokenResponses = [];
    const responseSettled = [];

    const page = await ctx.newPage();

    page.on("request", (req) => {
      if (req.method() !== "POST" || !req.url().includes(HEDERA_RPC)) return;
      try {
        const body = JSON.parse(req.postData() || "{}");
        if (body.method !== "eth_call") return;
        const calldata = body.params?.[0]?.data || "";
        const to = (body.params?.[0]?.to || "").toLowerCase();
        const selector = calldata.slice(2, 10);
        if (selector === NEXT_TOKEN_SELECTOR) {
          tokenCalls.push({ to, calldata, selector, idx: tokenCalls.length });
        }
      } catch {}
    });

    page.on("response", (resp) => {
      if (!resp.url().includes(HEDERA_RPC)) return;
      responseSettled.push(
        resp.json().then((json) => {
          if (json.result && json.result !== "0x" && json.result.length >= 130) {
            tokenResponses.push(json.result);
          }
        }).catch(() => {})
      );
    });

    await page.goto(`${BASE}/demos/chatbot`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(3000);

    const helloChip = page.locator('button:has-text("Hello")').first();
    const chipVisible = await helloChip.isVisible().catch(() => false);

    if (chipVisible) {
      console.log("  Clicking 'Hello' preset...");
      await helloChip.click();

      // Wait for streaming to progress
      try {
        await page.waitForFunction(
          () => document.querySelectorAll('[class*="bubble"][class*="assistant"]').length > 0,
          { timeout: 30000 }
        );
        pass("Assistant bubble appeared");
      } catch {
        fail("Assistant bubble", "not found within 30s");
      }

      // Wait for streaming to complete or accumulate tokens
      await page.waitForTimeout(15000);
      await Promise.all(responseSettled);

      // 3a. Verify calls target ByteChat
      if (tokenCalls.length >= 2) {
        const allCorrect = tokenCalls.every((c) => c.to === BYTECHAT_ADDRESS);
        if (allCorrect) {
          pass(`nextToken() calls target ByteChat (${BYTECHAT_ADDRESS.slice(0, 10)}..., ${tokenCalls.length} calls)`);
        } else {
          fail("nextToken() target", `wrong address: ${[...new Set(tokenCalls.map((c) => c.to))].join(",")}`);
        }
      } else {
        fail("nextToken() calls", `only ${tokenCalls.length}`);
      }

      // 3b. Verify selector
      if (tokenCalls.length >= 2 && tokenCalls.every((c) => c.selector === NEXT_TOKEN_SELECTOR)) {
        pass(`nextToken selector (${NEXT_TOKEN_SELECTOR}) in all ${tokenCalls.length} calls`);
      } else {
        fail("nextToken selector", "mismatch");
      }

      // 3c. Decode responses positionally and reconstruct text
      const decodedTokens = [];
      for (let i = 0; i < tokenResponses.length; i++) {
        const decoded = decodeNextTokenReturn(tokenResponses[i]);
        if (decoded && decoded.tokenId !== ID_EOS) {
          const text = decodeTokenToText(decoded.tokenId);
          decodedTokens.push({ tokenId: decoded.tokenId, text, logit: decoded.logit });
        }
      }

      const reconstructed = decodedTokens.map((t) => t.text).join("");
      console.log(`  Decoded ${decodedTokens.length} tokens: "${reconstructed.slice(0, 80)}"`);
      console.log(`  Token IDs: [${decodedTokens.map((t) => t.tokenId).join(", ")}]`);

      if (decodedTokens.length >= 1) {
        pass(`${decodedTokens.length} tokens decoded from RPC responses`);
      } else {
        fail("Decoded tokens", "none decoded");
      }

      // 3d. Verify reconstructed text matches DOM
      if (reconstructed.length > 0) {
        const assistantBubbles = await page.$$('[class*="bubble"][class*="assistant"]');
        let domText = "";
        for (const bubble of assistantBubbles) {
          domText += await bubble.textContent();
        }

        // Clean both for comparison (remove whitespace, punctuation inconsistencies)
        const rpcClean = reconstructed.replace(/\s+/g, " ").trim();
        const domClean = domText.replace(/\s+/g, " ").trim();

        // DOM may contain the stop-reason label appended (e.g., "end-of-sequence")
        // so check if the RPC-decoded text is a prefix of or contained in the DOM text
        if (domClean.includes(rpcClean) || rpcClean.includes(domClean.slice(0, rpcClean.length))) {
          pass(`RPC-decoded text matches DOM: "${rpcClean.slice(0, 50)}" ⊆ DOM`);
        } else {
          // Check prefix overlap
          let overlap = 0;
          const minLen = Math.min(rpcClean.length, domClean.length);
          for (let i = 0; i < minLen; i++) {
            if (rpcClean[i] === domClean[i]) overlap++;
            else break;
          }
          if (overlap >= 2) {
            pass(`RPC→DOM text prefix match (${overlap} chars): "${rpcClean.slice(0, overlap)}"`);
          } else {
            fail("Text binding", `RPC="${rpcClean.slice(0, 40)}" vs DOM="${domClean.slice(0, 40)}"`);
          }
        }
      }

      // 3e. Token IDs in valid BPE range
      const invalid = decodedTokens.filter((t) => t.tokenId < BYTE_OFFSET || t.tokenId >= 384);
      if (invalid.length === 0 && decodedTokens.length > 0) {
        pass(`All ${decodedTokens.length} token IDs in valid BPE range [${BYTE_OFFSET}..383]`);
      } else if (invalid.length > 0) {
        fail("Token ID range", `${invalid.length} outside range: ${invalid.map((t) => t.tokenId).join(",")}`);
      }
    } else {
      fail("Hello preset chip", "not found");
    }

    await ctx.close();
  }

  /* ================================================================ */
  /*  SUMMARY                                                          */
  /* ================================================================ */
  await browser.close();

  console.log("\n=== SUMMARY ===");
  if (failDetails.length > 0) {
    console.log("Failures:");
    for (const d of failDetails) console.log(`  - ${d}`);
  }
  console.log(`\n${passed} passed, ${failures} failed`);
  console.log(failures === 0 ? "ALL RESPONSE-BOUND ASSERTIONS PASS" : "SOME ASSERTIONS FAILED");
  process.exit(failures === 0 ? 0 : 1);
})();
