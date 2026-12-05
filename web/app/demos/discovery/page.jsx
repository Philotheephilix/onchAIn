"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Parallax from "../../../components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import { CONTRACTS, EXPLORER } from "../../../lib/config";
import s from "./page.module.css";

/* ------------------------------------------------------------------ */
/*  Example model records (preview data — not from ENS yet)           */
/* ------------------------------------------------------------------ */
const MODELS = [
  {
    subname: "risk-bnn",
    label: "RiskGuard BNN",
    kind: "bnn",
    task: "binary-classification",
    version: "1.0.0",
    modelHash: CONTRACTS.modelId,
    schema: "erc-7746/risk-guard",
    inputSchema: "uint16[11],address,address",
    outputSchema: "bytes32,uint16,int16,bool,uint8,uint8",
    agentContext: "saucerswap-v2-swap-guard",
    agentEndpoint: null,
    chains: [
      { chain: "hedera", coinType: "0x80000128", address: CONTRACTS.riskGuard.address },
      { chain: "sepolia", coinType: "0x80AA36A7", address: null },
    ],
  },
  {
    subname: "bytechat",
    label: "ByteChat Transformer",
    kind: "transformer",
    task: "text-generation",
    version: "1.0.0",
    modelHash: "0xe1a4c7b8d3f9012856a3e7c4b1d2890f3456789abcdef0123456789abcdef01",
    schema: "erc-7746/byte-chat",
    inputSchema: "bytes,uint256",
    outputSchema: "bytes,uint8",
    agentContext: "conversational-on-chain-llm",
    agentEndpoint: "mcp",
    chains: [
      { chain: "hedera", coinType: "0x80000128", address: CONTRACTS.byteChat.address },
    ],
  },
];

const STEPS = [
  { key: "input", label: "Name input" },
  { key: "resolve", label: "Universal Resolver" },
  { key: "records", label: "Records tree" },
];

/* ------------------------------------------------------------------ */
/*  Inline SVGs                                                        */
/* ------------------------------------------------------------------ */

/** Original resolve-flow SVG — name travels through resolver to records tree */
function ResolveFlowSvg({ step, modelName, records }) {
  const isResolving = step === "resolve";
  const isDone = step === "records";

  return (
    <svg viewBox="0 0 700 180" className={s.resolveSvg} role="img" aria-label="ENS resolution flow diagram">
      {/* Background grid dots */}
      <defs>
        <pattern id="disc-dots" x="0" y="0" width="26" height="26" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="var(--ink-3)" opacity=".15"/>
        </pattern>
      </defs>
      <rect width="700" height="180" fill="url(#disc-dots)" rx="8"/>

      {/* Step 1: Name label box */}
      <g className={`${s.nameSlide} ${step !== "input" || isDone ? s.visible : ""}`}>
        <rect x="20" y="60" width="160" height="56" rx="12" fill="var(--card)" stroke="var(--line)" strokeWidth="1"/>
        <text x="100" y="84" textAnchor="middle" fontFamily="var(--mono)" fontSize="11" fill="var(--ink-3)" fontWeight="500">SUBNAME</text>
        <text x="100" y="102" textAnchor="middle" fontFamily="var(--mono)" fontSize="13" fill="var(--ink)" fontWeight="700">
          {modelName || "model.root.eth"}
        </text>
      </g>

      {/* Connector line: Name -> Resolver */}
      <line
        x1="180" y1="88" x2="280" y2="88"
        stroke="var(--accent)"
        strokeWidth="2"
        className={`${s.connectorLine} ${isResolving || isDone ? s.drawn : ""}`}
        strokeLinecap="round"
      />

      {/* Traveling dot */}
      {isResolving && (
        <circle r="4" fill="var(--accent)">
          <animateMotion dur="1s" fill="freeze" path="M180,88 L280,88"/>
        </circle>
      )}

      {/* Step 2: Resolver node */}
      <g className={`${s.resolverNode} ${step === "input" ? s.hidden : ""}`}>
        {/* Pulse ring */}
        {isResolving && (
          <circle cx="330" cy="88" r="30" fill="none" stroke="var(--accent)" strokeWidth="1.5" className={`${s.pulseRing} ${s.active}`}/>
        )}
        <circle cx="330" cy="88" r="28" fill="var(--paper)" stroke={isDone ? "var(--green)" : "var(--accent)"} strokeWidth="2.5"/>
        <text x="330" y="82" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--ink-3)" fontWeight="500">UNIVERSAL</text>
        <text x="330" y="96" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--ink-3)" fontWeight="500">RESOLVER</text>
        {isDone && (
          <circle cx="352" cy="68" r="7" fill="var(--green)">
            <text x="352" y="71" textAnchor="middle" fontSize="9" fill="white" fontWeight="700" style={{dominantBaseline:"central"}}>&#10003;</text>
          </circle>
        )}
      </g>

      {/* Connector line: Resolver -> Records */}
      <line
        x1="358" y1="88" x2="440" y2="88"
        stroke="var(--accent)"
        strokeWidth="2"
        className={`${s.connectorLine} ${isDone ? s.drawn : ""}`}
        strokeLinecap="round"
      />

      {/* Step 3: Records tree */}
      <g className={`${s.recordsGroup} ${isDone ? s.expanded : ""}`}>
        {/* Main records box */}
        <rect x="440" y="20" width="240" height="140" rx="12" fill="var(--card)" stroke="var(--line)" strokeWidth="1"/>
        <text x="460" y="42" fontFamily="var(--mono)" fontSize="10" fill="var(--ink-3)" fontWeight="500" letterSpacing=".08em">RESOLVED RECORDS</text>

        {/* Record lines */}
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

        {/* Multichain branch lines */}
        <line x1="560" y1="140" x2="560" y2="155" stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 2"/>
        <circle cx="560" cy="160" r="4" fill="var(--accent)" opacity=".5"/>
        <text x="572" y="163" fontFamily="var(--mono)" fontSize="8" fill="var(--accent)">multichain</text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */
export default function DiscoveryPage() {
  const [selectedModel, setSelectedModel] = useState(null);
  const [inputVal, setInputVal] = useState("");
  const [step, setStep] = useState("input"); // input | resolve | records
  const [showRecords, setShowRecords] = useState(false);
  const [showCall, setShowCall] = useState(false);
  const timerRef = useRef(null);

  const model = selectedModel !== null ? MODELS[selectedModel] : null;

  // Build the "records" summary from selected model
  const recordsSummary = model
    ? [
        { key: "class", val: model.kind },
        { key: "task", val: model.task },
        { key: "version", val: model.version },
        { key: "model-hash", val: model.modelHash },
        { key: "schema", val: model.schema },
        { key: "input-schema", val: model.inputSchema },
        { key: "output-schema", val: model.outputSchema },
        { key: "agent-context", val: model.agentContext },
        ...(model.agentEndpoint ? [{ key: "agent-endpoint", val: model.agentEndpoint }] : []),
      ]
    : [];

  const triggerResolve = useCallback(
    (name, modelIdx) => {
      // Clear old timers
      if (timerRef.current) clearTimeout(timerRef.current);
      setStep("input");
      setShowRecords(false);
      setShowCall(false);
      setInputVal(name);
      setSelectedModel(modelIdx);

      // Animate: start resolving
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

  // Auto-resolve the default model (risk-bnn) on mount
  const hasAutoResolved = useRef(false);
  useEffect(() => {
    if (!hasAutoResolved.current) {
      hasAutoResolved.current = true;
      const m = MODELS[0];
      triggerResolve(`${m.subname}.root.eth`, 0);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [triggerResolve]);

  const handleSelectModel = (idx) => {
    const m = MODELS[idx];
    triggerResolve(`${m.subname}.root.eth`, idx);
  };

  const handleInputResolve = () => {
    if (!inputVal.trim()) return;
    // Try to match to a known model
    const match = MODELS.findIndex(
      (m) => inputVal.toLowerCase().includes(m.subname)
    );
    if (match >= 0) {
      triggerResolve(inputVal, match);
    } else {
      triggerResolve(inputVal, 0);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleInputResolve();
  };

  return (
    <Parallax as="main" className={s.page}>
      <div className="io-container io-section">
        {/* Header */}
        <header className={s.header}>
          <BackLink />
          <div className={s.headerRow}>
            <p className="io-eyebrow io-reveal">Model Directory</p>
            <NetworkBadge status="preview" />
          </div>
          <h2 className="io-reveal io-reveal-2">
            <em>ENS</em> Discovery
          </h2>
          <p className={`io-lead ${s.lead} io-reveal io-reveal-3`}>
            A root <code style={{fontFamily:"var(--mono)",fontSize:"0.9em",background:"var(--inset)",padding:"2px 6px",borderRadius:"4px"}}>.eth</code> name
            holds model subnames. The Universal Resolver resolves each subname to its multichain address
            and I/O schema record — then calls the resolved contract for inference.
          </p>
          <div className={`${s.banner} io-reveal io-reveal-4`}>
            <span className={s.bannerStrong}>Preview</span> — the root name + subnames deploy with the build;
            resolution will be live via the Universal Resolver.
          </div>
        </header>

        {/* Model directory */}
        <section className={s.directory}>
          <h3 className={s.dirTitle}>Model Directory</h3>
          <div className={s.models}>
            {MODELS.map((m, i) => (
              <button
                key={m.subname}
                className={`io-card ${s.modelCard} ${selectedModel === i ? s.selected : ""}`}
                onClick={() => handleSelectModel(i)}
                aria-pressed={selectedModel === i}
                type="button"
              >
                <div className={s.modelName}>{m.subname}.root.eth</div>
                <div className={s.modelType}>{m.kind} / {m.task}</div>
                <div className={s.modelMeta}>
                  {m.chains.map((c) => (
                    <span key={c.chain} className={s.chainTag}>
                      <span className={`${s.chainDot} ${c.address ? (c.chain === "hedera" ? s.chainDotHedera : s.chainDotSepolia) : s.chainDotPending}`}/>
                      {c.chain}{!c.address && " (pending)"}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Resolve animation area */}
        <section className={s.resolveArea}>
          <div className={`io-card ${s.resolveCard}`}>
            {/* Step indicators */}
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

            {/* Name input */}
            <div className={s.resolveInput}>
              <input
                className={s.nameInput}
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="risk-bnn.root.eth"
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

            {/* SVG animation area */}
            <div className={s.svgArea}>
              <ResolveFlowSvg
                step={step}
                modelName={inputVal || null}
                records={recordsSummary}
              />
            </div>
          </div>

          {/* Resolved records panel — always rendered, shown via CSS to avoid layout shift */}
          <div className={`io-card ${s.recordsPanel} ${showRecords && model ? s.visible : ""}`}
               aria-hidden={!(showRecords && model)}>
            {model && (
              <>
                <div className={s.recordsTitle}>Resolved Records</div>
                <div className={s.recordsGrid}>
                  {recordsSummary.map((r, i) => (
                    <div key={r.key} className={s.recordRow} style={{ animationDelay: `${i * 0.06}s` }}>
                      <span className={s.recordKey}>{r.key}</span>
                      <span className={s.recordVal}>
                        {r.val.startsWith("0x") && r.val.length > 20
                          ? `${r.val.slice(0, 10)}...${r.val.slice(-8)}`
                          : r.val}
                      </span>
                    </div>
                  ))}

                  {/* Multichain addresses */}
                  <div className={s.recordRow}>
                    <span className={s.recordKey}>multichain</span>
                    <span className={s.recordVal}>
                      <table className={s.chainTable}>
                        <thead>
                          <tr>
                            <th>Chain</th>
                            <th>coinType</th>
                            <th>Address</th>
                          </tr>
                        </thead>
                        <tbody>
                        {model.chains.map((c) => (
                          <tr key={c.chain}>
                            <td>{c.chain}</td>
                            <td>{c.coinType}</td>
                            <td>
                              {c.address ? (
                                <AddressRef
                                  label={`View on ${c.chain === "hedera" ? "HashScan" : "Etherscan"}`}
                                  address={c.address}
                                  href={`${EXPLORER[c.chain]}/contract/${c.address}`}
                                />
                              ) : (
                                <span className={s.recordValMuted}>pending deploy</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </span>
                </div>
              </div>
              </>
            )}
          </div>

          {/* Call resolved contract affordance */}
          <div className={`${s.callSection} ${showCall ? s.visible : ""}`}>
            <div className={s.callLabel}>
              Resolution complete — call the resolved contract for on-chain inference.
            </div>
            <button className="io-btn io-btn--accent" type="button" disabled>
              Call Resolved Contract
            </button>
          </div>

          {/* Footnote */}
          <p className={s.footnote}>
            Per-model self-edit caveat: each subname can update its own records only
            if its resolver is set to a controller the model owner holds. The root
            resolver delegates subname control, but a model needing autonomous record
            updates would require its own resolver contract.
          </p>
        </section>
      </div>
    </Parallax>
  );
}
