"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import AddressRef from "@/components/demo/AddressRef";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { predict, zone } from "@/lib/bnn";
import {
  BNN_FIXTURES,
  BNN_FEATURE_FIELDS,
  CONTRACTS,
  EXPLORER,
  DECISION_LABEL,
  DEFAULT_PAIR,
} from "@/lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const TUNABLE_FIELDS = ["tx_amount_usd", "account_age_days"];

/* ------------------------------------------------------------------ */
/*  Inline SVG components (original artwork)                           */
/* ------------------------------------------------------------------ */

/** Animated pipeline — five nodes connected by a path.
 *  Nodes: SwapReq -> PoolManager -> beforeSwap -> BNN -> Result
 *  Token dots travel along the path; gate bar opens or slams shut. */
function PipelineSVG({ phase, zone: z }) {
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }, []);

  const isSafe = z === "safe";
  const isActive = phase === "flowing" || phase === "reverting";
  const showGreen = phase === "settled";
  const showRed = phase === "reverted";

  /* pipe color */
  const pipeColor =
    showGreen
      ? "var(--green)"
      : showRed
        ? "var(--bad)"
        : isActive
          ? "var(--accent)"
          : "var(--line)";

  /* node positions (on a 700x120 viewbox) */
  const nodes = [
    { cx: 60, label: "Swap" },
    { cx: 220, label: "Pool Mgr" },
    { cx: 370, label: "Hook" },
    { cx: 510, label: "BNN" },
    { cx: 640, label: isSafe ? "Pool" : "Revert" },
  ];

  /* which nodes are "lit" */
  const litIndex =
    phase === "idle"
      ? -1
      : phase === "calling"
        ? 1
        : phase === "evaluating"
          ? 3
          : phase === "flowing" || phase === "settled"
            ? 4
            : phase === "reverting" || phase === "reverted"
              ? 4
              : -1;

  return (
    <svg
      viewBox="0 0 700 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Swap pipeline visualization"
    >
      {/* definitions */}
      <defs>
        <path
          id="pipePath"
          d={`M ${nodes[0].cx} 60 L ${nodes[nodes.length - 1].cx} 60`}
        />
        <linearGradient id="pipeGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={pipeColor} stopOpacity=".3" />
          <stop offset="50%" stopColor={pipeColor} stopOpacity="1" />
          <stop offset="100%" stopColor={pipeColor} stopOpacity=".3" />
        </linearGradient>
      </defs>

      {/* background pipe */}
      <line
        x1={nodes[0].cx}
        y1={60}
        x2={nodes[nodes.length - 1].cx}
        y2={60}
        stroke="var(--line)"
        strokeWidth={3}
        strokeLinecap="round"
      />

      {/* active pipe overlay */}
      {isActive || showGreen || showRed ? (
        <line
          x1={nodes[0].cx}
          y1={60}
          x2={nodes[nodes.length - 1].cx}
          y2={60}
          stroke={pipeColor}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.5}
        />
      ) : null}

      {/* gate bar between BNN and result */}
      <rect
        x={574}
        y={42}
        width={4}
        rx={2}
        height={36}
        fill={showGreen ? "var(--green)" : showRed ? "var(--bad)" : "var(--ink-3)"}
        opacity={showGreen ? 0 : 1}
        style={
          !reduce.current
            ? {
                transformBox: "fill-box",
                transformOrigin: "center center",
                animation:
                  showGreen
                    ? "gateOpen .4s var(--ease) forwards"
                    : showRed
                      ? "gateSlam .35s var(--ease) forwards"
                      : "none",
              }
            : undefined
        }
      />

      {/* revert flash overlay */}
      {showRed && (
        <rect
          x={0}
          y={0}
          width={700}
          height={140}
          rx={16}
          fill="var(--bad)"
          opacity={0}
          style={
            !reduce.current
              ? { animation: "revertFlash .5s var(--ease) forwards" }
              : { opacity: 0.15 }
          }
        />
      )}

      {/* token dots traveling */}
      {phase === "flowing" && !reduce.current && (
        <>
          {[0, 1, 2].map((i) => (
            <circle
              key={`tf${i}`}
              r={5}
              fill="var(--green)"
              style={{
                offsetPath: `path('M ${nodes[0].cx} 60 L ${nodes[4].cx} 60')`,
                animation: `tokenForward 1.2s var(--ease) ${i * 0.18}s forwards`,
                opacity: 0,
              }}
            />
          ))}
        </>
      )}

      {phase === "reverting" && !reduce.current && (
        <>
          {[0, 1].map((i) => (
            <circle
              key={`tr${i}`}
              r={5}
              fill="var(--bad)"
              style={{
                offsetPath: `path('M ${nodes[0].cx} 60 L ${nodes[4].cx} 60')`,
                animation: `tokenRevert .8s var(--ease) ${i * 0.14}s forwards`,
                opacity: 0,
              }}
            />
          ))}
        </>
      )}

      {/* nodes */}
      {nodes.map((n, i) => {
        const lit = i <= litIndex;
        const isResult = i === 4;
        const nodeColor = isResult
          ? showGreen
            ? "var(--green)"
            : showRed
              ? "var(--bad)"
              : lit
                ? "var(--accent)"
                : "var(--ink-3)"
          : lit
            ? "var(--accent)"
            : "var(--ink-3)";

        return (
          <g key={i}>
            {/* outer halo */}
            <circle
              cx={n.cx}
              cy={60}
              r={16}
              fill={nodeColor}
              opacity={lit ? 0.1 : 0.04}
            />
            {/* inner dot */}
            <circle
              cx={n.cx}
              cy={60}
              r={lit ? 7 : 5}
              fill={lit ? nodeColor : "var(--paper)"}
              stroke={nodeColor}
              strokeWidth={2}
              style={
                lit && !reduce.current
                  ? { animation: "nodePulse 1.2s var(--ease) infinite" }
                  : undefined
              }
            />
            {/* label */}
            <text
              x={n.cx}
              y={100}
              textAnchor="middle"
              fill="var(--ink-3)"
              fontSize={11}
              fontFamily="var(--mono)"
              fontWeight={500}
              letterSpacing=".03em"
            >
              {n.label}
            </text>
            {/* connector arrows */}
            {i < nodes.length - 1 && (
              <polygon
                points={`${n.cx + 24},56 ${n.cx + 24},64 ${n.cx + 32},60`}
                fill={i < litIndex ? "var(--accent)" : "var(--line)"}
                opacity={0.5}
              />
            )}
          </g>
        );
      })}

      {/* PoolManager icon (mini diamond) */}
      <polygon
        points="220,44 228,52 220,60 212,52"
        fill="none"
        stroke="var(--il-stroke)"
        strokeWidth={1.5}
        opacity={0.3}
      />

      {/* Hook icon (curly bracket) */}
      <text
        x={370}
        y={44}
        textAnchor="middle"
        fill="var(--il-stroke)"
        fontSize={16}
        fontFamily="var(--mono)"
        opacity={0.3}
      >
        {"{ }"}
      </text>

      {/* BNN icon (3 dots neural) */}
      {[500, 510, 520].map((cx, i) => (
        <circle
          key={`bn${i}`}
          cx={cx}
          cy={42 + i * 4}
          r={2}
          fill="var(--il-stroke)"
          opacity={0.3}
        />
      ))}
    </svg>
  );
}

/** Small decorative token pair icon for the swap request card. */
function TokenPairIcon({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx={14} cy={18} r={11} fill="var(--il-mint)" stroke="var(--il-stroke)" strokeWidth={1.5} />
      <text x={14} y={22} textAnchor="middle" fontSize={10} fontFamily="var(--mono)" fontWeight={700} fill="var(--il-stroke)">E</text>
      <circle cx={24} cy={18} r={11} fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth={1.5} />
      <text x={24} y={22} textAnchor="middle" fontSize={10} fontFamily="var(--mono)" fontWeight={700} fill="var(--il-stroke)">U</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function clampU16(v) {
  const n = parseInt(v, 10);
  if (isNaN(n)) return 0;
  return Math.max(0, Math.min(65535, n));
}

/* ------------------------------------------------------------------ */
/*  Main page component                                                */
/* ------------------------------------------------------------------ */

export default function GateDemoPage() {
  /* --- state --- */
  const [fixtureKey, setFixtureKey] = useState("allow");
  const [fields, setFields] = useState(() => buildFields("allow"));
  const [phase, setPhase] = useState("idle"); // idle | calling | evaluating | flowing | reverting | settled | reverted
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const demoRef = useRef(null);
  const hasAutoPlayed = useRef(false);

  /* reduced motion check */
  const reduceMotion = useRef(false);
  useEffect(() => {
    reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  /* build fields from fixture */
  function buildFields(key) {
    const f = BNN_FIXTURES.find((x) => x.key === key);
    if (!f) return BNN_FEATURE_FIELDS.map(() => 0);
    return [...f.numeric];
  }

  /* pick a fixture */
  const pickFixture = useCallback((key) => {
    setFixtureKey(key);
    setFields(buildFields(key));
    setPhase("idle");
    setResult(null);
    setError(null);
  }, []);

  /* update a single tunable field */
  const updateField = useCallback((idx, raw) => {
    setFields((prev) => {
      const next = [...prev];
      next[idx] = clampU16(raw);
      return next;
    });
    setFixtureKey(null);
  }, []);

  /* attempt swap — calls REAL on-chain BNN */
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
        ac.signal.addEventListener("abort", () => {
          clearTimeout(t);
          r();
        });
      });

    try {
      /* step 1: calling pool manager (visual delay) */
      await delay(600);
      if (ac.signal.aborted) return;

      /* step 2: evaluating via BNN */
      setPhase("evaluating");
      const chosenFixture = BNN_FIXTURES.find((x) => x.key === fixtureKey);
      const tokenIn = chosenFixture?.tokenIn ?? DEFAULT_PAIR.tokenIn;
      const tokenOut = chosenFixture?.tokenOut ?? DEFAULT_PAIR.tokenOut;
      const verdict = await predict(fields, { tokenIn, tokenOut, signal: ac.signal });
      if (ac.signal.aborted) return;

      const z = verdict.zone;
      setResult(verdict);

      /* step 3: animate flow or revert */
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

  /* cleanup abort on unmount */
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  /* autoplay when the demo section scrolls into view */
  useEffect(() => {
    const el = demoRef.current;
    if (!el) return;
    if (reduceMotion.current) {
      /* reduced motion: show static final state immediately */
      hasAutoPlayed.current = true;
      return;
    }
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !hasAutoPlayed.current) {
            hasAutoPlayed.current = true;
            attemptSwap();
          }
        });
      },
      { threshold: 0.25, rootMargin: "0px 0px -10% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [attemptSwap]);

  /* replay: reset then re-run */
  const replay = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setPhase("idle");
    setResult(null);
    setError(null);
    /* defer one tick so state is reset before re-triggering */
    setTimeout(() => attemptSwap(), 60);
  }, [attemptSwap]);

  /* derived */
  const busy =
    phase === "calling" || phase === "evaluating" || phase === "flowing" || phase === "reverting";
  const verdictZone = result ? result.zone : null;

  /* tunable field indices */
  const tunableIndices = useMemo(
    () => TUNABLE_FIELDS.map((name) => BNN_FEATURE_FIELDS.indexOf(name)),
    []
  );

  /* ------------------------------------------------------------------ */
  /*  Render                                                             */
  /* ------------------------------------------------------------------ */

  return (
    <Parallax as="section" className={`io-section ${s.gate}`}>
      <div className="io-container">
        {/* back link */}
        <BackLink />

        {/* header */}
        <header className={`${s.header} io-reveal`}>
          <div className={s.headerRow}>
            <p className="io-eyebrow">Uniswap v4 &middot; Sepolia</p>
            <NetworkBadge status="sim" />
          </div>
          <h2>
            Allow, or <em>revert</em>.
          </h2>
          <p className={`io-lead ${s.headerLead}`}>
            A <code>beforeSwap</code> hook asks the BNN before the swap executes.
            Safe passes; risk or defer reverts the whole swap atomically
            &mdash; opt-in LP toxic-flow protection.
          </p>

          {/* simulation banner */}
          <div className={s.simBanner}>
            <svg
              className={s.simIcon}
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx={10} cy={10} r={8.5} stroke="currentColor" strokeWidth={1.5} />
              <line x1={10} y1={6} x2={10} y2={11} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
              <circle cx={10} cy={14} r={1} fill="currentColor" />
            </svg>
            <p>
              <strong>Simulation</strong> &mdash; GuardedSwapRouter is awaiting
              Sepolia deploy. This simulates the hook flow, but the allow/revert
              decision comes from the{" "}
              <strong style={{ color: "var(--ink)" }}>real on-chain BNN verdict</strong>{" "}
              (Hedera testnet).
            </p>
          </div>

          {/* PoolManager address */}
          <div className={s.addressRow}>
            <AddressRef
              label="PoolManager on Etherscan"
              address={CONTRACTS.poolManagerSepolia.address}
              href={`${EXPLORER.sepolia}/address/${CONTRACTS.poolManagerSepolia.address}`}
            />
          </div>
        </header>

        {/* body: input panel + pipeline */}
        <div ref={demoRef} className={`${s.body} io-reveal io-reveal-2`}>
          {/* left: input panel */}
          <div className={`io-card ${s.panel}`}>
            <p className={s.panelTitle}>Swap request</p>

            {/* fixture picker */}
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

            {/* tunable fields */}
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

            {/* token pair decoration */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 18,
                color: "var(--ink-3)",
                fontSize: 13,
                fontFamily: "var(--mono)",
              }}
            >
              <TokenPairIcon />
              <span>ETH &rarr; USDC&ensp;(simulated pair)</span>
            </div>

            {/* swap button */}
            <button
              className={s.swapBtn}
              onClick={attemptSwap}
              disabled={busy}
              type="button"
            >
              {busy ? (
                <>
                  <span className={s.spinner} />
                  {phase === "calling"
                    ? "Calling Pool Manager..."
                    : phase === "evaluating"
                      ? "BNN evaluating..."
                      : phase === "flowing"
                        ? "Tokens flowing..."
                        : "Reverting..."}
                </>
              ) : (
                "Attempt swap"
              )}
            </button>
          </div>

          {/* right: pipeline + result */}
          <div className={s.pipeWrap}>
            <div className={phase === "idle" ? s.pipelineIdle : s.pipeline}>
              <PipelineSVG phase={phase} zone={verdictZone} />
            </div>

            {/* verdict badge + score */}
            {result && (phase === "settled" || phase === "reverted") && (
              <div className={s.fadeUp} style={{ marginTop: 16 }}>
                <span
                  className={
                    verdictZone === "safe"
                      ? s.verdictSafe
                      : verdictZone === "risky"
                        ? s.verdictRisky
                        : s.verdictDefer
                  }
                >
                  {verdictZone === "safe"
                    ? "Allowed"
                    : verdictZone === "risky"
                      ? "Reverted  —  Risky"
                      : "Reverted  —  Borderline"}
                </span>
                <p className={s.scoreLine}>
                  BNN score: <span className={s.scoreVal}>{result.score}</span>
                  &ensp;/&ensp;zone: {DECISION_LABEL[result.decision] || verdictZone}
                </p>
                <button
                  type="button"
                  className={s.replayBtn}
                  onClick={replay}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M1.5 7a5.5 5.5 0 1 1 1.1 3.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M1.5 11V7h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Replay
                </button>
              </div>
            )}

            {/* result card */}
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
                  <p className={s.settledBody}>
                    The <code>beforeSwap</code> hook received a <strong>safe</strong> verdict
                    (score {result.score}). The swap executed normally and tokens transferred
                    to the pool. In production, this would be a real Uniswap v4 swap on Sepolia.
                  </p>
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
                  <div className={s.errorFields}>
                    <div className={s.errorRow}>
                      <span className={s.errorKey}>contextId</span>
                      <span className={`${s.errorVal} ${s.placeholder}`}>
                        0x00...simulated
                      </span>
                    </div>
                    <div className={s.errorRow}>
                      <span className={s.errorKey}>inputHash</span>
                      <span className={`${s.errorVal} ${s.placeholder}`}>
                        0x7f3a...illustrative
                      </span>
                    </div>
                    <div className={s.errorRow}>
                      <span className={s.errorKey}>modelHash</span>
                      <span className={`${s.errorVal} ${s.placeholder}`}>
                        {`${CONTRACTS.modelId.slice(0, 6)}...${CONTRACTS.modelId.slice(-4)}`}
                      </span>
                    </div>
                    <div className={s.errorRow}>
                      <span className={s.errorKey}>score</span>
                      <span className={s.errorVal}>{result.score}</span>
                    </div>
                    <div className={s.errorRow}>
                      <span className={s.errorKey}>policyVersion</span>
                      <span className={`${s.errorVal} ${s.placeholder}`}>
                        1 (illustrative)
                      </span>
                    </div>
                  </div>
                  <p className={s.gasNote}>
                    On revert, no durable event &mdash; the whole swap rolls back;
                    gas still paid.
                  </p>
                </div>
              )}

              {/* error message */}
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
      </div>
    </Parallax>
  );
}
