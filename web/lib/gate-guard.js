/* Abuse protection for the guarded swap demo's server routes
   (/api/gate/faucet and /api/gate/admit). Both spend the demo wallet's
   Sepolia ETH on gas, and the faucet also sends test tokens, so each is
   limited per wallet address, per visitor IP and per day overall.

   Counts live in MongoDB (MONGODB_URI, collection api_rate with a TTL
   index) so they hold across serverless instances. Without a database,
   or if it is unreachable, the limits fall back to this server instance's
   memory, which is weaker but never leaves the routes open.

   Set GATE_ROUTES_PAUSED=1 to turn both routes off without a deploy of
   new code. Daily caps can be tuned with GATE_FAUCET_DAILY_CAP and
   GATE_ADMIT_DAILY_CAP. */

import "server-only";
import { readFormJson, clientIp } from "@/lib/api-guards";
import { getDb, hashIp } from "@/lib/waitlist";
import { checkLimits, createMemoryStore, createMongoStore } from "@/lib/rate-limit";

const DAY = 24 * 60 * 60;
const HOUR = 60 * 60;

function envInt(name, fallback) {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/* Per route: [limit, windowSec]. The faucet sends 2 DSA and each swap uses
   0.1, so one drip covers a full visit. Admit runs once per swap attempt,
   and a visitor usually tries each of the three scenarios. */
export function gateLimits(route) {
  if (route === "faucet") {
    return {
      perAddress: [2, DAY],
      perIp: [4, DAY],
      global: [envInt("GATE_FAUCET_DAILY_CAP", 200), DAY],
    };
  }
  return {
    perAddress: [10, HOUR],
    perIp: [20, HOUR],
    global: [envInt("GATE_ADMIT_DAILY_CAP", 1000), DAY],
  };
}

export function gatePaused() {
  const v = (process.env.GATE_ROUTES_PAUSED || "").toLowerCase();
  return v === "1" || v === "true";
}

function memoryStore() {
  const g = globalThis;
  if (!g.__onchainGateMemStore) g.__onchainGateMemStore = createMemoryStore();
  return g.__onchainGateMemStore;
}

async function pickStore() {
  try {
    const db = await getDb();
    if (db) return createMongoStore(db);
  } catch {
    /* database unreachable: fall through to memory */
  }
  return memoryStore();
}

/* Same-origin, size and JSON checks shared with the form endpoints. */
export async function readGateBody(request) {
  return readFormJson(request);
}

/* Returns a 429 Response when the caller is over a limit, otherwise null. */
export async function gateRateLimit(request, route, address) {
  const limits = gateLimits(route);
  const ipHash = hashIp(clientIp(request), process.env.WAITLIST_IP_SALT || "onchain-waitlist");
  const rules = [
    { key: `gate:${route}:addr:${address.toLowerCase()}`, limit: limits.perAddress[0], windowSec: limits.perAddress[1], scope: "address" },
    { key: `gate:${route}:ip:${ipHash}`, limit: limits.perIp[0], windowSec: limits.perIp[1], scope: "ip" },
    { key: `gate:${route}:all`, limit: limits.global[0], windowSec: limits.global[1], scope: "global" },
  ];

  let result;
  try {
    result = await checkLimits(await pickStore(), rules);
  } catch {
    // A database error mid-check: count in memory instead of letting it through.
    result = await checkLimits(memoryStore(), rules);
  }
  if (!result.limited) return null;

  const error =
    result.rule.scope === "global"
      ? "The demo has reached today's limit. Please try again tomorrow."
      : "Too many requests from this wallet or network. Please try again later.";
  return Response.json(
    { error, retryAfterSec: result.retryAfterSec },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } }
  );
}

export function pausedResponse(what) {
  return Response.json(
    { error: `${what} is paused right now. The read-only demos are still available.` },
    { status: 503 }
  );
}
