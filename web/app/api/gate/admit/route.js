// POST /api/gate/admit — register a BNN context on ContextRegistry (server-side)
const ROUTE_PAUSED = false;

import { readFileSync } from "fs";
import { resolve } from "path";
import {
  createWalletClient,
  createPublicClient,
  http,
  isAddress,
  keccak256,
  encodeAbiParameters,
  parseAbiParameters,
} from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { withTxLock } from "@/lib/tx-lock";

/* ------------------------------------------------------------------ */
/*  Load secrets from project-root .env (never browser-exposed)        */
/* ------------------------------------------------------------------ */
let _env = null;
function rootEnv() {
  if (_env) return _env;
  const candidates = [
    resolve(process.cwd(), "..", ".env"),
    resolve(process.cwd(), ".env"),
  ];
  for (const p of candidates) {
    try {
      const content = readFileSync(p, "utf8");
      const vars = {};
      for (const line of content.split("\n")) {
        const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.+)$/);
        if (m) vars[m[1]] = m[2].trim();
      }
      if (vars.PRIVATE_KEY && vars.SEPOLIA_RPC_URL) { _env = vars; return _env; }
    } catch { /* try next */ }
  }
  _env = {
    PRIVATE_KEY: process.env.PRIVATE_KEY,
    SEPOLIA_RPC_URL: process.env.SEPOLIA_RPC_URL,
  };
  return _env;
}

/* ------------------------------------------------------------------ */
/*  Contract addresses + constants                                     */
/* ------------------------------------------------------------------ */
const CONTEXT_REGISTRY = "0xBC493F9831ce5010bB4aEB42aD1d2F208B7d5aD1";
const GUARDED_SWAP_ROUTER = "0x9b269bFea0517CF6576237943C03F53d36Dd1304";
const RISK_GUARD_HOOK = "0x7752bFF2F2c30501fC0Ef53F1D36a10725518080";
const TOKEN_A = "0xC04f6190345e1Bf74f357cb5623D1D7A4E378861";
const TOKEN_B = "0xFB4b7352a8dD8034370FF1387a34fdEE6bdD764b";
const MODEL_HASH = "0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001";
const SCHEMA_HASH = "0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693";

const AMOUNT_IN = 1_000_000_000_000_000_000n; // 1e18

// Compute venueId = keccak256(abi.encode(PoolKey))
// PoolKey = (currency0, currency1, fee, tickSpacing, hooks)
const POOL_KEY_ENCODED = encodeAbiParameters(
  parseAbiParameters("address, address, uint24, int24, address"),
  [TOKEN_A, TOKEN_B, 3000, 60, RISK_GUARD_HOOK]
);
const VENUE_ID = keccak256(POOL_KEY_ENCODED);

// Fixture words (uint64[3]) for each scenario
const FIXTURE_WORDS = {
  safe: [844970407691263n, 4239712558448671n, 1130293658845695n],
  risk: [281747707068423n, 846619662548999n, 1126445367754815n],
  defer: [844970407691263n, 846619675131911n, 1126445368148479n],
};

const FIXTURE_SCORES = { safe: 304, risk: 888, defer: 520 };

/* ------------------------------------------------------------------ */
/*  Derive context-sensitive words from swap parameters                */
/* ------------------------------------------------------------------ */
// Bit layout: 11 numeric fields x 16 threshold bits + 16 pair bits = 192 bits
// packed into 3 uint64 words (LSB-first). Thresholds are 2^k for k=0..15.
// Field order: account_age_days(0-15), tx_amount_usd(16-31), ...
//              minutes_since_last_tx(160-175), pair_onehot(176-191).
//
// deriveWords replaces specific feature bit-ranges while preserving the
// fixture's overall risk profile. Only 3 of 11 features are derived:
//   - tx_amount_usd (bits 16-31): from amountIn parameter
//   - account_age_days (bits 0-15): deterministic hash of actor address
//   - minutes_since_last_tx (bits 160-175): from current timestamp

function numericToThresholdBits(value) {
  // Encode a uint16 value into 16 bipolar threshold bits (powers of 2).
  // Returns a 16-bit integer where bit k is set if value >= 2^k.
  let bits = 0;
  for (let k = 0; k < 16; k++) {
    if (value >= (1 << k)) bits |= (1 << k);
  }
  return bits;
}

function setBitRange(words, startBit, numBits, value) {
  // Set a range of bits in the packed uint64[3] words.
  // startBit is the global bit offset (0-191), numBits is the width.
  const result = [...words];
  const mask = (1n << BigInt(numBits)) - 1n;
  const val = BigInt(value) & mask;
  for (let b = 0; b < numBits; b++) {
    const globalBit = startBit + b;
    const wordIdx = Math.floor(globalBit / 64);
    const bitIdx = globalBit % 64;
    const bitVal = (val >> BigInt(b)) & 1n;
    // Clear the bit first, then set it
    result[wordIdx] = (result[wordIdx] & ~(1n << BigInt(bitIdx))) | (bitVal << BigInt(bitIdx));
  }
  return result;
}

function deriveWords(actor, amountIn, fixture) {
  // Start with the preset fixture words (preserves proven risk profile).
  let words = [...FIXTURE_WORDS[fixture]];

  // 1. tx_amount_usd (bits 16-31): derive from amountIn.
  //    amountIn is in wei (1e18 = 1 token). Treat as rough USD proxy.
  //    Clamp to uint16 range to stay within BNN input domain.
  const amountTokens = Number(amountIn / 1_000_000_000_000_000n); // millitoken units
  const txAmountUsd = Math.min(Math.max(amountTokens, 0), 65535);
  const txAmountBits = numericToThresholdBits(txAmountUsd);
  words = setBitRange(words, 16, 16, txAmountBits);

  // 2. account_age_days (bits 0-15): deterministic from actor address hash.
  //    Different wallets produce different "ages" (50-2000 range to stay safe).
  const actorNum = BigInt(actor);
  const ageHash = Number((actorNum >> 8n) & 0xFFFFn) % 1951 + 50;
  const ageBits = numericToThresholdBits(ageHash);
  words = setBitRange(words, 0, 16, ageBits);

  // 3. minutes_since_last_tx (bits 160-175): from current timestamp.
  //    Use seconds-of-day modulo to get a 10-2000 range.
  const nowSec = Math.floor(Date.now() / 1000);
  const minutesSinceLast = (nowSec % 1991) + 10;
  const minutesBits = numericToThresholdBits(minutesSinceLast);
  words = setBitRange(words, 160, 16, minutesBits);

  return {
    words,
    derived: {
      tx_amount_usd: txAmountUsd,
      account_age_days: ageHash,
      minutes_since_last_tx: minutesSinceLast,
    },
  };
}

const RATE_LIMIT_MS = 5 * 60 * 1000; // 5 minutes
const rateLimits = new Map();

// ContextRegistry ABI — register takes a tuple struct
const contextRegistryAbi = [
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "ctx",
        type: "tuple",
        components: [
          { name: "chainId", type: "uint256" },
          { name: "actor", type: "address" },
          { name: "adapter", type: "address" },
          { name: "venueId", type: "bytes32" },
          { name: "zeroForOne", type: "bool" },
          { name: "amountIn", type: "uint256" },
          { name: "minAmountOut", type: "uint256" },
          { name: "expiresAt", type: "uint64" },
          { name: "nonce", type: "uint64" },
          { name: "words", type: "uint64[3]" },
          { name: "modelHash", type: "bytes32" },
          { name: "schemaHash", type: "bytes32" },
        ],
      },
    ],
    outputs: [{ name: "contextId", type: "bytes32" }],
  },
];

export async function POST(request) {
  if (ROUTE_PAUSED) {
    return Response.json(
      { error: "Context admission temporarily paused for deployment coordination. Read-only demos remain available." },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { actor, fixture } = body;

  if (!actor || !isAddress(actor)) {
    return Response.json({ error: "Invalid actor address" }, { status: 400 });
  }

  if (!fixture || !FIXTURE_WORDS[fixture]) {
    return Response.json(
      { error: `Invalid fixture. Must be one of: ${Object.keys(FIXTURE_WORDS).join(", ")}` },
      { status: 400 }
    );
  }

  // Rate limiting
  const now = Date.now();
  const lastAdmit = rateLimits.get(actor.toLowerCase());
  if (lastAdmit && now - lastAdmit < RATE_LIMIT_MS) {
    const retryIn = Math.ceil((RATE_LIMIT_MS - (now - lastAdmit)) / 1000);
    return Response.json(
      { error: `Rate limited. Try again in ${retryIn}s.` },
      { status: 429 }
    );
  }

  try {
    const env = rootEnv();
    if (!env.PRIVATE_KEY || !env.SEPOLIA_RPC_URL) {
      return Response.json({ error: "Server misconfigured (missing env)" }, { status: 500 });
    }

    const account = privateKeyToAccount(
      env.PRIVATE_KEY.startsWith("0x") ? env.PRIVATE_KEY : `0x${env.PRIVATE_KEY}`
    );

    const walletClient = createWalletClient({
      account,
      chain: sepolia,
      transport: http(env.SEPOLIA_RPC_URL),
    });

    const publicClient = createPublicClient({
      chain: sepolia,
      transport: http(env.SEPOLIA_RPC_URL),
    });

    const expiresAt = BigInt(Math.floor(Date.now() / 1000) + 3600); // 1 hour
    const nonce = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));

    const { words, derived } = deriveWords(actor, AMOUNT_IN, fixture);

    const ctx = {
      chainId: 11155111n,
      actor,
      adapter: GUARDED_SWAP_ROUTER,
      venueId: VENUE_ID,
      zeroForOne: true,
      amountIn: AMOUNT_IN,
      minAmountOut: 1n,
      expiresAt,
      nonce,
      words,
      modelHash: MODEL_HASH,
      schemaHash: SCHEMA_HASH,
    };

    const { result: contextId } = await publicClient.simulateContract({
      account: account,
      address: CONTEXT_REGISTRY,
      abi: contextRegistryAbi,
      functionName: "register",
      args: [ctx],
    });

    const { txHash } = await withTxLock(async () => {
      const hash = await walletClient.writeContract({
        address: CONTEXT_REGISTRY,
        abi: contextRegistryAbi,
        functionName: "register",
        args: [ctx],
      });
      await publicClient.waitForTransactionReceipt({
        hash,
        confirmations: 1,
      });
      return { txHash: hash };
    });

    rateLimits.set(actor.toLowerCase(), Date.now());

    return Response.json({
      contextId,
      txHash,
      fixture,
      score: FIXTURE_SCORES[fixture],
      derived,
    });
  } catch (err) {
    console.error("[admit] tx failed:", err.shortMessage || err.message);
    return Response.json(
      { error: err.shortMessage || "Context registration failed" },
      { status: 500 }
    );
  }
}
