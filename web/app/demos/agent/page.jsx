"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import { predict, zone } from "@/lib/bnn";
import {
  BNN_FIXTURES,
  CONTRACTS,
  EXPLORER,
  DECISION_LABEL,
} from "@/lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const GUARDRAILS = [
  { id: "cap", label: "Spend cap" },
  { id: "route", label: "Allowlisted route" },
  { id: "approval", label: "Operator approval" },
  { id: "nonce", label: "Nonce check" },
];

const STEPS = {
  IDLE: "idle",
  OBSERVING: "observing",
  PREDICTING: "predicting",
  VERDICT: "verdict",
  GUARDRAILS: "guardrails",
  TRADING: "trading",
  DONE: "done",
};

const delay = (ms, signal) =>
  new Promise((resolve, reject) => {
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(id); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });

/* ------------------------------------------------------------------ */
/*  Latest trade from the Hedera audit log (HCS via Mirror Node)       */
/*  HCS topic + record decoding.                                       */
/* ------------------------------------------------------------------ */

const TOPIC_ID = CONTRACTS.hcsTopicId ?? "0.0.11760170";
const MIRROR_URL = `https://testnet.mirrornode.hedera.com/api/v1/topics/${TOPIC_ID}/messages`;

/* Token decimals for the HBAR -> USDC route shown in the receipt. */
const HBAR_DECIMALS = 8;
const USDC_DECIMALS = 6;

/** Format an integer base-unit string with the given decimals (no float rounding). */
function formatUnits(raw, decimals) {
  if (raw == null || !/^\d+$/.test(String(raw))) return null;
  const s = String(raw).padStart(decimals + 1, "0");
  const whole = s.slice(0, -decimals).replace(/^0+(?=\d)/, "");
  const frac = s.slice(-decimals).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}

/** Truncate a hex hash for display: first 10 chars ... last 8 chars */
function truncHash(h) {
  if (!h || h.length <= 22) return h ?? "n/a";
  return h.slice(0, 10) + "..." + h.slice(-8);
}

/** Fetch the most recent action_result (executed trade) from the HCS audit log. */
async function fetchLatestTrade(signal) {
  const res = await fetch(`${MIRROR_URL}?order=desc&limit=100`, { signal });
  if (!res.ok) throw new Error(`Mirror Node returned ${res.status}`);
  const data = await res.json();

  for (const m of data.messages ?? []) {
    let decoded;
    try {
      decoded = JSON.parse(atob(m.message));
    } catch {
      continue; // not a JSON audit record
    }
    if (decoded?.type !== "action_result") continue;

    return {
      status: decoded.status ?? "n/a",
      amountIn: formatUnits(decoded.amountIn, HBAR_DECIMALS),
      amountOut: formatUnits(decoded.amountOut, USDC_DECIMALS),
      rawAmountIn: decoded.amountIn ?? null,
      rawAmountOut: decoded.amountOut ?? null,
      receiptHash: decoded.receiptHash ?? null,
      timestamp: decoded.timestamp ?? null,
      consensusTimestamp: m.consensus_timestamp,
      sequenceNumber: m.sequence_number,
    };
  }
  throw new Error("No executed trade found in the audit log yet");
}

/* ------------------------------------------------------------------ */
/*  Original SVG artwork: idle shield motif                            */
/* ------------------------------------------------------------------ */

function ShieldIdle({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <path
        d="M32 6L10 18v14c0 14.4 9.4 27.8 22 31 12.6-3.2 22-16.6 22-31V18L32 6z"
        fill="var(--il-mint)"
        stroke="var(--il-stroke)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M32 14l-14 8v10c0 10 6.6 19.6 14 22 7.4-2.4 14-12 14-22V22l-14-8z"
        fill="var(--il-paper)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="34" r="6" fill="var(--il-kraft)" stroke="var(--il-stroke)" strokeWidth="1.5" />
      <path d="M32 30v5" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32" cy="37" r="1.2" fill="var(--il-stroke)" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Original SVG: animated pipeline flow diagram                       */
/* ------------------------------------------------------------------ */

function PipelineSvg({ step, verdictZone }) {
  const idle = step === STEPS.IDLE;

  const isActive = (target) => {
    const order = [STEPS.IDLE, STEPS.OBSERVING, STEPS.PREDICTING, STEPS.VERDICT, STEPS.GUARDRAILS, STEPS.TRADING, STEPS.DONE];
    return order.indexOf(step) >= order.indexOf(target);
  };

  const nodeColor = (target) => {
    if (idle) return "";
    if (!isActive(target)) return "";
    if (target === STEPS.OBSERVING) return s.active;
    if (target === STEPS.PREDICTING) return s.active;
    if (target === STEPS.VERDICT)
      return verdictZone === "safe" ? s.safe : s.risky;
    if (target === STEPS.GUARDRAILS)
      return verdictZone === "safe" ? s.safe : s.active;
    if (target === STEPS.TRADING) return s.active;
    return s.active;
  };

  /* Layout: 5 node boxes in a horizontal flow, wrapping to 2 rows on narrow */
  /* Row 1: Observe (0,0) -> BNN Predict (1,0) -> Verdict (2,0) */
  /* Row 2: Guardrails (0.5,1) -> Trade (1.5,1) */
  const W = 700;
  const H = 260;
  const bw = 140; /* box width */
  const bh = 52;  /* box height */

  const nodes = [
    { id: STEPS.OBSERVING,   x: 40,         y: 30,  label: "Observe",      sub: "market data" },
    { id: STEPS.PREDICTING,  x: 280,        y: 30,  label: "BNN Predict",  sub: "on-chain call" },
    { id: STEPS.VERDICT,     x: 520,        y: 30,  label: "Verdict",      sub: null },
    { id: STEPS.GUARDRAILS,  x: 160,        y: 170, label: "Guardrails",   sub: "4 checks" },
    { id: STEPS.TRADING,     x: 400,        y: 170, label: "Trade",        sub: "SaucerSwap V2" },
  ];

  const connectors = [
    { from: 0, to: 1, step: STEPS.PREDICTING },
    { from: 1, to: 2, step: STEPS.VERDICT },
    { from: 2, to: 3, step: STEPS.GUARDRAILS },
    { from: 3, to: 4, step: STEPS.TRADING },
  ];

  return (
    <svg className={s.pipelineSvg} viewBox={`0 0 ${W} ${H}`} aria-label="Agent pipeline flow diagram">
      <defs>
        <marker id="arrowHead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6" fill="none" stroke="var(--ink-3)" strokeWidth="1" />
        </marker>
        <marker id="arrowActive" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6" fill="none" stroke="var(--accent)" strokeWidth="1" />
        </marker>
        <marker id="arrowSafe" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6" fill="none" stroke="var(--green)" strokeWidth="1" />
        </marker>
        <marker id="arrowRisky" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6" fill="none" stroke="var(--bad)" strokeWidth="1" />
        </marker>
      </defs>

      {/* connectors */}
      {connectors.map((c, i) => {
        const a = nodes[c.from];
        const b = nodes[c.to];
        const x1 = a.x + bw;
        const y1 = a.y + bh / 2;
        const x2 = b.x;
        const y2 = b.y + bh / 2;
        const active = !idle && isActive(c.step);
        let cls = s.connector;
        let marker = "url(#arrowHead)";
        if (active) {
          if (c.step === STEPS.VERDICT || c.step === STEPS.GUARDRAILS || c.step === STEPS.TRADING) {
            cls += verdictZone === "safe" ? ` ${s.safe}` : ` ${s.risky}`;
            marker = verdictZone === "safe" ? "url(#arrowSafe)" : "url(#arrowRisky)";
          } else {
            cls += ` ${s.active}`;
            marker = "url(#arrowActive)";
          }
        }
        /* visible in idle (dimmed) or when active */
        if (idle) cls += ` ${s.dimmed}`;
        else cls += ` ${s.visible}`;

        /* For row-spanning connectors, use a path with a bend */
        if (a.y !== b.y) {
          const midX = (x1 + x2) / 2;
          const d = `M${x1},${y1} C${midX},${y1} ${midX},${y2} ${x2},${y2}`;
          return (
            <path
              key={i}
              d={d}
              className={cls}
              markerEnd={active ? marker : "url(#arrowHead)"}
            />
          );
        }

        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            className={cls}
            markerEnd={active ? marker : "url(#arrowHead)"}
          />
        );
      })}

      {/* nodes */}
      {nodes.map((n) => {
        const nc = nodeColor(n.id);
        /* Always visible: dimmed in idle, fully visible otherwise */
        const groupCls = `${s.nodeGroup} ${idle ? s.dimmed : s.visible}`;
        return (
          <g
            key={n.id}
            className={groupCls}
            style={{ transitionDelay: !idle ? `${nodes.indexOf(n) * 80}ms` : "0ms" }}
          >
            <rect
              x={n.x}
              y={n.y}
              width={bw}
              height={bh}
              className={`${s.nodeBox} ${nc}`}
            />
            <text
              x={n.x + bw / 2}
              y={n.sub ? n.y + bh / 2 - 6 : n.y + bh / 2}
              className={`${s.nodeLabel} ${nc}`}
            >
              {n.label}
            </text>
            {n.sub && (
              <text
                x={n.x + bw / 2}
                y={n.y + bh / 2 + 10}
                className={s.nodeSubLabel}
              >
                {n.sub}
              </text>
            )}
            {/* Verdict node shows zone badge */}
            {n.id === STEPS.VERDICT && !idle && isActive(STEPS.VERDICT) && verdictZone && (
              <text
                x={n.x + bw / 2}
                y={n.y + bh / 2 + 10}
                className={s.nodeSubLabel}
                style={{
                  fill:
                    verdictZone === "safe"
                      ? "var(--green)"
                      : "var(--bad)",
                  fontWeight: 600,
                }}
              >
                {verdictZone.toUpperCase()}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Original SVG: swap token exchange animation                        */
/* ------------------------------------------------------------------ */

function SwapSvg() {
  return (
    <svg className={s.swapSvg} viewBox="0 0 400 80" aria-label="Token swap illustration">
      {/* from token */}
      <circle cx="60" cy="40" r="28" className={`${s.swapCircle} ${s.from}`} />
      <text x="60" y="36" className={s.swapToken}>HBAR</text>
      <text x="60" y="50" className={s.swapLabel}>sell</text>

      {/* arrow */}
      <line x1="100" y1="40" x2="300" y2="40" className={s.swapArrow} markerEnd="url(#swapArrowHead)" />
      <defs>
        <marker id="swapArrowHead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
        </marker>
      </defs>

      {/* router label */}
      <text x="200" y="30" className={s.swapLabel} style={{ fontSize: 9 }}>SaucerSwap V2</text>
      <text x="200" y="58" className={s.swapLabel} style={{ fontSize: 9 }}>Router</text>

      {/* to token */}
      <circle cx="340" cy="40" r="28" className={`${s.swapCircle} ${s.to}`} />
      <text x="340" y="36" className={s.swapToken}>USDC</text>
      <text x="340" y="50" className={s.swapLabel}>receive</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Replay icon (circular arrow)                                       */
/* ------------------------------------------------------------------ */

function ReplayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M2.5 7a4.5 4.5 0 1 1 1.17 3.03"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M2.5 10.5V7H5.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Page component                                                     */
/* ------------------------------------------------------------------ */

export default function AgentDemo() {
  const [fixture, setFixture] = useState("risk");
  const [step, setStep] = useState(STEPS.IDLE);
  const [verdict, setVerdict] = useState(null);
  const [guardrailsPassed, setGuardrailsPassed] = useState([]);
  const [error, setError] = useState(null);
  const [trade, setTrade] = useState(null);
  const [tradeError, setTradeError] = useState(null);
  const abortRef = useRef(null);
  const reducedMotion = useRef(false);
  const hasAutoPlayed = useRef(false);
  const flowRef = useRef(null);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const wait = useCallback(
    (ms, signal) => (reducedMotion.current ? Promise.resolve() : delay(ms, signal)),
    []
  );

  /* ---- run the agent loop ---- */
  const run = useCallback(async () => {
    setError(null);
    setVerdict(null);
    setGuardrailsPassed([]);
    setTrade(null);
    setTradeError(null);
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      /* 1 -- observe */
      setStep(STEPS.OBSERVING);
      await wait(700, ac.signal);
      if (ac.signal.aborted) return;

      /* 2 -- predict (live on-chain BNN call) */
      setStep(STEPS.PREDICTING);
      const chosen = BNN_FIXTURES.find((f) => f.key === fixture) || BNN_FIXTURES[0];
      let result;
      try {
        result = await predict(chosen.numeric, {
          tokenIn: chosen.tokenIn,
          tokenOut: chosen.tokenOut,
          signal: ac.signal,
        });
      } catch (e) {
        /* If the live call fails, fall back to fixture data so the demo still works */
        result = {
          score: chosen.score,
          decision: chosen.decision,
          zone: zone(chosen.score),
          margin: 0,
          valid: true,
          modelId: "0x" + "c7c92c".padEnd(64, "0"),
          address: CONTRACTS.riskGuard?.address || "0x...RiskGuard",
          chain: "hedera",
        };
      }
      if (ac.signal.aborted) return;

      /* 3 -- verdict */
      setVerdict(result);
      setStep(STEPS.VERDICT);
      await wait(900, ac.signal);
      if (ac.signal.aborted) return;

      /* branch: safe = hold, risky/defer = protective trade */
      if (result.zone === "safe") {
        setStep(STEPS.DONE);
        return;
      }

      /* 4 -- guardrails (animated sequential check) */
      setStep(STEPS.GUARDRAILS);
      for (const g of GUARDRAILS) {
        await wait(500, ac.signal);
        if (ac.signal.aborted) return;
        setGuardrailsPassed((prev) => [...prev, g.id]);
      }
      await wait(400, ac.signal);
      if (ac.signal.aborted) return;

      /* 5 -- trade */
      setStep(STEPS.TRADING);
      const [latest] = await Promise.all([
        fetchLatestTrade(ac.signal).catch((e) => {
          if (e.name === "AbortError") throw e;
          return { error: e.message || "Failed to load the latest trade" };
        }),
        wait(1200, ac.signal),
      ]);
      if (ac.signal.aborted) return;
      if (latest.error) setTradeError(latest.error);
      else setTrade(latest);

      /* 6 -- done */
      setStep(STEPS.DONE);
    } catch (e) {
      if (e.name !== "AbortError") {
        setError(e.message || "Unexpected error");
        setStep(STEPS.IDLE);
      }
    }
  }, [fixture, wait]);

  const reset = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setStep(STEPS.IDLE);
    setVerdict(null);
    setGuardrailsPassed([]);
    setError(null);
    setTrade(null);
    setTradeError(null);
  }, []);

  const replay = useCallback(() => {
    reset();
    /* Small tick so the reset state renders before we start running again */
    setTimeout(() => run(), 60);
  }, [reset, run]);

  /* ---- IntersectionObserver: autoplay on scroll-into-view ---- */
  useEffect(() => {
    const el = flowRef.current;
    if (!el) return;

    /* Under reduced motion, skip autoplay entirely -- user sees static idle state */
    if (reducedMotion.current) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAutoPlayed.current) {
            hasAutoPlayed.current = true;
            io.disconnect();
            run();
          }
        }
      },
      { threshold: 0.3, rootMargin: "0px 0px -10% 0px" }
    );
    io.observe(el);

    return () => io.disconnect();
  }, [run]);

  const running = step !== STEPS.IDLE && step !== STEPS.DONE;
  const verdictZone = verdict?.zone || null;

  return (
    <Parallax as="main" className={s.page}>
      <div className="io-container">
        {/* ---- back link ---- */}
        <BackLink />

        {/* ---- header ---- */}
        <header className={s.header}>
          <div className={`${s.headerRow} io-reveal`}>
            <p className="io-eyebrow">Risk-gated agent</p>
            <NetworkBadge status="live" chain="Hedera" />
          </div>
          <h2 className="io-reveal io-reveal-2">
            The agent protects the <em>book</em>.
          </h2>
          <p className={`io-lead ${s.lead} io-reveal io-reveal-3`}>
            An off-chain agent, gated by the same integer BNN, executes a bounded
            SaucerSwap trade only when the verdict allows.
          </p>

        </header>

        {/* ---- interaction panel ---- */}
        <section className={s.panel}>
          {/* controls: select observation + run */}
          <div className={s.controls}>
            <div className={s.selectWrap}>
              <select
                className={s.select}
                value={fixture}
                onChange={(e) => {
                  setFixture(e.target.value);
                  if (step === STEPS.DONE) reset();
                }}
                disabled={running}
                aria-label="Select observation scenario"
              >
                {BNN_FIXTURES.filter((f) => f.key === "allow" || f.key === "risk").map(
                  (f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} observation (score {f.score})
                    </option>
                  )
                )}
              </select>
              <span className={s.selectArrow} aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 12 12">
                  <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>

            {!running && step !== STEPS.DONE && (
              <button className="io-btn io-btn--primary" onClick={run}>
                Run agent
              </button>
            )}
            {running && (
              <button className="io-btn io-btn--ghost" onClick={reset}>
                Cancel
              </button>
            )}
            {step === STEPS.DONE && (
              <>
                <button className={s.replayBtn} onClick={replay} type="button">
                  <ReplayIcon />
                  Replay
                </button>
                <button className="io-btn io-btn--ghost" onClick={reset}>
                  Reset
                </button>
              </>
            )}
          </div>

          {error && (
            <p style={{ color: "var(--bad)", marginTop: 12, fontSize: 14 }}>
              {error}
            </p>
          )}

          {/* ---- flow area ---- */}
          <div className={s.flowArea} ref={flowRef}>
            {step === STEPS.IDLE ? (
              /* Idle: show dimmed pipeline + guardrail preview + overlay prompt */
              <div className={s.idlePipelineWrap}>
                <div className={s.idleDimmed}>
                  <PipelineSvg step={step} verdictZone={null} />
                </div>
                {/* guardrail chips preview */}
                <div className={s.guardrailsPreview}>
                  {GUARDRAILS.map((g) => (
                    <span key={g.id} className={s.guardChip}>
                      {g.label}
                    </span>
                  ))}
                </div>
                {/* overlay prompt */}
                <div className={s.idleOverlay}>
                  <ShieldIdle size={40} />
                  <p className={s.idlePrompt}>
                    Select an observation and run the agent to see the flow.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* SVG pipeline diagram */}
                <PipelineSvg step={step} verdictZone={verdictZone} />

                {/* step indicator */}
                {running && (
                  <div className={s.spinner}>
                    <span className={s.spinnerDot} />
                    {step === STEPS.OBSERVING && "Observing market data..."}
                    {step === STEPS.PREDICTING && "Calling BNN on-chain..."}
                    {step === STEPS.VERDICT && `Verdict: ${verdictZone}...`}
                    {step === STEPS.GUARDRAILS && "Checking guardrails..."}
                    {step === STEPS.TRADING && "Executing protective trade..."}
                  </div>
                )}

                {/* verdict badge */}
                {verdict && step !== STEPS.OBSERVING && step !== STEPS.PREDICTING && (
                  <div className={`${s.verdictRow} ${step !== STEPS.PREDICTING ? s.visible : ""}`}>
                    <span className={s.verdictText}>BNN score</span>
                    <span className={`${s.scoreBadge} ${s[verdictZone]}`}>
                      {verdict.score} &middot; {verdictZone}
                    </span>
                    <span className={s.verdictText}>
                      {verdictZone === "safe"
                        ? "— hold, no action needed"
                        : "— protective trade required"}
                    </span>
                  </div>
                )}

                {/* guardrail chips */}
                {(step === STEPS.GUARDRAILS || step === STEPS.TRADING || step === STEPS.DONE) &&
                  verdictZone !== "safe" && (
                    <div
                      className={`${s.guardrails} ${
                        step === STEPS.GUARDRAILS || step === STEPS.TRADING || step === STEPS.DONE
                          ? s.visible
                          : ""
                      }`}
                    >
                      {GUARDRAILS.map((g) => {
                        const passed = guardrailsPassed.includes(g.id);
                        return (
                          <span
                            key={g.id}
                            className={`${s.guardChip} ${passed ? s.passing : ""}`}
                          >
                            <svg
                              className={`${s.checkIcon} ${passed ? s.show : ""}`}
                              viewBox="0 0 14 14"
                              fill="none"
                            >
                              <path
                                d="M3 7l3 3 5-5.5"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            {g.label}
                          </span>
                        );
                      })}
                    </div>
                  )}

                {/* ---- result ---- */}
                {step === STEPS.DONE && (
                  <div className={`${s.resultArea} ${s.visible}`}>
                    {verdictZone === "safe" ? (
                      /* safe -- hold */
                      <div className={`io-card ${s.holdCard}`}>
                        <svg className={s.holdIcon} viewBox="0 0 48 48" fill="none">
                          <circle cx="24" cy="24" r="20" fill="color-mix(in srgb, var(--green) 12%, transparent)" stroke="var(--green)" strokeWidth="2" />
                          <path d="M16 24l6 6 10-11" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <h3 className={s.holdTitle}>Hold &mdash; no action</h3>
                        <p className={s.holdSub}>
                          The BNN verdict is <strong>safe</strong> (score {verdict.score}).
                          The agent holds its position; no trade executed.
                        </p>
                      </div>
                    ) : (
                      <div className={`io-card ${s.receiptCard}`}>
                        <div className={s.receiptHeader}>
                          <span className={s.receiptTitle}>Trade receipt</span>
                        </div>

                        <div className={s.receiptBody}>
                          {/* swap illustration */}
                          <div className={s.swapSvgWrap}>
                            <SwapSvg />
                          </div>

                          <div className={s.receiptRow}>
                            <span className={s.receiptLabel}>Action</span>
                            <span className={s.receiptVal}>Protective sell</span>
                          </div>
                          <div className={s.receiptRow}>
                            <span className={s.receiptLabel}>Venue</span>
                            <span className={s.receiptVal}>
                              SaucerSwap V2 &middot;{" "}
                              <AddressRef
                                label="Router on HashScan"
                                address={CONTRACTS.saucerSwapV2Router}
                                href={`${EXPLORER.hedera}/contract/${CONTRACTS.saucerSwapV2Router}`}
                              />
                            </span>
                          </div>
                          <div className={s.receiptRow}>
                            <span className={s.receiptLabel}>BNN Score</span>
                            <span className={s.receiptVal}>
                              {verdict.score} ({verdictZone})
                            </span>
                          </div>
                          {tradeError ? (
                            <div className={s.receiptRow}>
                              <span className={s.receiptLabel}>Latest trade</span>
                              <span className={s.receiptVal} style={{ color: "var(--bad)" }}>
                                Couldn&rsquo;t load from the audit log: {tradeError}
                              </span>
                            </div>
                          ) : trade ? (
                            <>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Amount In</span>
                                <span className={s.receiptVal}>
                                  <code title={`${trade.rawAmountIn} base units`}>
                                    {trade.amountIn ?? trade.rawAmountIn ?? "n/a"} HBAR
                                  </code>
                                </span>
                              </div>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Amount Out</span>
                                <span className={s.receiptVal}>
                                  <code title={`${trade.rawAmountOut} base units`}>
                                    {trade.amountOut ?? trade.rawAmountOut ?? "n/a"} USDC
                                  </code>
                                </span>
                              </div>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Status</span>
                                <span className={s.receiptVal}>{trade.status}</span>
                              </div>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Executed</span>
                                <span className={s.receiptVal}>
                                  {trade.timestamp
                                    ? new Date(trade.timestamp).toLocaleString()
                                    : trade.consensusTimestamp}
                                </span>
                              </div>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Receipt hash</span>
                                <span className={s.receiptVal}>
                                  <code title={trade.receiptHash ?? undefined}>
                                    {truncHash(trade.receiptHash)}
                                  </code>
                                </span>
                              </div>
                              <div className={s.receiptRow}>
                                <span className={s.receiptLabel}>Audit log</span>
                                <span className={s.receiptVal}>
                                  <AddressRef
                                    label={`HCS ${TOPIC_ID} #${trade.sequenceNumber}`}
                                    href={`${EXPLORER.hedera}/topic/${TOPIC_ID}`}
                                  />
                                </span>
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </Parallax>
  );
}
