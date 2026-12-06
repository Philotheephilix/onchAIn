// Davinci AI client — on-chain INT8 transformer on Hedera testnet.
// BPE-268 tokenizer with ASCII encoding and rank-based merges.
// nextToken/chat are `view` -> eth_call (no user gas; the node runs the forward pass, ~1 token/call).

import { RPC, CONTRACTS } from "@/lib/config";

const SELECTOR = "4779afa6"; // keccak256("nextToken(bytes)")[:4]

// Special tokens + vocab layout
export const ID_EOS = 0, ID_BOS = 1, ID_ANSWER = 2, ID_UNK = 3;
const ASCII_START = 4;
const MERGE_START = 99;
export const ACTUAL_VOCAB = 268;
export const MAX_Q_TOKENS = 24;
export const MAX_HISTORY = 48;
export const MAX_REPLY_TOKENS = 24;

// 169 ranked merges: [idA, idB] in rank order
const MERGES = [[73,4],[87,4],[73,86],[88,83],[69,88],[4,71],[88,76],[80,73],[4,69],[77,82],[4,87],[73,82],[77,84],[73,111],[112,17],[79,110],[83,86],[102,114],[70,80],[73,72],[84,86],[4,72],[69,71],[4,81],[83,82],[4,74],[69,86],[71,17],[101,126],[83,72],[117,83],[105,99],[89,82],[69,87],[4,119],[76,103],[73,84],[69,82],[73,100],[122,99],[77,105],[91,139],[104,86],[141,93],[142,84],[143,102],[79,138],[4,77],[120,73],[83,89],[74,108],[147,149],[129,70],[73,80],[99,116],[99,74],[118,4],[88,100],[148,88],[89,71],[100,130],[93,124],[70,157],[72,100],[150,137],[106,135],[109,164],[107,87],[166,145],[144,5],[5,167],[69,161],[170,168],[71,134],[81,5],[82,83],[116,172],[22,20],[127,176],[22,21],[27,178],[21,25],[180,25],[181,29],[113,182],[127,179],[77,88],[20,22],[27,186],[27,187],[113,188],[4,75],[24,24],[24,28],[192,191],[113,193],[88,86],[89,86],[4,82],[136,72],[75,103],[106,199],[4,70],[73,99],[69,100],[153,87],[75,83],[91,134],[109,88],[207,198],[208,125],[209,72],[73,73],[108,4],[196,82],[90,101],[4,76],[72,73],[115,124],[132,154],[70,218],[77,85],[220,89],[131,221],[4,130],[75,77],[205,128],[82,74],[86,73],[88,77],[131,224],[201,213],[125,103],[117,204],[99,71],[135,231],[77,75],[83,81],[227,69],[229,232],[4,108],[239,88],[240,101],[241,74],[242,121],[4,237],[151,190],[183,230],[73,83],[73,93],[76,136],[76,88],[235,250],[77,115],[252,185],[253,160],[128,158],[255,101],[195,121],[133,256],[103,69],[71,79],[194,107],[152,80],[74,74],[249,75],[77,71],[123,257],[266,88]];

// token id -> text string (direct lookup, no recursive byte expansion)
const ID_TO_TEXT = {4:" ",5:"!",6:"\"",7:"#",8:"$",9:"%",10:"&",11:"'",12:"(",13:")",14:"*",15:"+",16:",",17:"-",18:".",19:"/",20:"0",21:"1",22:"2",23:"3",24:"4",25:"5",26:"6",27:"7",28:"8",29:"9",30:":",31:";",32:"<",33:"=",34:">",35:"?",36:"@",37:"A",38:"B",39:"C",40:"D",41:"E",42:"F",43:"G",44:"H",45:"I",46:"J",47:"K",48:"L",49:"M",50:"N",51:"O",52:"P",53:"Q",54:"R",55:"S",56:"T",57:"U",58:"V",59:"W",60:"X",61:"Y",62:"Z",63:"[",64:"\\",65:"]",66:"^",67:"_",68:"`",69:"a",70:"b",71:"c",72:"d",73:"e",74:"f",75:"g",76:"h",77:"i",78:"j",79:"k",80:"l",81:"m",82:"n",83:"o",84:"p",85:"q",86:"r",87:"s",88:"t",89:"u",90:"v",91:"w",92:"x",93:"y",94:"z",95:"{",96:"|",97:"}",98:"~",99:"e ",100:"s ",101:"er",102:"to",103:"at",104:" c",105:"th",106:"le",107:" a",108:"in",109:" s",110:"en",111:"ip",112:"eip",113:"eip-",114:"ken",115:"or",116:"token",117:"bl",118:"ed",119:"pr",120:" d",121:"ac",122:" m",123:"on",124:" f",125:"ar",126:"c-",127:"erc-",128:"od",129:"blo",130:"the ",131:"un",132:"as",133:" pr",134:"hat",135:"ep",136:"an",137:"es ",138:" me ",139:"ith",140:"with",141:" cr",142:" cry",143:" cryp",144:" crypto",145:"k me ",146:" i",147:" de",148:"ou",149:"fin",150:" defin",151:"blob",152:"el",153:"e token",154:"e f",155:"ed ",156:"ts ",157:"out",158:"uc",159:"s the ",160:"y f",161:"bout",162:"ds ",163:" defines ",164:"leep",165:" sleep",166:" as",167:" ask me ",168:" crypto!",169:"! ask me ",170:"about",171:"about crypto!",172:"chat",173:"m!",174:"no",175:"tokenchat",176:"20",177:"erc-20",178:"21",179:"721",180:"15",181:"155",182:"1559",183:"eip-1559",184:"erc-721",185:"it",186:"02",187:"702",188:"7702",189:"eip-7702",190:" g",191:"44",192:"48",193:"4844",194:"eip-4844",195:"tr",196:"ur",197:" n",198:"and",199:"gat",200:"legat",201:" b",202:"ee ",203:"as ",204:"e tokens",205:"go",206:"what",207:" st",208:" stand",209:" standar",210:" standard",211:"ee",212:"in ",213:"urn",214:"ver",215:" h",216:"de",217:"or f",218:"ase f",219:"base f",220:"iq",221:"iqu",222:"uniqu",223:" the ",224:"gi",225:"good",226:"nf",227:"re",228:"ti",229:"ungi",230:" burn",231:"arat",232:"ble tokens",233:"e c",234:"eparat",235:"ig",236:"om",237:"rea",238:"ungible tokens",239:" in",240:" int",241:" inter",242:" interf",243:" interfac",244:" rea",245:"blob g",246:"eip-1559 burn",247:"eo",248:"ey",249:"han",250:"ht",251:"ight",252:"ior",253:"iorit",254:"iority f",255:"oduc",256:"oducer",257:"trac",258:" producer",259:"ata",260:"ck",261:"eip-4844 a",262:"ell",263:"ff",264:"hang",265:"ic",266:"ontrac",267:"ontract"};

// Merge rank lookup: "idA,idB" -> rank index
const MERGE_RANK = new Map();
MERGES.forEach(([a, b], i) => MERGE_RANK.set(a + "," + b, i));

function normalize(text) {
  text = text.toLowerCase();
  text = Array.from(text).map((ch) => {
    const c = ch.charCodeAt(0);
    return c >= 0x20 && c <= 0x7e ? ch : "?";
  }).join("");
  text = text.replace(/\s+/g, " ").trim();
  return text;
}

export function decodeTokenToText(id) {
  return ID_TO_TEXT[id] || "";
}

export function bpeEncode(text) {
  if (!text) return [];
  const norm = normalize(text);
  if (!norm) return [];
  let ids = Array.from(norm).map((ch) => ch.charCodeAt(0) - 0x20 + ASCII_START);

  let changed = true;
  while (changed && ids.length > 1) {
    changed = false;
    let bestRank = Infinity, bestIdx = -1;
    for (let i = 0; i < ids.length - 1; i++) {
      const rank = MERGE_RANK.get(ids[i] + "," + ids[i + 1]);
      if (rank !== undefined && rank < bestRank) { bestRank = rank; bestIdx = i; }
    }
    if (bestIdx >= 0) {
      ids = [...ids.slice(0, bestIdx), MERGE_START + bestRank, ...ids.slice(bestIdx + 2)];
      changed = true;
    }
  }
  return ids;
}

export function isEligible(id) {
  return id === ID_EOS || (id >= ASCII_START && id < ACTUAL_VOCAB);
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

const HEDERA_RPCS = [
  RPC.hedera,
  "https://296.rpc.thirdweb.com",
];
let rpcIdx = 0;

async function ethCall(data, signal) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call",
    params: [{ to: CONTRACTS.byteChat.address, data }, "latest"] });
  let lastErr;
  for (let attempt = 0; attempt < HEDERA_RPCS.length; attempt++) {
    const rpc = HEDERA_RPCS[(rpcIdx + attempt) % HEDERA_RPCS.length];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      if (signal) signal.addEventListener("abort", () => ctrl.abort(), { once: true });
      const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) {
        if (res.status === 429 || res.status >= 500) {
          rpcIdx = (rpcIdx + attempt + 1) % HEDERA_RPCS.length;
          continue;
        }
        throw new Error("HTTP " + res.status);
      }
      const json = await res.json();
      if (json.error) {
        const msg = json.error.message || "";
        if (/rate|limit|throttl/i.test(msg)) { rpcIdx = (rpcIdx + attempt + 1) % HEDERA_RPCS.length; continue; }
        throw new Error(msg || "RPC error");
      }
      rpcIdx = (rpcIdx + attempt) % HEDERA_RPCS.length;
      return json.result;
    } catch (e) {
      if (e.name === "AbortError") throw new Error("CANCELLED");
      lastErr = e;
      if (attempt >= HEDERA_RPCS.length - 1) throw e;
    }
  }
  throw lastErr;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Build a valid history: [BOS] <prompt> [ANSWER] <answer-so-far>
export function buildHistory(promptIds, answerIds = []) {
  const ids = [ID_BOS, ...promptIds.slice(0, MAX_Q_TOKENS), ID_ANSWER, ...answerIds];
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
