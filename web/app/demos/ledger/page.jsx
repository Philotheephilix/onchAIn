"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import { CONTRACTS, EXPLORER } from "@/lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Mirror Node fetch + mapping                                        */
/* ------------------------------------------------------------------ */

const TOPIC_ID = CONTRACTS.hcsTopicId ?? "0.0.11760170";
const MIRROR_URL = `https://testnet.mirrornode.hedera.com/api/v1/topics/${TOPIC_ID}/messages`;

/** Map real HCS message types to the display types the UI badges expect. */
function mapType(raw) {
  if (raw === "decision") return "decision";
  if (raw === "action_result") return "receipt";
  // expense, cost, or anything else -> cost
  return "cost";
}

/** Map a decision status string to the label the DecisionLabel component expects. */
function mapDecision(status) {
  if (!status) return null;
  if (status === "risk" || status === "risky") return "risky";
  if (status === "safe" || status === "allow") return "safe";
  if (status === "defer" || status === "borderline") return "defer";
  // For action_result / expense the status is "confirmed" etc.
  return null;
}

/** Derive a human-readable action string from the decoded HCS JSON. */
function deriveAction(msg) {
  if (msg.type === "decision") {
    if (msg.status === "risk" || msg.status === "risky") return "revert-swap";
    if (msg.status === "safe" || msg.status === "allow") return "allow-swap";
    if (msg.status === "defer") return "flag-for-review";
    return msg.status ?? "n/a";
  }
  if (msg.type === "action_result") {
    return msg.status === "confirmed" ? "swap-executed" : (msg.status ?? "n/a");
  }
  if (msg.type === "expense") {
    return msg.category ?? "network-fee";
  }
  return "n/a";
}

/** Derive fee / amount string. */
function deriveFee(msg) {
  if (msg.type === "expense" && msg.amount && msg.unit === "tinybar") {
    // 1 HBAR = 100_000_000 tinybar
    const hbar = Number(msg.amount) / 1e8;
    return `${hbar.toFixed(4)} HBAR`;
  }
  if (msg.type === "action_result" && msg.amountIn) {
    return `${msg.amountIn} in / ${msg.amountOut ?? "?"} out`;
  }
  return "n/a";
}

/** Truncate a hex hash for display: first 18 chars ... last 8 chars */
function truncHash(h) {
  if (!h || h.length <= 28) return h ?? "n/a";
  return h.slice(0, 18) + "..." + h.slice(-8);
}

/** Fetch HCS messages from the Hedera Mirror Node and map to UI records. */
async function fetchHcsMessages() {
  const res = await fetch(MIRROR_URL);
  if (!res.ok) throw new Error(`Mirror Node returned ${res.status}`);
  const data = await res.json();
  const messages = data.messages ?? [];

  return messages.map((m, i) => {
    // Base64-decode the message content
    const decoded = JSON.parse(atob(m.message));

    const modelHash = CONTRACTS.modelId
      ? truncHash(CONTRACTS.modelId)
      : "n/a";

    const score = decoded.score != null ? Number(decoded.score) : null;

    return {
      id: decoded.eventId ?? `seq-${m.sequence_number}`,
      type: mapType(decoded.type),
      rawType: decoded.type,
      timestamp: decoded.timestamp ?? m.consensus_timestamp,
      modelHash,
      fullModelHash: CONTRACTS.modelId ?? "n/a",
      planHash: truncHash(decoded.planHash),
      fullPlanHash: decoded.planHash ?? "n/a",
      receiptHash: truncHash(decoded.receiptHash),
      fullReceiptHash: decoded.receiptHash ?? "n/a",
      score,
      decision: mapDecision(decoded.status),
      action: deriveAction(decoded),
      chainRef: {
        chain: "hedera",
        topic: TOPIC_ID,
        seq: m.sequence_number,
      },
      fee: deriveFee(decoded),
      prevHash: decoded.prevRecordHash &&
        decoded.prevRecordHash !== "0x0000000000000000000000000000000000000000000000000000000000000000"
        ? decoded.prevRecordHash
        : null,
      recordHash: decoded.recordHash ?? m.running_hash,
      runningHash: m.running_hash,
      consensusTimestamp: m.consensus_timestamp,
      sequenceNumber: m.sequence_number,
    };
  });
}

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
  const [allRecords, setAllRecords] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef(null);
  const streamIdx = useRef(0);

  const loadMessages = useCallback(async () => {
    setFetchError(null);
    setIsLoading(true);
    try {
      const records = await fetchHcsMessages();
      setAllRecords(records);
      return records;
    } catch (err) {
      setFetchError(err.message ?? "Failed to fetch HCS messages");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const startStream = useCallback((records) => {
    if (!records || records.length === 0) return;
    setVisibleRecords([]);
    setIsStreaming(true);
    streamIdx.current = 0;

    const addNext = () => {
      if (streamIdx.current >= records.length) {
        setIsStreaming(false);
        return;
      }
      const record = records[streamIdx.current];
      if (record) {
        setVisibleRecords((prev) => [...prev, record]);
      }
      streamIdx.current += 1;
      timerRef.current = setTimeout(addNext, 1200);
    };

    // Start first record after a brief pause
    timerRef.current = setTimeout(addNext, 600);
  }, []);

  // Auto-fetch and stream on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const records = await loadMessages();
      if (!cancelled && records.length > 0) {
        startStream(records);
      }
    })();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [loadMessages, startStream]);

  const handleReplay = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    // Re-fetch fresh data each replay
    const records = await loadMessages();
    if (records.length > 0) startStream(records);
  };

  return (
    <Parallax as="main" className={s.page}>
      <div className="io-container io-section">
        {/* Header */}
        <header className={s.header}>
          <BackLink />
          <div className={s.headerRow}>
            <p className="io-eyebrow io-reveal">Hedera Consensus Service</p>
            <NetworkBadge status="live" chain="Hedera" />
          </div>
          <h2 className="io-reveal io-reveal-2">
            <em>HCS</em> Audit Ledger
          </h2>
          <p className={`io-lead ${s.lead} io-reveal io-reveal-3`}>
            Every decision, receipt, and cost is recorded as an append-only entry on Hedera Consensus Service.
            Each record links to the previous via a hash chain — an immutable audit trail.
          </p>
          <div className={`${s.banner} io-reveal io-reveal-4`}>
            <span className={s.bannerStrong}>Live</span> — real HCS messages from topic{" "}
            <code>{TOPIC_ID}</code>. Each entry links to the previous via{" "}
            <code>prevRecordHash</code>, forming a tamper-evident audit trail on{" "}
            <a href={`https://hashscan.io/testnet/topic/${TOPIC_ID}`} target="_blank" rel="noopener noreferrer" className={s.bannerLink}>HashScan</a>.
          </div>
        </header>

        {/* Error state */}
        {fetchError && (
          <div className={`io-card ${s.errorCard}`} style={{ color: "var(--danger, #e74c3c)", padding: "1rem", marginBottom: "1rem" }}>
            <strong>Error loading HCS messages:</strong> {fetchError}
          </div>
        )}

        {/* Ledger */}
        <section className={s.ledger}>
          <div className={s.ledgerHeader}>
            <h3 className={s.ledgerTitle}>Record Stream</h3>
            <div className={s.ledgerActions}>
              {(isStreaming || isLoading) && (
                <span className={s.streamIndicator}>
                  <span className={s.streamDot}/> {isLoading ? "Loading" : "Streaming"}
                </span>
              )}
              <button
                className={`io-btn io-btn--ghost ${s.replayBtn}`}
                onClick={handleReplay}
                type="button"
                disabled={isLoading}
              >
                Replay
              </button>
            </div>
          </div>

          {/* Records spine */}
          <div className={s.spine}>
            {visibleRecords.length === 0 && !isStreaming && !isLoading && !fetchError && (
              <div className={s.emptyState}>
                No records yet. Click Replay to fetch from the Mirror Node.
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
                      <span className={s.eventId}>#{rec.sequenceNumber}</span>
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
                          <HashCopy value={rec.fullModelHash}/>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Plan Hash</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.planHash}</span>
                          <HashCopy value={rec.fullPlanHash}/>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Receipt Hash</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>{rec.receiptHash}</span>
                          <HashCopy value={rec.fullReceiptHash}/>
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
                        <span className={s.fieldLabel}>Topic / Seq</span>
                        <span className={s.fieldVal}>
                          <span className={s.hashText}>
                            <a
                              href={`https://hashscan.io/testnet/topic/${rec.chainRef.topic}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "inherit", textDecoration: "underline" }}
                            >
                              {rec.chainRef.topic}
                            </a>{" "}
                            / #{rec.chainRef.seq}
                          </span>
                        </span>
                      </div>
                      <div className={s.field}>
                        <span className={s.fieldLabel}>Fee / Amount</span>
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
            Each record is submitted as an HCS message on topic{" "}
            <a
              href={`https://hashscan.io/testnet/topic/${TOPIC_ID}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {TOPIC_ID}
            </a>. The
            <code>prevRecordHash</code> in every entry forms a hash chain: tamper
            with any record and every subsequent hash breaks. This page reads from the Hedera
            Mirror Node at{" "}
            <code>GET /api/v1/topics/{TOPIC_ID}/messages</code> and links
            each entry on{" "}
            <a href="https://hashscan.io/testnet" target="_blank" rel="noopener noreferrer">
              HashScan
            </a>.
          </p>
        </div>

        <p className={s.footnote}>
          Showing {allRecords.length} record{allRecords.length !== 1 ? "s" : ""} from HCS topic{" "}
          <code>{TOPIC_ID}</code> on Hedera testnet.
        </p>
      </div>
    </Parallax>
  );
}
