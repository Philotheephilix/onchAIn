"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { streamReply, MAX_Q_TOKENS, MAX_REPLY_TOKENS } from "@/lib/bytechat";
import { CONTRACTS, EXPLORER, DEMOS } from "@/lib/config";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import Parallax from "@/components/Parallax";
import s from "./page.module.css";

const CONTRACT = CONTRACTS.byteChat.address;
const EXPLORER_URL = EXPLORER.hedera + "/contract/" + CONTRACT;

/* While Davinci AI is inactive, free-text prompts are off and only the
   example prompts below can be sent. Set its status back to "live" in
   lib/config.js to turn typing on again. */
const INACTIVE = DEMOS.find((d) => d.slug === "chatbot")?.status === "inactive";

const PRESETS = ["hello", "what is eip20?", "what is eip721?", "what is eip1559?", "what is eip4844?", "what is eip7702?"];

const REASON_LABELS = {
  eos: "end-of-sequence",
  context: "context full",
  max: "max tokens",
  invalid: "invalid token",
  stopped: "stopped by user",
};

/* ------------------------------------------------------------------ */
/*  SVG: network / forward-pass motif                                  */
/* ------------------------------------------------------------------ */
function NetworkSvg({ active }) {
  const layers = [
    [{ x: 40, y: 18 }, { x: 40, y: 50 }, { x: 40, y: 82 }],
    [{ x: 130, y: 10 }, { x: 130, y: 36 }, { x: 130, y: 62 }, { x: 130, y: 88 }],
    [{ x: 220, y: 30 }, { x: 220, y: 68 }],
    [{ x: 290, y: 50 }],
  ];
  const edges = [];
  for (let l = 0; l < layers.length - 1; l++) {
    for (const a of layers[l]) {
      for (const b of layers[l + 1]) {
        edges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
  }

  return (
    <svg
      className={s.networkSvg}
      viewBox="0 0 320 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {edges.map((e, i) => (
        <line
          key={`e${i}`}
          x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2}
          className={`${s.edgeLine} ${active ? s.active : ""}`}
          style={active ? { animationDelay: `${(i * 0.07) % 1.2}s` } : undefined}
        />
      ))}

      {active && edges.filter((_, i) => i % 3 === 0).map((e, i) => (
        <circle
          key={`f${i}`}
          r="2.5"
          className={`${s.dataFlow} ${active ? s.active : ""}`}
          style={{
            offsetPath: `path("M ${e.x1} ${e.y1} L ${e.x2} ${e.y2}")`,
            animationDelay: `${i * 0.18}s`,
          }}
        />
      ))}

      {layers.flat().map((n, i) => (
        <circle
          key={`n${i}`}
          cx={n.x} cy={n.y} r="8"
          className={`${s.nodeCircle} ${active ? s.active : ""}`}
        />
      ))}

      <text x="40" y="100" textAnchor="middle" fill="rgba(238,235,228,.3)" fontSize="8" fontFamily="var(--mono)">input</text>
      <text x="130" y="100" textAnchor="middle" fill="rgba(238,235,228,.3)" fontSize="8" fontFamily="var(--mono)">hidden</text>
      <text x="220" y="100" textAnchor="middle" fill="rgba(238,235,228,.3)" fontSize="8" fontFamily="var(--mono)">output</text>
      <text x="290" y="100" textAnchor="middle" fill="rgba(238,235,228,.3)" fontSize="8" fontFamily="var(--mono)">token</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Progress bar + counter (determinate)                               */
/* ------------------------------------------------------------------ */
function StreamProgress({ step, elapsed }) {
  const pct = Math.min(100, ((step + 1) / MAX_REPLY_TOKENS) * 100);
  const elapsedStr = elapsed >= 0 ? (elapsed / 1000).toFixed(1) : "0.0";

  return (
    <div
      className={s.progressWrap}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className={s.progressBar}>
        <div
          className={s.progressFill}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={0}
          aria-valuemax={MAX_REPLY_TOKENS}
          aria-label={`Token ${step + 1} of approximately ${MAX_REPLY_TOKENS}`}
        />
      </div>
      <div className={s.progressText}>
        <span>
          Token {step + 1} / ~{MAX_REPLY_TOKENS}
        </span>
        <span className={s.progressElapsed}>{elapsedStr}s</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Evidence panel (dark, mono) with progressive disclosure             */
/* ------------------------------------------------------------------ */
function EvidencePanel({ streaming, evidence, step, elapsed }) {
  const [expanded, setExpanded] = useState(false);
  const [rawExpanded, setRawExpanded] = useState(false);
  const [copiedField, setCopiedField] = useState(null);

  const copyHex = useCallback((text, field) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1200);
  }, []);

  return (
    <div className={s.evidencePanel}>
      <div className={s.svgWrap}>
        <NetworkSvg active={streaming} />
      </div>

      <div className={s.evidenceTitle}>On-chain evidence</div>

      {/* One-line summary always visible when evidence exists */}

      {!evidence && !streaming && (
        <div className={s.idleState}>Send a message to begin inference</div>
      )}

      {evidence && (
        <>
          <div className={s.evidenceRow}>
            <span className={s.evidenceLabel}>Contract</span>
            <span className={s.evidenceVal}>
              <AddressRef
                label="Davinci AI on HashScan"
                address={CONTRACTS.byteChat.address}
                href={`${EXPLORER.hedera}/contract/${CONTRACTS.byteChat.address}`}
              />
            </span>
          </div>
          <div className={s.evidenceRow}>
            <span className={s.evidenceLabel}>Step</span>
            <span className={s.evidenceVal}>{evidence.step}</span>
          </div>
          <div className={s.evidenceRow}>
            <span className={s.evidenceLabel}>Token ID</span>
            <span className={s.evidenceVal}>{evidence.tokenId}</span>
          </div>
          <div className={s.evidenceRow}>
            <span className={s.evidenceLabel}>Logit</span>
            <span className={s.evidenceVal}>{evidence.logit}</span>
          </div>
          <div className={s.evidenceRow}>
            <span className={s.evidenceLabel}>History len</span>
            <span className={s.evidenceVal}>{evidence.historyLen}</span>
          </div>

          {/* Calldata expandable */}
          {evidence.calldata && (
            <div className={s.calldataWrap}>
              <div className={s.calldataHeader}>
                <button
                  className={s.expandBtn}
                  onClick={() => setExpanded((p) => !p)}
                  aria-expanded={expanded}
                >
                  <span className={s.expandArrow} data-open={expanded}>&#9654;</span>
                  Calldata
                </button>
                <button
                  className={s.copyHexBtn}
                  onClick={() => copyHex(evidence.calldata, "calldata")}
                  aria-label="Copy calldata"
                >
                  {copiedField === "calldata" ? "Copied" : "Copy"}
                </button>
              </div>
              {expanded && (
                <div className={s.calldataFull}>
                  <code style={{ fontSize: 11 }}>{evidence.calldata}</code>
                </div>
              )}
            </div>
          )}

          {/* Raw result expandable */}
          {evidence.resultHex && (
            <div className={s.calldataWrap}>
              <div className={s.calldataHeader}>
                <button
                  className={s.expandBtn}
                  onClick={() => setRawExpanded((p) => !p)}
                  aria-expanded={rawExpanded}
                >
                  <span className={s.expandArrow} data-open={rawExpanded}>&#9654;</span>
                  Raw result
                </button>
                <button
                  className={s.copyHexBtn}
                  onClick={() => copyHex(evidence.resultHex, "raw")}
                  aria-label="Copy raw result"
                >
                  {copiedField === "raw" ? "Copied" : "Copy"}
                </button>
              </div>
              {rawExpanded && (
                <div className={s.calldataFull}>
                  <code style={{ fontSize: 11 }}>{evidence.resultHex}</code>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Progress bar during streaming */}
      {streaming && typeof step === "number" && (
        <StreamProgress step={step} elapsed={elapsed} />
      )}

      {streaming && (
        <div className={s.pulse}>
          <span className={s.pulseDot} />
          eth_call &rarr; Hedera &middot; computing forward pass
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Waiting hint for slow gaps between tokens                          */
/* ------------------------------------------------------------------ */
function useTokenGapHint(streaming, lastTokenTime) {
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    if (!streaming) { setShowHint(false); return; }
    const id = setInterval(() => {
      if (lastTokenTime.current && Date.now() - lastTokenTime.current > 3000) {
        setShowHint(true);
      } else {
        setShowHint(false);
      }
    }, 500);
    return () => clearInterval(id);
  }, [streaming, lastTokenTime]);
  return showHint;
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function ChatbotDemo() {
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [evidence, setEvidence] = useState(null);
  const [input, setInput] = useState("");
  const [currentStep, setCurrentStep] = useState(-1);
  const [streamStart, setStreamStart] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const [retryPrompt, setRetryPrompt] = useState(null);
  const abortRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const lastTokenTime = useRef(null);
  const inputRef = useRef(null);

  const showGapHint = useTokenGapHint(streaming, lastTokenTime);

  // elapsed timer
  useEffect(() => {
    if (!streaming || !streamStart) return;
    const id = setInterval(() => setElapsed(Date.now() - streamStart), 200);
    return () => clearInterval(id);
  }, [streaming, streamStart]);

  // auto-scroll within the messages container (not the page)
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleSend = useCallback(async (prompt) => {
    const text = (prompt ?? input).trim();
    if (!text || streaming) return;
    if (INACTIVE && !PRESETS.includes(text)) return;
    setInput("");
    setError(null);
    setRetryPrompt(null);

    const userMsg = { role: "user", text };
    const assistantMsg = { role: "assistant", text: "", reason: null, tokens: [] };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setEvidence(null);
    setCurrentStep(-1);
    setStreamStart(Date.now());
    setElapsed(0);
    lastTokenTime.current = Date.now();

    try {
      for await (const step of streamReply(text, { signal: controller.signal })) {
        if (step.done) {
          setMessages((prev) => {
            const next = [...prev];
            const last = { ...next[next.length - 1] };
            last.reason = step.reason;
            next[next.length - 1] = last;
            return next;
          });
          setEvidence((prev) => prev ? { ...prev, done: true } : prev);
          break;
        }

        lastTokenTime.current = Date.now();
        setCurrentStep(step.step);

        setMessages((prev) => {
          const next = [...prev];
          const last = { ...next[next.length - 1] };
          last.text += step.piece;
          last.tokens = [...(last.tokens || []), { piece: step.piece, id: step.tokenId }];
          next[next.length - 1] = last;
          return next;
        });

        setEvidence({
          step: step.step,
          tokenId: step.tokenId,
          logit: step.logit,
          historyLen: step.historyLen,
          calldata: step.calldata,
          resultHex: step.resultHex,
        });
      }
    } catch (err) {
      if (err.message === "CANCELLED") {
        // User stopped — append [stopped] tag
        setMessages((prev) => {
          const next = [...prev];
          const last = { ...next[next.length - 1] };
          last.text += " [stopped]";
          last.reason = "stopped";
          next[next.length - 1] = last;
          return next;
        });
      } else {
        // RPC failure — show inline error with retry
        setError(err.message || "Network error");
        setRetryPrompt(text);
        setMessages((prev) => {
          const next = [...prev];
          const last = { ...next[next.length - 1] };
          last.reason = "error";
          next[next.length - 1] = last;
          return next;
        });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      lastTokenTime.current = null;
      setCurrentStep(-1);
    }
  }, [input, streaming]);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleRetry = useCallback(() => {
    if (!retryPrompt) return;
    // Remove the failed assistant message before retrying
    setMessages((prev) => {
      const next = [...prev];
      // remove last assistant msg (error) and last user msg
      if (next.length >= 2) return next.slice(0, -2);
      return next;
    });
    setError(null);
    // small delay so state settles before re-sending
    setTimeout(() => handleSend(retryPrompt), 50);
  }, [retryPrompt, handleSend]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const isLastStreaming = streaming && messages.length > 0 && messages[messages.length - 1].role === "assistant";

  return (
    <Parallax as="section" className={s.page}>
      <div className="io-container io-section">
        <BackLink />

        {/* header */}
        <header className={`${s.header} io-reveal`}>
          <div className={s.headerTop}>
            <p className="io-eyebrow">On-chain transformer</p>
            <NetworkBadge
              status={INACTIVE ? "inactive" : "live"}
              chain="Hedera testnet"
            />
          </div>
          <h2>Davinci AI runs <em>on-chain</em>.</h2>
          <p className={`${s.lead} io-lead`}>
            A tiny INT8 transformer that runs entirely inside a Solidity contract.
            Each token is one read-only <code>eth_call</code> — no server. Trained on EIP
            standards and crypto topics.{" "}
            <a href={EXPLORER_URL} target="_blank" rel="noopener noreferrer">
              View contract on HashScan
            </a>
          </p>
          {INACTIVE && (
            <p className={s.inactiveNote} role="note">
              Davinci AI is inactive for now, so typing your own prompt is turned off.
              The example prompts below still run on-chain.
            </p>
          )}
        </header>

        {/* two-column layout */}
        <div className={`${s.grid} io-reveal io-reveal-2`}>
          {/* chat card */}
          <div className={`io-card ${s.chatCard}`}>
            <div
              ref={messagesContainerRef}
              className={`${s.messages} ${messages.length === 0 ? s.messagesEmpty : ""}`}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-busy={streaming}
            >
              {messages.length === 0 && (
                <div className={s.emptyState}>
                  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                    <rect x="3" y="6" width="30" height="22" rx="6" stroke="currentColor" strokeWidth="1.5" fill="none" />
                    <circle cx="12" cy="17" r="1.5" fill="currentColor" />
                    <circle cx="18" cy="17" r="1.5" fill="currentColor" />
                    <circle cx="24" cy="17" r="1.5" fill="currentColor" />
                  </svg>
                  <span className={s.emptyLabel}>{INACTIVE ? "Pick an example prompt" : "Pick a prompt or type your own"}</span>
                  {/* Chips inside empty state so there's no dead space */}
                  <div className={s.emptyChips}>
                    {PRESETS.map((p) => (
                      <button
                        key={p}
                        className={s.chip}
                        disabled={streaming}
                        onClick={() => handleSend(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => {
                const isStreamingMsg = isLastStreaming && i === messages.length - 1;
                return (
                  <div key={i} className={`${s.msgRow} ${msg.role === "user" ? s.user : s.assistant}`}>
                    <div className={`${s.bubble} ${msg.role === "user" ? s.user : s.assistant} ${isStreamingMsg ? s.caret : ""}`}>
                      {msg.role === "assistant" && msg.tokens && msg.tokens.length > 0 ? (
                        <>
                          {msg.tokens.map((t, ti) => (
                            <span key={ti} className={s.tokenIn}>{t.piece}</span>
                          ))}
                        </>
                      ) : (
                        msg.text || (isStreamingMsg ? "" : "​")
                      )}
                      {/* Waiting hint for long gaps */}
                      {isStreamingMsg && showGapHint && (
                        <span className={s.gapHint}>waiting for next on-chain call&hellip;</span>
                      )}
                      {msg.reason && msg.reason !== "error" && (
                        <span className={s.reasonTag}>{REASON_LABELS[msg.reason] || msg.reason}</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Inline error with retry */}
              {error && (
                <div className={s.errorInline} role="alert">
                  <div className={s.errorContent}>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M8 4.5v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="8" cy="11.5" r=".75" fill="currentColor" />
                    </svg>
                    <span>RPC error: {error}</span>
                  </div>
                  <button className={s.retryBtn} onClick={handleRetry}>
                    Retry
                  </button>
                </div>
              )}
            </div>

            {/* preset chips (shown below messages when conversation has started) */}
            {messages.length > 0 && (
              <div className={s.chips}>
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    className={s.chip}
                    disabled={streaming}
                    onClick={() => handleSend(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* input bar */}
            <div className={s.inputBar}>
              <input
                ref={inputRef}
                type="text"
                className={s.input}
                placeholder={INACTIVE ? "Typing is off while Davinci AI is inactive" : "Type a short prompt..."}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={streaming || INACTIVE}
                maxLength={MAX_Q_TOKENS * 6}
                aria-label="Chat prompt"
              />
              {streaming ? (
                <button className={s.cancelBtn} onClick={handleCancel} aria-label="Stop generating">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" />
                  </svg>
                  Stop
                </button>
              ) : (
                <button
                  className={s.sendBtn}
                  disabled={INACTIVE || !input.trim()}
                  onClick={() => handleSend()}
                  aria-label="Send message"
                >
                  Send
                </button>
              )}
            </div>
          </div>

          {/* evidence panel */}
          <EvidencePanel
            streaming={streaming}
            evidence={evidence}
            step={currentStep}
            elapsed={elapsed}
          />
        </div>

      </div>
    </Parallax>
  );
}
