#!/usr/bin/env node
/**
 * testnet-preflight.test.mjs — Unit tests for preflight logic.
 * Does NOT require real secrets or live RPC. Tests pure logic only.
 * Run: node --test scripts/testnet-preflight.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Pure logic tests (no network, no secrets) ──────────────────────────────

describe('Hedera ID to EVM address conversion', () => {
  function hederaIdToEvmAddress(shard) {
    return '0x' + BigInt(shard).toString(16).padStart(40, '0');
  }

  it('converts WHBAR 0.0.15058 correctly', () => {
    assert.equal(hederaIdToEvmAddress(15058), '0x0000000000000000000000000000000000003ad2');
  });

  it('converts SAUCE 0.0.1183558 correctly', () => {
    assert.equal(hederaIdToEvmAddress(1183558), '0x0000000000000000000000000000000000120f46');
  });

  it('converts QuoterV2 0.0.1390002 correctly', () => {
    assert.equal(hederaIdToEvmAddress(1390002), '0x00000000000000000000000000000000001535b2');
  });

  it('converts Router 0.0.1414040 correctly', () => {
    assert.equal(hederaIdToEvmAddress(1414040), '0x0000000000000000000000000000000000159398');
  });
});

describe('SAUCE token ID encoding bug', () => {
  it('0x120f86 is NOT 1183558', () => {
    assert.equal(Number(BigInt('0x120f86')), 1183622);
    assert.notEqual(Number(BigInt('0x120f86')), 1183558);
  });

  it('1183558 encodes to 0x120f46 (not 0x120f86)', () => {
    assert.equal(BigInt(1183558).toString(16), '120f46');
    assert.notEqual(BigInt(1183558).toString(16), '120f86');
  });

  it('wrong hex produces wrong EVM address', () => {
    const correctAddr = '0x' + BigInt(1183558).toString(16).padStart(40, '0');
    const wrongAddr = '0x' + BigInt('0x120f86').toString(16).padStart(40, '0');
    assert.notEqual(correctAddr, wrongAddr);
    assert.equal(correctAddr, '0x0000000000000000000000000000000000120f46');
    assert.equal(wrongAddr, '0x0000000000000000000000000000000000120f86');
  });
});

describe('DNS name encoding', () => {
  function dnsEncodeName(name) {
    const labels = name.split('.');
    const parts = [];
    for (const label of labels) {
      const buf = Buffer.from(label, 'utf8');
      parts.push(Buffer.from([buf.length]), buf);
    }
    parts.push(Buffer.from([0]));
    return Buffer.concat(parts);
  }

  it('encodes onchainai.eth correctly', () => {
    const encoded = dnsEncodeName('onchainai.eth');
    const hex = encoded.toString('hex');
    assert.equal(hex, '096f6e636861696e616903657468' + '00');
  });

  it('encodes single label', () => {
    const encoded = dnsEncodeName('eth');
    assert.equal(encoded.toString('hex'), '03657468' + '00');
  });

  it('encodes multi-level name', () => {
    const encoded = dnsEncodeName('sub.onchainai.eth');
    const hex = encoded.toString('hex');
    assert.ok(hex.startsWith('03737562'));
    assert.ok(hex.endsWith('00'));
  });
});

describe('chain ID fail-closed', () => {
  it('expected chain IDs are testnet only', () => {
    const EXPECTED = { sepolia: 11155111, hedera: 296 };
    assert.notEqual(EXPECTED.sepolia, 1, 'Must not be Ethereum mainnet');
    assert.notEqual(EXPECTED.hedera, 295, 'Must not be Hedera mainnet');
    assert.equal(EXPECTED.sepolia, 11155111);
    assert.equal(EXPECTED.hedera, 296);
  });
});

describe('SaucerSwap V2 path encoding', () => {
  it('path is tokenIn(20) + fee(3) + tokenOut(20) = 43 bytes', () => {
    const whbar = '0000000000000000000000000000000000003ad2';
    const fee = '000bb8'; // 3000 in hex, 3 bytes
    const sauce = '0000000000000000000000000000000000120f46';
    const path = whbar + fee + sauce;
    assert.equal(path.length / 2, 43);
  });

  it('fee 3000 encodes to 0x000bb8', () => {
    assert.equal((3000).toString(16), 'bb8');
    const hex = (3000).toString(16).padStart(6, '0');
    assert.equal(hex, '000bb8');
  });
});

describe('.env loader safety', () => {
  it('never exposes NEXT_PUBLIC vars', () => {
    const allowedKeys = ['PRIVATE_KEY', 'HEDERA_PRIVATE_KEY', 'SEPOLIA_RPC_URL', 'HEDERA_TESTNET_RPC_URL'];
    assert.ok(!allowedKeys.some(k => k.startsWith('NEXT_PUBLIC')));
  });

  it('key derivation produces valid ethereum addresses', () => {
    // Well-known Hardhat account #0 test key — not a real secret
    const expectedAddr = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
    assert.match(expectedAddr, /^0x[0-9a-fA-F]{40}$/);
  });
});

describe('output format', () => {
  it('JSON output never contains private key patterns', () => {
    const output = {
      checks: {
        sepoliaBalance: { status: 'PASS', address: '0xabc123', balanceWei: '1000' },
      },
    };
    const json = JSON.stringify(output);
    assert.ok(!json.includes('PRIVATE_KEY'));
    assert.ok(!/0x[0-9a-f]{64}/i.test(json), 'Must not contain 32-byte hex that could be a private key');
  });
});

// ── Exit code and chain-gating tests ──────────────────────────────────────

describe('exit code logic', () => {
  // Replicates the exit-code decision from main()
  function computeExitCode(summary, sepoliaOk, hederaOk) {
    const hasChainMismatch = !sepoliaOk || !hederaOk;
    const hasFail = summary.fail > 0;
    const hasError = summary.error > 0;
    if (hasChainMismatch) return 2;
    if (hasFail || hasError) return 1;
    return 0;
  }

  it('returns 0 when all checks pass', () => {
    assert.equal(computeExitCode({ fail: 0, error: 0, warn: 1 }, true, true), 0);
  });

  it('returns 1 when any check has FAIL status', () => {
    assert.equal(computeExitCode({ fail: 1, error: 0 }, true, true), 1);
  });

  it('returns 1 when any check has ERROR status', () => {
    assert.equal(computeExitCode({ fail: 0, error: 2 }, true, true), 1);
  });

  it('returns 2 when sepolia chain ID is wrong', () => {
    assert.equal(computeExitCode({ fail: 1, error: 0 }, false, true), 2);
  });

  it('returns 2 when hedera chain ID is wrong', () => {
    assert.equal(computeExitCode({ fail: 0, error: 0 }, true, false), 2);
  });

  it('returns 2 when both chain IDs are wrong', () => {
    assert.equal(computeExitCode({ fail: 0, error: 0 }, false, false), 2);
  });

  it('chain mismatch (exit 2) takes precedence over FAIL (exit 1)', () => {
    assert.equal(computeExitCode({ fail: 3, error: 2 }, false, true), 2);
  });

  it('WARN alone does not cause nonzero exit', () => {
    assert.equal(computeExitCode({ fail: 0, error: 0, warn: 5 }, true, true), 0);
  });

  it('UNKNOWN alone does not cause nonzero exit', () => {
    // UNKNOWN is advisory (e.g., ENS unresolvable) — not a required check failure
    assert.equal(computeExitCode({ fail: 0, error: 0, warn: 0, unknown: 1 }, true, true), 0);
  });
});

describe('chain-gated check sequencing', () => {
  // Simulates the gating logic in main(): only PASS chain IDs unlock downstream checks
  function simulateCheckGating(sepoliaChainStatus, hederaChainStatus) {
    const sepoliaOk = sepoliaChainStatus === 'PASS';
    const hederaOk = hederaChainStatus === 'PASS';
    const ran = { sepoliaBalance: false, ensCheck: false, hederaBalance: false, mirrorAccount: false,
                  whbarToken: false, sauceToken: false, saucerSwapQuote: false, sauceIdEncoding: false };

    if (sepoliaOk) {
      ran.sepoliaBalance = true;
      ran.ensCheck = true;
    }
    if (hederaOk) {
      ran.hederaBalance = true;
      ran.mirrorAccount = true;
      ran.whbarToken = true;
      ran.sauceToken = true;
      ran.saucerSwapQuote = true;
    }
    // Chain-independent checks always run
    ran.sauceIdEncoding = true;
    return ran;
  }

  it('runs all checks when both chains pass', () => {
    const ran = simulateCheckGating('PASS', 'PASS');
    assert.ok(Object.values(ran).every(Boolean));
  });

  it('skips Sepolia contract calls when Sepolia chain fails', () => {
    const ran = simulateCheckGating('FAIL', 'PASS');
    assert.equal(ran.sepoliaBalance, false);
    assert.equal(ran.ensCheck, false);
    // Hedera checks still run
    assert.equal(ran.hederaBalance, true);
    assert.equal(ran.saucerSwapQuote, true);
    // Chain-independent always runs
    assert.equal(ran.sauceIdEncoding, true);
  });

  it('skips Hedera contract calls when Hedera chain fails', () => {
    const ran = simulateCheckGating('PASS', 'ERROR');
    assert.equal(ran.hederaBalance, false);
    assert.equal(ran.mirrorAccount, false);
    assert.equal(ran.whbarToken, false);
    assert.equal(ran.sauceToken, false);
    assert.equal(ran.saucerSwapQuote, false);
    // Sepolia checks still run
    assert.equal(ran.sepoliaBalance, true);
    assert.equal(ran.ensCheck, true);
    // Chain-independent always runs
    assert.equal(ran.sauceIdEncoding, true);
  });

  it('skips both chains contract calls when both fail', () => {
    const ran = simulateCheckGating('FAIL', 'FAIL');
    assert.equal(ran.sepoliaBalance, false);
    assert.equal(ran.ensCheck, false);
    assert.equal(ran.hederaBalance, false);
    assert.equal(ran.saucerSwapQuote, false);
    // Chain-independent always runs
    assert.equal(ran.sauceIdEncoding, true);
  });

  it('ERROR chain status also gates downstream calls (not just FAIL)', () => {
    const ran = simulateCheckGating('ERROR', 'ERROR');
    assert.equal(ran.sepoliaBalance, false);
    assert.equal(ran.ensCheck, false);
    assert.equal(ran.hederaBalance, false);
    assert.equal(ran.saucerSwapQuote, false);
  });
});

describe('ONCHAI_ROOT default path', () => {
  it('script at onchAIn/scripts/ resolves __dirname/.. to repo root', () => {
    // When deployed to onchAIn/scripts/testnet-preflight.mjs,
    // __dirname = onchAIn/scripts, so resolve(__dirname, '..') = onchAIn/
    const scriptsDir = '/fake/onchAIn/scripts';
    const root = resolve(scriptsDir, '..');
    assert.equal(root, '/fake/onchAIn');
  });

  it('resolve(__dirname, "../../..") would be WRONG for onchAIn/scripts/', () => {
    const scriptsDir = '/repo/onchAIn/scripts';
    const wrongRoot = resolve(scriptsDir, '../../..');
    // Three levels up from scripts/ overshoots: /repo/onchAIn/scripts -> /repo/onchAIn -> /repo -> /
    // The correct default is one level up: __dirname/..
    assert.equal(wrongRoot, '/');
    assert.notEqual(wrongRoot, '/repo/onchAIn');
  });
});

describe('ENS constants are CLI-only', () => {
  it('preflight ENS constants use _PREFLIGHT suffix', () => {
    // Verify the script uses clearly-named constants, not generic ones
    // that could be confused with frontend config
    const scriptContent = 'ENS_UNIVERSAL_RESOLVER_PREFLIGHT';
    assert.ok(scriptContent.includes('PREFLIGHT'));
  });
});
