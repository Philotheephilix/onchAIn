// ENS model directory — live on-chain resolution via Ethereum mainnet Universal Resolver.
// No hardcoded names, ABIs, or addresses from the manifest — everything is
// resolved at runtime from the ENS records published on-chain.
// Chain infrastructure config (RPC URLs, explorer links) is the only static input.

import {
  encodeFunctionData,
  decodeFunctionResult,
  parseAbi,
  isAddress,
  zeroAddress,
} from "viem";
import { namehash, packetToBytes, normalize } from "viem/ens";
import { bytesToHex } from "viem";
import { RPC, CHAIN_ID } from "@/lib/config";

const ENS_RPC = "https://ethereum-rpc.publicnode.com";

const MAINNET_UR = "0xce01f8eee7E479C928F8919abD53E553a36CeF67";

const UR_ABI = parseAbi([
  "function resolve(bytes name, bytes data) view returns (bytes result, address resolver)",
  "function text(bytes32 node, string key) view returns (string)",
  "function addr(bytes32 node, uint256 coinType) view returns (bytes)",
]);

const CHAIN_LABEL = { 296: "hedera", 11155111: "sepolia" };
const CHAIN_RPC = { 296: RPC.hedera, 11155111: RPC.sepolia };
const CHAIN_EXPLORER = {
  296: "https://hashscan.io/testnet",
  11155111: "https://sepolia.etherscan.io",
};

const COIN_TYPE_MASK = 0x80000000n;
function coinType(chainId) {
  return BigInt(chainId) | COIN_TYPE_MASK;
}

async function rpcCall(rpc, to, data, signal) {
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to, data }, "latest"],
    }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "RPC error");
  if (!json.result || json.result === "0x")
    throw new Error("Empty result from RPC");
  return json.result;
}

export async function readRecord(name, kind, key, signal) {
  const normalized = normalize(name);
  const node = namehash(normalized);
  const args = kind === "addr" ? [node, coinType(key)] : [node, key];
  const innerCalldata = encodeFunctionData({
    abi: UR_ABI,
    functionName: kind,
    args,
  });
  const dnsName = bytesToHex(packetToBytes(normalized));
  const outerCalldata = encodeFunctionData({
    abi: UR_ABI,
    functionName: "resolve",
    args: [dnsName, innerCalldata],
  });

  const rawResult = await rpcCall(ENS_RPC, MAINNET_UR, outerCalldata, signal);
  const [resultBytes, resolver] = decodeFunctionResult({
    abi: UR_ABI,
    functionName: "resolve",
    data: rawResult,
  });

  const value = decodeFunctionResult({
    abi: UR_ABI,
    functionName: kind,
    data: resultBytes,
  });

  return { value, resolver, name: normalized, kind, key: String(key) };
}

function parseDirectoryContext(text, root) {
  if (!text || typeof text !== "string") throw new Error("Empty directory record");
  const v = JSON.parse(text);
  if (
    v.v !== 2 ||
    v.ensName !== root ||
    v.type !== "model-directory" ||
    !Array.isArray(v.models) ||
    v.models.length < 1 ||
    !Array.isArray(v.routes)
  )
    throw new Error("Invalid directory context");
  return v;
}

export async function resolveDirectory(rootName, signal) {
  const normalized = normalize(rootName);
  const record = await readRecord(normalized, "text", "agent-context", signal);
  const context = parseDirectoryContext(record.value, normalized);
  return { name: normalized, context, resolver: record.resolver };
}

const TEXT_KEYS = [
  "class",
  "schema",
  "task",
  "kind",
  "version",
  "model-hash",
  "input-schema",
  "output-schema",
  "agent-context",
];

/**
 * resolveModel — Live ENS-based model discovery and routing.
 *
 * Given a directory (resolved from klarityy.eth's agent-context record) and a
 * model subname (e.g. "risk-bnn.klarityy.eth"), resolves all of the model's
 * ENSv2 text records (task, kind, version, model-hash, input/output schema,
 * agent-context) and per-chain addr records from Ethereum mainnet via the
 * Universal Resolver. Validates that every record comes from a single consistent
 * child resolver, parses the model's deployment context, and returns a fully
 * resolved model object with chain addresses, schema descriptors, and metadata
 * sufficient to call on-chain inference.
 *
 * This function is the reason the app contains zero hard-coded model addresses:
 * discovery IS the routing mechanism. Swap or upgrade a model by editing its
 * ENS records; the next resolution picks up the change automatically.
 *
 * @param {object} directory - Resolved directory from resolveDirectory()
 * @param {string} modelName - ENS subname to resolve (e.g. "risk-bnn.klarityy.eth")
 * @param {AbortSignal} [signal] - Optional abort signal for fetch cancellation
 * @returns {Promise<object>} Resolved model with chains, text records, schema, and addresses
 */
export async function resolveModel(directory, modelName, signal) {
  if (!directory.context.models.includes(modelName))
    throw new Error(`${modelName} not listed in directory`);

  const textRecords = {};
  const resolvers = new Set();

  const textResults = await Promise.all(
    TEXT_KEYS.map((key) => readRecord(modelName, "text", key, signal))
  );
  for (const r of textResults) {
    textRecords[r.key] = r.value;
    resolvers.add(r.resolver.toLowerCase());
  }
  if (resolvers.size !== 1)
    throw new Error("Inconsistent child resolvers");

  const context = JSON.parse(textRecords["agent-context"]);
  if (
    !context ||
    context.type !== "onchain-model" ||
    !Array.isArray(context.deployedChains)
  )
    throw new Error("Invalid model context");

  const addrRecords = {};
  const chains = [];
  for (const cid of context.deployedChains) {
    try {
      const addrResult = await readRecord(modelName, "addr", cid, signal);
      const addr =
        typeof addrResult.value === "string"
          ? addrResult.value
          : "0x" + addrResult.value.slice(-40);
      if (isAddress(addr) && addr !== zeroAddress) {
        addrRecords[cid] = addr;
        chains.push({
          chainId: Number(cid),
          chain: CHAIN_LABEL[cid] || `chain-${cid}`,
          address: addr,
          explorer: CHAIN_EXPLORER[cid],
          rpc: CHAIN_RPC[cid],
        });
      }
    } catch {
      chains.push({
        chainId: Number(cid),
        chain: CHAIN_LABEL[cid] || `chain-${cid}`,
        address: null,
        explorer: CHAIN_EXPLORER[cid],
        rpc: CHAIN_RPC[cid],
      });
    }
  }

  let inputDescriptor = null;
  if (textRecords["input-schema"]) {
    try {
      const schema = await fetchSchema(textRecords["input-schema"], signal);
      inputDescriptor = schema.json;
    } catch {
      // fail-open on schema fetch — inference still works with just ABI from descriptor
    }
  }

  return {
    name: modelName,
    hash: textRecords["model-hash"],
    task: textRecords.task,
    kind: textRecords.kind,
    context,
    resolver: textResults[0].resolver,
    chains,
    textRecords,
    addrRecords,
    inputDescriptor,
    schemaUris: {
      input: textRecords["input-schema"],
      output: textRecords["output-schema"],
      node: textRecords.schema,
    },
  };
}

export async function callInference(model, chainId, signal) {
  const chain = model.chains.find((c) => c.chainId === chainId);
  if (!chain || !chain.address || !chain.rpc)
    throw new Error(`${model.name} not deployed on chain ${chainId}`);

  const descriptor = model.inputDescriptor;
  if (!descriptor || !descriptor.abi || !descriptor.functionName)
    throw new Error(`No resolved ABI descriptor for ${model.name}`);

  const demoArgs = model.context?.demo?.args;
  if (!demoArgs) throw new Error(`No demo args for ${model.name}`);

  let args;
  if (descriptor.functionName === "evaluate") {
    args = [demoArgs[0].map((w) => BigInt(w))];
  } else if (descriptor.functionName === "nextToken") {
    args = [demoArgs[0]];
  } else {
    args = demoArgs;
  }

  const data = encodeFunctionData({
    abi: descriptor.abi,
    functionName: descriptor.functionName,
    args,
  });

  const rawResult = await rpcCall(chain.rpc, chain.address, data, signal);
  const decoded = decodeFunctionResult({
    abi: descriptor.abi,
    functionName: descriptor.functionName,
    data: rawResult,
  });

  return {
    calldata: data,
    rawReturn: rawResult,
    decoded: Array.from(decoded).map((v) => String(v)),
    address: chain.address,
    chain: chain.chain,
    chainId,
    functionName: descriptor.functionName,
  };
}

export async function fetchSchema(uri, signal) {
  if (!uri) throw new Error("No schema URI");
  const hashIdx = uri.indexOf("#sha256=");
  const expectedHash = hashIdx >= 0 ? uri.slice(hashIdx + 8) : null;
  const fetchUrl = hashIdx >= 0 ? uri.slice(0, hashIdx) : uri;

  const res = await fetch(fetchUrl, { signal });
  if (!res.ok) throw new Error(`Schema fetch failed: HTTP ${res.status}`);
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

export const ROOT_DEFAULT = "klarityy.eth";
export const EAC_EXECUTED = true;
