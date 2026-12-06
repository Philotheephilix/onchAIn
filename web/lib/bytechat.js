// ByteChatV20 client — on-chain INT8 transformer on Hedera testnet.
// Tokenizer + encoding are the byte-for-byte scheme used by the live contract's reference UI.
// nextToken/chat are `view` -> eth_call (no user gas; the node runs the forward pass, ~1 token/call).

import { RPC, CONTRACTS } from "@/lib/config";
import MERGES from "@/lib/bpe-merges.json";

const SELECTOR = "4779afa6"; // keccak256("nextToken(bytes)")[:4]

// Special tokens + vocab layout
export const ID_EOS = 0, ID_BOS = 1, ID_SEP = 2, ID_UNK = 3;
const BYTE_OFFSET = 4;
const MERGE_START = 260;
export const ACTUAL_VOCAB = 384;
export const MAX_Q_TOKENS = 8;
export const MAX_HISTORY = 96;
export const MAX_REPLY_TOKENS = 40;

// token id -> raw byte array (recursive expansion of merges)
const ID_TO_BYTES = {};
for (let b = 0; b < 256; b++) ID_TO_BYTES[BYTE_OFFSET + b] = [b];
MERGES.forEach(([a, b], i) => {
  ID_TO_BYTES[MERGE_START + i] = [...(ID_TO_BYTES[a] || []), ...(ID_TO_BYTES[b] || [])];
});

export function decodeTokenToText(id) {
  const bytes = ID_TO_BYTES[id];
  if (!bytes) return "";
  try { return new TextDecoder().decode(new Uint8Array(bytes)); }
  catch { return bytes.map((b) => String.fromCharCode(b)).join(""); }
}

export function bpeEncode(text) {
  if (!text) return [];
  let ids = Array.from(new TextEncoder().encode(text)).map((b) => BYTE_OFFSET + b);
  for (let rank = 0; rank < MERGES.length; rank++) {
    const [a, b] = MERGES[rank];
    const mergeId = MERGE_START + rank;
    const out = [];
    let i = 0;
    while (i < ids.length) {
      if (i < ids.length - 1 && ids[i] === a && ids[i + 1] === b) { out.push(mergeId); i += 2; }
      else { out.push(ids[i]); i++; }
    }
    ids = out;
  }
  return ids;
}

export function isEligible(id) {
  return id === ID_EOS || (id >= BYTE_OFFSET && id < ACTUAL_VOCAB);
}

// LE uint16 per token
export function encodeHistoryLE(ids) {
  const buf = new Uint8Array(ids.length * 2);
  for (let i = 0; i < ids.length; i++) { buf[i * 2] = ids[i] & 0xff; buf[i * 2 + 1] = (ids[i] >> 8) & 0xff; }
  return buf;
}
const toHex = (buf) => Array.from(buf).map((b) => b.toString(16).padStart(2, "0")).join("");

// ABI-encode nextToken(bytes)
export function encodeCalldata(historyBuf) {
  const len = historyBuf.length;
  const offset = "20".padStart(64, "0");
  const length = len.toString(16).padStart(64, "0");
  const padLen = Math.ceil(len / 32) * 64;
  return "0x" + SELECTOR + offset + length + toHex(historyBuf).padEnd(padLen, "0");
}

// decode (uint16 token, int32 logit)
export function decodeResult(hex) {
  const data = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (data.length < 128) throw new Error("short result");
  const tokenId = parseInt(data.slice(0, 64), 16);
  let logit = BigInt("0x" + data.slice(64, 128));
  if (logit >= 1n << 255n) logit -= 1n << 256n;
  return { tokenId, logit: Number(logit) };
}

async function ethCall(data, signal) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call",
    params: [{ to: CONTRACTS.byteChat.address, data }, "latest"] });
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      if (signal) signal.addEventListener("abort", () => ctrl.abort(), { once: true });
      const res = await fetch(RPC.hedera, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) { if ((res.status === 429 || res.status >= 500) && attempt < 2) { await wait((attempt + 1) * 800); continue; } throw new Error("HTTP " + res.status); }
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || "RPC error");
      return json.result;
    } catch (e) {
      if (e.name === "AbortError") throw new Error("CANCELLED");
      lastErr = e;
      if (attempt >= 2) throw e;
      await wait((attempt + 1) * 800);
    }
  }
  throw lastErr;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Build a valid history: [BOS] <prompt> [SEP] <answer-so-far>  (exactly one SEP, all < 384, <= MAX_HISTORY)
export function buildHistory(promptIds, answerIds = []) {
  const ids = [ID_BOS, ...promptIds.slice(0, MAX_Q_TOKENS), ID_SEP, ...answerIds];
  return ids;
}

// one on-chain step; returns the winning token + raw evidence
export async function nextToken(historyIds, signal) {
  const calldata = encodeCalldata(encodeHistoryLE(historyIds));
  const resultHex = await ethCall(calldata, signal);
  const { tokenId, logit } = decodeResult(resultHex);
  return { tokenId, logit, calldata, resultHex };
}

// Streaming generator: yields one step per on-chain call.
export async function* streamReply(prompt, { signal } = {}) {
  const promptIds = bpeEncode(prompt);
  const history = buildHistory(promptIds);
  let text = "";
  for (let step = 0; step < MAX_REPLY_TOKENS; step++) {
    if (history.length >= MAX_HISTORY) { yield { done: true, reason: "context", step, text }; return; }
    const { tokenId, logit, calldata, resultHex } = await nextToken(history, signal);
    if (tokenId === ID_EOS) { yield { done: true, reason: "eos", step, text }; return; }
    if (!isEligible(tokenId)) { yield { done: true, reason: "invalid", step, text }; return; }
    history.push(tokenId);
    const piece = decodeTokenToText(tokenId);
    text += piece;
    yield { done: false, step, tokenId, logit, piece, text, calldata, resultHex, historyLen: history.length };
  }
  yield { done: true, reason: "max", step: MAX_REPLY_TOKENS, text };
}
