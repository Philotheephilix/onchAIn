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

      const walletClient = createWalletClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

      const publicClient = createPublicClient({
        chain: sepolia,
        transport: custom(window.ethereum),
      });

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
              <strong>Live on Sepolia</strong> &mdash; connect your wallet, receive test tokens,
              and execute a real guarded swap through the BNN-gated pool.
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

        {/* Stepper */}
        <div className={`${s.stepper} io-reveal io-reveal-2`}>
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

        <div className={`${s.liveCard} io-reveal io-reveal-3`}>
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
    </Parallax>
  );
}
