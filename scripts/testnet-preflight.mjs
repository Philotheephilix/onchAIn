#!/usr/bin/env node
/**
 * testnet-preflight.mjs — Read-only testnet checks for onchAIn project.
 *
 * Derives public addresses from PRIVATE_KEY (Sepolia) and HEDERA_PRIVATE_KEY (Hedera),
 * queries balances, verifies ENS onchainai.eth, and validates SaucerSwap V2 quoter route.
 *
 * Output: JSON to stdout. No secrets, no broadcasts, no mainnet.
 * Exit 0 = all required checks PASS. Exit 1 = any required check FAIL/ERROR or fatal setup error.
 * Exit 2 = wrong chain ID detected (subsequent chain-specific calls are skipped).
 */

import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// ── Dependency resolution ──────────────────────────────────────────────────
// Reuse the pinned ethers from the onchAIn model contracts (same pattern as hedera/scripts/dependencies.mjs).
const __dirname = dirname(fileURLToPath(import.meta.url));
// When this script lives at onchAIn/scripts/, __dirname/.. is the repo root.
const ONCHAI_ROOT = process.env.ONCHAI_ROOT || resolve(__dirname, '..');
const ETHERS_ANCHOR = resolve(ONCHAI_ROOT, 'models/risk-guard-bnn/contracts/package.json');
let ethers;
try {
  const req = createRequire(ETHERS_ANCHOR);
  ethers = req('ethers');
} catch {
  // Fallback: try hedera's node_modules or a bare import
  try { ethers = (await import('ethers')).default || (await import('ethers')); } catch {
    console.error(JSON.stringify({ fatal: 'ethers not found. Set ONCHAI_ROOT or install ethers.' }));
    process.exit(1);
  }
}

// ── .env loader (minimal, no dotenv dependency) ────────────────────────────
function loadEnv(dir) {
  const envPath = resolve(dir, '.env');
  if (!existsSync(envPath)) return {};
  const lines = readFileSync(envPath, 'utf8').split('\n');
  const env = {};
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

// ── Constants ──────────────────────────────────────────────────────────────
const EXPECTED_CHAIN_IDS = { sepolia: 11155111, hedera: 296 };
const RPC = {
  sepolia: 'https://ethereum-sepolia-rpc.publicnode.com',
  hedera: 'https://testnet.hashio.io/api',
};
const MIRROR_BASE = 'https://testnet.mirrornode.hedera.com/api/v1';

// SaucerSwap V2 testnet contracts (from official docs)
const SAUCERSWAP = {
  quoterV2: { hederaId: '0.0.1390002', evmAddress: '0x00000000000000000000000000000000001535b2' },
  router:   { hederaId: '0.0.1414040', evmAddress: '0x0000000000000000000000000000000000159398' },
  factory:  { hederaId: '0.0.1197038', evmAddress: '0x00000000000000000000000000000000001243ee' },
};

// Token IDs — task specifies WHBAR 0.0.15058, SAUCE 0.0.1183558
const TOKENS = {
  WHBAR: { hederaId: '0.0.15058', shard: 15058 },
  SAUCE: { hederaId: '0.0.1183558', shard: 1183558 },
};

// Compute EVM addresses: Hedera token 0.0.X -> left-padded X as 20-byte hex
function hederaIdToEvmAddress(shard) {
  return '0x' + BigInt(shard).toString(16).padStart(40, '0');
}

// QuoterV2 ABI (Uniswap V3 fork — SaucerSwap uses same interface)
const QUOTER_ABI = [
  'function quoteExactInput(bytes path, uint256 amountIn) external returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)',
];

// ENS UniversalResolver (ENSv2 on Sepolia) — CLI preflight infrastructure only.
// Do NOT import or hardcode these in frontend/web code; frontend must resolve via its own config.
const ENS_UNIVERSAL_RESOLVER_PREFLIGHT = '0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe';
const ENS_REGISTRY_V1_PREFLIGHT = '0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e'; // legacy, may be inactive on Sepolia

// ── Helpers ────────────────────────────────────────────────────────────────
async function fetchJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${url}`);
  return r.json();
}

function dnsEncodeName(name) {
  // DNS-encode: each label prefixed by its length byte, terminated with 0x00
  const labels = name.split('.');
  const parts = [];
  for (const label of labels) {
    const buf = Buffer.from(label, 'utf8');
    parts.push(Buffer.from([buf.length]), buf);
  }
  parts.push(Buffer.from([0]));
  return Buffer.concat(parts);
}

// ── Check functions ────────────────────────────────────────────────────────

async function checkChainId(provider, expected, label) {
  try {
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);
    if (chainId !== expected) {
      return { status: 'FAIL', error: `Expected chainId ${expected}, got ${chainId}. REFUSING to continue — no mainnet fallback.` };
    }
    return { status: 'PASS', chainId };
  } catch (e) {
    return { status: 'ERROR', error: `${label} RPC unreachable: ${e.message}` };
  }
}

async function checkBalance(provider, address, label) {
  try {
    const bal = await provider.getBalance(address);
    return {
      status: 'PASS',
      address,
      balanceWei: bal.toString(),
      balanceFormatted: ethers.formatEther(bal),
    };
  } catch (e) {
    return { status: 'ERROR', error: `${label} balance query failed: ${e.message}` };
  }
}

async function checkHederaMirrorAccount(evmAddress) {
  try {
    const data = await fetchJson(`${MIRROR_BASE}/accounts/${evmAddress}`);
    return {
      status: 'PASS',
      accountId: data.account,
      evmAddress: data.evm_address,
      balanceTinybar: data.balance?.balance,
      balanceHbar: data.balance?.balance != null ? (data.balance.balance / 1e8).toFixed(4) : null,
      tokenCount: data.balance?.tokens?.length ?? 0,
    };
  } catch (e) {
    // Account may not exist on mirror node yet (never funded)
    return { status: 'WARN', error: `Mirror node account lookup failed: ${e.message}`, note: 'Account may not exist on testnet yet' };
  }
}

async function checkTokenMetadata(tokenId, expectedSymbol) {
  try {
    const data = await fetchJson(`${MIRROR_BASE}/tokens/${tokenId}`);
    const match = data.symbol === expectedSymbol;
    return {
      status: match ? 'PASS' : 'WARN',
      tokenId: data.token_id,
      name: data.name,
      symbol: data.symbol,
      decimals: data.decimals,
      type: data.type,
      symbolMatch: match,
    };
  } catch (e) {
    return { status: 'ERROR', error: `Token ${tokenId} metadata fetch failed: ${e.message}` };
  }
}

async function checkSauceTokenIdEncoding() {
  // Task: "former wrong quote encoded SAUCE 0x120f86, recompute actual ID BigInt hex"
  const correctShard = TOKENS.SAUCE.shard; // 1183558
  const correctHex = '0x' + BigInt(correctShard).toString(16); // 0x120f46
  const wrongHex = '0x120f86';
  const wrongDecimal = Number(BigInt(wrongHex)); // 1183622

  const correctEvmAddr = hederaIdToEvmAddress(correctShard);
  const wrongEvmAddr = hederaIdToEvmAddress(wrongDecimal);

  return {
    status: 'PASS',
    correctTokenId: TOKENS.SAUCE.hederaId,
    correctShard,
    correctHex,
    correctEvmAddress: correctEvmAddr,
    wrongHex,
    wrongDecimal,
    wrongEvmAddress: wrongEvmAddr,
    mismatch: correctHex !== wrongHex,
    note: `0x120f86 decodes to ${wrongDecimal} (not ${correctShard}). Correct SAUCE hex is ${correctHex}.`,
  };
}

async function checkSaucerSwapQuote(hederaProvider) {
  const result = {
    quoterAddress: SAUCERSWAP.quoterV2.evmAddress,
    quoterHederaId: SAUCERSWAP.quoterV2.hederaId,
    tokenIn: { symbol: 'WHBAR', ...TOKENS.WHBAR, evmAddress: hederaIdToEvmAddress(TOKENS.WHBAR.shard) },
    tokenOut: { symbol: 'SAUCE', ...TOKENS.SAUCE, evmAddress: hederaIdToEvmAddress(TOKENS.SAUCE.shard) },
  };

  try {
    // Verify QuoterV2 contract exists (has code)
    const code = await hederaProvider.getCode(SAUCERSWAP.quoterV2.evmAddress);
    if (!code || code === '0x') {
      return { ...result, status: 'FAIL', error: 'QuoterV2 contract has no code at expected address' };
    }
    result.quoterHasCode = true;
    result.quoterCodeSize = (code.length - 2) / 2;

    // Build the path: tokenIn (20 bytes) + fee (3 bytes) + tokenOut (20 bytes)
    // SaucerSwap V2 uses Uniswap V3 path encoding
    // Fee tier 3000 = 0.3% (standard)
    const fee = 3000;
    const whbarAddr = hederaIdToEvmAddress(TOKENS.WHBAR.shard);
    const sauceAddr = hederaIdToEvmAddress(TOKENS.SAUCE.shard);

    // Encode path: abi.encodePacked(tokenIn, fee, tokenOut)
    const pathBytes = ethers.solidityPacked(
      ['address', 'uint24', 'address'],
      [whbarAddr, fee, sauceAddr]
    );

    result.path = {
      encoded: pathBytes,
      tokenIn: whbarAddr,
      fee,
      tokenOut: sauceAddr,
    };

    // quoteExactInput via eth_call (read-only, no broadcast)
    // Amount: 1 WHBAR = 100_000_000 (8 decimals)
    const amountIn = ethers.parseUnits('1', 8); // 1 WHBAR
    result.amountIn = amountIn.toString();
    result.amountInFormatted = '1.0 WHBAR';

    const quoter = new ethers.Contract(SAUCERSWAP.quoterV2.evmAddress, QUOTER_ABI, hederaProvider);

    try {
      // quoteExactInput is technically not view in Uniswap V3 — it uses staticcall revert pattern
      // We use staticCall explicitly
      const quoteResult = await quoter.quoteExactInput.staticCall(pathBytes, amountIn);
      const amountOut = quoteResult[0]; // first return is amountOut
      result.status = 'PASS';
      result.amountOut = amountOut.toString();
      result.amountOutFormatted = ethers.formatUnits(amountOut, 6) + ' SAUCE'; // SAUCE is 6 decimals
      result.hasLiquidity = amountOut > 0n;
      result.note = amountOut > 0n
        ? 'Positive quote — pool has liquidity for WHBAR->SAUCE route'
        : 'Zero quote — pool may lack liquidity (distinct from API failure)';
    } catch (quoteErr) {
      // Distinguish revert (no liquidity / pool doesn't exist) from RPC failure
      const errMsg = quoteErr.message || String(quoteErr);
      const isRevert = errMsg.includes('CALL_EXCEPTION') || errMsg.includes('revert') || errMsg.includes('execution reverted');
      result.status = isRevert ? 'WARN' : 'ERROR';
      result.quoteError = errMsg.slice(0, 300);
      result.isContractRevert = isRevert;
      result.note = isRevert
        ? 'Contract reverted — pool may not exist or lack liquidity for this fee tier (distinct from API error)'
        : 'RPC-level error during quote call';
    }
  } catch (e) {
    result.status = 'ERROR';
    result.error = `SaucerSwap quote check failed: ${e.message}`;
  }

  return result;
}

async function checkEnsName(sepoliaProvider, name) {
  const result = {
    name,
    universalResolver: ENS_UNIVERSAL_RESOLVER_PREFLIGHT,
    registryV1: ENS_REGISTRY_V1_PREFLIGHT,
  };

  try {
    // 1. Verify UniversalResolver has code
    const urCode = await sepoliaProvider.getCode(ENS_UNIVERSAL_RESOLVER_PREFLIGHT);
    if (!urCode || urCode === '0x') {
      return { ...result, status: 'WARN', error: 'UniversalResolver has no code on Sepolia', note: 'ENSv2 may not be deployed on Sepolia yet' };
    }
    result.universalResolverHasCode = true;

    // 2. Compute namehash
    const node = ethers.namehash(name);
    result.namehash = node;

    // 3. DNS-encode the name for UniversalResolver.resolve
    const dnsName = dnsEncodeName(name);
    result.dnsEncodedName = '0x' + dnsName.toString('hex');

    // 4. Build inner calldata: addr(bytes32 node) selector = 0x3b3b57de
    const addrCalldata = ethers.AbiCoder.defaultAbiCoder().encode(['bytes32'], [node]);
    const innerData = '0x3b3b57de' + addrCalldata.slice(2);

    // 5. Call UniversalResolver.resolve(bytes name, bytes data)
    // ABI: function resolve(bytes calldata name, bytes calldata data) external view returns (bytes memory, address)
    const resolveAbi = ['function resolve(bytes name, bytes data) view returns (bytes, address)'];
    const ur = new ethers.Contract(ENS_UNIVERSAL_RESOLVER_PREFLIGHT, resolveAbi, sepoliaProvider);

    try {
      const [resultBytes, resolverAddr] = await ur.resolve(dnsName, innerData);
      result.resolverAddress = resolverAddr;

      if (resolverAddr === ethers.ZeroAddress) {
        result.status = 'WARN';
        result.ownership = 'unknown';
        result.note = 'Resolver returned zero address — name may not be registered or resolver not set';
      } else {
        // Decode the addr result
        try {
          const decoded = ethers.AbiCoder.defaultAbiCoder().decode(['address'], resultBytes);
          result.resolvedAddress = decoded[0];
          result.status = 'PASS';
          result.ownership = result.resolvedAddress !== ethers.ZeroAddress ? 'has_address' : 'no_address_set';
          result.note = 'Successfully resolved via ENSv2 UniversalResolver';
        } catch {
          result.status = 'PASS';
          result.ownership = 'resolver_exists';
          result.resolvedRaw = resultBytes;
          result.note = 'Resolver exists but addr() decode produced unexpected format';
        }
      }
    } catch (resolveErr) {
      const errMsg = resolveErr.message || String(resolveErr);
      // Check for specific ENS errors
      if (errMsg.includes('ResolverNotFound') || errMsg.includes('execution reverted')) {
        result.status = 'UNKNOWN';
        result.ownership = 'unknown';
        result.note = 'UniversalResolver reverted — name may not be registered on Sepolia ENSv2, or resolver not set. This is NOT proof the name is absent; ENSv2 migration state is uncertain.';
        result.resolveError = errMsg.slice(0, 300);
      } else {
        result.status = 'ERROR';
        result.ownership = 'unknown';
        result.error = errMsg.slice(0, 300);
        result.note = 'RPC error during ENS resolution — cannot determine ownership';
      }
    }

    // 6. Also try the legacy registry (may be inactive on Sepolia for ENSv2)
    try {
      const registryAbi = ['function owner(bytes32 node) view returns (address)', 'function resolver(bytes32 node) view returns (address)'];
      const registry = new ethers.Contract(ENS_REGISTRY_V1_PREFLIGHT, registryAbi, sepoliaProvider);
      const regCode = await sepoliaProvider.getCode(ENS_REGISTRY_V1_PREFLIGHT);
      if (regCode && regCode !== '0x') {
        const owner = await registry.owner(node);
        const resolver = await registry.resolver(node);
        result.legacyRegistry = {
          owner: owner,
          resolver: resolver,
          ownerIsZero: owner === ethers.ZeroAddress,
          note: 'Legacy ENSv1 registry — may be inactive on Sepolia; do not treat absence here as definitive',
        };
      }
    } catch (legErr) {
      result.legacyRegistry = { status: 'ERROR', error: legErr.message?.slice(0, 200), note: 'Legacy registry check failed; non-blocking' };
    }
  } catch (e) {
    result.status = 'ERROR';
    result.error = `ENS check failed: ${e.message}`;
    result.ownership = 'unknown';
  }

  return result;
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const output = { timestamp: new Date().toISOString(), checks: {} };
  const root = process.env.ONCHAI_ROOT || resolve(__dirname, '..');

  // Load env
  const env = loadEnv(root);
  const sepoliaRpc = env.SEPOLIA_RPC_URL || RPC.sepolia;
  const hederaRpc = env.HEDERA_TESTNET_RPC_URL || RPC.hedera;

  // Derive addresses from keys (never log the keys)
  let sepoliaAddress = null;
  let hederaAddress = null;

  if (env.PRIVATE_KEY) {
    try {
      const wallet = new ethers.Wallet(env.PRIVATE_KEY);
      sepoliaAddress = wallet.address;
    } catch (e) {
      output.checks.sepoliaKey = { status: 'ERROR', error: 'PRIVATE_KEY present but invalid' };
    }
  } else {
    output.checks.sepoliaKey = { status: 'WARN', error: 'PRIVATE_KEY not found in .env' };
  }

  if (env.HEDERA_PRIVATE_KEY) {
    try {
      const wallet = new ethers.Wallet(env.HEDERA_PRIVATE_KEY);
      hederaAddress = wallet.address;
    } catch (e) {
      output.checks.hederaKey = { status: 'ERROR', error: 'HEDERA_PRIVATE_KEY present but invalid' };
    }
  } else {
    output.checks.hederaKey = { status: 'WARN', error: 'HEDERA_PRIVATE_KEY not found in .env' };
  }

  // Create providers
  const sepoliaProvider = new ethers.JsonRpcProvider(sepoliaRpc);
  const hederaProvider = new ethers.JsonRpcProvider(hederaRpc);

  // 1. Chain ID checks (fail-closed: refuse if not expected testnet)
  //    Each chain is gated independently — a wrong/unreachable chain aborts only
  //    that chain's downstream contract calls, not the other chain's checks.
  output.checks.sepoliaChainId = await checkChainId(sepoliaProvider, EXPECTED_CHAIN_IDS.sepolia, 'Sepolia');
  output.checks.hederaChainId = await checkChainId(hederaProvider, EXPECTED_CHAIN_IDS.hedera, 'Hedera');

  const sepoliaOk = output.checks.sepoliaChainId.status === 'PASS';
  const hederaOk = output.checks.hederaChainId.status === 'PASS';

  // 2. Sepolia-scoped checks (only if chain ID verified)
  if (sepoliaOk) {
    if (sepoliaAddress) {
      output.checks.sepoliaBalance = await checkBalance(sepoliaProvider, sepoliaAddress, 'Sepolia');
    }
    // ENS onchainai.eth verification (Sepolia chain)
    output.checks.ensOnchainai = await checkEnsName(sepoliaProvider, 'onchainai.eth');
  } else {
    output.checks.sepoliaSkipped = {
      status: 'SKIP',
      note: 'Sepolia chain ID check failed or RPC unreachable — all Sepolia contract calls skipped',
    };
  }

  // 3. Hedera-scoped checks (only if chain ID verified)
  if (hederaOk) {
    if (hederaAddress) {
      output.checks.hederaBalance = await checkBalance(hederaProvider, hederaAddress, 'Hedera');
      output.checks.hederaMirrorAccount = await checkHederaMirrorAccount(hederaAddress);
    }
    // Token metadata verification (Mirror Node — independent of EVM chain, but logically Hedera-scoped)
    output.checks.whbarToken = await checkTokenMetadata(TOKENS.WHBAR.hederaId, 'WHBAR');
    output.checks.sauceToken = await checkTokenMetadata(TOKENS.SAUCE.hederaId, 'SAUCE');
    // SaucerSwap V2 quoter check (Hedera EVM)
    output.checks.saucerSwapQuote = await checkSaucerSwapQuote(hederaProvider);
  } else {
    output.checks.hederaSkipped = {
      status: 'SKIP',
      note: 'Hedera chain ID check failed or RPC unreachable — all Hedera contract calls skipped',
    };
  }

  // 4. Chain-independent checks (always run)
  output.checks.sauceIdEncoding = await checkSauceTokenIdEncoding();

  // Summary + exit code
  const checks = Object.values(output.checks);
  output.summary = {
    total: checks.length,
    pass: checks.filter(c => c.status === 'PASS').length,
    warn: checks.filter(c => c.status === 'WARN').length,
    fail: checks.filter(c => c.status === 'FAIL').length,
    error: checks.filter(c => c.status === 'ERROR').length,
    unknown: checks.filter(c => c.status === 'UNKNOWN').length,
    skip: checks.filter(c => c.status === 'SKIP').length,
  };

  // Determine exit code:
  //   0 = all required checks PASS (WARN/UNKNOWN are advisory, not blocking)
  //   1 = any required check FAIL or ERROR
  //   2 = wrong chain ID detected (special case — also nonzero)
  const hasFail = output.summary.fail > 0;
  const hasError = output.summary.error > 0;
  const hasChainMismatch = !sepoliaOk || !hederaOk;

  if (hasChainMismatch) {
    output.exitReason = 'Chain ID mismatch or RPC unreachable — cannot safely proceed';
    output.exitCode = 2;
  } else if (hasFail || hasError) {
    output.exitReason = 'One or more required checks failed';
    output.exitCode = 1;
  } else {
    output.exitCode = 0;
  }

  console.log(JSON.stringify(output, null, 2));
  process.exit(output.exitCode);
}

main().catch(e => {
  console.error(JSON.stringify({ fatal: e.message }));
  process.exit(1);
});
