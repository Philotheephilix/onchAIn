"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { CONTRACTS, EXPLORER } from "@/lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Simulated ledger records                                           */
/* ------------------------------------------------------------------ */
function fakeHash(seed) {
  const hex = "0123456789abcdef";
  let h = "0x";
  let n = seed;
  for (let i = 0; i < 64; i++) {
    n = (n * 1103515245 + 12345) & 0x7fffffff;
    h += hex[n % 16];
  }
  return h;
}

const SIMULATED_RECORDS = [
  {
    id: "EVT-001",
    type: "decision",
    timestamp: "2026-12-05T10:23:11Z",
    modelHash: CONTRACTS.modelId.slice(0, 18) + "..." + CONTRACTS.modelId.slice(-8),
    schemaHash: fakeHash(42).slice(0, 18) + "..." + fakeHash(42).slice(-8),
    inputHash: fakeHash(99).slice(0, 18) + "..." + fakeHash(99).slice(-8),
    fullInputHash: fakeHash(99),
    score: 304,
    decision: "safe",
    action: "allow-swap",
    chainRef: { chain: "hedera", tx: "sim-" + fakeHash(10).slice(2, 14) },
    fee: "0.0023 HBAR",
    prevHash: null,
    recordHash: fakeHash(1001),
  },
  {
    id: "EVT-002",
    type: "receipt",
    timestamp: "2026-12-05T10:23:14Z",
    modelHash: CONTRACTS.modelId.slice(0, 18) + "..." + CONTRACTS.modelId.slice(-8),
    schemaHash: fakeHash(42).slice(0, 18) + "..." + fakeHash(42).slice(-8),
    inputHash: fakeHash(103).slice(0, 18) + "..." + fakeHash(103).slice(-8),
    fullInputHash: fakeHash(103),
    score: null,
    decision: null,
    action: "swap-executed",
    chainRef: { chain: "hedera", tx: "sim-" + fakeHash(20).slice(2, 14) },
    fee: "0.1200 HBAR",
    prevHash: fakeHash(1001),
    recordHash: fakeHash(1002),
  },
  {
    id: "EVT-003",
    type: "cost",
    timestamp: "2026-12-05T10:23:19Z",
    modelHash: CONTRACTS.modelId.slice(0, 18) + "..." + CONTRACTS.modelId.slice(-8),
    schemaHash: fakeHash(42).slice(0, 18) + "..." + fakeHash(42).slice(-8),
    inputHash: fakeHash(107).slice(0, 18) + "..." + fakeHash(107).slice(-8),
    fullInputHash: fakeHash(107),
    score: null,
    decision: null,
    action: "inference-gas-cost",
    chainRef: { chain: "hedera", tx: "sim-" + fakeHash(30).slice(2, 14) },
    fee: "0.0089 HBAR",
    prevHash: fakeHash(1002),
    recordHash: fakeHash(1003),
  },
  {
    id: "EVT-004",
    type: "decision",
    timestamp: "2026-12-05T10:24:02Z",
    modelHash: CONTRACTS.modelId.slice(0, 18) + "..." + CONTRACTS.modelId.slice(-8),
    schemaHash: fakeHash(42).slice(0, 18) + "..." + fakeHash(42).slice(-8),
    inputHash: fakeHash(201).slice(0, 18) + "..." + fakeHash(201).slice(-8),
    fullInputHash: fakeHash(201),
    score: 520,
    decision: "defer",
    action: "flag-for-review",
    chainRef: { chain: "hedera", tx: "sim-" + fakeHash(40).slice(2, 14) },
    fee: "0.0023 HBAR",
    prevHash: fakeHash(1003),
    recordHash: fakeHash(1004),
  },
  {
    id: "EVT-005",
    type: "decision",
    timestamp: "2026-12-05T10:24:38Z",
    modelHash: CONTRACTS.modelId.slice(0, 18) + "..." + CONTRACTS.modelId.slice(-8),
    schemaHash: fakeHash(42).slice(0, 18) + "..." + fakeHash(42).slice(-8),
    inputHash: fakeHash(305).slice(0, 18) + "..." + fakeHash(305).slice(-8),
    fullInputHash: fakeHash(305),
    score: 888,
    decision: "risky",
    action: "revert-swap",
    chainRef: { chain: "hedera", tx: "sim-" + fakeHash(50).slice(2, 14) },
    fee: "0.0023 HBAR",
    prevHash: fakeHash(1004),
    recordHash: fakeHash(1005),
  },
];

/* ------------------------------------------------------------------ */
/*  Inline SVGs                                                        */
/* ------------------------------------------------------------------ */

/** Hash copy button for illustrative hashes (not addresses — no explorer link) */
function HashCopy({ value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch { /* noop */ }
  };
  return (
    <button
      type="button"
      className={s.hashCopyBtn}
      onClick={copy}
      title={copied ? "Copied" : "Copy hash"}
      aria-label={copied ? "Hash copied" : "Copy hash"}
    >
      {copied ? (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
          <path d="M3.5 10.5V3.5A1 1 0 0 1 4.5 2.5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        </svg>
      )}
    </button>
  );
}

/** Original SVG: chain link connecting two record hashes */
function ChainLinkSvg({ prevHash, currentHash, delay }) {
  return (
    <div className={s.chainSvgWrap}>
      <svg viewBox="0 0 40 40" className={s.chainSvg} role="img" aria-label="Hash chain link">
        {/* Vertical connecting line */}
        <line
          x1="20" y1="0" x2="20" y2="40"
          stroke="var(--accent)"
          strokeWidth="2"
          className={s.chainLineAnim}
          style={{ animationDelay: `${delay}s` }}
        />
        {/* Center link dot */}
        <circle
          cx="20" cy="20" r="4"
          fill="var(--accent)"
          className={s.chainDotCenter}
          style={{ animationDelay: `${delay + 0.3}s` }}
        />
        {/* Outer ring */}
        <circle
          cx="20" cy="20" r="8"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1"
          opacity=".3"
          className={s.chainDotCenter}
          style={{ animationDelay: `${delay + 0.4}s` }}
        />
      </svg>
    </div>
  );
}

/** Event type badge */
function EventTypeBadge({ type }) {
  const cls =
    type === "decision" ? s.eventTypeDecision :
    type === "receipt"  ? s.eventTypeReceipt :
    s.eventTypeCost;

  const icon =
    type === "decision" ? (
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <path d="M5 1v8M1 5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ) : type === "receipt" ? (
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <path d="M2 5.5L4 7.5 8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ) : (
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <circle cx="5" cy="5" r="3" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M5 3.5v3" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
      </svg>
    );

  return (
    <span className={`${s.eventType} ${cls}`}>
      {icon}
      {type}
    </span>
  );
}

function DecisionLabel({ decision }) {
  if (!decision) return <span className={s.fieldValMuted}>n/a</span>;
  const cls =
    decision === "safe" ? s.decisionSafe :
    decision === "defer" ? s.decisionDefer :
    s.decisionRisky;
  return <span className={cls}>{decision.toUpperCase()}</span>;
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function LedgerPage() {
  const [visibleRecords, setVisibleRecords] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const timerRef = useRef(null);
  const streamIdx = useRef(0);

  const startStream = useCallback(() => {
    setVisibleRecords([]);
    setIsStreaming(true);
    streamIdx.current = 0;

    const addNext = () => {
      if (streamIdx.current >= SIMULATED_RECORDS.length) {
        setIsStreaming(false);
        return;
      }
      const record = SIMULATED_RECORDS[streamIdx.current];
      if (record) {
        setVisibleRecords((prev) => [...prev, record]);
      }
      streamIdx.current += 1;
      timerRef.current = setTimeout(addNext, 1200);
    };

    // Start first record after a brief pause
    timerRef.current = setTimeout(addNext, 600);
  }, []);

  // Auto-start the stream on mount
  useEffect(() => {
    startStream();
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [startStream]);

  const handleReplay = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    startStream();
  };

  return (
    <Parallax as="main" className={s.page}>
      <div className="io-container io-section">
        {/* Header */}
        <header className={s.header}>
          <BackLink />
          <div className={s.headerRow}>
            <p className="io-eyebrow io-reveal">Hedera Consensus Service</p>
            <NetworkBadge status="preview" />
          </div>
          <h2 className="io-reveal io-reveal-2">
            <em>HCS</em> Audit Ledger
          </h2>
          <p className={`io-lead ${s.lead} io-reveal io-reveal-3`}>
            Every decision, receipt, and cost is recorded as an append-only entry on Hedera Consensus Service.
            Each record links to the previous via a hash chain — an immutable audit trail.
          </p>
          <div className={`${s.banner} io-reveal io-reveal-4`}>
            <span className={s.bannerStrong}>Preview</span> — when the topic deploys, records are read live
            via Mirror Node <code className={s.bannerCode}>GET /api/v1/topics/&#123;id&#125;/messages</code>{" "}
            and linked on <a href="https://hashscan.io/testnet" target="_blank" rel="noopener noreferrer" className={s.bannerLink}>HashScan</a>.
          </div>
        </header>

        {/* Ledger */}
        <section className={s.ledger}>
          <div className={s.ledgerHeader}>
            <h3 className={s.ledgerTitle}>Record Stream</h3>
            <div className={s.ledgerActions}>
              {isStreaming && (
                <span className={s.streamIndicator}>
                  <span className={s.streamDot}/> Streaming
                </span>
              )}
              <button
                className={`io-btn io-btn--ghost ${s.replayBtn}`}
                onClick={handleReplay}
                type="button"
              >
                Replay
              </button>
            </div>
          </div>

          {/* Records spine */}
          <div className={s.spine}>
            {visibleRecords.length === 0 && !isStreaming && (
              <div className={s.emptyState}>
                No records yet. Click Replay to start the simulated stream.
              </div>
            )}

            {visibleRecords.map((rec, i) => {
              if (!rec) return null;
              return (
              <div key={rec.id}>
                {/* Hash chain link between cards */}
                {i > 0 && visibleRecords[i - 1] && (
                  <ChainLinkSvg
                    prevHash={visibleRecords[i - 1].recordHash}
                    currentHash={rec.prevHash}
                    delay={0}
                  />
                )}

                {/* Record card */}
                <div
                  className={`io-card ${s.record}`}
                  style={{ animationDelay: `${0.05}s` }}
                >
                  <div className={s.recordInner}>
                    {/* Left: meta */}
                    <div className={s.recordMeta}>
                      <span className={s.eventId}>EVT-{String(i + 1).padStart(3, "0")}</span>
                      <EventTypeBadge type={rec.type} />
                      <span className={s.eventTimestamp}>
                        {new Date(rec.timestamp).toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    </div>

                    {/* Right: fields */}
                    <div className={s.recordFields}>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Model Hash</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.modelHash}</span>
                          <HashCopy value={CONTRACTS.modelId}/>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Schema Hash</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.schemaHash}</span>
                          <HashCopy value={fakeHash(42)}/>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Input Hash</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.inputHash}</span>
                          <HashCopy value={rec.fullInputHash}/>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Score / Decision</span>
                        <span className={s.fieldVal}>
                          {rec.score !== null ? (
                            <>{rec.score} / <DecisionLabel decision={rec.decision}/></>
                          ) : (
                            <span className={s.fieldValMuted}>n/a</span>
                          )}
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Action</span>
                        <span className={s.fieldVal}>{rec.action}</span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Chain / Tx Ref</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.chainRef.chain} / {rec.chainRef.tx}</span>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Fee</span>
                        <span className={s.fieldVal}>{rec.fee}</span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Prev Record Hash</span>
                        <span className={s.fieldVal}>
                          {rec.prevHash ? (
                            <>
                              <span className={s.hashText}>{rec.prevHash.slice(0, 14)}...{rec.prevHash.slice(-8)}</span>
                              <HashCopy value={rec.prevHash}/>
                            </>
                          ) : (
                            <span className={s.fieldValMuted}>genesis (none)</span>
                          )}
                        </span>
                      </div>

                      {/* Full-width hash row */}
                      <div className={s.hashRow}>
                        <div className={s.hashLabel}>Record Hash</div>
                        <div className={s.hashVal}>
                          <span className={s.hashText}>
                            {rec.recordHash.slice(0, 22)}...{rec.recordHash.slice(-12)}
                          </span>
                          <HashCopy value={rec.recordHash}/>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </section>

        {/* Explanation */}
        <div className={`io-card ${s.explainCard}`}>
          <div className={s.explainTitle}>How it works</div>
          <p className={s.explainText}>
            Each record is submitted as an HCS message on a dedicated topic. The
            <code>prev-record hash</code> in every entry forms a hash chain: tamper
            with any record and every subsequent hash breaks. When{" "}
            <code>hcsTopicId</code> is set, this page reads live from the Hedera
            Mirror Node at{" "}
            <code>GET /api/v1/topics/&#123;topicId&#125;/messages</code> and links
            each transaction on{" "}
            <a href="https://hashscan.io/testnet" target="_blank" rel="noopener noreferrer">
              HashScan
            </a>.
            Until then, the records above are simulated examples showing the
            structure each entry will carry.
          </p>
        </div>

        <p className={s.footnote}>
          Simulated records use deterministic pseudo-hashes for demonstration.
          No real transaction hashes are shown. When the HCS topic is deployed,
          this page will read live data from the Mirror Node API.
        </p>
      </div>
    </Parallax>
  );
}
