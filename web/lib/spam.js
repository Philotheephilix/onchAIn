// On-chain BERT spam filter (Sepolia).
// The Hugging Face model mrm8488/bert-tiny-finetuned-sms-spam-detection, quantized to int8 and
// stored as 190 data contracts. OnchainBert.classify() runs the whole forward pass inside one
// eth_call. Tokenizing happens here in the browser with the model's own WordPiece vocab.

import { RPC } from "@/lib/config";

export const SPAM_MODEL = {
  address: "0xd7AEDdd4bD0A583E0f3b85ffCD6340232FEc728e",
  chain: "sepolia",
  hfRepo: "mrm8488/bert-tiny-finetuned-sms-spam-detection",
  hfRevision: "012e2681d92fa3f9be2ea08bd31cfa1db14599d2",
  blobSha256: "0xfe4ebcbb7e3469d40c7404e9b3a758db20cd113f2d15c5fe9525d07f3321cca4",
  chunks: 190,
  blobBytes: 4662272,
  labels: ["ham", "spam"],
  // eth_call gas cap on the Sepolia RPC; inputs longer than this many tokens run out of gas
  maxTokens: 92,
  callGas: 549_000_000,
};

const VOCAB_URL = `https://huggingface.co/${SPAM_MODEL.hfRepo}/resolve/${SPAM_MODEL.hfRevision}/vocab.txt`;

// Examples from the ucirvine/sms_spam dataset (held out from calibration).
export const SPAM_EXAMPLES = [
  { label: "Prize", text: "Camera - You are awarded a SiPix Digital Camera! call 09061221066 fromm landline. Delivery within 28 days." },
  { label: "Late night", text: "Not heard from U4 a while. Call me now am here all night with just my knickers on. Make me beg for it like U did last time 01223585236 XX Luv Nikiyu4.net" },
  { label: "Lunch", text: "U having lunch alone? I now so bored..." },
  { label: "Xmas", text: "Have you got Xmas radio times. If not i will get it now" },
];

/* ------------------------------------------------------------------ */
/*  WordPiece (BERT uncased) tokenizer                                 */
/* ------------------------------------------------------------------ */
let vocabPromise = null;

export function loadVocab() {
  if (!vocabPromise) {
    vocabPromise = fetch(VOCAB_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`Could not load the tokenizer vocab (HTTP ${r.status})`);
        return r.text();
      })
      .then((txt) => {
        const map = new Map();
        txt.split("\n").forEach((line, i) => {
          if (line.length) map.set(line, i);
        });
        return map;
      })
      .catch((e) => {
        vocabPromise = null;
        throw e;
      });
  }
  return vocabPromise;
}

const isPunct = (ch) => {
  const cp = ch.codePointAt(0);
  if ((cp >= 33 && cp <= 47) || (cp >= 58 && cp <= 64) || (cp >= 91 && cp <= 96) || (cp >= 123 && cp <= 126)) return true;
  return /\p{P}/u.test(ch);
};
const isCjk = (cp) =>
  (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x20000 && cp <= 0x2a6df) ||
  (cp >= 0x2a700 && cp <= 0x2b73f) || (cp >= 0x2b740 && cp <= 0x2b81f) || (cp >= 0x2b820 && cp <= 0x2ceaf) ||
  (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x2f800 && cp <= 0x2fa1f);

function basicTokens(text) {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === 0 || cp === 0xfffd || (/\p{C}/u.test(ch) && !"\t\n\r".includes(ch))) continue;
    if (" \t\n\r".includes(ch) || /\p{Zs}/u.test(ch)) out += " ";
    else if (isCjk(cp)) out += ` ${ch} `;
    else out += ch;
  }
  const toks = [];
  for (const raw of out.split(/\s+/).filter(Boolean)) {
    const w = raw.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
    let cur = "";
    for (const c of w) {
      if (isPunct(c)) {
        if (cur) toks.push(cur);
        toks.push(c);
        cur = "";
      } else {
        cur += c;
      }
    }
    if (cur) toks.push(cur);
  }
  return toks;
}

/** Returns { ids, pieces, truncated } with [CLS] ... [SEP], at most maxLen ids. */
export function tokenize(vocab, text, maxLen = SPAM_MODEL.maxTokens) {
  const CLS = vocab.get("[CLS]"), SEP = vocab.get("[SEP]"), UNK = vocab.get("[UNK]");
  const ids = [], pieces = [];
  for (const word of basicTokens(text)) {
    const chars = [...word];
    if (chars.length > 100) { ids.push(UNK); pieces.push("[UNK]"); continue; }
    const sub = [], subP = [];
    let start = 0, bad = false;
    while (start < chars.length) {
      let end = chars.length, found = null, piece = "";
      while (start < end) {
        piece = (start > 0 ? "##" : "") + chars.slice(start, end).join("");
        if (vocab.has(piece)) { found = vocab.get(piece); break; }
        end -= 1;
      }
      if (found == null) { bad = true; break; }
      sub.push(found); subP.push(piece);
      start = end;
    }
    if (bad) { ids.push(UNK); pieces.push("[UNK]"); }
    else { ids.push(...sub); pieces.push(...subP); }
  }
  const room = maxLen - 2;
  const truncated = ids.length > room;
  return {
    ids: [CLS, ...ids.slice(0, room), SEP],
    pieces: ["[CLS]", ...pieces.slice(0, room), "[SEP]"],
    truncated,
    fullLength: ids.length + 2,
  };
}

/* ------------------------------------------------------------------ */
/*  Contract call                                                      */
/* ------------------------------------------------------------------ */
const CLASSIFY_SELECTOR = "0x586099c7"; // classify(uint16[])
const word = (n) => BigInt(n).toString(16).padStart(64, "0");

export function encodeClassify(ids) {
  return CLASSIFY_SELECTOR + word(32) + word(ids.length) + ids.map(word).join("");
}

function decodeLogits(hex) {
  const d = hex.startsWith("0x") ? hex.slice(2) : hex;
  const n = Number(BigInt("0x" + d.slice(64, 128)));
  const out = [];
  for (let i = 0; i < n; i++) {
    let v = BigInt("0x" + d.slice(128 + i * 64, 192 + i * 64));
    if (v >= 1n << 255n) v -= 1n << 256n;
    out.push(Number(v) / 65536); // 16 fractional bits
  }
  return out;
}

/** Gas for one query, fitted to measurements on Sepolia (within 0.2% for 16-92 tokens). */
export function estimateGas(tokens) {
  return Math.round(31_382 * tokens * tokens + 2_920_511 * tokens + 3_521_087);
}

export async function classify(ids, { signal } = {}) {
  const data = encodeClassify(ids);
  const t0 = performance.now();
  const res = await fetch(RPC.sepolia, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "eth_call",
      params: [{ to: SPAM_MODEL.address, data, gas: "0x" + SPAM_MODEL.callGas.toString(16) }, "latest"],
    }),
    signal,
  });
  const json = await res.json();
  const ms = Math.round(performance.now() - t0);
  if (json.error) {
    const msg = json.error.message || "eth_call failed";
    if (/gas/i.test(msg)) {
      throw new Error(`The RPC refused the call: ${msg}. This page needs a Sepolia RPC that allows about ${Math.ceil(estimateGas(ids.length) / 1e6)}M gas per eth_call.`);
    }
    throw new Error(msg);
  }
  const logits = decodeLogits(json.result);
  const m = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - m));
  const tot = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / tot);
  const label = logits[1] > logits[0] ? 1 : 0;
  return { logits, probs, label, calldata: data, raw: json.result, ms, gas: estimateGas(ids.length) };
}
