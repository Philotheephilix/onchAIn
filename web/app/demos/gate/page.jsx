"use client";

import { useState, useCallback, useEffect } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import AddressRef from "@/components/demo/AddressRef";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { CONTRACTS, EXPLORER } from "@/lib/config";
import { useWallet } from "@/lib/wallet";
import {
  createPublicClient,
  createWalletClient,
  custom,
  parseAbi,
  formatEther,
} from "viem";
import { sepolia } from "viem/chains";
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
};

function decodeRevertReason(errorStr) {
  if (!errorStr) return null;
  for (const [selector, msg] of Object.entries(REVERT_ERRORS)) {
    if (errorStr.includes(selector)) return msg;
  }
  if (errorStr.includes("RiskDenied")) return REVERT_ERRORS["0xa5bf61a7"];
  if (errorStr.includes("InvalidContext")) return REVERT_ERRORS["0x271a26f1"];
  if (errorStr.includes("NonceAlreadyUsed")) return REVERT_ERRORS["0x1fb09b80"];
  return null;
}

const LIVE_SCENARIOS = [
  { key: "safe", label: "Safe", score: 304, desc: "Score 304 < cutoff 488", verdict: "Allow" },
  { key: "risk", label: "Risk", score: 888, desc: "Score 888 > cutoff 488", verdict: "Revert" },
  { key: "defer", label: "Defer", score: 520, desc: "Score 520 ~ cutoff 488", verdict: "Revert" },
];

const STEP_NAMES = ["Connect", "Faucet", "Scenario", "Approve", "Swap", "Done"];

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */
function truncateHash(h, start = 10, end = 8) {
  if (!h || h.length <= start + end + 2) return h;
  return `${h.slice(0, start)}...${h.slice(-end)}`;
}

function CheckIcon({ color = "var(--green)", size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M3 7.5l2.5 2.5 5.5-5.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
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
const GRAPH_W = 960;
const GRAPH_H = 280;

const NODES = {
  wallet:  { x: 60,  y: 140 },
  faucet:  { x: 200, y: 140 },
  fork:    { x: 320, y: 140 },
  safe:    { x: 430, y: 50  },
  risk:    { x: 430, y: 140 },
  defer:   { x: 430, y: 230 },
  merge:   { x: 560, y: 140 },
  approve: { x: 650, y: 140 },
  swap:    { x: 780, y: 140 },
  result:  { x: 900, y: 140 },
};

function getNodeState(stepIndex, currentStep) {
  if (stepIndex < currentStep) return "done";
  if (stepIndex === currentStep) return "active";
  return "future";
}

/* ------------------------------------------------------------------ */
/*  Flow Graph SVG Component                                           */
/* ------------------------------------------------------------------ */
function FlowGraphSvg({ currentStep, scenario, onPickScenario, busy, address, tokenBalance, onFaucet, onConnect, connected, connecting }) {
  const scenarioDisabled = busy || currentStep < 2 || currentStep > 3;
  const halfW = NODE_W / 2;
  const halfH = NODE_H / 2;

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

  function edgeCurve(key, from, to, state) {
    const x1 = from.x;
    const y1 = from.y;
    const x2 = to.x - halfW;
    const y2 = to.y;
    const cp1x = x1 + 50;
    const cp2x = x2 - 50;
    return (
      <path key={key} d={`M${x1},${y1} C${cp1x},${y1} ${cp2x},${y2} ${x2},${y2}`} className={edgeClass(state)} />
    );
  }

  function edgeCurveMerge(key, from, to, state) {
    const x1 = from.x + halfW;
    const y1 = from.y;
    const x2 = to.x;
    const y2 = to.y;
    const cp1x = x1 + 50;
    const cp2x = x2 - 50;
    return (
      <path key={key} d={`M${x1},${y1} C${cp1x},${y1} ${cp2x},${y2} ${x2},${y2}`} className={edgeClass(state)} />
    );
  }

  function scenarioBranchState(scKey) {
    if (currentStep < 2) return "future";
    if (currentStep === 2) return "future";
    if (currentStep >= 3 && scenario === scKey) return "done";
    return "future";
  }

  const walletToFaucet = currentStep >= 1 ? "done" : currentStep === 0 ? "active" : "future";
  const faucetToFork = currentStep >= 2 ? "done" : currentStep === 1 ? "active" : "future";
  const mergeToApprove = currentStep >= 4 ? "done" : currentStep === 3 ? "active" : "future";
  const approveToSwap = currentStep >= 5 ? "done" : currentStep === 4 ? "active" : "future";
  const swapToResult = currentStep >= 5 ? "done" : "future";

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
        {state === "done" ? (
          <g transform={`translate(${halfW - 7}, ${halfH - 7})`}>
            <path d="M3 7.5l2.5 2.5 5.5-5.5" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        ) : (
          <>
            <text x={halfW} y={sublabel ? halfH - 4 : halfH + 1} className={labelClass(state)} textAnchor="middle" dominantBaseline="central">
              {label}
            </text>
            {sublabel && (
              <text x={halfW} y={halfH + 12} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
                {sublabel}
              </text>
            )}
          </>
        )}
      </g>
    );
  }

  function renderScenarioNode(sc, pos) {
    const scState = currentStep < 2 ? "future" : currentStep === 2 ? "active" : scenario === sc.key && currentStep >= 3 ? "done" : "future";
    const isSelected = scenario === sc.key;
    const disabled = scenarioDisabled && !isSelected;
    const colorClass = isSelected && currentStep >= 3
      ? sc.key === "safe" ? s.scenarioSafe : sc.key === "risk" ? s.scenarioRisk : s.scenarioDefer
      : "";

    return (
      <g key={sc.key}
         className={`${s.scenarioNode} ${colorClass}`}
         data-disabled={disabled ? "true" : "false"}
         transform={`translate(${pos.x - halfW}, ${pos.y - halfH})`}
         onClick={() => { if (!scenarioDisabled) onPickScenario(sc.key); }}
         role="button"
         tabIndex={scenarioDisabled ? -1 : 0}
         onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !scenarioDisabled) { e.preventDefault(); onPickScenario(sc.key); }}}
         aria-label={`${sc.label} scenario, score ${sc.score}`}
      >
        {scState === "active" && !isSelected && (
          <rect x={-4} y={-4} width={NODE_W + 8} height={NODE_H + 8} rx={NODE_RX + 2} className={s.activeGlow} />
        )}
        <rect x={0} y={0} width={NODE_W} height={NODE_H} rx={NODE_RX}
              className={scState === "done" ? s.nodeRectDone : scState === "active" ? s.nodeRectActive : s.nodeRectFuture} />
        {scState === "done" ? (
          <g transform={`translate(${halfW - 7}, ${halfH - 7})`}>
            <path d="M3 7.5l2.5 2.5 5.5-5.5" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        ) : (
          <>
            <text x={halfW} y={halfH - 6} className={labelClass(scState)} textAnchor="middle" dominantBaseline="central">
              {sc.label} ({sc.score})
            </text>
            <text x={halfW} y={halfH + 10} className={s.nodeSubLabel} textAnchor="middle" dominantBaseline="central">
              {sc.verdict}
            </text>
          </>
        )}
      </g>
    );
  }

  const walletLabel = connected && address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Connect";
  const walletSub = copied ? "Copied!" : connected ? "Click to copy" : "";

  const faucetLabel = tokenBalance !== null ? `${Number(formatEther(tokenBalance)).toFixed(1)} DSA` : "Faucet";
  const faucetSub = currentStep === 1 ? "Click to claim" : "";

  return (
    <svg
      className={s.flowSvg}
      viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
      preserveAspectRatio="xMidYMid meet"
      aria-label="Swap flow pipeline"
      role="img"
    >
      {edgeLine("e-wallet-faucet", NODES.wallet, NODES.faucet, walletToFaucet)}
      <line x1={NODES.faucet.x + halfW} y1={NODES.faucet.y} x2={NODES.fork.x} y2={NODES.fork.y} className={edgeClass(faucetToFork)} />

      {edgeCurve("e-fork-safe", NODES.fork, NODES.safe, scenarioBranchState("safe"))}
      {edgeCurve("e-fork-risk", NODES.fork, NODES.risk, scenarioBranchState("risk"))}
      {edgeCurve("e-fork-defer", NODES.fork, NODES.defer, scenarioBranchState("defer"))}

      {edgeCurveMerge("e-safe-merge", NODES.safe, NODES.merge, scenarioBranchState("safe"))}
      {edgeCurveMerge("e-risk-merge", NODES.risk, NODES.merge, scenarioBranchState("risk"))}
      {edgeCurveMerge("e-defer-merge", NODES.defer, NODES.merge, scenarioBranchState("defer"))}

      <line x1={NODES.merge.x} y1={NODES.merge.y} x2={NODES.approve.x - halfW} y2={NODES.approve.y} className={edgeClass(mergeToApprove)} />
      {edgeLine("e-approve-swap", NODES.approve, NODES.swap, approveToSwap)}
      {edgeLine("e-swap-result", NODES.swap, NODES.result, swapToResult)}

      <circle cx={NODES.fork.x} cy={NODES.fork.y} r={5} fill={faucetToFork === "done" ? "var(--green)" : faucetToFork === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={faucetToFork === "future" ? 0.3 : 1} />
      <circle cx={NODES.merge.x} cy={NODES.merge.y} r={5} fill={mergeToApprove === "done" ? "var(--green)" : mergeToApprove === "active" ? "var(--accent)" : "var(--ink-3)"} opacity={mergeToApprove === "future" ? 0.3 : 1} />

      {renderNode("n-wallet", NODES.wallet, walletLabel, walletSub, stateOf(0),
        connected ? handleCopyAddr : (!connecting ? onConnect : undefined)
      )}
      {renderNode("n-faucet", NODES.faucet, faucetLabel, faucetSub, stateOf(1),
        currentStep === 1 && !busy ? onFaucet : undefined
      )}

      {renderScenarioNode(LIVE_SCENARIOS[0], NODES.safe)}
      {renderScenarioNode(LIVE_SCENARIOS[1], NODES.risk)}
      {renderScenarioNode(LIVE_SCENARIOS[2], NODES.defer)}

      {renderNode("n-approve", NODES.approve, "Approve", "ERC-20", currentStep >= 4 ? "done" : currentStep === 3 ? "active" : "future")}
      {renderNode("n-swap", NODES.swap, "Swap", "1.0 DSA", stateOf(4))}
      {renderNode("n-result", NODES.result, "Result", "", stateOf(5))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function GateDemoPage() {
  const { address, connected, chainId, connect, connecting, switchChain } = useWallet();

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
      .then(setTokenBalance)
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
        if (resp.status === 429) {
          addLog("done", "Already funded — skipping faucet");
          setCurrentStep(2);
          return;
        }
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      addLog("done", `Received 2.0 DSA — tx: ${data.txHash}`);
      setCurrentStep(2);
    } catch (err) {
      setError(err.message);
      addLog("error", `Faucet failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }, [address, addLog]);

  const handlePickScenario = useCallback((key) => {
    setScenario(key);
    setCurrentStep(3);
    setLiveResult(null);
    setError(null);
  }, []);

  const handleExecuteSwap = useCallback(async () => {
    if (!address || !scenario) return;
    setBusy(true);
    setError(null);
    setLiveResult(null);

    const routerAddr = CONTRACTS.guardedSwapRouter.address;

    try {
      addLog("pending", `Registering ${scenario} context on ContextRegistry...`);
      const admitResp = await fetch("/api/gate/admit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actor: address, fixture: scenario }),
      });
      const admitData = await admitResp.json();
      if (!admitResp.ok) throw new Error(admitData.error || `Admit HTTP ${admitResp.status}`);
      addLog("done", `Context registered — id: ${truncateHash(admitData.contextId)}`);

      const contextId = admitData.contextId;

      const walletClient = createWalletClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      const publicClient = createPublicClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      const ethBalance = await publicClient.getBalance({ address });
      if (ethBalance < 50_000n * 10_000_000_000n) {
        throw new Error(
          "Insufficient Sepolia ETH for gas. Visit a Sepolia faucet (e.g. sepoliafaucet.com) to get test ETH, then retry."
        );
      }

      setCurrentStep(4);
      addLog("pending", "Requesting TokenA approval signature...");
      const approveHash = await walletClient.writeContract({
        account: address,
        address: TOKEN_A_ADDR,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [routerAddr, 1_000_000_000_000_000_000n],
      });
      addLog("done", `Approval tx: ${truncateHash(approveHash)}`);
      await publicClient.waitForTransactionReceipt({ hash: approveHash, confirmations: 1 });

      addLog("pending", "Simulating swap via eth_call...");
      let simulated = null;
      try {
        const { result: amountOut } = await publicClient.simulateContract({
          account: address,
          address: routerAddr,
          abi: SWAP_ABI,
          functionName: "swapExactInput",
          args: [contextId, SQRT_PRICE_LIMIT],
        });
        simulated = { success: true, amountOut };
      } catch (simErr) {
        const rawMsg = simErr.shortMessage || simErr.message;
        simulated = { success: false, error: rawMsg };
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
        setCurrentStep(5);
        addLog("done", "Swap succeeded — tokens received");
        setLiveResult({
          success: true,
          txHash: swapHash,
          block: Number(receipt.blockNumber),
          gasUsed: receipt.gasUsed.toLocaleString(),
          contextId,
          scenario,
          score: admitData.score,
        });
      } else {
        const friendly = decodeRevertReason(simulated.error);
        setCurrentStep(5);
        addLog("error", friendly || "BNN denied the swap");
        setLiveResult({
          success: false,
          txHash: null,
          block: null,
          gasUsed: null,
          contextId,
          scenario,
          score: admitData.score,
          revertReason: friendly || "RiskDenied",
          simError: simulated.error,
        });
      }
    } catch (err) {
      const msg = err.shortMessage || err.message || "Transaction failed";
      setError(msg);
      addLog("error", msg);
    } finally {
      setBusy(false);
    }
  }, [address, scenario, addLog]);

  const handleReset = useCallback(() => {
    setScenario(null);
    setCurrentStep(connected && chainId === 11155111 ? 1 : 0);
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
            <p className="io-eyebrow">Uniswap v4 &middot; Sepolia</p>
            <NetworkBadge status="live" />
          </div>
          <h2>
            Allow, or <em>revert</em>.
          </h2>
          <p className={`io-lead ${s.headerLead}`}>
            A <code>beforeSwap</code> hook asks the BNN before the swap executes.
            Safe passes; risk or defer reverts the whole swap atomically
            &mdash; opt-in LP toxic-flow protection.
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

          <div className={s.addressRow}>
            <AddressRef
              label="GuardedSwapRouter on Etherscan"
              address={CONTRACTS.guardedSwapRouter.address}
              href={`${EXPLORER.sepolia}/address/${CONTRACTS.guardedSwapRouter.address}`}
            />
            <AddressRef
              label="RiskGuardHook on Etherscan"
              address={CONTRACTS.riskGuardHook.address}
              href={`${EXPLORER.sepolia}/address/${CONTRACTS.riskGuardHook.address}`}
            />
          </div>
        </header>

        {/* ---- Flow Graph Pipeline ---- */}
        <div className={`${s.flowGraph} io-reveal io-reveal-2`}>
          <FlowGraphSvg
            currentStep={currentStep}
            scenario={scenario}
            onPickScenario={handlePickScenario}
            busy={busy}
            address={address}
            tokenBalance={tokenBalance}
            onFaucet={handleFaucet}
            onConnect={handleConnect}
            connected={onSepolia}
            connecting={connecting}
          />

          {/* Floating status bubble near the graph */}
          {latestLog && busy && (
            <div className={s.floatingStatus}>
              <div className={s.statusBubble}>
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
            </div>
          )}
        </div>

        {/* ---- Action Area (below the graph) ---- */}
        <div className={`${s.actionArea} io-reveal io-reveal-3`}>

          {/* Wallet connected badge */}
          {onSepolia && (
            <div className={s.walletBadge}>
              <CheckIcon size={12} />
              <span>Connected:</span>
              <span className={s.walletAddr}>{truncateHash(address)}</span>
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

          {/* Step 2: Pick scenario — instruction text */}
          {currentStep === 2 && (
            <p style={{ fontSize: 13, color: "var(--ink-3)", fontFamily: "var(--sans)", fontWeight: 500 }}>
              Click a scenario node in the graph above to choose your path.
            </p>
          )}

          {/* Step 3-4: Execute swap */}
          {scenario && currentStep >= 3 && currentStep < 5 && (
            <button
              className={s.actionNode}
              onClick={handleExecuteSwap}
              disabled={busy}
              type="button"
            >
              {busy ? (
                <><SpinnerSmall /> <span>Executing swap...</span></>
              ) : (
                <span>Execute Swap ({scenario})</span>
              )}
            </button>
          )}

          {/* Log panel */}
          {logs.length > 0 && (
            <div className={s.logPanel}>
              <p className={s.logTitle}>Pipeline log</p>
              {logs.map((log, i) => (
                <div key={i} className={s.logItem}>
                  <span className={s.logIcon}>
                    {log.icon === "done" ? (
                      <svg width={16} height={16} viewBox="0 0 16 16" fill="none">
                        <circle cx={8} cy={8} r={7} stroke="var(--green)" strokeWidth={1.4} />
                        <path d="M5 8.5l1.5 1.5 4-4" stroke="var(--green)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : log.icon === "error" ? (
                      <svg width={16} height={16} viewBox="0 0 16 16" fill="none">
                        <circle cx={8} cy={8} r={7} stroke="var(--bad)" strokeWidth={1.4} />
                        <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="var(--bad)" strokeWidth={1.4} strokeLinecap="round" />
                      </svg>
                    ) : (
                      <SpinnerSmall />
                    )}
                  </span>
                  <span className={s.logText}>{log.text}</span>
                </div>
              ))}
            </div>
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
                {liveResult.success ? "Swap succeeded" : `RiskDenied — swap reverted (score ${liveResult.score})`}
              </p>
              <div className={s.resultGrid}>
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
                <div className={s.resultRow}>
                  <span className={s.resultKey}>contextId</span>
                  <span className={s.resultVal}>{truncateHash(liveResult.contextId)}</span>
                </div>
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
                {!liveResult.txHash && !liveResult.success && (
                  <div className={s.resultRow}>
                    <span className={s.resultKey}>note</span>
                    <span className={s.resultVal}>Reverted in simulation (eth_call) — no gas burned</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reset */}
          {currentStep === 5 && (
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
