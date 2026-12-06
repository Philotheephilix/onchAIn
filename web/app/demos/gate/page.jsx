"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import AddressRef from "@/components/demo/AddressRef";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { predict } from "@/lib/bnn";
import {
  BNN_FIXTURES,
  BNN_FEATURE_FIELDS,
  CONTRACTS,
  EXPLORER,
  DECISION_LABEL,
  DEFAULT_PAIR,
} from "@/lib/config";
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
/*  Verified Sepolia swap receipts (from live manifest 2026-12-05)     */
/* ------------------------------------------------------------------ */
const SWAP_RECEIPTS = {
  safe: {
    txHash: "0x82d34b56bc2bc737a9b4f5818bd4aa53481eb5bebe9bcc07e3515e2450a7a096",
    block: 12277850,
    status: 1,
    gasUsed: "4,484,119",
    contextId: "0xf2dcdcc9f1d4c6c2f50025d44cc065ca8a5d303d0659bb65dea545a0b24e0c31",
    amountIn: "1.0",
    amountOut: "0.9967",
    tokenIn: "TokenA",
    tokenOut: "TokenB",
    bnnScore: 304,
    bnnMargin: -52,
  },
  risk: {
    txHash: "0x8c2ec9da132152cd297444caa8cf5af3e6b75fe418fc54ca88d3e7d41e982f42",
    block: 12277852,
    status: 0,
    gasUsed: "3,304,997",
    contextId: "0xe3729aadeef8ea0071b2899c1cfb9e5ef0b9396baece13101386259a38e595d0",
    bnnScore: 888,
    bnnMargin: 94,
    revertReason: "RiskDenied",
    decoded: {
      inputHash: "0xf95ebf7ed75ceb91c2a6a56ba7bf76c74e0ac1615ce5670afd62358eec490158",
      modelHash: "0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001",
      score: "888",
      policyVersion: "1",
    },
  },
  defer: {
    txHash: "0x039d818eda115ac46e65662bcaa3dae2eea216e5b7bb044425ec1ddcca894ea0",
    block: 12277854,
    status: 0,
    gasUsed: "3,302,449",
    contextId: "0x868e80ecb70f5734f82c2a4fc70272ca216f0befed71e94b8df0e4d0a2bd9d1b",
    bnnScore: 520,
    bnnMargin: 2,
    revertReason: "RiskDenied",
    decoded: {
      inputHash: "0xe513be92c7ecaab9816d28be35bdcfff590325acdfe41684cd40dc21109c8478",
      modelHash: "0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001",
      score: "520",
      policyVersion: "1",
    },
  },
};

const POOL_ID = "0x7b602136def5d31c965bdac94e2a1ff3a43192cb710b1e5fcf85a580fc1844f1";
const LP_TOKEN_ID = "42982";

const TUNABLE_FIELDS = ["tx_amount_usd", "account_age_days"];

/* ------------------------------------------------------------------ */
/*  Inline SVG: pipeline animation                                     */
/* ------------------------------------------------------------------ */
function PipelineSVG({ phase, zone: z }) {
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const isSafe = z === "safe";
  const isActive = phase === "flowing" || phase === "reverting";
  const showGreen = phase === "settled";
  const showRed = phase === "reverted";

  const pipeColor = showGreen ? "var(--green)" : showRed ? "var(--bad)" : isActive ? "var(--accent)" : "var(--line)";

  const nodes = [
    { cx: 60, label: "Swap" },
    { cx: 220, label: "Pool Mgr" },
    { cx: 370, label: "Hook" },
    { cx: 510, label: "BNN" },
    { cx: 640, label: isSafe ? "Pool" : "Revert" },
  ];

  const litIndex =
    phase === "idle" ? -1
      : phase === "calling" ? 1
        : phase === "evaluating" ? 3
          : phase === "flowing" || phase === "settled" ? 4
            : phase === "reverting" || phase === "reverted" ? 4
              : -1;

  return (
    <svg viewBox="0 0 700 140" fill="none" role="img" aria-label="Swap pipeline visualization">
      <defs>
        <path id="pipePath" d={`M ${nodes[0].cx} 60 L ${nodes[nodes.length - 1].cx} 60`} />
      </defs>

      <line x1={nodes[0].cx} y1={60} x2={nodes[nodes.length - 1].cx} y2={60} stroke="var(--line)" strokeWidth={3} strokeLinecap="round" />

      {(isActive || showGreen || showRed) && (
        <line x1={nodes[0].cx} y1={60} x2={nodes[nodes.length - 1].cx} y2={60} stroke={pipeColor} strokeWidth={3} strokeLinecap="round" opacity={0.5} />
      )}

      <rect x={574} y={42} width={4} rx={2} height={36}
        fill={showGreen ? "var(--green)" : showRed ? "var(--bad)" : "var(--ink-3)"}
        opacity={showGreen ? 0 : 1}
        style={!reduce.current ? {
          transformBox: "fill-box", transformOrigin: "center center",
          animation: showGreen ? "gateOpen .4s var(--ease) forwards" : showRed ? "gateSlam .35s var(--ease) forwards" : "none",
        } : undefined}
      />

      {showRed && (
        <rect x={0} y={0} width={700} height={140} rx={16} fill="var(--bad)" opacity={0}
          style={!reduce.current ? { animation: "revertFlash .5s var(--ease) forwards" } : { opacity: 0.15 }}
        />
      )}

      {phase === "flowing" && !reduce.current && [0, 1, 2].map((i) => (
        <circle key={`tf${i}`} r={5} fill="var(--green)" style={{
          offsetPath: `path('M ${nodes[0].cx} 60 L ${nodes[4].cx} 60')`,
          animation: `tokenForward 1.2s var(--ease) ${i * 0.18}s forwards`, opacity: 0,
        }} />
      ))}

      {phase === "reverting" && !reduce.current && [0, 1].map((i) => (
        <circle key={`tr${i}`} r={5} fill="var(--bad)" style={{
          offsetPath: `path('M ${nodes[0].cx} 60 L ${nodes[4].cx} 60')`,
          animation: `tokenRevert .8s var(--ease) ${i * 0.14}s forwards`, opacity: 0,
        }} />
      ))}

      {nodes.map((n, i) => {
        const lit = i <= litIndex;
        const isResult = i === 4;
        const nodeColor = isResult
          ? (showGreen ? "var(--green)" : showRed ? "var(--bad)" : lit ? "var(--accent)" : "var(--ink-3)")
          : (lit ? "var(--accent)" : "var(--ink-3)");
        return (
          <g key={i}>
            <circle cx={n.cx} cy={60} r={16} fill={nodeColor} opacity={lit ? 0.1 : 0.04} />
            <circle cx={n.cx} cy={60} r={lit ? 7 : 5} fill={lit ? nodeColor : "var(--paper)"} stroke={nodeColor} strokeWidth={2}
              style={lit && !reduce.current ? { animation: "nodePulse 1.2s var(--ease) infinite" } : undefined}
            />
            <text x={n.cx} y={100} textAnchor="middle" fill="var(--ink-3)" fontSize={11} fontFamily="var(--mono)" fontWeight={500} letterSpacing=".03em">{n.label}</text>
            {i < nodes.length - 1 && (
              <polygon points={`${n.cx + 24},56 ${n.cx + 24},64 ${n.cx + 32},60`} fill={i < litIndex ? "var(--accent)" : "var(--line)"} opacity={0.5} />
            )}
          </g>
        );
      })}

      <polygon points="220,44 228,52 220,60 212,52" fill="none" stroke="var(--il-stroke)" strokeWidth={1.5} opacity={0.3} />
      <text x={370} y={44} textAnchor="middle" fill="var(--il-stroke)" fontSize={16} fontFamily="var(--mono)" opacity={0.3}>{"{ }"}</text>
      {[500, 510, 520].map((cx, i) => (
        <circle key={`bn${i}`} cx={cx} cy={42 + i * 4} r={2} fill="var(--il-stroke)" opacity={0.3} />
      ))}
    </svg>
  );
}

function TokenPairIcon({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx={14} cy={18} r={11} fill="var(--il-mint)" stroke="var(--il-stroke)" strokeWidth={1.5} />
      <text x={14} y={22} textAnchor="middle" fontSize={10} fontFamily="var(--mono)" fontWeight={700} fill="var(--il-stroke)">A</text>
      <circle cx={24} cy={18} r={11} fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth={1.5} />
      <text x={24} y={22} textAnchor="middle" fontSize={10} fontFamily="var(--mono)" fontWeight={700} fill="var(--il-stroke)">B</text>
    </svg>
  );
}

function clampU16(v) {
  const n = parseInt(v, 10);
  if (isNaN(n)) return 0;
  return Math.max(0, Math.min(65535, n));
}

function truncateHash(h, start = 10, end = 8) {
  if (!h || h.length <= start + end + 2) return h;
  return `${h.slice(0, start)}...${h.slice(-end)}`;
}

/* ------------------------------------------------------------------ */
/*  Live Swap section — connect wallet & execute on-chain              */
/* ------------------------------------------------------------------ */
const TOKEN_A_ADDR = "0xC04f6190345e1Bf74f357cb5623D1D7A4E378861";
const GUARDED_SWAP_ROUTER_ADDR = "0x81bE1368F3140Edfe87d3be1a735b84d6F8Db9AE";
const SQRT_PRICE_LIMIT = 4295128740n; // TickMath.MIN_SQRT_PRICE + 1

const ERC20_ABI = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
]);
const SWAP_ABI = parseAbi([
  "function swapExactInput(bytes32 id, uint160 limit) external returns (uint256 amountOut)",
]);

const LIVE_SCENARIOS = [
  { key: "safe", label: "Safe", score: 304 },
  { key: "risk", label: "Risk", score: 888 },
  { key: "defer", label: "Defer", score: 520 },
];

const STEP_NAMES = ["Connect", "Faucet", "Scenario", "Approve", "Swap", "Done"];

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

function LiveSwapSection() {
  const { address, connected, chainId, connect, connecting, switchChain } = useWallet();

  const [scenario, setScenario] = useState(null);
  const [currentStep, setCurrentStep] = useState(0); // 0=connect, 1=faucet, 2=scenario, 3=approve, 4=swap, 5=done
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [liveResult, setLiveResult] = useState(null);
  const [error, setError] = useState(null);

  // Advance step when wallet connects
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
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      addLog("done", `Received 1.0 TokenA — tx: ${data.txHash}`);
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

    try {
      // Step 1: Admit context
      addLog("pending", `Registering ${scenario} context on ContextRegistry...`);
      const admitResp = await fetch("/api/gate/admit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, fixture: scenario }),
      });
      const admitData = await admitResp.json();
      if (!admitResp.ok) throw new Error(admitData.error || `Admit HTTP ${admitResp.status}`);
      addLog("done", `Context registered — id: ${truncateHash(admitData.contextId)}`);

      const contextId = admitData.contextId;

      // Browser wallet client
      const walletClient = createWalletClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      const publicClient = createPublicClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      // Step 2: Approve TokenA spend
      setCurrentStep(4);
      addLog("pending", "Requesting TokenA approval signature...");
      const approveHash = await walletClient.writeContract({
        account: address,
        address: TOKEN_A_ADDR,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [GUARDED_SWAP_ROUTER_ADDR, 1_000_000_000_000_000_000n],
      });
      addLog("done", `Approval tx: ${truncateHash(approveHash)}`);
      await publicClient.waitForTransactionReceipt({ hash: approveHash, confirmations: 1 });

      // Step 3: Execute swap — simulate first, then send if it passes
      addLog("pending", "Simulating swap via eth_call...");
      let simulated = null;
      try {
        const { result: amountOut } = await publicClient.simulateContract({
          account: address,
          address: GUARDED_SWAP_ROUTER_ADDR,
          abi: SWAP_ABI,
          functionName: "swapExactInput",
          args: [contextId, SQRT_PRICE_LIMIT],
        });
        simulated = { success: true, amountOut };
      } catch (simErr) {
        simulated = { success: false, error: simErr.shortMessage || simErr.message };
      }

      if (simulated.success) {
        addLog("done", "Simulation passed — sending real swap tx...");
        const swapHash = await walletClient.writeContract({
          account: address,
          address: GUARDED_SWAP_ROUTER_ADDR,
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
        // Risk/defer: BNN rejected the swap — show the simulated revert
        setCurrentStep(5);
        addLog("error", "BNN denied the swap — RiskDenied");
        setLiveResult({
          success: false,
          txHash: null,
          block: null,
          gasUsed: null,
          contextId,
          scenario,
          score: admitData.score,
          revertReason: "RiskDenied",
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

  return (
    <div className={s.liveSwapSection}>
      <header className={s.liveSwapHeader}>
        <p className="io-eyebrow">Interactive &middot; Sepolia testnet</p>
        <h3>Connect wallet &amp; try a swap</h3>
        <p className={s.liveSwapLead}>
          Connect MetaMask, receive test tokens from the faucet, pick a risk scenario,
          and execute a real on-chain swap through the BNN-gated pool. Safe passes;
          risk and defer revert.
        </p>
      </header>

      {/* Stepper */}
      <div className={s.stepper}>
        {STEP_NAMES.map((name, i) => {
          const done = i < currentStep;
          const active = i === currentStep;
          return (
            <div key={name} style={{ display: "flex", alignItems: "center" }}>
              {i > 0 && <div className={done ? s.stepLineDone : s.stepLine} />}
              <div className={s.step}>
                <div className={done ? s.stepDotDone : active ? s.stepDotActive : s.stepDot}>
                  {done ? <CheckIcon size={12} /> : i + 1}
                </div>
                <span className={done ? s.stepLabelDone : active ? s.stepLabelActive : s.stepLabel}>
                  {name}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className={s.liveCard}>
        <p className={s.liveCardTitle}>Live swap</p>

        {/* Step 0: Connect */}
        {!onSepolia && (
          <div>
            <button
              className={s.liveSwapBtn}
              onClick={handleConnect}
              disabled={connecting}
              type="button"
            >
              {connecting ? (
                <><SpinnerSmall /> Connecting...</>
              ) : connected ? (
                "Switch to Sepolia"
              ) : (
                "Connect Wallet"
              )}
            </button>
          </div>
        )}

        {/* Step 1: Faucet */}
        {onSepolia && currentStep >= 1 && currentStep < 5 && (
          <>
            <div className={s.walletConnected}>
              <CheckIcon />
              <span>Connected: </span>
              <span className={s.walletAddr}>{truncateHash(address)}</span>
            </div>

            {currentStep === 1 && (
              <button
                className={s.liveSwapBtn}
                onClick={handleFaucet}
                disabled={busy}
                type="button"
              >
                {busy ? <><SpinnerSmall /> Requesting tokens...</> : "Get Test Tokens"}
              </button>
            )}
          </>
        )}

        {/* Step 2: Pick scenario */}
        {currentStep >= 2 && currentStep < 5 && (
          <>
            <hr className={s.sectionDivider} />
            <p style={{ fontSize: 13, color: "var(--ink-3)", marginBottom: 8, fontWeight: 500 }}>
              Pick a risk scenario:
            </p>
            <div className={s.scenarioGroup}>
              {LIVE_SCENARIOS.map((sc) => (
                <button
                  key={sc.key}
                  className={scenario === sc.key ? s.scenarioBtnActive : s.scenarioBtn}
                  onClick={() => handlePickScenario(sc.key)}
                  disabled={busy || currentStep > 3}
                  type="button"
                >
                  {sc.label}
                  <span className={s.scenarioScore}>({sc.score})</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Step 3-4: Execute */}
        {scenario && currentStep >= 3 && currentStep < 5 && (
          <button
            className={s.liveSwapBtn}
            onClick={handleExecuteSwap}
            disabled={busy}
            type="button"
          >
            {busy ? (
              <><SpinnerSmall /> Executing swap...</>
            ) : (
              `Execute Swap (${scenario})`
            )}
          </button>
        )}

        {/* Log entries */}
        {logs.length > 0 && (
          <div className={s.stepStatus}>
            {logs.map((log, i) => (
              <div key={i} className={s.stepStatusItem}>
                <span className={s.stepStatusIcon}>
                  {log.icon === "done" ? (
                    <svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                      <circle cx={9} cy={9} r={8} stroke="var(--green)" strokeWidth={1.5} />
                      <path d="M5.5 9.5l2 2 5-5" stroke="var(--green)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : log.icon === "error" ? (
                    <svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                      <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                      <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                    </svg>
                  ) : (
                    <SpinnerSmall />
                  )}
                </span>
                <span className={s.stepStatusText}>{log.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Error display */}
        {error && !liveResult && (
          <div className={s.liveResultRevert} style={{ marginTop: 16 }}>
            <p className={s.liveResultTitle} style={{ color: "var(--bad)" }}>
              <svg width={16} height={16} viewBox="0 0 18 18" fill="none">
                <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                <path d="M9 6v4" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                <circle cx={9} cy={13} r={.8} fill="var(--bad)" />
              </svg>
              Error
            </p>
            <p style={{ fontSize: 13, color: "var(--ink-2)", fontFamily: "var(--mono)", wordBreak: "break-all" }}>{error}</p>
          </div>
        )}

        {/* Result display */}
        {liveResult && (
          <div className={liveResult.success ? s.liveResultSuccess : s.liveResultRevert}>
            <p className={s.liveResultTitle} style={{ color: liveResult.success ? "var(--green)" : "var(--bad)" }}>
              {liveResult.success ? (
                <svg width={16} height={16} viewBox="0 0 18 18" fill="none">
                  <circle cx={9} cy={9} r={8} stroke="var(--green)" strokeWidth={1.5} />
                  <path d="M5.5 9.5l2 2 5-5" stroke="var(--green)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg width={16} height={16} viewBox="0 0 18 18" fill="none">
                  <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                  <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                </svg>
              )}
              {liveResult.success ? "Swap succeeded" : `RiskDenied — swap reverted (score ${liveResult.score})`}
            </p>
            <div className={s.liveResultGrid}>
              {liveResult.txHash && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>tx</span>
                  <a
                    className={s.liveResultLink}
                    href={`${EXPLORER.sepolia}/tx/${liveResult.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {truncateHash(liveResult.txHash)}
                  </a>
                </div>
              )}
              {liveResult.block && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>block</span>
                  <span className={s.liveResultVal}>{liveResult.block}</span>
                </div>
              )}
              {liveResult.gasUsed && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>gas</span>
                  <span className={s.liveResultVal}>{liveResult.gasUsed}</span>
                </div>
              )}
              <div className={s.liveResultRow}>
                <span className={s.liveResultKey}>contextId</span>
                <span className={s.liveResultVal}>{truncateHash(liveResult.contextId)}</span>
              </div>
              <div className={s.liveResultRow}>
                <span className={s.liveResultKey}>scenario</span>
                <span className={s.liveResultVal}>{liveResult.scenario} (score {liveResult.score})</span>
              </div>
              {liveResult.revertReason && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>revert</span>
                  <span className={s.liveResultVal}>{liveResult.revertReason}</span>
                </div>
              )}
              {liveResult.simError && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>reason</span>
                  <span className={s.liveResultVal} style={{ fontSize: 11, wordBreak: "break-all" }}>{liveResult.simError}</span>
                </div>
              )}
              {!liveResult.txHash && !liveResult.success && (
                <div className={s.liveResultRow}>
                  <span className={s.liveResultKey}>note</span>
                  <span className={s.liveResultVal}>Reverted in simulation (eth_call) — no gas burned</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Reset */}
        {currentStep === 5 && (
          <button className={s.replayBtn} onClick={handleReset} type="button" style={{ marginTop: 16 }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M1.5 7a5.5 5.5 0 1 1 1.1 3.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M1.5 11V7h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Try another scenario
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function GateDemoPage() {
  const { connected, chainId, switchChain } = useWallet();
  const [fixtureKey, setFixtureKey] = useState("allow");
  const [fields, setFields] = useState(() => buildFields("allow"));
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const demoRef = useRef(null);
  const hasAutoPlayed = useRef(false);

  const reduceMotion = useRef(false);
  useEffect(() => {
    reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  function buildFields(key) {
    const f = BNN_FIXTURES.find((x) => x.key === key);
    if (!f) return BNN_FEATURE_FIELDS.map(() => 0);
    return [...f.numeric];
  }

  const pickFixture = useCallback((key) => {
    setFixtureKey(key);
    setFields(buildFields(key));
    setPhase("idle");
    setResult(null);
    setError(null);
  }, []);

  const updateField = useCallback((idx, raw) => {
    setFields((prev) => {
      const next = [...prev];
      next[idx] = clampU16(raw);
      return next;
    });
    setFixtureKey(null);
  }, []);

  const attemptSwap = useCallback(async () => {
    if (phase !== "idle" && phase !== "settled" && phase !== "reverted") return;
    setPhase("calling");
    setResult(null);
    setError(null);

    const ac = new AbortController();
    abortRef.current = ac;

    const delay = (ms) =>
      new Promise((r) => {
        const t = setTimeout(r, reduceMotion.current ? 50 : ms);
        ac.signal.addEventListener("abort", () => { clearTimeout(t); r(); });
      });

    try {
      await delay(600);
      if (ac.signal.aborted) return;

      setPhase("evaluating");
      const chosenFixture = BNN_FIXTURES.find((x) => x.key === fixtureKey);
      const tokenIn = chosenFixture?.tokenIn ?? DEFAULT_PAIR.tokenIn;
      const tokenOut = chosenFixture?.tokenOut ?? DEFAULT_PAIR.tokenOut;
      const verdict = await predict(fields, { tokenIn, tokenOut, signal: ac.signal });
      if (ac.signal.aborted) return;

      const z = verdict.zone;
      const receiptKey = fixtureKey === "allow" ? "safe" : fixtureKey === "risk" ? "risk" : fixtureKey === "defer" ? "defer" : null;
      const receipt = receiptKey ? SWAP_RECEIPTS[receiptKey] : null;

      setResult({ ...verdict, receipt });

      if (z === "safe") {
        setPhase("flowing");
        await delay(1400);
        if (ac.signal.aborted) return;
        setPhase("settled");
      } else {
        setPhase("reverting");
        await delay(1000);
        if (ac.signal.aborted) return;
        setPhase("reverted");
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message || "BNN call failed");
      setPhase("idle");
    }
  }, [fields, phase, fixtureKey]);

  useEffect(() => {
    return () => { if (abortRef.current) abortRef.current.abort(); };
  }, []);

  useEffect(() => {
    const el = demoRef.current;
    if (!el) return;
    if (reduceMotion.current) { hasAutoPlayed.current = true; return; }
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !hasAutoPlayed.current) {
          hasAutoPlayed.current = true;
          attemptSwap();
        }
      });
    }, { threshold: 0.25, rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [attemptSwap]);

  const replay = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setPhase("idle");
    setResult(null);
    setError(null);
    setTimeout(() => attemptSwap(), 60);
  }, [attemptSwap]);

  const busy = phase === "calling" || phase === "evaluating" || phase === "flowing" || phase === "reverting";
  const verdictZone = result ? result.zone : null;
  const receipt = result?.receipt ?? null;

  const tunableIndices = useMemo(
    () => TUNABLE_FIELDS.map((name) => BNN_FEATURE_FIELDS.indexOf(name)),
    []
  );

  const needsChainSwitch = connected && chainId !== 11155111;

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

          <div className={s.liveBanner}>
            <svg className={s.liveIcon} viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx={10} cy={10} r={8.5} stroke="currentColor" strokeWidth={1.5} />
              <path d="M6.5 10.5l2 2 5-5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p>
              <strong>Live on Sepolia</strong> &mdash; contracts deployed.
              Receipts below are from verified on-chain swaps through the BNN-gated pool.
            </p>
          </div>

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

        <div ref={demoRef} className={`${s.body} io-reveal io-reveal-2`}>
          <div className={`io-card ${s.panel}`}>
            <p className={s.panelTitle}>Swap request</p>

            <div className={s.fixtures}>
              {BNN_FIXTURES.map((f) => (
                <button
                  key={f.key}
                  className={fixtureKey === f.key ? s.fixBtnActive : s.fixBtn}
                  onClick={() => pickFixture(f.key)}
                  disabled={busy}
                  type="button"
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className={s.fields}>
              {tunableIndices.map((idx) => (
                <div className={s.field} key={idx}>
                  <label className={s.fieldLabel} htmlFor={`f-${idx}`}>
                    {BNN_FEATURE_FIELDS[idx].replace(/_/g, " ")}
                  </label>
                  <input
                    id={`f-${idx}`}
                    className={s.fieldInput}
                    type="number"
                    min={0}
                    max={65535}
                    value={fields[idx]}
                    onChange={(e) => updateField(idx, e.target.value)}
                    disabled={busy}
                  />
                </div>
              ))}
            </div>

            <div className={s.tokenPair}>
              <TokenPairIcon />
              <span>TokenA &rarr; TokenB&ensp;(Sepolia pool)</span>
            </div>

            <button className={s.swapBtn} onClick={attemptSwap} disabled={busy} type="button">
              {busy ? (
                <>
                  <span className={s.spinner} />
                  {phase === "calling" ? "Calling Pool Manager..." : phase === "evaluating" ? "BNN evaluating..." : phase === "flowing" ? "Tokens flowing..." : "Reverting..."}
                </>
              ) : "Attempt swap"}
            </button>
          </div>

          <div className={s.pipeWrap}>
            <div className={phase === "idle" ? s.pipelineIdle : s.pipeline}>
              <PipelineSVG phase={phase} zone={verdictZone} />
            </div>

            {result && (phase === "settled" || phase === "reverted") && (
              <div className={s.fadeUp} style={{ marginTop: 16 }}>
                <span className={verdictZone === "safe" ? s.verdictSafe : verdictZone === "risky" ? s.verdictRisky : s.verdictDefer}>
                  {verdictZone === "safe" ? "Allowed" : verdictZone === "risky" ? "Reverted  —  Risky" : "Reverted  —  Borderline"}
                </span>
                <p className={s.scoreLine}>
                  BNN score: <span className={s.scoreVal}>{result.score}</span>
                  &ensp;/&ensp;zone: {DECISION_LABEL[result.decision] || verdictZone}
                </p>
                <button type="button" className={s.replayBtn} onClick={replay}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M1.5 7a5.5 5.5 0 1 1 1.1 3.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M1.5 11V7h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Replay
                </button>
              </div>
            )}

            <div className={s.resultArea}>
              {phase === "settled" && result && (
                <div className={`${s.settled} ${s.fadeUp}`}>
                  <p className={s.settledTitle}>
                    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <circle cx={9} cy={9} r={8} stroke="var(--green)" strokeWidth={1.5} />
                      <path d="M5.5 9.5l2 2 5-5" stroke="var(--green)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Swap settled
                  </p>
                  {receipt ? (
                    <>
                      <p className={s.settledBody}>
                        <em className={s.recordedLabel}>Recorded testnet transaction</em> &mdash;
                        The <code>beforeSwap</code> hook received a <strong>safe</strong> verdict
                        (score {receipt.bnnScore}, margin {receipt.bnnMargin}). {receipt.amountIn} TokenA swapped
                        for {receipt.amountOut} TokenB through the guarded pool.
                      </p>
                      <div className={s.receiptGrid}>
                        <div className={s.receiptRow}>
                          <span className={s.receiptKey}>tx</span>
                          <a className={s.receiptLink} href={`${EXPLORER.sepolia}/tx/${receipt.txHash}`} target="_blank" rel="noopener noreferrer">
                            {truncateHash(receipt.txHash)}
                          </a>
                        </div>
                        <div className={s.receiptRow}>
                          <span className={s.receiptKey}>block</span>
                          <span className={s.receiptVal}>{receipt.block}</span>
                        </div>
                        <div className={s.receiptRow}>
                          <span className={s.receiptKey}>gas</span>
                          <span className={s.receiptVal}>{receipt.gasUsed}</span>
                        </div>
                        <div className={s.receiptRow}>
                          <span className={s.receiptKey}>contextId</span>
                          <span className={s.receiptVal}>{truncateHash(receipt.contextId)}</span>
                        </div>
                        <div className={s.receiptRow}>
                          <span className={s.receiptKey}>pool</span>
                          <span className={s.receiptVal}>{truncateHash(POOL_ID)}</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className={s.settledBody}>
                      The <code>beforeSwap</code> hook received a <strong>safe</strong> verdict
                      (score {result.score}). The swap executed normally.
                    </p>
                  )}
                </div>
              )}

              {phase === "reverted" && result && (
                <div className={`${s.reverted} ${s.fadeUp}`}>
                  <p className={s.revertedTitle}>
                    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                      <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                    </svg>
                    RiskDenied &mdash; swap reverted
                  </p>
                  {receipt ? (
                    <>
                      <p className={s.gasNote} style={{ marginTop: 0, marginBottom: 10 }}>
                        <em className={s.recordedLabel}>Recorded testnet transaction</em>
                      </p>
                      <div className={s.errorFields}>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>tx</span>
                          <a className={s.receiptLink} href={`${EXPLORER.sepolia}/tx/${receipt.txHash}`} target="_blank" rel="noopener noreferrer">
                            {truncateHash(receipt.txHash)} <span className={s.statusFail}>reverted</span>
                          </a>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>block</span>
                          <span className={s.errorVal}>{receipt.block}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>contextId</span>
                          <span className={s.errorVal}>{truncateHash(receipt.contextId)}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>inputHash</span>
                          <span className={s.errorVal}>{truncateHash(receipt.decoded.inputHash)}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>modelHash</span>
                          <span className={s.errorVal}>{truncateHash(receipt.decoded.modelHash)}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>score</span>
                          <span className={s.errorVal}>{receipt.decoded.score}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>policyVersion</span>
                          <span className={s.errorVal}>{receipt.decoded.policyVersion}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>gas</span>
                          <span className={s.errorVal}>{receipt.gasUsed} (burned on revert)</span>
                        </div>
                      </div>
                      <p className={s.gasNote}>
                        On revert, no durable event &mdash; the whole swap rolls back atomically;
                        gas still paid. The decoded error is from a prior-block <code>eth_call</code> replay.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className={s.errorFields}>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>score</span>
                          <span className={s.errorVal}>{result.score}</span>
                        </div>
                        <div className={s.errorRow}>
                          <span className={s.errorKey}>modelHash</span>
                          <span className={s.errorVal}>{truncateHash(CONTRACTS.modelId)}</span>
                        </div>
                      </div>
                      <p className={s.gasNote}>
                        On revert, no durable event &mdash; the whole swap rolls back; gas still paid.
                      </p>
                    </>
                  )}
                </div>
              )}

              {error && (
                <div className={s.reverted} style={{ marginTop: 12 }}>
                  <p className={s.revertedTitle}>
                    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" aria-hidden="true">
                      <circle cx={9} cy={9} r={8} stroke="var(--bad)" strokeWidth={1.5} />
                      <path d="M9 6v4" stroke="var(--bad)" strokeWidth={1.5} strokeLinecap="round" />
                      <circle cx={9} cy={13} r={.8} fill="var(--bad)" />
                    </svg>
                    Error
                  </p>
                  <p className={s.settledBody}>{error}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <LiveSwapSection />
      </div>
    </Parallax>
  );
}
