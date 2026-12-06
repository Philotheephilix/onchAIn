// POST /api/gate/faucet — drip 2e18 TokenA (DSA) to a user address (server-side, key never exposed)
const ROUTE_PAUSED = false;

import { readFileSync } from "fs";
import { resolve } from "path";
import { createWalletClient, createPublicClient, http, parseAbi, isAddress } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { withTxLock } from "@/lib/tx-lock";

/* ------------------------------------------------------------------ */
/*  Load secrets from project-root .env (never browser-exposed)        */
/* ------------------------------------------------------------------ */
let _env = null;
function rootEnv() {
  if (_env) return _env;
  // web/ is process.cwd(); root .env is one level up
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
  // Fallback: process.env (works if Next.js picked up .env.local)
  _env = {
    PRIVATE_KEY: process.env.PRIVATE_KEY,
    SEPOLIA_RPC_URL: process.env.SEPOLIA_RPC_URL,
  };
  return _env;
}

const TOKEN_A = "0xC04f6190345e1Bf74f357cb5623D1D7A4E378861";
const DRIP_AMOUNT = 2_000_000_000_000_000_000n; // 2e18
const RATE_LIMIT_MS = 10 * 60 * 1000; // 10 minutes

const rateLimits = new Map();

const erc20Abi = parseAbi([
  "function transfer(address to, uint256 amount) returns (bool)",
]);

export async function POST(request) {
  if (ROUTE_PAUSED) {
    return Response.json(
      { error: "Faucet temporarily paused for deployment coordination. Read-only demos remain available." },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { address } = body;
  if (!address || !isAddress(address)) {
    return Response.json({ error: "Invalid Ethereum address" }, { status: 400 });
  }

  // Rate limiting
  const now = Date.now();
  const lastDrip = rateLimits.get(address.toLowerCase());
  if (lastDrip && now - lastDrip < RATE_LIMIT_MS) {
    const retryIn = Math.ceil((RATE_LIMIT_MS - (now - lastDrip)) / 1000);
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

    const { txHash } = await withTxLock(async () => {
      const hash = await walletClient.writeContract({
        address: TOKEN_A,
        abi: erc20Abi,
        functionName: "transfer",
        args: [address, DRIP_AMOUNT],
      });
      await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
      return { txHash: hash };
    });

    rateLimits.set(address.toLowerCase(), Date.now());

    return Response.json({
      txHash,
      amount: DRIP_AMOUNT.toString(),
    });
  } catch (err) {
    console.error("[faucet] tx failed:", err.shortMessage || err.message);
    return Response.json(
      { error: err.shortMessage || "Transaction failed" },
      { status: 500 }
    );
  }
}
