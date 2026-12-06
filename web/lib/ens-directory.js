// ENS model directory — sourced from deployments/ens-live-directory.json
// (extracted to web/data/ for Next.js bundling).
// No hardcoded names, ABIs, or addresses — everything traces to the manifest.

import { encodeFunctionData, decodeFunctionResult } from "viem";
import { RPC } from "@/lib/config";
import manifest from "@/data/ens-directory.json";

const CHAIN_LABEL = { 296: "hedera", 11155111: "sepolia" };
const CHAIN_RPC = { 296: RPC.hedera, 11155111: RPC.sepolia };
const CHAIN_EXPLORER = {
  296: "https://hashscan.io/testnet",
  11155111: "https://sepolia.etherscan.io",
};

export const ROOT_NAME = manifest.root;
export const ROOT_RESOLVER = manifest.rootResolver;
export const SUBREGISTRY = manifest.subregistry;
export const RECORD_PUBLICATION_COMPLETE = manifest.recordPublicationComplete;
export const EAC_EXECUTED = manifest.eacExecuted;
export const DIRECTORY_CONTEXT = manifest.directoryContext;

function buildModel(m) {
  const textRecords = {};
  const addrRecords = {};
  for (const r of m.records) {
    if (r.kind === "text") textRecords[r.key] = r.value;
    if (r.kind === "addr") addrRecords[r.key] = r.value;
  }

  const deployedChains = m.context?.deployedChains || [];
  const chains = deployedChains.map((cid) => {
    const addr = addrRecords[cid] || m.plannedAddresses[cid] || null;
    return {
      chainId: Number(cid),
      chain: CHAIN_LABEL[cid] || `chain-${cid}`,
      address: addr,
      explorer: CHAIN_EXPLORER[cid],
      rpc: CHAIN_RPC[cid],
    };
  });

  return {
    name: m.name,
    hash: m.hash,
    task: m.task,
    kind: m.kind,
    resolver: m.resolver,
    context: m.context,
    chains,
    textRecords,
    addrRecords,
    input: m.input,
    output: m.output,
    schemaUris: m.schemaUris,
    ensBlockNumber: m.ensBlockNumber,
  };
}

export const MODELS = manifest.models.map(buildModel);

export const REAL_CALLS = manifest.realCalls.map((rc) => ({
  name: rc.name,
  chainId: rc.chainId,
  address: rc.address,
  functionName: rc.functionName,
  args: rc.args,
  calldata: rc.calldata,
  rawReturn: rc.rawReturn,
  decoded: rc.decoded,
  identity: rc.identity,
}));

export async function callInference(model, chainId, signal) {
  const chain = model.chains.find((c) => c.chainId === chainId);
  if (!chain || !chain.address || !chain.rpc)
    throw new Error(`${model.name} not deployed on chain ${chainId}`);

  const abi = model.input?.abi;
  const fnName = model.input?.functionName;
  if (!abi || !fnName) throw new Error(`No ABI for ${model.name}`);

  const demoArgs = model.context?.demo?.args;
  if (!demoArgs) throw new Error(`No demo args for ${model.name}`);

  let args;
  if (fnName === "evaluate") {
    args = [demoArgs[0].map((w) => BigInt(w))];
  } else if (fnName === "nextToken") {
    args = [demoArgs[0]];
  } else {
    args = demoArgs;
  }

  const data = encodeFunctionData({ abi, functionName: fnName, args });

  const res = await fetch(chain.rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: chain.address, data }, "latest"],
    }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "RPC error");

  const decoded = decodeFunctionResult({
    abi,
    functionName: fnName,
    data: json.result,
  });

  return {
    calldata: data,
    rawReturn: json.result,
    decoded: Array.from(decoded).map((v) => String(v)),
    address: chain.address,
    chain: chain.chain,
    chainId,
  };
}

export async function fetchSchema(uri, signal) {
  if (!uri) throw new Error("No schema URI");
  const hashIdx = uri.indexOf("#sha256=");
  const expectedHash = hashIdx >= 0 ? uri.slice(hashIdx + 8) : null;
  const fetchUrl = hashIdx >= 0 ? uri.slice(0, hashIdx) : uri;

  const res = await fetch(fetchUrl, { signal });
  if (!res.ok) throw new Error(`Schema fetch failed: ${res.status}`);
  const text = await res.text();

  if (expectedHash) {
    const buf = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (hex !== expectedHash)
      throw new Error(
        `Schema hash mismatch: got ${hex.slice(0, 16)}…, expected ${expectedHash.slice(0, 16)}…`
      );
  }

  return { json: JSON.parse(text), hash: expectedHash, uri };
}
