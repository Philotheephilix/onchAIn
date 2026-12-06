"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Parallax from "../../../components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import {
  MODELS,
  ROOT_NAME,
  ROOT_RESOLVER,
  DIRECTORY_CONTEXT,
  REAL_CALLS,
  EAC_EXECUTED,
  callInference,
  fetchSchema,
} from "@/lib/ens-directory";
import { zone } from "@/lib/bnn";
import { decodeTokenToText } from "@/lib/bytechat";
import s from "./page.module.css";

const CHAIN_EXPLORER = {
  296: "https://hashscan.io/testnet",
  11155111: "https://sepolia.etherscan.io",
};

const STEPS = [
  { key: "input", label: "Name input" },
  { key: "resolve", label: "Universal Resolver" },
  { key: "records", label: "Records tree" },
];

/* ------------------------------------------------------------------ */
/*  Inline SVGs                                                        */
/* ------------------------------------------------------------------ */
function ResolveFlowSvg({ step, modelName, records }) {
  const isResolving = step === "resolve";
  const isDone = step === "records";

  return (
    <svg viewBox="0 0 700 180" className={s.resolveSvg} role="img" aria-label="ENS resolution flow diagram">
      <defs>
        <pattern id="disc-dots" x="0" y="0" width="26" height="26" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="var(--ink-3)" opacity=".15"/>
        </pattern>
      </defs>
      <rect width="700" height="180" fill="url(#disc-dots)" rx="8"/>

      <g className={`${s.nameSlide} ${step !== "input" || isDone ? s.visible : ""}`}>
        <rect x="20" y="60" width="180" height="56" rx="12" fill="var(--card)" stroke="var(--line)" strokeWidth="1"/>
        <text x="110" y="84" textAnchor="middle" fontFamily="var(--mono)" fontSize="11" fill="var(--ink-3)" fontWeight="500">SUBNAME</text>
        <text x="110" y="102" textAnchor="middle" fontFamily="var(--mono)" fontSize="12" fill="var(--ink)" fontWeight="700">
          {modelName || `model.${ROOT_NAME}`}
        </text>
      </g>

      <line
        x1="200" y1="88" x2="280" y2="88"
        stroke="var(--accent)"
        strokeWidth="2"
        className={`${s.connectorLine} ${isResolving || isDone ? s.drawn : ""}`}
        strokeLinecap="round"
      />

      {isResolving && (
        <circle r="4" fill="var(--accent)">
          <animateMotion dur="1s" fill="freeze" path="M200,88 L280,88"/>
        </circle>
      )}

      <g className={`${s.resolverNode} ${step === "input" ? s.hidden : ""}`}>
        {isResolving && (
          <circle cx="330" cy="88" r="30" fill="none" stroke="var(--accent)" strokeWidth="1.5" className={`${s.pulseRing} ${s.active}`}/>
        )}
        <circle cx="330" cy="88" r="28" fill="var(--paper)" stroke={isDone ? "var(--green)" : "var(--accent)"} strokeWidth="2.5"/>
        <text x="330" y="82" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--ink-3)" fontWeight="500">UNIVERSAL</text>
        <text x="330" y="96" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--ink-3)" fontWeight="500">RESOLVER</text>
        {isDone && (
          <g>
            <circle cx="352" cy="68" r="7" fill="var(--green)"/>
            <text x="352" y="71" textAnchor="middle" fontSize="9" fill="white" fontWeight="700" style={{dominantBaseline:"central"}}>&#10003;</text>
          </g>
        )}
      </g>

      <line
        x1="358" y1="88" x2="440" y2="88"
        stroke="var(--accent)"
        strokeWidth="2"
        className={`${s.connectorLine} ${isDone ? s.drawn : ""}`}
        strokeLinecap="round"
      />

      <g className={`${s.recordsGroup} ${isDone ? s.expanded : ""}`}>
        <rect x="440" y="20" width="240" height="140" rx="12" fill="var(--card)" stroke="var(--line)" strokeWidth="1"/>
        <text x="460" y="42" fontFamily="var(--mono)" fontSize="10" fill="var(--ink-3)" fontWeight="500" letterSpacing=".08em">RESOLVED RECORDS</text>

        {records.slice(0, 4).map((r, i) => (
          <g key={i}>
            <text x="460" y={62 + i * 18} fontFamily="var(--mono)" fontSize="9" fill="var(--ink-3)">{r.key}</text>
            <text x="540" y={62 + i * 18} fontFamily="var(--mono)" fontSize="9" fill="var(--ink)">
              {r.val.length > 22 ? r.val.slice(0, 22) + "..." : r.val}
            </text>
          </g>
        ))}

        {records.length > 4 && (
          <text x="460" y={62 + 4 * 18} fontFamily="var(--mono)" fontSize="9" fill="var(--ink-3)">
            +{records.length - 4} more fields...
          </text>
        )}

        <line x1="560" y1="140" x2="560" y2="155" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 2"/>
        <circle cx="560" cy="160" r="4" fill="var(--accent)" opacity=".5"/>
        <text x="572" y="163" fontFamily="var(--mono)" fontSize="8" fill="var(--accent)">multichain</text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Inference result display                                           */
/* ------------------------------------------------------------------ */
function InferenceResult({ model, result }) {
  if (!result) return null;

  if (model.input.functionName === "evaluate") {
    const margin = Number(result.decoded[0]);
    const score = Number(result.decoded[1]);
    const z = zone(score);
    return (
      <div className={s.inferenceResult}>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>margin</span>
          <span className={s.inferenceVal}>{margin}</span>
        </div>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>score (uint16)</span>
          <span className={`${s.inferenceVal} ${s.inferenceZone} ${s[z]}`}>{score}</span>
        </div>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>zone</span>
          <span className={`${s.inferenceZonePill} ${s[z]}`}>{z}</span>
        </div>
        {result.identity?.inferenceRuntimeHash && (
          <div className={s.inferenceRow}>
            <span className={s.inferenceLabel}>runtime hash</span>
            <span className={s.inferenceHash}>
              {result.identity.inferenceRuntimeHash.slice(0, 10)}…{result.identity.inferenceRuntimeHash.slice(-8)}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (model.input.functionName === "nextToken") {
    const tokenId = Number(result.decoded[0]);
    const logit = Number(result.decoded[1]);
    const text = decodeTokenToText(tokenId);
    return (
      <div className={s.inferenceResult}>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>token id</span>
          <span className={s.inferenceVal}>{tokenId}</span>
        </div>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>decoded</span>
          <span className={s.inferenceVal}>&ldquo;{text}&rdquo;</span>
        </div>
        <div className={s.inferenceRow}>
          <span className={s.inferenceLabel}>winning logit</span>
          <span className={s.inferenceVal}>{logit}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={s.inferenceResult}>
      {result.decoded.map((v, i) => (
        <div key={i} className={s.inferenceRow}>
          <span className={s.inferenceLabel}>output[{i}]</span>
          <span className={s.inferenceVal}>{v}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Schema verification badge                                          */
/* ------------------------------------------------------------------ */
function SchemaVerify({ model }) {
  const [state, setState] = useState({ status: "idle" });

  const verify = useCallback(async () => {
    setState({ status: "loading" });
    const results = {};
    const errors = [];
    for (const [key, uri] of Object.entries(model.schemaUris || {})) {
      try {
        const schema = await fetchSchema(uri);
        results[key] = { ok: true, hash: schema.hash };
      } catch (e) {
        results[key] = { ok: false, error: e.message };
        errors.push(`${key}: ${e.message}`);
      }
    }
    setState({
      status: errors.length > 0 ? "fail" : "pass",
      results,
      errors,
    });
  }, [model.schemaUris]);

  if (!model.schemaUris || Object.keys(model.schemaUris).length === 0) return null;

  return (
    <div className={s.schemaVerify}>
      <div className={s.schemaVerifyHeader}>
        <span className={s.schemaVerifyTitle}>Schema Integrity</span>
        {state.status === "idle" && (
          <button className="io-btn io-btn--sm" onClick={verify} type="button">
            Verify hashes
          </button>
        )}
        {state.status === "loading" && <span className={s.spinner} />}
        {state.status === "pass" && <span className={s.schemaBadge} data-pass="">&#10003; All hashes match</span>}
        {state.status === "fail" && <span className={s.schemaBadge} data-fail="">&#10007; Hash mismatch</span>}
      </div>
      {state.status !== "idle" && state.status !== "loading" && (
        <div className={s.schemaVerifyResults}>
          {Object.entries(state.results || {}).map(([key, r]) => (
            <div key={key} className={s.schemaVerifyRow}>
              <span className={s.recordKey}>{key}</span>
              <span className={r.ok ? s.recordVal : s.schemaVerifyFail}>
                {r.ok ? `sha256:${r.hash.slice(0, 12)}…` : r.error}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function DiscoveryPage() {
  const [selectedModel, setSelectedModel] = useState(null);
  const [inputVal, setInputVal] = useState("");
  const [step, setStep] = useState("input");
  const [showRecords, setShowRecords] = useState(false);
  const [showCall, setShowCall] = useState(false);
  const [callChain, setCallChain] = useState(null);
  const [callState, setCallState] = useState({ status: "idle" });
  const timerRef = useRef(null);
  const callCtrlRef = useRef(null);

  const model = selectedModel !== null ? MODELS[selectedModel] : null;

  const recordsSummary = model
    ? Object.entries(model.textRecords)
        .filter(([k]) => k !== "agent-context")
        .map(([k, v]) => ({ key: k, val: v }))
    : [];

  const triggerResolve = useCallback(
    (name, modelIdx) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (callCtrlRef.current) callCtrlRef.current.abort();
      setStep("input");
      setShowRecords(false);
      setShowCall(false);
      setCallState({ status: "idle" });
      setCallChain(null);
      setInputVal(name);
      setSelectedModel(modelIdx);

      requestAnimationFrame(() => {
        setStep("resolve");
        timerRef.current = setTimeout(() => {
          setStep("records");
          setShowRecords(true);
          setTimeout(() => setShowCall(true), 400);
        }, 1800);
      });
    },
    []
  );

  const hasAutoResolved = useRef(false);
  useEffect(() => {
    if (!hasAutoResolved.current) {
      hasAutoResolved.current = true;
      triggerResolve(MODELS[0].name, 0);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [triggerResolve]);

  const handleSelectModel = (idx) => {
    triggerResolve(MODELS[idx].name, idx);
  };

  const handleInputResolve = () => {
    if (!inputVal.trim()) return;
    const match = MODELS.findIndex(
      (m) => inputVal.toLowerCase().includes(m.name.split(".")[0])
    );
    if (match >= 0) {
      triggerResolve(inputVal, match);
    } else {
      triggerResolve(inputVal, null);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleInputResolve();
  };

  const handleCallInference = useCallback(async () => {
    if (!model || !callChain) return;
    if (callCtrlRef.current) callCtrlRef.current.abort();
    const ctrl = new AbortController();
    callCtrlRef.current = ctrl;
    setCallState({ status: "loading" });
    try {
      const result = await callInference(model, callChain, ctrl.signal);
      if (ctrl.signal.aborted) return;
      const realCall = REAL_CALLS.find(
        (rc) => rc.name === model.name && rc.chainId === callChain
      );
      setCallState({ status: "done", result, realCall });
    } catch (e) {
      if (e.name === "AbortError" || ctrl.signal.aborted) return;
      setCallState({ status: "error", error: e.message });
    }
  }, [model, callChain]);

  useEffect(() => {
    if (model?.chains.length > 0 && !callChain) {
      setCallChain(model.chains[0].chainId);
    }
  }, [model, callChain]);

  const agentContext = model?.textRecords["agent-context"]
    ? (() => { try { return JSON.parse(model.textRecords["agent-context"]); } catch { return null; } })()
    : null;

  return (
    <Parallax as="main" className={s.page}>
      <div className="io-container io-section">
        <header className={s.header}>
          <BackLink />
          <div className={s.headerRow}>
            <p className="io-eyebrow io-reveal">Model Directory</p>
            <NetworkBadge status="live" />
          </div>
          <h2 className="io-reveal io-reveal-2">
            <em>ENS</em> Discovery
          </h2>
          <p className={`io-lead ${s.lead} io-reveal io-reveal-3`}>
            <code style={{fontFamily:"var(--mono)",fontSize:"0.9em",background:"var(--inset)",padding:"2px 6px",borderRadius:"4px"}}>{ROOT_NAME}</code>{" "}
            holds model subnames. The Universal Resolver resolves each subname to its multichain address
            and I/O schema record — then calls the resolved contract for inference.
          </p>
          <div className={`${s.banner} io-reveal io-reveal-4`}>
            <span className={s.bannerStrong}>Live on Sepolia</span> — ENS records published;
            resolution and inference calls are real.
            {!EAC_EXECUTED && (
              <> Self-edit grants pending — models cannot autonomously update their own records yet.</>
            )}
          </div>
        </header>

        {/* Root index */}
        <section className={s.directory}>
          <h3 className={s.dirTitle}>
            <code className={s.rootName}>{ROOT_NAME}</code> — Model Directory
          </h3>
          <div className={s.rootMeta}>
            <span className={s.rootMetaItem}>
              <span className={s.rootMetaLabel}>root resolver</span>
              <AddressRef
                label="View"
                address={ROOT_RESOLVER}
                href={`${CHAIN_EXPLORER[11155111]}/address/${ROOT_RESOLVER}`}
              />
            </span>
            <span className={s.rootMetaItem}>
              <span className={s.rootMetaLabel}>models</span>
              <span>{DIRECTORY_CONTEXT.models?.length || 0}</span>
            </span>
            <span className={s.rootMetaItem}>
              <span className={s.rootMetaLabel}>data scope</span>
              <span>{DIRECTORY_CONTEXT.data_scope || "unknown"}</span>
            </span>
          </div>

          <div className={s.models}>
            {MODELS.map((m, i) => (
              <button
                key={m.name}
                className={`io-card ${s.modelCard} ${selectedModel === i ? s.selected : ""}`}
                onClick={() => handleSelectModel(i)}
                aria-pressed={selectedModel === i}
                type="button"
              >
                <div className={s.modelName}>{m.name}</div>
                <div className={s.modelType}>{m.kind} / {m.task}</div>
                <div className={s.modelMeta}>
                  {m.chains.map((c) => (
                    <span key={c.chain} className={s.chainTag}>
                      <span className={`${s.chainDot} ${c.address ? (c.chain === "hedera" ? s.chainDotHedera : s.chainDotSepolia) : s.chainDotPending}`}/>
                      {c.chain}
                    </span>
                  ))}
                </div>
                <div className={s.modelHash}>
                  {m.hash.slice(0, 10)}…{m.hash.slice(-8)}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Resolve animation area */}
        <section className={s.resolveArea}>
          <div className={`io-card ${s.resolveCard}`}>
            <div className={s.steps}>
              {STEPS.map((st, i) => {
                const stepIdx = STEPS.findIndex((x) => x.key === step);
                const isActive = st.key === step;
                const isDone = i < stepIdx || (step === "records" && i <= stepIdx);
                return (
                  <span key={st.key}>
                    {i > 0 && <span className={s.stepArrow}> &#8594; </span>}
                    <span className={`${s.step} ${isActive ? s.active : ""} ${isDone ? s.done : ""}`}>
                      <span className={s.stepDot}/>
                      {st.label}
                    </span>
                  </span>
                );
              })}
            </div>

            <div className={s.resolveInput}>
              <input
                className={s.nameInput}
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`risk-bnn.${ROOT_NAME}`}
                aria-label="ENS subname to resolve"
              />
              <button
                className="io-btn io-btn--primary"
                onClick={handleInputResolve}
                disabled={!inputVal.trim() || step === "resolve"}
                type="button"
              >
                Resolve
              </button>
            </div>

            <div className={s.svgArea}>
              <ResolveFlowSvg
                step={step}
                modelName={inputVal || null}
                records={recordsSummary}
              />
            </div>
          </div>

          {/* Resolved records panel */}
          <div className={`io-card ${s.recordsPanel} ${showRecords && model ? s.visible : ""}`}
               aria-hidden={!(showRecords && model)}>
            {model && (
              <>
                <div className={s.recordsTitle}>Resolved Records — {model.name}</div>
                <div className={s.recordsGrid}>
                  {recordsSummary.map((r, i) => (
                    <div key={r.key} className={s.recordRow} style={{ animationDelay: `${i * 0.06}s` }}>
                      <span className={s.recordKey}>{r.key}</span>
                      <span className={s.recordVal}>
                        {r.val.startsWith("http") ? (
                          <span className={s.recordLink} title={r.val}>
                            {r.val.length > 60 ? r.val.slice(0, 50) + "…" + r.val.slice(-20) : r.val}
                          </span>
                        ) : r.val.startsWith("0x") && r.val.length > 20 ? (
                          `${r.val.slice(0, 10)}…${r.val.slice(-8)}`
                        ) : (
                          r.val
                        )}
                      </span>
                    </div>
                  ))}

                  {/* Agent context summary */}
                  {agentContext && (
                    <div className={s.recordRow}>
                      <span className={s.recordKey}>agent-context</span>
                      <span className={s.recordVal}>
                        {agentContext.type} — {agentContext.description || agentContext.usage || ""}
                        {agentContext.data_scope && ` (${agentContext.data_scope})`}
                      </span>
                    </div>
                  )}

                  {/* Multichain addresses */}
                  <div className={s.recordRow}>
                    <span className={s.recordKey}>multichain</span>
                    <span className={s.recordVal}>
                      <table className={s.chainTable}>
                        <thead>
                          <tr>
                            <th>Chain</th>
                            <th>Chain ID</th>
                            <th>Address</th>
                          </tr>
                        </thead>
                        <tbody>
                          {model.chains.map((c) => (
                            <tr key={c.chain}>
                              <td>{c.chain}</td>
                              <td>{c.chainId}</td>
                              <td>
                                {c.address ? (
                                  <AddressRef
                                    label={`View on ${c.chain === "hedera" ? "HashScan" : "Etherscan"}`}
                                    address={c.address}
                                    href={`${c.explorer}/contract/${c.address}`}
                                  />
                                ) : (
                                  <span className={s.recordValMuted}>not resolved</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </span>
                  </div>
                </div>

                <SchemaVerify model={model} />
              </>
            )}
          </div>

          {/* Call resolved contract */}
          <div className={`${s.callSection} ${showCall && model ? s.visible : ""}`}>
            <div className={s.callLabel}>
              Resolution complete — call the resolved contract for real on-chain inference.
            </div>
            <div className={s.callControls}>
              {model?.chains.length > 1 && (
                <select
                  className={s.chainSelect}
                  value={callChain || ""}
                  onChange={(e) => { if (callCtrlRef.current) callCtrlRef.current.abort(); setCallChain(Number(e.target.value)); setCallState({ status: "idle" }); }}
                >
                  {model.chains.map((c) => (
                    <option key={c.chainId} value={c.chainId}>{c.chain} ({c.chainId})</option>
                  ))}
                </select>
              )}
              <button
                className="io-btn io-btn--accent"
                type="button"
                onClick={handleCallInference}
                disabled={callState.status === "loading" || !model || !callChain}
              >
                {callState.status === "loading" ? "Calling…" : `Call ${model?.input?.functionName || "inference"}`}
              </button>
            </div>
          </div>

          {/* Inference result */}
          {callState.status === "done" && model && (
            <div className={`io-card ${s.inferencePanel}`}>
              <div className={s.recordsTitle}>Inference Result — {model.name}</div>
              <InferenceResult model={model} result={{ ...callState.result, identity: callState.realCall?.identity }} />
              <div className={s.inferenceRaw}>
                <div className={s.inferenceRow}>
                  <span className={s.inferenceLabel}>contract</span>
                  <span className={s.inferenceHash}>
                    <AddressRef
                      label="View"
                      address={callState.result.address}
                      href={`${CHAIN_EXPLORER[callState.result.chainId]}/contract/${callState.result.address}`}
                    />
                  </span>
                </div>
                <div className={s.inferenceRow}>
                  <span className={s.inferenceLabel}>chain</span>
                  <span className={s.inferenceVal}>{callState.result.chain} ({callState.result.chainId})</span>
                </div>
                <div className={s.inferenceRow}>
                  <span className={s.inferenceLabel}>raw return</span>
                  <span className={s.inferenceHash} title={callState.result.rawReturn}>
                    {callState.result.rawReturn.slice(0, 18)}…{callState.result.rawReturn.slice(-12)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {callState.status === "error" && (
            <div className={`io-card ${s.inferencePanel} ${s.inferenceError}`}>
              <div className={s.recordsTitle}>Inference Failed</div>
              <p className={s.errorText}>{callState.error}</p>
            </div>
          )}

          {/* Footnote */}
          <p className={s.footnote}>
            {EAC_EXECUTED
              ? "Each subname can update its own records via its resolver's EAC grant."
              : "EAC grants not yet executed — models cannot autonomously update their own records. Root owner retains control."
            }
            {" "}All inputs are synthetic; no production-market data.
          </p>
        </section>
      </div>
    </Parallax>
  );
}
