"use client";

import { useState, useRef, useCallback, useId, useEffect } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import { predict, zone, evaluateTwin } from "@/lib/bnn";
import {
  BNN_FEATURE_FIELDS,
  BNN_FEATURE_BOUNDS,
  BNN_FIXTURES,
  BNN_CUTOFFS,
  DECISION_LABEL,
  DECISION_ZONE,
  DEFAULT_PAIR,
  CONTRACTS,
  EXPLORER,
  EVALUATE_FIXTURES,
  BNN_RUNTIME_HASH,
} from "@/lib/config";
import EnsModelCard from "@/components/demo/EnsModelCard";
import s from "./page.module.css";

/* -----------------------------------------------------------
   SVG Score Gauge — original artwork, 300x180, three zone arcs
   ----------------------------------------------------------- */
function ScoreGauge({ score, activeZone }) {
  const cx = 150, cy = 140, r = 110;
  const startAngle = Math.PI;              // 180 deg (left)
  const endAngle   = 0;                    // 0 deg (right)
  const total      = 1000;

  // arc helper: angle 0 = right, PI = left
  // arc as a sampled polyline over the UPPER semicircle (no sweep-flag ambiguity)
  const arc = (from, to) => {
    const steps = 48;
    const p1 = startAngle - (from / total) * Math.PI;
    const p2 = startAngle - (to / total) * Math.PI;
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const a = p1 + (p2 - p1) * (i / steps);
      const x = cx + r * Math.cos(a);
      const y = cy - r * Math.sin(a);
      d += i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
    }
    return d;
  };

  // needle tip computed directly from the score (points from hub into the arc) — no CSS rotation
  const ns = Math.min(Math.max(score ?? 0, 0), total);
  const needlePhi = startAngle - (ns / total) * Math.PI;
  const needleLen = r - 24;
  const tipX = cx + needleLen * Math.cos(needlePhi);
  const tipY = cy - needleLen * Math.sin(needlePhi);

  // zone band boundaries
  const lower = BNN_CUTOFFS.lower;
  const upper = BNN_CUTOFFS.upper;

  // label positions (at midpoints of each zone arc)
  const labelPos = (from, to) => {
    const mid = (from + to) / 2;
    const angle = startAngle - (mid / total) * Math.PI;
    const lr = r + 20;
    return { x: cx + lr * Math.cos(angle), y: cy - lr * Math.sin(angle) };
  };

  const safeMid  = labelPos(0, lower);
  const deferMid = labelPos(lower, upper);
  const riskyMid = labelPos(upper, total);

  return (
    <svg viewBox="0 0 300 180" width="300" height="180" className={s.gaugeSvg} role="img" aria-label={`Risk score gauge showing ${score ?? "no"} score`}>
      <defs>
        <filter id="needle-shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="2" floodOpacity=".25" /></filter>
      </defs>

      {/* track */}
      <path d={arc(0, total)} fill="none" stroke="rgba(29,28,26,.12)" strokeWidth="14" strokeLinecap="round" />

      {/* zone arcs — active full, others dimmed (no blur) */}
      <path className={s.zoneArc} d={arc(0, lower)} fill="none" stroke="var(--green)" strokeWidth="14" strokeLinecap="round" opacity={activeZone === "safe" ? 1 : 0.22} />
      <path className={s.zoneArc} d={arc(lower, upper)} fill="none" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" opacity={activeZone === "defer" ? 1 : 0.22} />
      <path className={s.zoneArc} d={arc(upper, total)} fill="none" stroke="var(--bad)" strokeWidth="14" strokeLinecap="round" opacity={activeZone === "risky" ? 1 : 0.22} />

      {/* cutoff ticks */}
      {[lower, upper].map((val) => {
        const angle = startAngle - (val / total) * Math.PI;
        const x1 = cx + (r - 14) * Math.cos(angle);
        const y1 = cy - (r - 14) * Math.sin(angle);
        const x2 = cx + (r + 14) * Math.cos(angle);
        const y2 = cy - (r + 14) * Math.sin(angle);
        return <line key={val} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeWidth="2" opacity=".25" />;
      })}

      {/* zone labels */}
      <text x={safeMid.x} y={safeMid.y} textAnchor="middle" dominantBaseline="central" fill="var(--green)" fontSize="10" fontFamily="var(--mono)" fontWeight="600" letterSpacing=".08em" className={activeZone === "safe" ? s.zoneLabelActive : ""}>SAFE</text>
      <text x={deferMid.x} y={deferMid.y} textAnchor="middle" dominantBaseline="central" fill="var(--accent)" fontSize="10" fontFamily="var(--mono)" fontWeight="600" letterSpacing=".08em" className={activeZone === "defer" ? s.zoneLabelActive : ""}>DEFER</text>
      <text x={riskyMid.x} y={riskyMid.y} textAnchor="middle" dominantBaseline="central" fill="var(--bad)" fontSize="10" fontFamily="var(--mono)" fontWeight="600" letterSpacing=".08em" className={activeZone === "risky" ? s.zoneLabelActive : ""}>RISKY</text>

      {/* scale labels */}
      <text x={cx - r - 6} y={cy + 16} textAnchor="middle" fill="var(--ink-3)" fontSize="10" fontFamily="var(--mono)">0</text>
      <text x={cx + r + 6} y={cy + 16} textAnchor="middle" fill="var(--ink-3)" fontSize="10" fontFamily="var(--mono)">1000</text>

      {/* needle — straight line from hub to the computed tip (always upper half) */}
      <g filter="url(#needle-shadow)">
        {score != null && (
          <line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        )}
        <circle cx={cx} cy={cy} r="6" fill="var(--ink)" />
        <circle cx={cx} cy={cy} r="3" fill="var(--paper)" />
      </g>

      {/* center score — below the hub, clear of the needle */}
      {score != null && (
        <text x={cx} y={cy + 28} textAnchor="middle" fill="var(--ink)" fontSize="24" fontFamily="var(--dot)" fontWeight="800">{score}</text>
      )}
    </svg>
  );
}

/* -----------------------------------------------------------
   Placeholder gauge SVG (shown before first classify)
   ----------------------------------------------------------- */
function PlaceholderGauge() {
  return (
    <div className={s.placeholder}>
      <svg className={s.placeholderIcon} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="22" stroke="var(--ink-3)" strokeWidth="2" strokeDasharray="6 4" />
        <path d="M24 14v12l8 5" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className={s.placeholderText}>Pick a preset or tune features, then classify.</p>
    </div>
  );
}

/* -----------------------------------------------------------
   Copy button for hex values (Calldata / Raw return)
   ----------------------------------------------------------- */
function CopyHexButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };
  return (
    <button
      type="button"
      className={s.copyBtn}
      onClick={copy}
      title={copied ? "Copied" : "Copy hex"}
      aria-label={copied ? "Hex copied" : "Copy hex"}
    >
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M3.5 10.5V3.5A1 1 0 0 1 4.5 2.5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

/* -----------------------------------------------------------
   Elapsed-time hook + Main page component
   ----------------------------------------------------------- */
function useElapsed(running) {
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(0);
  useEffect(() => {
    if (!running) { setElapsed(0); return; }
    start.current = Date.now();
    const tick = setInterval(() => setElapsed(((Date.now() - start.current) / 1000).toFixed(1)), 100);
    return () => clearInterval(tick);
  }, [running]);
  return elapsed;
}

export default function ClassifierDemo() {
  const id = useId();
  const abortRef = useRef(null);

  // feature vector state — initialise with the safe fixture
  const [numeric, setNumeric] = useState(() => [...BNN_FIXTURES[0].numeric]);
  const [activePreset, setActivePreset] = useState("allow");

  // classification state
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // calldata expand toggle
  const [calldataExpanded, setCalldataExpanded] = useState(false);
  const [rawExpanded, setRawExpanded] = useState(false);

  const elapsed = useElapsed(loading);

  /* ---- preset fill ---- */
  const applyPreset = useCallback((fixture) => {
    setNumeric([...fixture.numeric]);
    setActivePreset(fixture.key);
    setError(null);
  }, []);

  /* ---- feature update ---- */
  const updateFeature = useCallback((idx, raw) => {
    const bounds = BNN_FEATURE_BOUNDS[idx] || { min: 0, max: 65535 };
    const parsed = parseInt(raw, 10);
    const v = Number.isNaN(parsed)
      ? bounds.min
      : Math.max(bounds.min, Math.min(bounds.max, parsed));
    setNumeric((prev) => {
      const next = [...prev];
      next[idx] = v;
      return next;
    });
    setActivePreset(null);
  }, []);

  /* ---- classify ---- */
  const classify = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLoading(true);
    setError(null);
    setCalldataExpanded(false);
    setRawExpanded(false);

    // Resolve the token pair: active preset carries its own admitted pair;
    // custom/tuned inputs fall back to DEFAULT_PAIR so predict() returns valid=true.
    const fixture = BNN_FIXTURES.find((f) => f.key === activePreset);
    const tokenIn  = fixture ? fixture.tokenIn  : DEFAULT_PAIR.tokenIn;
    const tokenOut = fixture ? fixture.tokenOut : DEFAULT_PAIR.tokenOut;

    try {
      const res = await predict(numeric, { tokenIn, tokenOut, signal: ac.signal });
      setResult(res);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Classification failed");
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [numeric, activePreset]);

  /* ---- cancel ---- */
  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setLoading(false);
  }, []);

  /* ---- derived ---- */
  // With correct token pairs, presets should always return valid=true.
  // Graceful invalid path only for genuinely invalid results.
  const invalid = Boolean(result && !result.valid);
  const displayScore    = result ? (result.valid ? result.score    : null) : null;
  const displayDecision = result ? (result.valid ? result.decision : null) : null;
  // Derive zone from DECISION_ZONE[decision] so colour always matches the label.
  const displayZone     = result ? (result.valid ? DECISION_ZONE[result.decision] : null) : null;
  const verdictClass = displayZone === "safe" ? s.verdictSafe : displayZone === "defer" ? s.verdictDefer : displayZone === "risky" ? s.verdictRisky : "";

  // Twin-chain evaluate state: { [fixtureIndex]: { hedera, sepolia, rawMatch } | "loading" | Error }
  const [twinResults, setTwinResults] = useState({});
  const [twinRunning, setTwinRunning] = useState(false);
  const twinAbortRef = useRef(null);

  const runTwinComparison = useCallback(async () => {
    if (twinAbortRef.current) twinAbortRef.current.abort();
    const ac = new AbortController();
    twinAbortRef.current = ac;
    setTwinRunning(true);
    setTwinResults(Object.fromEntries(EVALUATE_FIXTURES.map((_, i) => [i, "loading"])));

    for (let i = 0; i < EVALUATE_FIXTURES.length; i++) {
      if (ac.signal.aborted) break;
      try {
        const res = await evaluateTwin(EVALUATE_FIXTURES[i].words, { signal: ac.signal });
        setTwinResults((prev) => ({ ...prev, [i]: res }));
      } catch (err) {
        if (err.name !== "AbortError") {
          setTwinResults((prev) => ({ ...prev, [i]: err }));
        }
      }
    }
    setTwinRunning(false);
    twinAbortRef.current = null;
  }, []);

  return (
    <Parallax as="section" className={`io-container ${s.page}`}>
      {/* back link */}
      <BackLink />

      {/* header */}
      <header className={`${s.header} io-reveal io-reveal-2`}>
        <div className={s.headerTop}>
          <p className="io-eyebrow">Integer BNN</p>
          <NetworkBadge status="live" chain="Hedera testnet" />
        </div>
        <h2>The same bytes, one <em>verdict</em>.</h2>
        <p className={`io-lead ${s.lead}`}>
          Pick a preset or tune the features, then classify on live Hedera.
        </p>
        <span className={s.honest}>
          Synthetic admitted inputs, testnet &mdash; a deterministic prototype, not a real-market oracle.
        </span>
      </header>

      {/* two-column layout */}
      <div className={`${s.layout} io-reveal io-reveal-3`}>
        {/* ---- LEFT: controls ---- */}
        <div className={`io-card ${s.controls}`}>
          {/* presets */}
          <div className={s.presets}>
            {BNN_FIXTURES.map((f) => (
              <button
                key={f.key}
                className={activePreset === f.key ? s.presetBtnActive : s.presetBtn}
                onClick={() => applyPreset(f)}
                type="button"
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* feature fields */}
          <div className={s.fields} role="group" aria-label="BNN feature inputs">
            {BNN_FEATURE_FIELDS.map((name, i) => {
              const fieldId = `${id}-f-${i}`;
              const bounds = BNN_FEATURE_BOUNDS[i] || { min: 0, max: 65535 };
              const step = bounds.max <= 50 ? 1 : Math.max(1, Math.round((bounds.max - bounds.min) / 500));
              return (
                <div className={s.field} key={name}>
                  <label className={s.fieldLabel} htmlFor={fieldId}>
                    {name.replace(/_/g, " ")}
                  </label>
                  <input
                    id={fieldId}
                    className={s.fieldInput}
                    type="number"
                    min={bounds.min}
                    max={bounds.max}
                    step={step}
                    value={numeric[i]}
                    onChange={(e) => updateFeature(i, e.target.value)}
                  />
                  <input
                    type="range"
                    className={s.slider}
                    min={bounds.min}
                    max={bounds.max}
                    step={step}
                    value={numeric[i]}
                    onChange={(e) => updateFeature(i, e.target.value)}
                    aria-label={`${name} slider`}
                  />
                </div>
              );
            })}
          </div>

          {/* classify button */}
          <div className={s.classifyRow}>
            <button
              className={s.classifyBtn}
              onClick={classify}
              disabled={loading}
              type="button"
            >
              {loading ? (
                <>
                  <span className={s.spinner} aria-hidden="true" />
                  Classifying...
                </>
              ) : (
                "Classify on-chain"
              )}
            </button>
            {loading && (
              <button className={s.cancelBtn} onClick={cancel} type="button">
                Cancel
              </button>
            )}
          </div>

          {/* error with inline retry */}
          {error && (
            <div className={s.error} role="alert">
              {error}
              <button className={s.retryBtn} onClick={classify} type="button">
                Retry
              </button>
            </div>
          )}
        </div>

        {/* ---- RIGHT: results ---- */}
        <div className={s.results} role="status" aria-live="polite">
          {/* loading elapsed indicator */}
          {loading && (
            <div className={s.elapsedBar}>
              <span className={s.spinner} aria-hidden="true" />
              <span>{elapsed}s elapsed &mdash; typically ~3&ndash;5s</span>
            </div>
          )}

          {/* gauge */}
          {result ? (
            <div className={s.gaugeCard}>
              <div className={s.gaugeWrap}>
                <ScoreGauge score={displayScore} activeZone={displayZone} />
              </div>

              {/* verdict */}
              <div className={s.verdict}>
                <span className={`${s.verdictLabel} ${verdictClass}`}>
                  {displayDecision != null ? DECISION_LABEL[displayDecision] : "—"}
                </span>
                <span className={result.valid ? s.validTrue : s.validFalse}>
                  {result.valid ? "valid" : "invalid"}
                </span>
              </div>

              {/* graceful invalid state — only when predict() genuinely returns valid=false */}
              {invalid && (
                <p className={s.honest}>
                  The on-chain call returned valid=false &mdash; the token pair wasn&rsquo;t recognised as an admitted category. The RPC call did execute (see evidence below); switch to a preset for a valid admitted pair.
                </p>
              )}

              {/* facts */}
              <div className={s.facts}>
                <div className={s.fact}>
                  <div className={s.factValue}>{result.valid ? `${result.margin >= 0 ? "+" : ""}${result.margin}` : "—"}</div>
                  <div className={s.factLabel}>Margin</div>
                </div>
              </div>
            </div>
          ) : !loading ? (
            <PlaceholderGauge />
          ) : null}

          {/* "What just happened?" explainer */}
          {result && result.valid && (
            <details className={s.explainer}>
              <summary className={s.explainerSummary}>What just happened?</summary>
              <div className={s.explainerBody}>
                <p>
                  Your browser sent an <code>eth_call</code> to the RiskGuard contract on
                  Hedera testnet, passing the 11 feature values and a token-pair address.
                  Inside the contract, a binarised neural network scores the input using
                  integer XNOR and popcount &mdash; no floats, no off-chain oracle.
                </p>
                <p>
                  The returned uint16 score is mapped to a zone: <strong>Allow</strong> (score &le; {BNN_CUTOFFS.lower}),
                  <strong> Risk</strong> (score &ge; {BNN_CUTOFFS.upper}), or <strong>Defer</strong> (between).
                  Because every operation is deterministic integer math, the identical calldata
                  produces the identical verdict on any EVM chain.
                </p>
              </div>
            </details>
          )}

          {/* on-chain evidence */}
          {result && (
            <div className={s.evidence}>
              <div className={s.evidenceTitle}>On-chain evidence</div>

              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Contract</span>
                <span className={s.evidenceVal}>
                  <AddressRef
                    label="RiskGuard on HashScan"
                    address={result.address}
                    href={`${EXPLORER.hedera}/contract/${result.address}`}
                  />
                </span>
              </div>

              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Calldata</span>
                <span className={s.evidenceVal}>
                  <span className={s.hexRow}>
                    <code className={s.hexSnippet}>
                      {calldataExpanded ? result.calldata : `${result.calldata.slice(0, 42)}…`}
                    </code>
                    <span className={s.hexActions}>
                      <CopyHexButton text={result.calldata} />
                      {!calldataExpanded && (
                        <button className={s.expandBtn} onClick={() => setCalldataExpanded(true)} type="button">
                          expand
                        </button>
                      )}
                      {calldataExpanded && (
                        <button className={s.expandBtn} onClick={() => setCalldataExpanded(false)} type="button">
                          collapse
                        </button>
                      )}
                    </span>
                  </span>
                </span>
              </div>

              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Raw return</span>
                <span className={s.evidenceVal}>
                  <span className={s.hexRow}>
                    <code className={s.hexSnippet}>
                      {rawExpanded ? result.raw : `${result.raw.slice(0, 42)}…`}
                    </code>
                    <span className={s.hexActions}>
                      <CopyHexButton text={result.raw} />
                      {!rawExpanded && (
                        <button className={s.expandBtn} onClick={() => setRawExpanded(true)} type="button">
                          expand
                        </button>
                      )}
                      {rawExpanded && (
                        <button className={s.expandBtn} onClick={() => setRawExpanded(false)} type="button">
                          collapse
                        </button>
                      )}
                    </span>
                  </span>
                </span>
              </div>
            </div>
          )}

          {/* ---- DETERMINISM PANEL: Twin-chain evaluate() comparison ---- */}
          <div className={s.determinism}>
            <h3 className={s.determinismTitle}>
              Determinism &mdash; Hedera vs Sepolia
            </h3>
            <p className={s.twinLead}>
              The same frozen <code>evaluate(uint64[3])</code> contract deployed on both chains.
              Three fixture inputs, identical calldata &mdash; raw returns must match byte-for-byte.
            </p>

            <div className={s.twinContracts}>
              <AddressRef
                label="SentinelBNN on HashScan"
                address={CONTRACTS.sentinelBnnHedera.address}
                href={`${EXPLORER.hedera}/contract/${CONTRACTS.sentinelBnnHedera.address}`}
              />
              <AddressRef
                label="SentinelBNN on Etherscan"
                address={CONTRACTS.sentinelBnnSepolia.address}
                href={`${EXPLORER.sepolia}/address/${CONTRACTS.sentinelBnnSepolia.address}`}
              />
            </div>

            <button
              className={s.twinRunBtn}
              onClick={runTwinComparison}
              disabled={twinRunning}
              type="button"
            >
              {twinRunning ? (
                <>
                  <span className={s.spinner} aria-hidden="true" />
                  Running twin calls&hellip;
                </>
              ) : Object.keys(twinResults).length > 0 ? (
                "Re-run twin comparison"
              ) : (
                "Run twin comparison"
              )}
            </button>

            {EVALUATE_FIXTURES.map((fix, i) => {
              const tr = twinResults[i];
              const isLoading = tr === "loading";
              const isError = tr instanceof Error;
              const isDone = tr && !isLoading && !isError;
              return (
                <div key={i} className={s.twinFixture}>
                  <div className={s.twinFixLabel}>
                    <span className={s.twinFixName}>{fix.label}</span>
                    <span className={s.twinFixExpected}>expected score {fix.score}</span>
                  </div>

                  {isLoading && (
                    <div className={s.twinLoading}>
                      <span className={s.spinner} aria-hidden="true" />
                      <span>Calling both chains&hellip;</span>
                    </div>
                  )}

                  {isError && (
                    <div className={s.twinError}>{tr.message}</div>
                  )}

                  {isDone && (
                    <>
                      <div className={s.columns}>
                        <div className={s.column}>
                          <div className={s.colHeader}>
                            <span className={s.colChain}>Hedera</span>
                            <span className={s.colLive}>live</span>
                          </div>
                          <div className={s.colScore}>{tr.hedera.raw}</div>
                          <div className={`${s.colZone} ${zone(tr.hedera.raw) === "safe" ? s.zoneSafe : zone(tr.hedera.raw) === "defer" ? s.zoneDefer : s.zoneRisky}`}>
                            {zone(tr.hedera.raw)}
                          </div>
                          <div className={s.twinRaw}>
                            <span className={s.twinRawLabel}>Raw return</span>
                            <code className={s.twinRawHex}>{tr.hedera.rawReturn}</code>
                          </div>
                        </div>

                        <div className={s.column}>
                          <div className={s.colHeader}>
                            <span className={s.colChain}>Sepolia</span>
                            <span className={s.colLive}>live</span>
                          </div>
                          <div className={s.colScore}>{tr.sepolia.raw}</div>
                          <div className={`${s.colZone} ${zone(tr.sepolia.raw) === "safe" ? s.zoneSafe : zone(tr.sepolia.raw) === "defer" ? s.zoneDefer : s.zoneRisky}`}>
                            {zone(tr.sepolia.raw)}
                          </div>
                          <div className={s.twinRaw}>
                            <span className={s.twinRawLabel}>Raw return</span>
                            <code className={s.twinRawHex}>{tr.sepolia.rawReturn}</code>
                          </div>
                        </div>
                      </div>

                      <div className={s.matchRow}>
                        {tr.rawMatch ? (
                          <span className={s.matchSuccess}>
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                              <path d="M5 8.5l2 2 4-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            Raw returns match &mdash; deterministic
                          </span>
                        ) : (
                          <span className={s.matchFail}>
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                              <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            </svg>
                            Raw mismatch
                          </span>
                        )}
                      </div>
                    </>
                  )}

                  {!tr && null}
                </div>
              );
            })}

            {/* summary: all 3 matched? */}
            {Object.keys(twinResults).length === EVALUATE_FIXTURES.length &&
              !twinRunning &&
              EVALUATE_FIXTURES.every((_, i) => twinResults[i] && !(twinResults[i] instanceof Error) && twinResults[i] !== "loading") && (
              <div className={s.twinSummary}>
                {EVALUATE_FIXTURES.every((_, i) => twinResults[i].rawMatch) ? (
                  <span className={s.matchSuccess}>
                    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M5 8.5l2 2 4-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    All 3 fixtures: identical raw returns across Hedera &amp; Sepolia
                  </span>
                ) : (
                  <span className={s.matchFail}>
                    Some fixtures did not match — check individual results above.
                  </span>
                )}
                <div className={s.twinHashRow}>
                  <span className={s.twinHashLabel}>BNN runtime hash</span>
                  <code className={s.twinHashVal}>{BNN_RUNTIME_HASH}</code>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ENS model record — resolved live from klarityy.eth */}
        <EnsModelCard
          modelSubname="risk-bnn.klarityy.eth"
          style={{ marginTop: "24px" }}
        />
      </div>
    </Parallax>
  );
}
