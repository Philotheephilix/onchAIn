// onchAIn demo config — single source of truth. Verified-live contracts are filled;
// not-yet-deployed pieces are null and render as "awaiting deploy" stubs until peers send addresses.

export const RPC = {
  hedera: process.env.NEXT_PUBLIC_HEDERA_RPC_URL || "https://testnet.hashio.io/api",
  sepolia: process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
};

export const CHAIN_ID = { hedera: 296, sepolia: 11155111 };

export const EXPLORER = {
  hedera: "https://hashscan.io/testnet",
  sepolia: "https://sepolia.etherscan.io",
};

// LIVE (verified on-chain) + TBD (null) contracts.
export const CONTRACTS = {
  byteChat: { address: "0x946543ffAE2ba099E2bB1f4e73a704fD2Caff28c", chain: "hedera", live: true },
  riskGuard: { address: "0xA47Fb91738ACb5cDFadB7522FD197F45F96409b2", chain: "hedera", live: true },
  modelStore: { address: "0xb25D48b5A8dE14E0eb48845d51d9441DAdAE4770", chain: "hedera", live: true },
  modelId: "0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001",

  // Sepolia live deployments (from verified manifest 2026-12-05)
  riskGuardSepolia: { address: "0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67", chain: "sepolia", live: true },
  poolManagerSepolia: { address: "0xE03A1074c86CFeDd5C142C4F04F1a1536e203543", chain: "sepolia", live: true },
  guardedSwapRouter: { address: "0x9b269bFea0517CF6576237943C03F53d36Dd1304", chain: "sepolia", live: true },
  riskGuardHook: { address: "0x7752bFF2F2c30501fC0Ef53F1D36a10725518080", chain: "sepolia", live: true },
  contextRegistry: { address: "0xBC493F9831ce5010bB4aEB42aD1d2F208B7d5aD1", chain: "sepolia", live: true },
  sepoliaPolicyMirror: { address: "0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA", chain: "sepolia", live: true },
  sepoliaTokenA: { address: "0xC04f6190345e1Bf74f357cb5623D1D7A4E378861", chain: "sepolia", live: true },
  sepoliaTokenB: { address: "0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b", chain: "sepolia", live: true },
  sentinelBnnHedera: { address: "0x7BA5368618A43229d553d5269ba481f5Cd2CE0e5", chain: "hedera", live: true },
  sentinelBnnSepolia: { address: "0xb4f72AD711ae42C4beaE8A21e0431d5B36676F67", chain: "sepolia", live: true },
  hederaRiskExecutor: { address: "0x0511A5E40caf14CFF839b5469f5a0Dd1F40d2Abd", chain: "hedera", live: true },
  saucerSwapV2Router: "0.0.1414040",
  hcsTopicId: "0.0.11760170",
  ensName: "klarityy.eth",
};

// BNN score zones (model manifest cutoffs). score<=lower Allow(safe); score>=upper Risk(risky); else Defer.
export const BNN_CUTOFFS = { lower: 488, upper: 552 };

export const BNN_FEATURE_FIELDS = [
  "account_age_days", "tx_amount_usd", "historical_avg_usd", "tx_count_24h",
  "tx_count_30d", "historical_total_usd_24h", "balance_usd_before",
  "unique_recipients_30d", "recipient_age_days", "prior_pair_count_30d", "minutes_since_last_tx",
];

// Per-feature slider bounds — keeps inputs within the range the on-chain BNN handles without reverting.
// Wider than the fixture values to allow exploration, clamped well within uint16 to avoid overflow.
export const BNN_FEATURE_BOUNDS = [
  { min: 1,  max: 4096  },  // account_age_days
  { min: 1,  max: 65535 },  // tx_amount_usd
  { min: 1,  max: 1024  },  // historical_avg_usd
  { min: 1,  max: 50    },  // tx_count_24h
  { min: 1,  max: 200   },  // tx_count_30d
  { min: 1,  max: 2048  },  // historical_total_usd_24h
  { min: 1,  max: 16384 },  // balance_usd_before
  { min: 1,  max: 50    },  // unique_recipients_30d
  { min: 1,  max: 4096  },  // recipient_age_days
  { min: 1,  max: 50    },  // prior_pair_count_30d
  { min: 1,  max: 4096  },  // minutes_since_last_tx
];

// Verified live fixtures (tested on Hedera RiskGuardV1). Each carries the real token pair
// (synthetic address(1..8)) that resolves to an admitted category, so predict() returns valid=true.
export const BNN_FIXTURES = [
  { key: "allow", label: "Safe", score: 160, decision: 0,
    tokenIn: "0x0000000000000000000000000000000000000001", tokenOut: "0x0000000000000000000000000000000000000002",
    numeric: [1024, 32, 64, 2, 20, 128, 4096, 5, 512, 3, 1024] },
  { key: "defer", label: "Borderline", score: 496, decision: 2,
    tokenIn: "0x0000000000000000000000000000000000000001", tokenOut: "0x0000000000000000000000000000000000000007",
    numeric: [8, 256, 64, 2, 8, 128, 4096, 5, 512, 3, 1024] },
  { key: "risk", label: "Risky", score: 888, decision: 1,
    tokenIn: "0x0000000000000000000000000000000000000001", tokenOut: "0x0000000000000000000000000000000000000004",
    numeric: [4, 16384, 32, 1, 5, 32, 256, 2, 32, 1, 64] },
];

// default admitted pair (category 0) for custom/tuned inputs so the live call returns valid=true
export const DEFAULT_PAIR = {
  tokenIn: "0x0000000000000000000000000000000000000001",
  tokenOut: "0x0000000000000000000000000000000000000002",
};

// Decision enum is Allow=0, Risk=1, Defer=2. Zone (gauge colour) per decision:
export const DECISION_LABEL = ["Allow", "Risk", "Defer"];
export const DECISION_ZONE = ["safe", "risky", "defer"];

export const byteChatAbi = [
  { type: "function", stateMutability: "view", name: "nextToken",
    inputs: [{ name: "history", type: "bytes" }],
    outputs: [{ name: "token", type: "uint16" }, { name: "winningLogit", type: "int32" }] },
  { type: "function", stateMutability: "view", name: "chat",
    inputs: [{ name: "history", type: "bytes" }, { name: "maxNewTokens", type: "uint256" }],
    outputs: [{ name: "replyTokens", type: "bytes" }, { name: "reason", type: "uint8" }] },
];

export const riskGuardAbi = [
  { type: "function", stateMutability: "view", name: "predict",
    inputs: [{ name: "input", type: "tuple", components: [
      { name: "numeric", type: "uint16[11]" },
      { name: "tokenIn", type: "address" },
      { name: "tokenOut", type: "address" },
    ]}],
    outputs: [{ name: "", type: "tuple", components: [
      { name: "modelId", type: "bytes32" },
      { name: "score", type: "uint16" },
      { name: "margin", type: "int16" },
      { name: "valid", type: "bool" },
      { name: "decision", type: "uint8" },
      { name: "reason", type: "uint8" },
    ]}] },
  { type: "function", stateMutability: "view", name: "activeModelId", inputs: [], outputs: [{ name: "", type: "bytes32" }] },
];

export const sentinelBnnAbi = [
  { type: "function", stateMutability: "view", name: "evaluate",
    inputs: [{ name: "words", type: "uint64[3]" }],
    outputs: [{ name: "score", type: "int32" }, { name: "raw", type: "uint16" }] },
];

export const EVALUATE_FIXTURES = [
  { label: "Safe (304)", score: 304,
    words: [6368006572657034882n, 16582487823020838255n, 13141427650510461246n] },
  { label: "Borderline (520)", score: 520,
    words: [12809496185393027189n, 16936226200542419914n, 14451268380699357080n] },
  { label: "Risky (888)", score: 888,
    words: [12609997595594352507n, 17020347433162852635n, 17446609453454138702n] },
];

export const BNN_RUNTIME_HASH = "0x2dbf9d8eeaef38bc4d62a579ba1a680e71b5e015d0383b3e6a26d7a4bddacc78";

// Demo registry — drives the hub + per-demo pages.
export const DEMOS = [
  { slug: "chatbot", tag: "F", kicker: "On-chain transformer", title: "Davinci AI", chain: "Hedera", status: "live",
    blurb: "An INT8 transformer that generates text entirely in a Solidity contract — one token per eth_call." },
  { slug: "classifier", tag: "A", kicker: "Determinism proof", title: "BNN risk classifier", chain: "Hedera", status: "live",
    blurb: "Integer XNOR+popcount inference on-chain; the same input yields the same verdict on every chain." },
  { slug: "gate", tag: "B", kicker: "BNN-gated swap", title: "Guarded swap", chain: "Sepolia · Hedera", status: "live",
    blurb: "The same BNN model gates swaps on two chains — Uniswap v4 on Sepolia (live) and SaucerSwap on Hedera (simulated)." },
  { slug: "discovery", tag: "D", kicker: "model directory", title: "ENS discovery", chain: "Mainnet", status: "live",
    blurb: "ENS resolves the live model + contract records at runtime — nothing hardcoded." },
  { slug: "ledger", tag: "E", kicker: "Mirror Node", title: "HCS audit ledger", chain: "Hedera", status: "live",
    blurb: "Every decision, receipt, and cost is recorded on Hedera Consensus Service." },
];

export const isLive = (c) => Boolean(c && c.live && c.address);
