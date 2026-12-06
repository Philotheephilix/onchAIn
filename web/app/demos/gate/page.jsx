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
  { key: "safe", label: "Safe", score: 304 },
  { key: "risk", label: "Risk", score: 888 },
  { key: "defer", label: "Defer", score: 520 },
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
const NODE_R = 22;
const GRAPH_W = 820;
const GRAPH_H = 240;

// Node positions (x, y) — horizontal pipeline
// Wallet(0) -> Faucet(1) -> Fork -> Safe(2a)/Risk(2b)/Defer(2c) -> Merge -> Approve(3) -> Swap(4) -> Result(5)
const NODES = {
  wallet:  { x: 60,  y: 120 },
  faucet:  { x: 180, y: 120 },
  fork:    { x: 290, y: 120 },   // invisible junction
  safe:    { x: 390, y: 50  },
  risk:    { x: 390, y: 120 },
  defer:   { x: 390, y: 190 },
  merge:   { x: 490, y: 120 },   // invisible junction
  approve: { x: 570, y: 120 },
  swap:    { x: 680, y: 120 },
  result:  { x: 780, y: 120 },
};

// Map step index to node keys for edge coloring
function getEdgeState(fromStep, toStep, currentStep, scenario) {
  // Returns 'done', 'active', or 'future'
  if (toStep < currentStep) return "done";
  if (toStep === currentStep) return "active";
  return "future";
}

function getNodeState(stepIndex, currentStep) {
  if (stepIndex < currentStep) return "done";
  if (stepIndex === currentStep) return "active";
  return "future";
}

/* ------------------------------------------------------------------ */
/*  Flow Graph SVG Component                                           */
/* ------------------------------------------------------------------ */
function FlowGraphSvg({ currentStep, scenario, onPickScenario, busy }) {
  const scenarioDisabled = busy || currentStep < 2 || currentStep > 3;

  // Map scenario keys to step equivalence for coloring
  const scenarioStepMap = { safe: 2, risk: 2, defer: 2 };

  function nodeClass(state) {
    if (state === "done") return s.nodeCircleDone;
    if (state === "active") return s.nodeCircleActive;
    return s.nodeCircleFuture;
  }

  function labelClass(state) {
    if (state === "done") return s.nodeLabelDone;
    if (state === "active") return s.nodeLabelActive;
    return s.nodeLabel;
  }

  function iconClass(state) {
    if (state === "done") return s.nodeIconDone;
    if (state === "active") return s.nodeIconActive;
    return s.nodeIcon;
  }

  function edgeClass(state) {
    if (state === "done") return s.edgeDone;
    if (state === "active") return s.edgeActive;
    return s.edgeFuture;
  }

  // Edge helper: straight line
  function edge(key, from, to, state) {
    return (
      <line
        key={key}
        x1={from.x + NODE_R}
        y1={from.y}
        x2={to.x - NODE_R}
        y2={to.y}
        className={edgeClass(state)}
      />
    );
  }

  // Edge helper: curve from fork to scenario node
  function edgeCurve(key, from, to, state) {
    const x1 = from.x;
    const y1 = from.y;
    const x2 = to.x - NODE_R;
    const y2 = to.y;
    const cp1x = x1 + 40;
    const cp2x = x2 - 40;
    return (
      <path
        key={key}
        d={`M${x1},${y1} C${cp1x},${y1} ${cp2x},${y2} ${x2},${y2}`}
        className={edgeClass(state)}
      />
    );
  }

  // Edge from scenario node back to merge
  function edgeCurveMerge(key, from, to, state) {
    const x1 = from.x + NODE_R;
    const y1 = from.y;
    const x2 = to.x;
    const y2 = to.y;
    const cp1x = x1 + 40;
    const cp2x = x2 - 40;
    return (
      <path
        key={key}
        d={`M${x1},${y1} C${cp1x},${y1} ${cp2x},${y2} ${x2},${y2}`}
        className={edgeClass(state)}
      />
    );
  }

  // Determine scenario branch edge states
  function scenarioBranchState(scKey) {
    if (currentStep < 2) return "future";
    if (currentStep === 2) return "future"; // waiting for pick
    if (currentStep >= 3 && scenario === scKey) return "done";
    if (currentStep >= 3 && scenario !== scKey) return "future";
    return "future";
  }

  // Main pipeline edge states
  const walletToFaucet = currentStep >= 1 ? "done" : currentStep === 0 ? "active" : "future";
  const faucetToFork = currentStep >= 2 ? "done" : currentStep === 1 ? "active" : "future";
  const mergeToApprove = currentStep >= 4 ? "done" : currentStep === 3 ? "active" : "future";
  const approveToSwap = currentStep >= 5 ? "done" : currentStep === 4 ? "active" : "future";
  const swapToResult = currentStep >= 5 ? "done" : "future";

  // Node states
  const walletState = getNodeState(0, currentStep);
  const faucetState = getNodeState(1, currentStep);
  const approveState = getNodeState(3, currentStep >= 3 ? currentStep : currentStep);
  const swapState = getNodeState(4, currentStep);
  const resultState = getNodeState(5, currentStep);

  // Scenario node states
  function getScenarioNodeState(scKey) {
    if (currentStep < 2) return "future";
    if (currentStep === 2) return "active"; // all three are selectable
    if (scenario === scKey && currentStep >= 3) return "done";
    return "future";
  }

  // Scenario node extra class
  function scenarioExtraClass(scKey) {
    if (scenario === scKey && currentStep >= 3) {
      if (scKey === "safe") return s.scenarioSafe;
      if (scKey === "risk") return s.scenarioRisk;
      if (scKey === "defer") return s.scenarioDefer;
    }
    if (scenario === scKey) return s.scenarioSelected;
    return "";
  }

  function renderNode(key, pos, label, state, iconContent, stepIdx) {
    return (
      <g key={key} className={s.nodeGroup} transform={`translate(${pos.x}, ${pos.y})`}>
        {state === "active" && (
          <circle cx={0} cy={0} r={28} className={s.activeGlow} />
        )}
        <circle cx={0} cy={0} r={NODE_R} className={nodeClass(state)} />
        {state === "done" ? (
          <g transform="translate(-7, -7)">
            <path d="M3 7.5l2.5 2.5 5.5-5.5" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        ) : (
          <text x={0} y={1} className={iconClass(state)}>
            {iconContent}
          </text>
        )}
        <text x={0} y={NODE_R + 16} className={labelClass(state)}>
          {label}
        </text>
      </g>
    );
  }

  function renderScenarioNode(sc, pos) {
    const scState = getScenarioNodeState(sc.key);
    const extra = scenarioExtraClass(sc.key);
    const isSelected = scenario === sc.key;
    const disabled = scenarioDisabled && !isSelected;

    return (
      <g
        key={sc.key}
        className={`${s.scenarioNode} ${extra}`}
        data-disabled={disabled ? "true" : "false"}
        transform={`translate(${pos.x}, ${pos.y})`}
        onClick={() => {
          if (!scenarioDisabled) onPickScenario(sc.key);
        }}
        role="button"
        tabIndex={scenarioDisabled ? -1 : 0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !scenarioDisabled) {
            e.preventDefault();
            onPickScenario(sc.key);
          }
        }}
        aria-label={`${sc.label} scenario, score ${sc.score}`}
      >
        {scState === "active" && !isSelected && (
          <circle cx={0} cy={0} r={28} className={s.activeGlow} />
        )}
        <circle cx={0} cy={0} r={NODE_R} className={nodeClass(scState)} />
        {scState === "done" ? (
          <g transform="translate(-7, -7)">
            <path d="M3 7.5l2.5 2.5 5.5-5.5" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        ) : (
          <>
            <text x={0} y={-2} className={iconClass(scState)}>
              {sc.label.charAt(0)}
            </text>
            <text x={0} y={10} className={s.scenarioScore}>
              {sc.score}
            </text>
          </>
        )}
        <text x={0} y={NODE_R + 16} className={labelClass(scState)}>
          {sc.label}
        </text>
      </g>
    );
  }

  return (
    <svg
      className={s.flowSvg}
      viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
      preserveAspectRatio="xMidYMid meet"
      aria-label="Swap flow pipeline"
      role="img"
    >
      {/* Edges: main pipeline */}
      {edge("e-wallet-faucet", NODES.wallet, NODES.faucet, walletToFaucet)}

      {/* Faucet to fork (invisible junction) */}
      <line
        x1={NODES.faucet.x + NODE_R}
        y1={NODES.faucet.y}
        x2={NODES.fork.x}
        y2={NODES.fork.y}
        className={edgeClass(faucetToFork)}
      />

      {/* Fork to scenario branches */}
      {edgeCurve("e-fork-safe", NODES.fork, NODES.safe, scenarioBranchState("safe"))}
      {edgeCurve("e-fork-risk", NODES.fork, NODES.risk, scenarioBranchState("risk"))}
      {edgeCurve("e-fork-defer", NODES.fork, NODES.defer, scenarioBranchState("defer"))}

      {/* Scenario branches to merge */}
      {edgeCurveMerge("e-safe-merge", NODES.safe, NODES.merge, scenarioBranchState("safe"))}
      {edgeCurveMerge("e-risk-merge", NODES.risk, NODES.merge, scenarioBranchState("risk"))}
      {edgeCurveMerge("e-defer-merge", NODES.defer, NODES.merge, scenarioBranchState("defer"))}

      {/* Merge to approve */}
      <line
        x1={NODES.merge.x}
        y1={NODES.merge.y}
        x2={NODES.approve.x - NODE_R}
        y2={NODES.approve.y}
        className={edgeClass(mergeToApprove)}
      />

      {/* Approve to swap */}
      {edge("e-approve-swap", NODES.approve, NODES.swap, approveToSwap)}

      {/* Swap to result */}
      {edge("e-swap-result", NODES.swap, NODES.result, swapToResult)}

      {/* Fork junction dot */}
      <circle cx={NODES.fork.x} cy={NODES.fork.y} r={4} fill={faucetToFork === "done" ? "var(--green)" : faucetToFork === "active" ? "var(--accent)" : "var(--line)"} />

      {/* Merge junction dot */}
      <circle cx={NODES.merge.x} cy={NODES.merge.y} r={4} fill={mergeToApprove === "done" ? "var(--green)" : mergeToApprove === "active" ? "var(--accent)" : "var(--line)"} />

      {/* Nodes: main pipeline */}
      {renderNode("n-wallet", NODES.wallet, "Wallet", walletState, "W", 0)}
      {renderNode("n-faucet", NODES.faucet, "Faucet", faucetState, "F", 1)}

      {/* Scenario branch nodes */}
      {renderScenarioNode(LIVE_SCENARIOS[0], NODES.safe)}
      {renderScenarioNode(LIVE_SCENARIOS[1], NODES.risk)}
      {renderScenarioNode(LIVE_SCENARIOS[2], NODES.defer)}

      {/* Approve, Swap, Result */}
      {renderNode("n-approve", NODES.approve, "Approve", currentStep >= 4 ? "done" : currentStep === 3 ? "active" : "future", "A", 3)}
      {renderNode("n-swap", NODES.swap, "Swap", swapState, "S", 4)}
      {renderNode("n-result", NODES.result, "Result", resultState, "R", 5)}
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

  useEffect(() => {
    if (connected && chainId === 11155111 && currentStep === 0) {
      setCurrentStep(1);
    }
  }, [connected, chainId, currentStep]);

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

          {/* Step 1: Faucet */}
          {onSepolia && currentStep === 1 && (
            <button
              className={s.actionNode}
              onClick={handleFaucet}
              disabled={busy}
              type="button"
            >
              {busy ? (
                <><SpinnerSmall /> <span>Requesting tokens...</span></>
              ) : (
                <span>Get Test Tokens</span>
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
