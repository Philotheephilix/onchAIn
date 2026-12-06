/**
 * Verified Hedera testnet configuration for Sentinel executor deployment.
 *
 * All addresses/IDs verified against Mirror Node and SaucerSwap docs 2026-12-05.
 * No mainnet config path accepted. Chain 296 only.
 *
 * Sources:
 *   SaucerSwap contracts: https://docs.saucerswap.finance/developers/contracts
 *   HBAR decimals: https://docs.hedera.com/evm/differences/hbar-decimals
 *   Mirror Node: https://testnet.mirrornode.hedera.com/api/v1
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Chain ────────────────────────────────────────────────────────────────
export const CHAIN_ID = 296;
export const RPC_URL = 'https://testnet.hashio.io/api';
export const MIRROR_URL = 'https://testnet.mirrornode.hedera.com/api/v1';
export const EXPLORER_BASE = 'https://hashscan.io/testnet';

// ── Tokens ───────────────────────────────────────────────────────────────
// Native IDs and computed EVM aliases (0x + hex(nativeId) zero-padded to 40 hex chars)
// Wrapper contract is distinct from the HTS fungible token used in swap paths.
export const WHBAR_WRAPPER = Object.freeze({
  nativeId: '0.0.15057',
  evm: '0x0000000000000000000000000000000000003ad1',
});
export const WHBAR = {
  nativeId: '0.0.15058',
  evm: '0x0000000000000000000000000000000000003ad2',
  decimals: 8,
  symbol: 'WHBAR',
};

export const SAUCE = {
  nativeId: '0.0.1183558',
  // 1183558 decimal = 0x120F46 hex (corrected from prior wrong 0x120f86)
  evm: '0x0000000000000000000000000000000000120f46',
  decimals: 6,
  symbol: 'SAUCE',
};

export const USDC = {
  nativeId: '0.0.5449',
  evm: '0x0000000000000000000000000000000000001549',
  decimals: 6,
  symbol: 'USDC',
};

// ── SaucerSwap V2 ────────────────────────────────────────────────────────
export const SAUCERSWAP_ROUTER = {
  nativeId: '0.0.1414040',
  evm: '0x0000000000000000000000000000000000159398',
};

export const SAUCERSWAP_QUOTER = {
  nativeId: '0.0.1390002',
  evm: '0x00000000000000000000000000000000001535b2',
};

// ── Route definitions ────────────────────────────────────────────────────
// Token-to-token routes; HBAR routes require additional wrap/unwrap tests.
// Fee tier 3000 = 0.3%, verified with positive quotes 2026-12-05.
export const ROUTES = {
  // Protective swap: WHBAR -> USDC (reducing exposure to stablecoin)
  WHBAR_USDC: {
    id: 'WHBAR_USDC_3000',
    tokenIn: WHBAR,
    tokenOut: USDC,
    fee: 3000,
    // Conservative caps for <1 HBAR initial trade
    // actionCap in input token smallest unit (tinybars for WHBAR, 8 decimals)
    // 0.5 HBAR = 50_000_000 tinybars
    actionCap: 50_000_000n,
    // epochCap = 2 HBAR = 200_000_000 tinybars per epoch
    epochCap: 200_000_000n,
    // Approval required above 0.3 HBAR = 30_000_000 tinybars
    approvalThreshold: 30_000_000n,
    // 1 hour epochs
    epochDuration: 3600n,
  },
  // Alternative: WHBAR -> SAUCE
  WHBAR_SAUCE: {
    id: 'WHBAR_SAUCE_3000',
    tokenIn: WHBAR,
    tokenOut: SAUCE,
    fee: 3000,
    actionCap: 50_000_000n,
    epochCap: 200_000_000n,
    approvalThreshold: 30_000_000n,
    epochDuration: 3600n,
  },
};

// ── Budget constraints ───────────────────────────────────────────────────
// Total mission budget shared across all operations (60 HBAR = 6_000_000_000 tinybars)
export const MISSION_BUDGET_TINYBARS = 6_000_000_000n;
// Max slippage 1%
export const MAX_SLIPPAGE_BPS = 100n;
// Quote age limit: 60 seconds
export const QUOTE_AGE_LIMIT_S = 60;

// ── BNN model identity ───────────────────────────────────────────────────
export const MODEL = {
  artifactSha256: '0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001',
  schemaHash: '0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693',
  dataRuntimeHash: '0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0',
  payloadLength: 9938,
  runtimeLength: 9939,
};

// ── Paths ────────────────────────────────────────────────────────────────
export const HEDERA_ROOT = path.resolve(__dirname, '..');
export const BUILD_DIR = path.join(HEDERA_ROOT, 'build');
export const RESULTS_DIR = path.join(HEDERA_ROOT, 'results');
export const FIXTURES_DIR = path.resolve(HEDERA_ROOT, '../models/risk-guard-bnn/model/fixtures');
export const OPERATOR_KEY_PATH = path.join(HEDERA_ROOT, 'deploy', '.operator-key.json');

// ── Env loader (never log/expose keys) ───────────────────────────────────
export function loadEnv() {
  const envPath = path.resolve(HEDERA_ROOT, '../.env');
  if (!fs.existsSync(envPath)) throw new Error('Missing .env at project root');
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  const env = {};
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx > 0) env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  if (!env.HEDERA_PRIVATE_KEY) throw new Error('HEDERA_PRIVATE_KEY missing from .env');
  if (!env.HEDERA_TESTNET_RPC_URL) throw new Error('HEDERA_TESTNET_RPC_URL missing from .env');
  return env;
}

// ── Artifact loader ──────────────────────────────────────────────────────
export function loadArtifact(name) {
  const p = path.join(BUILD_DIR, `${name}.json`);
  if (!fs.existsSync(p)) throw new Error(`Missing compiled artifact: ${name}. Run 'npm run compile' first.`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
