// POST /api/gate/faucet — drip 2e18 TokenA (DSA) to a user address (server-side, key never exposed)
const ROUTE_PAUSED = false;

import { readFileSync } from "fs";
import { resolve } from "path";
import { createWalletClient, createPublicClient, http, parseAbi, isAddress } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { withTxLock } from "@/lib/tx-lock";
import { readGateBody, gateRateLimit, gatePaused, pausedResponse } from "@/lib/gate-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
      const content = readFileSync(/*turbopackIgnore: true*/ p, "utf8");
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
// A wallet that already holds this much skips the drip (each swap uses 0.1).
const ENOUGH_BALANCE = 1_000_000_000_000_000_000n; // 1e18

const erc20Abi = parseAbi([
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
]);

export async function POST(request) {
  if (ROUTE_PAUSED || gatePaused()) return pausedResponse("The test-token faucet");

  const { body, response } = await readGateBody(request);
  if (response) return response;

  const address = body?.address;
  if (typeof address !== "string" || !isAddress(address)) {
    return Response.json({ error: "Invalid Ethereum address" }, { status: 400 });
  }

  const limited = await gateRateLimit(request, "faucet", address);
  if (limited) return limited;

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

    const balance = await publicClient.readContract({
      address: TOKEN_A,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address],
    });
    if (balance >= ENOUGH_BALANCE) {
      return Response.json({ txHash: null, amount: "0", skipped: true, balance: balance.toString() });
    }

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
