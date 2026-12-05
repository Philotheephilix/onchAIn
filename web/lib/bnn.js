// RiskGuardV1 client — integer BNN risk model, live on Hedera testnet.
// Uses the live `predict(tuple)` ABI for a real on-chain verdict.
// `evaluate(uint64[3])` calls the frozen SentinelBNN on both Hedera and Sepolia
// for deterministic twin-chain comparison.

import { encodeFunctionData, decodeFunctionResult } from "viem";
import { RPC, CONTRACTS, riskGuardAbi, sentinelBnnAbi, BNN_CUTOFFS } from "@/lib/config";

// default to a valid admitted pair (category 0 = synthetic tokens 1/2) so predict() returns valid=true
const A1 = "0x0000000000000000000000000000000000000001";
const A2 = "0x0000000000000000000000000000000000000002";

export function zone(score) {
  if (score <= BNN_CUTOFFS.lower) return "safe"; // Allow
  if (score >= BNN_CUTOFFS.upper) return "risky"; // Risk
  return "defer";
}

// numeric: 11 uint16 features (see BNN_FEATURE_FIELDS). Returns the decoded verdict + raw evidence.
export async function predict(numeric, { tokenIn = A1, tokenOut = A2, chain = "hedera", signal } = {}) {
  const c = CONTRACTS.riskGuard;
  if (!c || !c.address) throw new Error("RiskGuard not deployed on " + chain);
  const data = encodeFunctionData({
    abi: riskGuardAbi,
    functionName: "predict",
    args: [{ numeric: numeric.map((n) => Number(n) & 0xffff), tokenIn, tokenOut }],
  });
  const res = await fetch(RPC[chain], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: c.address, data }, "latest"] }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "RPC error");
  const out = decodeFunctionResult({ abi: riskGuardAbi, functionName: "predict", data: json.result });
  const score = Number(out.score);
  return {
    modelId: out.modelId,
    score,
    margin: Number(out.margin),
    valid: Boolean(out.valid),
    decision: Number(out.decision),
    reason: Number(out.reason),
    zone: zone(score),
    calldata: data,
    raw: json.result,
    address: c.address,
    chain,
  };
}

const SENTINEL_CHAINS = {
  hedera: CONTRACTS.sentinelBnnHedera,
  sepolia: CONTRACTS.sentinelBnnSepolia,
};

async function evaluateSingle(words, chain, signal) {
  const c = SENTINEL_CHAINS[chain];
  if (!c || !c.address) throw new Error("SentinelBNN not deployed on " + chain);
  const data = encodeFunctionData({
    abi: sentinelBnnAbi,
    functionName: "evaluate",
    args: [words.map((w) => BigInt(w))],
  });
  const res = await fetch(RPC[chain], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: c.address, data }, "latest"] }),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${chain}: ${json.error.message || "RPC error"}`);
  const decoded = decodeFunctionResult({ abi: sentinelBnnAbi, functionName: "evaluate", data: json.result });
  return {
    score: Number(decoded[0]),
    raw: Number(decoded[1]),
    calldata: data,
    rawReturn: json.result,
    address: c.address,
    chain,
  };
}

export async function evaluateTwin(words, { signal } = {}) {
  const [hedera, sepolia] = await Promise.all([
    evaluateSingle(words, "hedera", signal),
    evaluateSingle(words, "sepolia", signal),
  ]);
  return {
    hedera,
    sepolia,
    rawMatch: hedera.rawReturn.toLowerCase() === sepolia.rawReturn.toLowerCase(),
  };
}
