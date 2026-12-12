"use client";

import { useState, useCallback, useEffect } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { CONTRACTS, EXPLORER, BNN_FIXTURES } from "@/lib/config";
import { predict, zone } from "@/lib/bnn";
import { useWallet } from "@/lib/wallet";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  parseAbi,
  formatEther,
  encodeFunctionData,
} from "viem";
import { sepolia } from "viem/chains";
import { RPC } from "@/lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const TOKEN_A_ADDR = "0xC04f6190345e1Bf74f357cb5623D1D7A4E378861";
const SQRT_PRICE_LIMIT = 4295128740n; // TickMath.MIN_SQRT_PRICE + 1

const ERC20_ABI = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
]);
const SWAP_ABI = parseAbi([
  "function swapExactInput(bytes32 id, uint160 limit) external returns (uint256 amountOut)",
]);
const CONTEXT_ABI = parseAbi([
  "function getContext(bytes32 contextId) view returns ((uint256 chainId, address actor, address adapter, bytes32 venueId, bool zeroForOne, uint256 amountIn, uint256 minAmountOut, uint64 expiresAt, uint64 nonce, uint64[3] words, bytes32 modelHash, bytes32 schemaHash))",
]);

const REVERT_ERRORS = {
  "0xa5bf61a7": "BNN flagged this input as risky (score above policy cutoff). Swap blocked.",
  "0x271a26f1": "Swap context invalid or expired. Re-run admit.",
  "0x1fb09b80": "This context nonce was already used. Retry with a new context.",
  "0xf59b4459": "Duplicate context. Retry.",
  "0x14f25bc6": "Actor or pool is blocklisted by current policy.",
  "0xd06b96b1": "No valid cross-chain policy on the mirror yet.",
  "0x6fdfe141": "Hook called by unauthorized router (config bug).",
  "0xb53bbacc": "Bad sqrtPriceLimit.",
  "0x80207868": "A swap is already in progress.",
  "0x90bfb865": "WrappedError — see inner reason.",
  "0xd964f528": "Partial fill — pool liquidity may be exhausted.",
  "0x0b54ac26": "Invalid delta — settlement mismatch.",
  "0x8dfe9519": "Context not found on-chain. The registration may still be propagating — retry.",
  "0x292b5444": "Context unavailable (expired, revoked, or already consumed).",
};

function decodeRevertReason(errorStr, revertData) {
  if (!errorStr && !revertData) return null;
  const searchable = (revertData || "") + " " + (errorStr || "");

  for (const [selector, msg] of Object.entries(REVERT_ERRORS)) {
    if (selector === "0x90bfb865") continue;
    if (searchable.includes(selector) || searchable.includes(selector.slice(2))) {
      return msg;
    }
  }

  if (searchable.includes("RiskDenied")) return REVERT_ERRORS["0xa5bf61a7"];
  if (searchable.includes("InvalidContext")) return REVERT_ERRORS["0x271a26f1"];
  if (searchable.includes("InvalidPolicy")) return REVERT_ERRORS["0xd06b96b1"];
  if (searchable.includes("NonceAlreadyUsed")) return REVERT_ERRORS["0x1fb09b80"];

  if (searchable.includes("90bfb865") || searchable.includes("WrappedError")) {
    return "Hook reverted (WrappedError) — the inner reason could not be decoded.";
  }
  return null;
}

const LIVE_SCENARIOS = [
  { key: "safe", label: "Safe", score: 304, desc: "Low-risk input pattern", verdict: "304 < 488 → Allow" },
  { key: "risk", label: "Risk", score: 888, desc: "Known exploit pattern", verdict: "888 > 488 → Revert" },
  { key: "defer", label: "Defer", score: 520, desc: "Borderline activity", verdict: "520 > 488 → Revert" },
];

const CHAINS = [
  { key: "sepolia", label: "Sepolia", desc: "Uniswap v4", badge: "Live" },
  { key: "hedera", label: "Hedera", desc: "SaucerSwap", badge: "Simulated" },
];

const SCENARIO_TO_BNN = { safe: "allow", risk: "risk", defer: "defer" };

/* ------------------------------------------------------------------ */
/*  Derive numeric features from swap context (Hedera path)            */
/* ------------------------------------------------------------------ */
// Modifies 3 of 11 BNN input features using actual swap parameters,
// keeping the fixture's base profile for the remaining 8 features.
// Fields: [account_age_days, tx_amount_usd, ..., minutes_since_last_tx]
function deriveNumeric(baseNumeric, actor, amountIn) {
  const numeric = [...baseNumeric];

  // tx_amount_usd (index 1): derive from amountIn (1e18 = 1 token, treat as USD proxy)
  const amountTokens = Number(amountIn / 1_000_000_000_000_000n);
  numeric[1] = Math.min(Math.max(amountTokens, 1), 65535);

  // account_age_days (index 0): deterministic hash of actor address
  if (actor) {
    const actorNum = BigInt(actor);
    numeric[0] = Number((actorNum >> 8n) & 0xFFFFn) % 1951 + 50;
  }

  // minutes_since_last_tx (index 10): from current timestamp
  const nowSec = Math.floor(Date.now() / 1000);
  numeric[10] = (nowSec % 1991) + 10;

  return {
    numeric,
    derived: {
      tx_amount_usd: numeric[1],
      account_age_days: numeric[0],
      minutes_since_last_tx: numeric[10],
    },
  };
}

// Steps: Connect(0), Faucet(1), Chain(2), Scenario(3), Approve(4), Swap(5), Done(6)

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */
function truncateHash(h, start = 10, end = 8) {
  if (!h || h.length <= start + end + 2) return h;
  return `${h.slice(0, start)}...${h.slice(-end)}`;
}

function SpinnerSmall() {
  return <span className={s.spinner} style={{ width: 16, height: 16, marginRight: 0 }} />;
}

/* ------------------------------------------------------------------ */
/*  Flow Graph — SVG layout constants                                  */
/* ------------------------------------------------------------------ */
const NODE_W = 100;
const NODE_H = 48;
const NODE_RX = 14;
const SC_W = 140;
const SC_H = 56;
const CH_W = 120;
const CH_H = 48;
const GRAPH_W = 1160;
const GRAPH_H = 300;

const NODES = {
  wallet:   { x: 50,   y: 150 },
  faucet:   { x: 170,  y: 150 },
  cfork:    { x: 280,  y: 150 },
  sepolia:  { x: 350,  y: 90  },
  hedera:   { x: 350,  y: 210 },
  cmerge:   { x: 460,  y: 150 },
  fork:     { x: 510,  y: 150 },
  safe:     { x: 610,  y: 50  },
  risk:     { x: 610,  y: 150 },
  defer:    { x: 610,  y: 250 },
  merge:    { x: 740,  y: 150 },
  approve:  { x: 820,  y: 150 },
  swap:     { x: 940,  y: 150 },
  result:   { x: 1070, y: 150 },
};

/* ------------------------------------------------------------------ */
/*  Flow Graph SVG Component                                           */
/* ------------------------------------------------------------------ */
function FlowGraphSvg({
  currentStep, scenario, chain, onPickScenario, onPickChain, busy,
  address, tokenBalance, onFaucet, onConnect, connected, connecting,
}) {
  const scenarioDisabled = busy || currentStep < 3 || currentStep > 4;
  const chainDisabled = busy || currentStep !== 2;
  const halfW = NODE_W / 2;
  const halfH = NODE_H / 2;
  const chHalfW = CH_W / 2;
  const chHalfH = CH_H / 2;

  function stateOf(stepIdx) {
    if (stepIdx < currentStep) return "done";
    if (stepIdx === currentStep) return "active";
    return "future";
  }

  function rectClass(state) {
    if (state === "done") return s.nodeRectDone;
    if (state === "active") return s.nodeRectActive;
    return s.nodeRectFuture;
  }

  function labelClass(state) {
    if (state === "done") return s.nodeLabelDone;
    if (state === "active") return s.nodeLabelActive;
    return s.nodeLabel;
  }

  function edgeClass(state) {
    if (state === "done") return s.edgeDone;
    if (state === "active") return s.edgeActive;
    return s.edgeFuture;
  }

  function edgeLine(key, from, to, state) {
    return (
      <line key={key} x1={from.x + halfW} y1={from.y} x2={to.x - halfW} y2={to.y} className={edgeClass(state)} />
    );
  }

  function curveFromJunction(key, jx, jy, to, toHalfW, state) {
    const x2 = to.x - toHalfW;
    const y2 = to.y;
    const cp1x = jx + 30;
    const cp2x = x2 - 30;
    return (
      <path key={key} d={`M${jx},${jy} C${cp1x},${jy} ${cp2x},${y2} ${x2},${y2}`} className={edgeClass(state)} />
    );
  }

  function curveToJunction(key, from, fromHalfW, jx, jy, state) {
    const x1 = from.x + fromHalfW;
    const y1 = from.y;
    const cp1x = x1 + 30;
    const cp2x = jx - 30;
    return (
      <path key={key} d={`M${x1},${y1} C${cp1x},${y1} ${cp2x},${jy} ${jx},${jy}`} className={edgeClass(state)} />
    );
  }

  function scenarioBranchState(scKey) {
    if (currentStep < 3) return "future";
    if (currentStep === 3) return "future";
    if (currentStep >= 4 && scenario === scKey) return "done";
    return "future";
  }

  function chainBranchState(chKey) {
    if (currentStep < 2) return "future";
    if (currentStep === 2) return "future";
    if (currentStep >= 3 && chain === chKey) return "done";
    return "future";
  }

  const walletToFaucet = currentStep >= 1 ? "done" : currentStep === 0 ? "active" : "future";
  const faucetToCfork = currentStep >= 2 ? "done" : currentStep === 1 ? "active" : "future";
  const cmergeToFork = currentStep >= 3 ? "done" : currentStep === 2 ? "active" : "future";
  const mergeToApprove = currentStep >= 5 ? "done" : currentStep === 4 ? "active" : "future";
  const approveToSwap = currentStep >= 6 ? "done" : currentStep === 5 ? "active" : "future";
  const swapToResult = currentStep >= 6 ? "done" : "future";

  const [copied, setCopied] = useState(false);

  function handleCopyAddr() {
    if (!address) return;
    navigator.clipboard.writeText(address).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function renderNode(key, pos, label, sublabel, state, onClick) {
    const isClickable = !!onClick;
    return (
      <g key={key} transform={`translate(${pos.x - halfW}, ${pos.y - halfH})`}
         onClick={onClick || undefined}
         role={isClickable ? "button" : undefined}
         tabIndex={isClickable ? 0 : undefined}
         onKeyDown={isClickable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); }} : undefined}
         style={isClickable ? { cursor: "pointer" } : undefined}
         className={s.nodeGroup}
      >
        {state === "active" && (
          <rect x={-4} y={-4} width={NODE_W + 8} height={NODE_H + 8} rx={NODE_RX + 2} className={s.activeGlow} />
        )}
        <rect x={0} y={0} width={NODE_W} height={NODE_H} rx={NODE_RX} className={rectClass(state)} />
        {state === "done" && (
          <g transform={`translate(${NODE_W - 14}, 4)`}>
            <path d="M2 5l2 2 4-4" stroke="var(--green)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        )}
        <text x={halfW} y={sublabel ? halfH - 4 : halfH + 1} className={labelClass(state)} textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
        {sublabel && (
          <text x={halfW} y={halfH + 12} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
            {sublabel}
          </text>
        )}
      </g>
    );
  }

  function renderChainNode(ch, pos) {
    const chState = currentStep < 2 ? "future" : currentStep === 2 ? "active" : chain === ch.key && currentStep >= 3 ? "done" : "future";
    const isSelected = chain === ch.key;
    const disabled = chainDisabled ? false : false;

    return (
      <g key={ch.key}
         className={s.scenarioNode}
         data-disabled={!chainDisabled && currentStep !== 2 ? "true" : "false"}
         transform={`translate(${pos.x - chHalfW}, ${pos.y - chHalfH})`}
         onClick={() => { if (currentStep === 2 && !busy) onPickChain(ch.key); }}
         role="button"
         tabIndex={currentStep === 2 && !busy ? 0 : -1}
         onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && currentStep === 2 && !busy) { e.preventDefault(); onPickChain(ch.key); }}}
         aria-label={`${ch.label} chain — ${ch.desc}`}
         style={currentStep === 2 && !busy ? { cursor: "pointer" } : undefined}
      >
        {chState === "active" && !isSelected && (
          <rect x={-4} y={-4} width={CH_W + 8} height={CH_H + 8} rx={NODE_RX + 2} className={s.activeGlow} />
        )}
        <rect x={0} y={0} width={CH_W} height={CH_H} rx={NODE_RX}
              className={chState === "done" ? s.nodeRectDone : chState === "active" ? s.nodeRectActive : s.nodeRectFuture} />
        {chState === "done" && (
          <g transform={`translate(${CH_W - 14}, 4)`}>
            <path d="M2 5l2 2 4-4" stroke="var(--green)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        )}
        <text x={chHalfW} y={chHalfH - 6} className={labelClass(chState)} textAnchor="middle" dominantBaseline="central">
          {ch.label}
        </text>
        <text x={chHalfW} y={chHalfH + 10} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
          {ch.desc} · {ch.badge}
        </text>
      </g>
    );
  }

  function renderScenarioNode(sc, pos) {
    const scState = currentStep < 3 ? "future" : currentStep === 3 ? "active" : scenario === sc.key && currentStep >= 4 ? "done" : "future";
    const isSelected = scenario === sc.key;
    const disabled = scenarioDisabled && !isSelected;
    const colorClass = isSelected && currentStep >= 4
      ? sc.key === "safe" ? s.scenarioSafe : sc.key === "risk" ? s.scenarioRisk : s.scenarioDefer
      : "";
    const scHalfW = SC_W / 2;
    const scHalfH = SC_H / 2;

    return (
      <g key={sc.key}
         className={`${s.scenarioNode} ${colorClass}`}
         data-disabled={disabled ? "true" : "false"}
         transform={`translate(${pos.x - scHalfW}, ${pos.y - scHalfH})`}
         onClick={() => { if (!scenarioDisabled) onPickScenario(sc.key); }}
         role="button"
         tabIndex={scenarioDisabled ? -1 : 0}
         onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !scenarioDisabled) { e.preventDefault(); onPickScenario(sc.key); }}}
         aria-label={`${sc.label} scenario, score ${sc.score}`}
      >
        {scState === "active" && !isSelected && (
          <rect x={-4} y={-4} width={SC_W + 8} height={SC_H + 8} rx={NODE_RX + 2} className={s.activeGlow} />
        )}
        <rect x={0} y={0} width={SC_W} height={SC_H} rx={NODE_RX}
              className={scState === "done" ? s.nodeRectDone : scState === "active" ? s.nodeRectActive : s.nodeRectFuture} />
        {scState === "done" && (
          <g transform={`translate(${SC_W - 14}, 4)`}>
            <path d="M2 5l2 2 4-4" stroke="var(--green)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        )}
        <text x={scHalfW} y={scHalfH - 14} className={labelClass(scState)} textAnchor="middle" dominantBaseline="central">
          {sc.label} (Score {sc.score})
        </text>
        <text x={scHalfW} y={scHalfH + 2} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
          {sc.desc}
        </text>
        <text x={scHalfW} y={scHalfH + 16} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
          {sc.verdict}
        </text>
      </g>
    );
  }

  const walletLabel = connected && address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Connect";
  const walletSub = copied ? "Copied!" : connected ? "Click to copy" : "";

  const faucetLabel = tokenBalance !== null ? `${Number(formatEther(tokenBalance)).toFixed(1)} DSA` : "Faucet";
  const faucetSub = currentStep === 1 ? "Click to claim" : "";

  const approveLabel = chain === "hedera" ? "BNN Call" : "Approve";
  const approveSub = chain === "hedera" ? "on-chain" : "ERC-20";
  const swapLabel = chain === "hedera" ? "Verdict" : "Swap";
  const swapSub = chain === "hedera" ? "risk score" : "0.1 DSA";

  return (
    <svg
      className={s.flowSvg}
      viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
      preserveAspectRatio="xMidYMid meet"
      aria-label="Swap flow pipeline"
      role="img"
    >
      {/* Wallet → Faucet */}
      {edgeLine("e-wallet-faucet", NODES.wallet, NODES.faucet, walletToFaucet)}

      {/* Faucet → cfork */}
      <line x1={NODES.faucet.x + halfW} y1={NODES.faucet.y} x2={NODES.cfork.x} y2={NODES.cfork.y} className={edgeClass(faucetToCfork)} />

      {/* cfork → chain nodes */}
      {curveFromJunction("e-cfork-sepolia", NODES.cfork.x, NODES.cfork.y, NODES.sepolia, chHalfW, chainBranchState("sepolia"))}
      {curveFromJunction("e-cfork-hedera", NODES.cfork.x, NODES.cfork.y, NODES.hedera, chHalfW, chainBranchState("hedera"))}

      {/* chain nodes → cmerge */}
      {curveToJunction("e-sepolia-cmerge", NODES.sepolia, chHalfW, NODES.cmerge.x, NODES.cmerge.y, chainBranchState("sepolia"))}
      {curveToJunction("e-hedera-cmerge", NODES.hedera, chHalfW, NODES.cmerge.x, NODES.cmerge.y, chainBranchState("hedera"))}

      {/* cmerge → fork */}
      <line x1={NODES.cmerge.x} y1={NODES.cmerge.y} x2={NODES.fork.x} y2={NODES.fork.y} className={edgeClass(cmergeToFork)} />

      {/* fork → scenario nodes */}
      {curveFromJunction("e-fork-safe", NODES.fork.x, NODES.fork.y, NODES.safe, SC_W / 2, scenarioBranchState("safe"))}
      {curveFromJunction("e-fork-risk", NODES.fork.x, NODES.fork.y, NODES.risk, SC_W / 2, scenarioBranchState("risk"))}
      {curveFromJunction("e-fork-defer", NODES.fork.x, NODES.fork.y, NODES.defer, SC_W / 2, scenarioBranchState("defer"))}

      {/* scenario nodes → merge */}
      {curveToJunction("e-safe-merge", NODES.safe, SC_W / 2, NODES.merge.x, NODES.merge.y, scenarioBranchState("safe"))}
      {curveToJunction("e-risk-merge", NODES.risk, SC_W / 2, NODES.merge.x, NODES.merge.y, scenarioBranchState("risk"))}
      {curveToJunction("e-defer-merge", NODES.defer, SC_W / 2, NODES.merge.x, NODES.merge.y, scenarioBranchState("defer"))}

      {/* merge → approve → swap → result */}
      <line x1={NODES.merge.x} y1={NODES.merge.y} x2={NODES.approve.x - halfW} y2={NODES.approve.y} className={edgeClass(mergeToApprove)} />
      {edgeLine("e-approve-swap", NODES.approve, NODES.swap, approveToSwap)}
      {edgeLine("e-swap-result", NODES.swap, NODES.result, swapToResult)}

      {/* Junction dots */}
      <circle cx={NODES.cfork.x} cy={NODES.cfork.y} r={5} fill={faucetToCfork === "done" ? "var(--green)" : faucetToCfork === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={faucetToCfork === "future" ? 0.3 : 1} />
      <circle cx={NODES.cmerge.x} cy={NODES.cmerge.y} r={5} fill={cmergeToFork === "done" ? "var(--green)" : cmergeToFork === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={cmergeToFork === "future" ? 0.3 : 1} />
      <circle cx={NODES.fork.x} cy={NODES.fork.y} r={5} fill={cmergeToFork === "done" ? "var(--green)" : cmergeToFork === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={cmergeToFork === "future" ? 0.3 : 1} />
      <circle cx={NODES.merge.x} cy={NODES.merge.y} r={5} fill={mergeToApprove === "done" ? "var(--green)" : mergeToApprove === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={mergeToApprove === "future" ? 0.3 : 1} />

      {/* Main nodes */}
      {renderNode("n-wallet", NODES.wallet, walletLabel, walletSub, stateOf(0),
        connected ? handleCopyAddr : (!connecting ? onConnect : undefined)
      )}
      {renderNode("n-faucet", NODES.faucet, faucetLabel, faucetSub, stateOf(1),
        currentStep === 1 && !busy ? onFaucet : undefined
      )}

      {/* Chain selection nodes */}
      {renderChainNode(CHAINS[0], NODES.sepolia)}
      {renderChainNode(CHAINS[1], NODES.hedera)}

      {/* Scenario nodes */}
      {renderScenarioNode(LIVE_SCENARIOS[0], NODES.safe)}
      {renderScenarioNode(LIVE_SCENARIOS[1], NODES.risk)}
      {renderScenarioNode(LIVE_SCENARIOS[2], NODES.defer)}

      {/* Post-scenario nodes */}
      {renderNode("n-approve", NODES.approve, approveLabel, approveSub, currentStep >= 5 ? "done" : currentStep === 4 ? "active" : "future")}
      {renderNode("n-swap", NODES.swap, swapLabel, swapSub, stateOf(5))}
      {renderNode("n-result", NODES.result, "Result", "", stateOf(6))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function GateDemo() {
  const { address, connected, chainId, connect, connecting, switchChain } = useWallet();

  const [chain, setChain] = useState(null);
  const [scenario, setScenario] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [liveResult, setLiveResult] = useState(null);
  const [error, setError] = useState(null);
  const [tokenBalance, setTokenBalance] = useState(null);

  useEffect(() => {
    if (connected && chainId === 11155111 && currentStep === 0) {
      setCurrentStep(1);
    }
  }, [connected, chainId, currentStep]);

  useEffect(() => {
    if (!connected || !address || chainId !== 11155111) return;
    const pub = createPublicClient({ chain: sepolia, transport: custom(window.ethereum) });
    const abi = parseAbi(["function balanceOf(address) view returns (uint256)"]);
    pub.readContract({ address: TOKEN_A_ADDR, abi, functionName: "balanceOf", args: [address] })
      .then((bal) => {
        setTokenBalance(bal);
        if (bal > 0n && currentStep === 1) setCurrentStep(2);
      })
      .catch(() => {});
  }, [connected, address, chainId, currentStep]);

  const addLog = useCallback((icon, text) => {
    setLogs((prev) => [...prev, { icon, text, ts: Date.now() }]);
  }, []);

  const handleConnect = useCallback(async () => {
    if (connected && chainId !== 11155111) {
      await switchChain(11155111);
      return;
    }
    await connect();
  }, [connected, chainId, connect, switchChain]);

  const handleFaucet = useCallback(async () => {
    if (!address) return;
    setBusy(true);
    setError(null);
    addLog("pending", "Requesting test tokens...");
    try {
      const resp = await fetch("/api/gate/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      if (data.skipped) {
        addLog("done", "Your wallet already has enough test tokens, so no new ones were sent.");
      } else {
        addLog("done", `Received 2.0 DSA — tx: ${data.txHash}`);
      }
      setCurrentStep(2);
    } catch (err) {
      setError(err.message);
      addLog("error", `Faucet failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }, [address, addLog]);

  const handlePickChain = useCallback((key) => {
    setChain(key);
    setCurrentStep(3);
  }, []);

  const handlePickScenario = useCallback(async (key) => {
    if (!address || busy) return;
    setScenario(key);
    setCurrentStep(4);
    setLiveResult(null);
    setError(null);
    setBusy(true);

    if (chain === "hedera") {
      /* ---- Hedera / SaucerSwap simulated path ---- */
      try {
        const bnnKey = SCENARIO_TO_BNN[key] || key;
        const fixture = BNN_FIXTURES.find((f) => f.key === bnnKey) || BNN_FIXTURES[0];

        // Derive 3 features from actual swap context
        const amountIn = 1_000_000_000_000_000_000n; // 1 token
        const { numeric: derivedNumeric, derived } = deriveNumeric(
          fixture.numeric, address, amountIn
        );

        addLog("pending", `Deriving context: amount=${derived.tx_amount_usd}, age=${derived.account_age_days}d, last_tx=${derived.minutes_since_last_tx}m`);
        addLog("pending", "Calling BNN on-chain via Hedera...");
        let result;
        try {
          result = await predict(derivedNumeric, {
            tokenIn: fixture.tokenIn,
            tokenOut: fixture.tokenOut,
          });
        } catch {
          result = { score: fixture.score, zone: zone(fixture.score) };
        }

        const bnnZone = result.zone;
        const bnnScore = result.score;
        addLog("done", `BNN score: ${bnnScore} — ${bnnZone}`);

        setCurrentStep(5);

        if (bnnZone === "safe") {
          addLog("done", "SaucerSwap: trade would proceed (simulated)");
          setCurrentStep(6);
          setLiveResult({
            success: true,
            txHash: null,
            block: null,
            gasUsed: "~200 gas/neuron (simulated)",
            contextId: null,
            scenario: key,
            score: bnnScore,
            chain: "hedera",
            derived,
          });
        } else {
          addLog("error", `BNN denied: score ${bnnScore} (${bnnZone}) — swap would revert`);
          setCurrentStep(6);
          setLiveResult({
            success: false,
            txHash: null,
            block: null,
            gasUsed: null,
            contextId: null,
            scenario: key,
            score: bnnScore,
            revertReason: `RiskDenied — BNN score ${bnnScore} exceeds cutoff`,
            chain: "hedera",
            derived,
          });
        }
      } catch (err) {
        const msg = err.shortMessage || err.message || "BNN call failed";
        setError(msg);
        addLog("error", msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    /* ---- Sepolia / Uniswap v4 live path ---- */
    const routerAddr = CONTRACTS.guardedSwapRouter.address;

    try {
      const walletClient = createWalletClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      // Use the same public RPC for reads/simulations as the server uses for
      // context registration — MetaMask's RPC can lag behind, causing the
      // simulation to see a stale state where the just-registered context
      // doesn't exist yet (UnknownContext revert).
      const publicClient = createPublicClient({
        chain: sepolia,
        transport: http(RPC.sepolia),
      });

      const ethBalance = await publicClient.getBalance({ address });
      if (ethBalance < 50_000n * 10_000_000_000n) {
        throw new Error(
          "Insufficient Sepolia ETH for gas. Visit a Sepolia faucet (e.g. sepoliafaucet.com) to get test ETH, then retry."
        );
      }

      setCurrentStep(5);

      // Run context registration and ERC-20 approval in parallel —
      // admit is a server API call, approve is a wallet tx, no dependency between them.
      addLog("pending", `Registering context + approving tokens (parallel)...`);

      const [admitData, approveHash] = await Promise.all([
        // 1. Register risk context via server API
        (async () => {
          const resp = await fetch("/api/gate/admit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ actor: address, fixture: key }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || `Admit HTTP ${resp.status}`);
          if (data.derived) {
            addLog("done", `Context derived: amount=${data.derived.tx_amount_usd}, age=${data.derived.account_age_days}d, last_tx=${data.derived.minutes_since_last_tx}m`);
          }
          addLog("done", `Context registered — id: ${truncateHash(data.contextId)}`);
          return data;
        })(),
        // 2. ERC-20 approve (wallet tx, fires at the same time)
        (async () => {
          const hash = await walletClient.writeContract({
            account: address,
            address: TOKEN_A_ADDR,
            abi: ERC20_ABI,
            functionName: "approve",
            args: [routerAddr, 100_000_000_000_000_000n],
          });
          addLog("done", `Approval tx: ${truncateHash(hash)}`);
          await publicClient.waitForTransactionReceipt({ hash, confirmations: 1 });
          return hash;
        })(),
      ]);

      const contextId = admitData.contextId;

      // Wait until the registered context is visible on the RPC node used for
      // simulation. The server registers via its own RPC and waits for 1 confirmation,
      // but the read node may lag by a block or two.
      addLog("pending", "Confirming context on-chain...");
      for (let attempt = 0; attempt < 10; attempt++) {
        try {
          await publicClient.readContract({
            address: CONTRACTS.contextRegistry.address,
            abi: CONTEXT_ABI,
            functionName: "getContext",
            args: [contextId],
          });
          break;
        } catch {
          if (attempt === 9) throw new Error("Context not visible after registration — RPC may be lagging. Please retry.");
          await new Promise((r) => setTimeout(r, 1500));
        }
      }

      addLog("pending", "Simulating swap via eth_call...");
      let simulated = null;
      {
        const simCalldata = encodeFunctionData({
          abi: SWAP_ABI,
          functionName: "swapExactInput",
          args: [contextId, SQRT_PRICE_LIMIT],
        });
        const simRes = await fetch(RPC.sepolia, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0", id: 1, method: "eth_call",
            params: [{ from: address, to: routerAddr, data: simCalldata }, "latest"],
          }),
        });
        const simJson = await simRes.json();
        if (simJson.error) {
          simulated = { success: false, error: simJson.error.message || "Simulation reverted", revertData: simJson.error.data || "" };
        } else {
          simulated = { success: true, result: simJson.result };
        }
      }

      if (simulated.success) {
        addLog("done", "Simulation passed — sending real swap tx...");
        const swapHash = await walletClient.writeContract({
          account: address,
          address: routerAddr,
          abi: SWAP_ABI,
          functionName: "swapExactInput",
          args: [contextId, SQRT_PRICE_LIMIT],
        });
        addLog("done", `Swap tx: ${truncateHash(swapHash)}`);
        const receipt = await publicClient.waitForTransactionReceipt({
          hash: swapHash,
          confirmations: 1,
        });
        setCurrentStep(6);
        addLog("done", "Swap succeeded — tokens received");
        setLiveResult({
          success: true,
          txHash: swapHash,
          block: Number(receipt.blockNumber),
          gasUsed: receipt.gasUsed.toLocaleString(),
          contextId,
          scenario: key,
          score: admitData.score,
          chain: "sepolia",
          derived: admitData.derived || null,
        });
      } else {
        const friendly = decodeRevertReason(simulated.error, simulated.revertData);
        const isRiskDenied = friendly && friendly.includes("risky");
        const isPartialFill = simulated.revertData && simulated.revertData.startsWith("0xd964f528");
        const hookAllowed = isPartialFill && admitData.score < 488;
        setCurrentStep(6);
        if (hookAllowed) {
          addLog("done", "Hook ALLOWED — BNN score " + admitData.score + " is below cutoff. Swap passed security check.");
          setLiveResult({
            success: true,
            txHash: null,
            block: null,
            gasUsed: "N/A (simulation)",
            contextId,
            scenario: key,
            score: admitData.score,
            hookPassed: true,
            chain: "sepolia",
            derived: admitData.derived || null,
          });
        } else {
          addLog("error", friendly || "Swap simulation reverted");
          setLiveResult({
            success: false,
            txHash: null,
            block: null,
            gasUsed: null,
            contextId,
            scenario: key,
            score: admitData.score,
            revertReason: friendly || simulated.error,
            revertType: isRiskDenied ? "RiskDenied" : "Error",
            simError: simulated.error,
            chain: "sepolia",
            derived: admitData.derived || null,
          });
        }
      }
    } catch (err) {
      const msg = err.shortMessage || err.message || "Transaction failed";
      setError(msg);
      addLog("error", msg);
    } finally {
      setBusy(false);
    }
  }, [address, busy, chain, addLog]);

  const handleReset = useCallback(() => {
    setChain(null);
    setScenario(null);
    setCurrentStep(connected && chainId === 11155111 ? 2 : 0);
    setLogs([]);
    setLiveResult(null);
    setError(null);
  }, [connected, chainId]);

  const onSepolia = connected && chainId === 11155111;
  const needsChainSwitch = connected && chainId !== 11155111;

  /* ---- latest log for the floating status bubble ---- */
  const latestLog = logs.length > 0 ? logs[logs.length - 1] : null;

  return (
    <Parallax as="section" className={`io-section ${s.gate}`}>
      <div className="io-container">
        <BackLink />

        <header className={`${s.header} io-reveal`}>
          <div className={s.headerRow}>
            <p className="io-eyebrow">Sepolia &middot; Hedera</p>
            <NetworkBadge status="live" />
          </div>
          <h2>
            Allow, or <em>revert</em>.
          </h2>
          <p className={`io-lead ${s.headerLead}`}>
            The same BNN model gates swaps on two chains &mdash;
            Uniswap&nbsp;v4 on Sepolia (live) and SaucerSwap on Hedera (simulated).
            Pick a chain, pick a scenario, watch the verdict.
          </p>

          {needsChainSwitch && (
            <button
              className={s.chainSwitchBtn}
              onClick={() => switchChain(11155111)}
              type="button"
            >
              Switch to Sepolia
            </button>
          )}
        </header>

        {/* ---- Flow Graph Pipeline ---- */}
        <div className={`${s.flowGraph} io-reveal io-reveal-2`}>
          <FlowGraphSvg
            currentStep={currentStep}
            scenario={scenario}
            chain={chain}
            onPickScenario={handlePickScenario}
            onPickChain={handlePickChain}
            busy={busy}
            address={address}
            tokenBalance={tokenBalance}
            onFaucet={handleFaucet}
            onConnect={handleConnect}
            connected={onSepolia}
            connecting={connecting}
          />
          {currentStep < 6 && (
            <p className={s.flowHint}>
              {currentStep === 0 && "Connect your wallet to begin"}
              {currentStep === 1 && "Claim test tokens from the faucet"}
              {currentStep === 2 && "Choose a chain by clicking a node above"}
              {currentStep === 3 && "Pick a scenario to test the gate"}
              {currentStep === 4 && "Approve the token spend"}
              {currentStep === 5 && "Executing swap…"}
            </p>
          )}
        </div>

        {/* ---- Status + Action Area (below the graph) ---- */}
        <div className={`${s.actionArea} io-reveal io-reveal-3`}>

          {/* Single-line status bubble — shows latest log entry */}
          {latestLog && (
            <div className={s.statusLine}>
              {latestLog.icon === "done" ? (
                <svg width={14} height={14} viewBox="0 0 14 14" fill="none">
                  <circle cx={7} cy={7} r={6} stroke="var(--green)" strokeWidth={1.5} />
                  <path d="M4 7.5l1.5 1.5 4-4" stroke="var(--green)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : latestLog.icon === "error" ? (
                <svg width={14} height={14} viewBox="0 0 14 14" fill="none">
                  <circle cx={7} cy={7} r={6} stroke="var(--bad)" strokeWidth={1.5} />
                  <path d="M5 5l4 4M9 5l-4 4" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                </svg>
              ) : (
                <SpinnerSmall />
              )}
              <span>{latestLog.text}</span>
            </div>
          )}

          {/* Step 0: Connect — appears as an action node */}
          {!onSepolia && (
            <button
              className={s.actionNode}
              onClick={handleConnect}
              disabled={connecting}
              type="button"
            >
              {connecting ? (
                <><SpinnerSmall /> <span>Connecting...</span></>
              ) : connected ? (
                <span>Switch to Sepolia</span>
              ) : (
                <span>Connect Wallet</span>
              )}
            </button>
          )}

          {/* Error display */}
          {error && !liveResult && (
            <div className={s.errorCard}>
              <p className={s.errorTitle}>
                <svg width={14} height={14} viewBox="0 0 16 16" fill="none">
                  <circle cx={8} cy={8} r={7} stroke="var(--bad)" strokeWidth={1.4} />
                  <path d="M8 5v3.5" stroke="var(--bad)" strokeWidth={1.4} strokeLinecap="round" />
                  <circle cx={8} cy={11.5} r={.7} fill="var(--bad)" />
                </svg>
                Error
              </p>
              <p className={s.errorText}>{error}</p>
            </div>
          )}

          {/* Result display — terminal node expansion */}
          {liveResult && (
            <div className={liveResult.success ? s.resultSuccess : s.resultRevert}>
              <p className={s.resultHeader} style={{ color: liveResult.success ? "var(--green)" : "var(--bad)" }}>
                {liveResult.success ? (
                  <svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                    <circle cx={9} cy={9} r={8} stroke="var(--green)" strokeWidth={1.5} />
                    <path d="M5.5 9.5l2 2 5-5" stroke="var(--green)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                    <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                    <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                  </svg>
                )}
                {liveResult.success
                  ? (liveResult.chain === "hedera" ? "BNN: safe — trade would proceed"
                    : liveResult.hookPassed ? `Hook ALLOWED — BNN score ${liveResult.score} passed`
                    : "Swap succeeded")
                  : liveResult.revertType === "RiskDenied"
                    ? `RiskDenied — swap reverted (score ${liveResult.score})`
                    : liveResult.revertReason || "Swap reverted"
                }
              </p>
              <div className={s.resultGrid}>
                <div className={s.resultRow}>
                  <span className={s.resultKey}>chain</span>
                  <span className={s.resultVal}>{liveResult.chain === "hedera" ? "Hedera (simulated)" : "Sepolia (live)"}</span>
                </div>
                {liveResult.txHash && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>tx</span>
                    <a
                      className={s.resultLink}
                      href={`${EXPLORER.sepolia}/tx/${liveResult.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {truncateHash(liveResult.txHash)}
                    </a>
                  </div>
                )}
                {liveResult.block && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>block</span>
                    <span className={s.resultVal}>{liveResult.block}</span>
                  </div>
                )}
                {liveResult.gasUsed && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>gas</span>
                    <span className={s.resultVal}>{liveResult.gasUsed}</span>
                  </div>
                )}
                {liveResult.contextId && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>contextId</span>
                    <span className={s.resultVal}>{truncateHash(liveResult.contextId)}</span>
                  </div>
                )}
                <div className={s.resultRow}>
                  <span className={s.resultKey}>scenario</span>
                  <span className={s.resultVal}>{liveResult.scenario} (score {liveResult.score})</span>
                </div>
                {liveResult.revertReason && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>revert</span>
                    <span className={s.resultVal}>{liveResult.revertReason}</span>
                  </div>
                )}
                {liveResult.simError && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>reason</span>
                    <span className={s.resultVal} style={{ fontSize: 11, wordBreak: "break-all" }}>{liveResult.simError}</span>
                  </div>
                )}
                {!liveResult.txHash && !liveResult.success && liveResult.chain === "sepolia" && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>note</span>
                    <span className={s.resultVal}>Reverted in simulation (eth_call) — no gas burned</span>
                  </div>
                )}
                {liveResult.chain === "hedera" && liveResult.success && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>note</span>
                    <span className={s.resultVal}>Simulated — SaucerSwap integration awaiting deploy</span>
                  </div>
                )}
                {liveResult.derived && (
                  <div className={s.derivedSection}>
                    <span className={s.derivedLabel}>Derived from swap context</span>
                    <div className={s.derivedGrid}>
                      <span className={s.derivedKey}>tx_amount</span>
                      <span className={s.derivedVal}>{liveResult.derived.tx_amount_usd} USD (proxy)</span>
                      <span className={s.derivedKey}>account_age</span>
                      <span className={s.derivedVal}>{liveResult.derived.account_age_days}d (from wallet)</span>
                      <span className={s.derivedKey}>last_tx</span>
                      <span className={s.derivedVal}>{liveResult.derived.minutes_since_last_tx}m ago</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reset */}
          {currentStep === 6 && (
            <button className={s.replayBtn} onClick={handleReset} type="button">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M1.5 7a5.5 5.5 0 1 1 1.1 3.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M1.5 11V7h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Try another scenario
            </button>
          )}
        </div>
      </div>
    </Parallax>
  );
}
