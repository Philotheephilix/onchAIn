"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Pinwheel from "@/components/Pinwheel";
import styles from "./page.module.css";

const SLIDE_TITLES = ["onchAIn", "Put intelligence inside the transaction", "How the BNN works", "Use cases in DeFi", "Execution flow", "Thank you"];
const TOTAL_SLIDES = SLIDE_TITLES.length;
const LAYERS = [
  { title: "Input", total: "192 bits", detail: "176 numeric + 16 one-hot", packing: "Packed into 3 uint64", kind: "input", count: 3 },
  { title: "Hidden 1", total: "256 neurons", detail: "XNOR + popcount", packing: "4 uint64 · 256 activation bits", kind: "hiddenOne", count: 7 },
  { title: "Hidden 2", total: "96 neurons", detail: "XNOR + popcount", packing: "2 uint64 · 64 + 32 bits", kind: "hiddenTwo", count: 5 },
  { title: "Output", total: "1 score", detail: "Integer score 0–1000", packing: "margin → clamped score", kind: "output", count: 1 },
];

function SlideIntro() {
  return (
    <section className={`${styles.slide} ${styles.slide1}`} aria-labelledby="intro-title">
      <div className={styles.heroCopy}>
        <h1 id="intro-title" className={styles.heroTitle}>onch<em>AI</em>n</h1>
        <p className={styles.heroTagline}>Run AI models on-chain</p>
        <a className={styles.heroUrl} href="https://getonchain.tech">getonchain.tech <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 18L18 6M6 6H18V18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></a>
      </div>
      <div className={styles.heroArtwork} aria-hidden="true">
        <div className={styles.heroOrbit} />
        <div className={styles.heroMark}><Pinwheel size={460} /></div>
        <div className={styles.heroBits}>1 0 1 1 0 1<br />0 1 0 1 1 0</div>
      </div>
    </section>
  );
}

function TransactionPath({ local }) {
  return (
    <div className={`${styles.transactionPath} ${local ? styles.localPath : styles.remotePath}`} aria-label={local ? "Local model inference and contract decision share one transaction" : "A remote model supplies an answer separately from contract execution"}>
      <div className={styles.pathNode}>{local ? "Input" : "Remote model"}</div>
      <div className={styles.pathConnector} aria-hidden="true"><span /></div>
      <div className={styles.pathNode}>{local ? "Model" : "Answer"}</div>
      <div className={styles.pathConnector} aria-hidden="true"><span /></div>
      <div className={styles.pathNode}>Contract</div>
      <span className={styles.pathCaption}>{local ? "one transaction" : "separate execution"}</span>
    </div>
  );
}

function SlideWhy() {
  return (
    <section className={styles.slide} aria-labelledby="why-title">
      <h2 id="why-title" className={styles.heading}>Put intelligence<br />inside the <em>transaction.</em></h2>
      <div className={styles.whyGrid}>
        <div className={styles.whyRemote}>
          <h3>Off-chain</h3>
          <TransactionPath local={false} />
          <div className={styles.whyDrawbacks}><span>Timing gap</span><span>Trust assumption</span></div>
        </div>
        <div className={styles.whyLocal}>
          <h3>On-chain</h3>
          <TransactionPath local />
          <div className={styles.whyAdvantage}><span>One atomic transaction</span></div>
        </div>
      </div>
    </section>
  );
}

function NeuralSchematic() {
  const positions = [
    [{ x: 100, y: 66 }, { x: 100, y: 130 }, { x: 100, y: 194 }],
    Array.from({ length: 7 }, (_, i) => ({ x: 430, y: 28 + i * 34 })),
    Array.from({ length: 5 }, (_, i) => ({ x: 760, y: 44 + i * 43 })),
    [{ x: 1090, y: 130 }],
  ];
  return (
    <svg className={styles.nnSvg} viewBox="0 0 1190 260" fill="none" role="img" aria-label="Representative connections in a 192 to 256 to 96 to 1 binary neural network. Three packed input words feed binary hidden neurons and one output score.">
      {positions.slice(0, -1).flatMap((layer, layerIndex) => layer.flatMap((from, fromIndex) => positions[layerIndex + 1].map((to, toIndex) => (
        <line key={`${layerIndex}-${fromIndex}-${toIndex}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--ink)" strokeWidth="1.1" opacity="0.13" />
      ))))}
      <path d="M100 130H430L760 130H1090" stroke="var(--accent)" strokeWidth="3" className={styles.activeFlow} strokeDasharray="9 7" />
      {positions.map((layer, layerIndex) => layer.map((node, i) => (
        <g key={`node-${layerIndex}-${i}`}>
          {layerIndex === 0 ? <rect x={node.x - 61} y={node.y - 22} width="122" height="44" rx="8" fill="var(--il-kraft)" stroke="var(--ink)" strokeWidth="1.5" /> : layerIndex === 3 ? <rect x={node.x - 39} y={node.y - 39} width="78" height="78" rx="19" fill="var(--il-salmon)" stroke="var(--ink)" strokeWidth="2" /> : <circle cx={node.x} cy={node.y} r="13" fill={layerIndex === 1 ? "var(--il-lav)" : "var(--il-mint)"} stroke="var(--ink)" strokeWidth="1.5" />}
          {layerIndex === 0 && <text x={node.x} y={node.y + 7} textAnchor="middle" fontSize="22" fill="var(--ink)" fontFamily="var(--mono)">{["101…011", "010…101", "110…010"][i]}</text>}
          {layerIndex === 3 && <text x={node.x} y={node.y + 9} textAnchor="middle" fontSize="30" fill="var(--ink)" fontFamily="var(--serif)">s</text>}
        </g>
      )))}
      <text x="466" y="137" fontSize="30" fill="var(--ink)">⋮</text>
      <text x="794" y="137" fontSize="30" fill="var(--ink)">⋮</text>
      <path d="M348 254V237H417V224M678 254V239H747V230" stroke="var(--ink)" strokeWidth="1.5" />
      <text x="278" y="257" fontSize="22" fill="var(--ink)" fontFamily="var(--mono)">weights</text>
      <text x="606" y="257" fontSize="22" fill="var(--ink)" fontFamily="var(--mono)">weights</text>
    </svg>
  );
}

function MobileNeurons({ layer }) {
  return (
    <div className={`${styles.mobileNeurons} ${styles[layer.kind]}`} aria-hidden="true">
      {Array.from({ length: layer.count }, (_, i) => <span key={i}>{layer.kind === "input" ? ["101…011", "010…101", "110…010"][i] : layer.kind === "output" ? "s" : ""}</span>)}
      {layer.kind.startsWith("hidden") && <b>…</b>}
    </div>
  );
}

function SlideHow() {
  return (
    <section className={`${styles.slide} ${styles.slide3}`} aria-labelledby="how-title">
      <h2 id="how-title" className={styles.heading}>How the <em>BNN</em> works</h2>
      <div className={styles.network}>
        <div className={styles.layerLabels}>
          {LAYERS.map((layer) => <div key={layer.title} className={`${styles.layer} ${styles[layer.kind]}`}>
            <h3>{layer.title}</h3><strong>{layer.total}</strong>
            <MobileNeurons layer={layer} />
            <p>{layer.detail}</p><span>{layer.packing}</span>
          </div>)}
        </div>
        <NeuralSchematic />
        <div className={styles.scoreBands} aria-label="Classifier bands, not hook cutoff">
          <span>Allow <code>≤ 488</code></span><span>Defer <code>489–551</code></span><span>Risk <code>≥ 552</code></span><small>Classifier bands ≠ hook cutoff</small>
        </div>
      </div>
      <div className={styles.modelNotes}>
        <p>9,938 B · weights + thresholds</p>
        <p>Synthetic prototype · not validated risk prediction</p>
      </div>
    </section>
  );
}

function SlideUseCases() {
  return (
    <section className={`${styles.slide} ${styles.slide4}`} aria-labelledby="uses-title">
      <div className={styles.useHeadingRow}>
        <h2 id="uses-title" className={styles.heading}>Use cases in <em>DeFi</em></h2>
      </div>
      <div className={styles.protocolExamples} role="group" aria-label="DeFi ecosystem examples, not integrations or partnerships">
          <span className={styles.srOnly}>Contextual examples, not integrations or partnerships.</span>
          <span className={styles.protocolLogo}><img src="/brand/protocols/aave.png" alt="Aave" width="84" height="84" /></span>
          <span className={styles.protocolLogo}><img src="/brand/protocols/morpho.svg" alt="Morpho" width="74" height="69" /></span>
          <span className={styles.protocolLogo}><img src="/brand/protocols/uniswap.svg" alt="Uniswap" width="96" height="96" /></span>
          <span className={styles.protocolLogo}><img src="/brand/protocols/1inch.svg" alt="1inch" width="512" height="512" /></span>
          <span className={styles.protocolLogo}><img src="/brand/protocols/axal.png" alt="AXAL" width="180" height="180" /></span>
      </div>
      <div className={styles.useCases}>
        <article className={styles.useCard} data-use-case="swap">
          <header><h3>Swap gating</h3></header>
          <svg className={styles.useIllustration} viewBox="0 0 480 180" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="A swap goes through a model and policy gate, then passes or is blocked." focusable="false">
            <path d="M92 90H176M304 90H334V42H386M334 90V138H386M168 84L176 90L168 96M378 36L386 42L378 48M378 132L386 138L378 144" />
            <circle cx="58" cy="90" r="34" fill="var(--il-lav)" />
            <path d="M41 83H75L68 76M75 97H41L48 104" />
            <path d="M192 32H288V109C288 135 264 151 240 158C216 151 192 135 192 109Z" fill="var(--il-kraft)" />
            <path d="M220 87L235 102L261 74" />
            <circle cx="414" cy="42" r="26" fill="var(--il-mint)" /><path d="M402 42L411 51L427 33" />
            <circle cx="414" cy="138" r="26" fill="var(--il-salmon)" /><path d="M405 129L423 147M423 129L405 147" />
            <g className={styles.useSvgLabels} stroke="none"><text x="115" y="70">swap</text><text x="324" y="29">pass</text><text x="319" y="168">block</text></g>
          </svg>
        </article>
        <article className={styles.useCard} data-use-case="depeg">
          <header><h3>Detect depegs</h3><small>Potential application</small></header>
          <svg className={styles.useIllustration} viewBox="0 0 480 180" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Potential application: a coin displaced from its peg. Conceptual illustration, not validated depeg prediction." focusable="false">
            <path d="M54 104H426" strokeDasharray="7 7" />
            <circle cx="144" cy="104" r="36" fill="var(--paper)" strokeDasharray="7 7" />
            <path d="M144 104C210 104 216 48 282 48M274 42L282 48L274 54" />
            <circle cx="330" cy="48" r="36" fill="var(--il-lav)" /><circle cx="330" cy="48" r="25" />
            <path d="M323 37H337M330 37V59M323 59H337" />
            <path d="M330 104V84M323 98L330 104L337 98" />
            <g className={styles.useSvgLabels} stroke="none"><text x="54" y="151">peg</text><text x="288" y="151">deviation</text></g>
          </svg>
        </article>
        <article className={styles.useCard} data-use-case="arbitrage">
          <header><h3>Arbitrage prevention</h3><small>Potential application</small></header>
          <svg className={styles.useIllustration} viewBox="0 0 480 180" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Potential application: a flagged trade is stopped before execution, not validated arbitrage prediction." focusable="false">
            <path d="M116 104H368M360 98L368 104L360 110" />
            <rect x="30" y="68" width="86" height="72" rx="16" fill="var(--il-lav)" />
            <path d="M48 96H90M82 88L90 96L82 104M90 114H48M56 106L48 114L56 122" />
            <path d="M208 126V32L270 44L208 60" fill="var(--il-salmon)" />
            <path d="M248 90V124M242 118L248 124L254 118" />
            <path d="M386 34V146M398 34V146" />
            <circle cx="392" cy="104" r="29" fill="var(--il-salmon)" /><path d="M381 93L403 115M403 93L381 115" />
            <g className={styles.useSvgLabels} stroke="none"><text x="143" y="163">flagged trade</text><text x="350" y="20">block</text></g>
          </svg>
        </article>
        <article className={styles.useCard} data-use-case="spending">
          <header><h3>Bound agent spending</h3></header>
          <svg className={styles.useIllustration} viewBox="0 0 480 180" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="An agent action stays inside a policy boundary and cannot cross the spending limit." focusable="false">
            <rect x="30" y="50" width="360" height="102" rx="22" fill="var(--il-kraft)" />
            <rect x="58" y="70" width="68" height="60" rx="14" fill="var(--paper)" />
            <circle cx="80" cy="96" r="4" /><circle cx="104" cy="96" r="4" /><path d="M80 114H104M92 70V58" />
            <path d="M126 104H208M200 98L208 104L200 110M284 104H350M342 98L350 104L342 110" />
            <circle cx="246" cy="104" r="36" fill="var(--il-mint)" /><path d="M233 104L243 114L260 94" />
            <path d="M366 40V162M378 40V162M366 40H378M366 162H378" />
            <g className={styles.useSvgLabels} stroke="none"><text x="32" y="30">agent action</text><text x="438" y="30" textAnchor="end">spending limit</text></g>
          </svg>
        </article>
      </div>
    </section>
  );
}

const FLOW_DESCRIPTION = "A WETH to USDC swap triggers the pre-hook. The hook sends the swap context cross-chain via LayerZero to Hedera, where the on-chain BNN evaluates risk and returns a score. Below cutoff the swap proceeds; above cutoff it reverts atomically.";

function MessageFlowSVG() {
  const Y = 150;
  const nodes = [
    { x: 80,  lines: ["Swap","WETH → USDC"], color: "var(--il-lav)" },
    { x: 260, lines: ["Pre-hook"],            color: "var(--il-salmon)" },
    { x: 440, lines: ["LayerZero"],            color: "var(--il-kraft)" },
    { x: 620, lines: ["Hedera","BNN"],         color: "var(--il-mint)" },
    { x: 790, lines: ["Result"],               color: "var(--accent)" },
  ];
  return (
    <svg className={styles.flowSvg} data-flow="desktop" viewBox="0 0 900 260" fill="none" role="img" aria-labelledby="message-flow-title" aria-describedby="message-flow-description" focusable="false">
      <title id="message-flow-title">Execution flow: cross-chain BNN inference via LayerZero</title>
      <desc id="message-flow-description">{FLOW_DESCRIPTION}</desc>
      <defs>
        <marker id="message-flow-arrow" viewBox="0 0 10 8" refX="9" refY="4" markerWidth="8" markerHeight="6" orient="auto"><path d="M0 0L10 4L0 8Z" fill="var(--ink-3)" /></marker>
      </defs>

      {/* Forward arrows — centered on Y */}
      {[[122,218],[302,398],[482,578]].map(([x1,x2],i) => (
        <line key={i} x1={x1} y1={Y} x2={x2} y2={Y} stroke="var(--ink-3)" strokeWidth="1.5" markerEnd="url(#message-flow-arrow)" strokeLinecap="round" />
      ))}

      {/* Step labels above arrows */}
      <text x="170" y={Y-18} fontSize="10" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono)" fontWeight="500">1. trigger</text>
      <text x="350" y={Y-18} fontSize="10" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono)" fontWeight="500">2. cross-chain</text>
      <text x="530" y={Y-18} fontSize="10" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono)" fontWeight="500">3. inference</text>

      {/* Return path (dashed arc from Hedera to Result) */}
      <path d={`M620 ${Y+40} Q620 ${Y+72} 705 ${Y+72} Q790 ${Y+72} 790 ${Y+40}`} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="6 4" strokeLinecap="round" fill="none" />
      <text x="705" y={Y+88} fontSize="10" textAnchor="middle" fill="var(--accent)" fontFamily="var(--mono)" fontWeight="500">score 0–1000</text>

      {/* Nodes */}
      {nodes.map((n, i) => {
        const isLast = i === nodes.length - 1;
        return (
          <g key={i}>
            <rect x={n.x-42} y={Y-36} width="84" height="72" rx="14" fill={n.color} stroke="var(--il-stroke)" strokeWidth="1.5" opacity={isLast ? .3 : .5} />
            {n.lines.length === 1
              ? <text x={n.x} y={Y+6} fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans)" fontWeight="600">{n.lines[0]}</text>
              : <>
                  <text x={n.x} y={Y-4} fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans)" fontWeight="600">{n.lines[0]}</text>
                  <text x={n.x} y={Y+14} fontSize="11" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--mono)" fontWeight="500">{n.lines[1]}</text>
                </>
            }
          </g>
        );
      })}

      {/* Decision fork from Result */}
      <line x1={nodes[4].x-16} y1={Y+36} x2={nodes[4].x-38} y2={Y+74} stroke="var(--green,#16a34a)" strokeWidth="2" strokeLinecap="round" />
      <text x={nodes[4].x-42} y={Y+90} fontSize="12" textAnchor="middle" fill="var(--green,#16a34a)" fontFamily="var(--sans)" fontWeight="700">Allow</text>
      <polyline points={`${nodes[4].x-50},${Y+96} ${nodes[4].x-42},${Y+104} ${nodes[4].x-32},${Y+92}`} fill="none" stroke="var(--green,#16a34a)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      <line x1={nodes[4].x+16} y1={Y+36} x2={nodes[4].x+38} y2={Y+74} stroke="var(--bad,#dc2626)" strokeWidth="2" strokeLinecap="round" />
      <text x={nodes[4].x+42} y={Y+90} fontSize="12" textAnchor="middle" fill="var(--bad,#dc2626)" fontFamily="var(--sans)" fontWeight="700">Revert</text>
      <line x1={nodes[4].x+34} y1={Y+94} x2={nodes[4].x+50} y2={Y+108} stroke="var(--bad,#dc2626)" strokeWidth="2" strokeLinecap="round" />
      <line x1={nodes[4].x+50} y1={Y+94} x2={nodes[4].x+34} y2={Y+108} stroke="var(--bad,#dc2626)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MobileMessageFlow() {
  return (
    <div className={styles.mobileFlow} data-flow="mobile" role="img" aria-label={FLOW_DESCRIPTION}>
      <div className={styles.mobileTransaction}>
        <span className={styles.transactionLabel}>WETH → USDC</span>
        <div className={styles.mobileFlowNodes}>
          <div data-flow-node>Swap → Pre-hook</div>
          <div data-flow-node>LayerZero → Hedera BNN</div>
          <div data-flow-node>Score → Allow / Revert</div>
        </div>
      </div>
    </div>
  );
}

function SlideMessageFlow() {
  return (
    <section className={`${styles.slide} ${styles.slide5}`} aria-labelledby="flow-title">
      <h2 id="flow-title" className={styles.heading}>Execution <em>flow</em></h2>
      <div className={styles.flowDiagram}>
        <MessageFlowSVG />
        <MobileMessageFlow />
      </div>
    </section>
  );
}

function SlideThanks() {
  return (
    <section className={`${styles.slide} ${styles.slide6}`} aria-labelledby="thanks-title">
      <h2 id="thanks-title" className={styles.thanksTitle}>Thank <em>you</em></h2>
      <div className={styles.thanksBody}>
        <div className={styles.qrBlock}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/authors-qr.svg" alt="QR code linking to getonchain.tech/authors" width="240" height="240" className={styles.qrImg} />
          <span className={styles.qrCaption}>getonchain.tech/authors</span>
        </div>
        <div className={styles.authorsList}>
          <div className={styles.authorCard}>
            <strong>Philo Sanjay Chamberline</strong>
            <div className={styles.authorLinks}>
              <a href="https://x.com/philotheephilix" target="_blank" rel="noopener noreferrer">𝕏 philotheephilix</a>
              <a href="https://instagram.com/philotheephilix" target="_blank" rel="noopener noreferrer">IG philotheephilix</a>
            </div>
          </div>
          <div className={styles.authorCard}>
            <strong>Freedan Jeremiah</strong>
            <div className={styles.authorLinks}>
              <a href="https://x.com/FreedanJeremiah" target="_blank" rel="noopener noreferrer">𝕏 FreedanJeremiah</a>
              <a href="https://instagram.com/freedanjeremiah" target="_blank" rel="noopener noreferrer">IG freedanjeremiah</a>
            </div>
          </div>
          <div className={styles.authorCard}>
            <strong>Jayasurya R</strong>
            <div className={styles.authorLinks}>
              <a href="https://x.com/_jayasurya_r" target="_blank" rel="noopener noreferrer">𝕏 _jayasurya_r</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const SLIDES = [SlideIntro, SlideWhy, SlideHow, SlideUseCases, SlideMessageFlow, SlideThanks];

export default function PitchDeck() {
  const [slide, setSlide] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const slideRefs = useRef([]);
  const deckRef = useRef(null);
  const go = useCallback((delta) => setSlide((previous) => Math.max(0, Math.min(TOTAL_SLIDES - 1, previous + delta))), []);

  useEffect(() => {
    function onFsChange() { setIsFullscreen(!!document.fullscreenElement); }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      deckRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      const target = event.target;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || target?.isContentEditable || target?.closest?.("input, textarea, select, button, a, [role='button'], [contenteditable]:not([contenteditable='false'])")) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        go(event.key === "ArrowRight" ? 1 : -1);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        setSlide(event.key === "Home" ? 0 : TOTAL_SLIDES - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go]);

  useEffect(() => {
    let gesture = null;
    function onTouchStart(event) {
      if (event.touches.length !== 1) { gesture = null; return; }
      const touch = event.touches[0];
      gesture = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
    }
    function onTouchMove(event) {
      if (event.touches.length !== 1) gesture = null;
    }
    function onTouchEnd(event) {
      const start = gesture;
      gesture = null;
      if (!start || event.touches.length !== 0 || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      if (touch.identifier !== start.id) return;
      const dx = start.x - touch.clientX;
      const dy = start.y - touch.clientY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? 1 : -1);
    }
    function onTouchCancel() { gesture = null; }
    const deck = deckRef.current;
    deck.addEventListener("touchstart", onTouchStart, { passive: true });
    deck.addEventListener("touchmove", onTouchMove, { passive: true });
    deck.addEventListener("touchend", onTouchEnd, { passive: true });
    deck.addEventListener("touchcancel", onTouchCancel, { passive: true });
    return () => {
      deck.removeEventListener("touchstart", onTouchStart);
      deck.removeEventListener("touchmove", onTouchMove);
      deck.removeEventListener("touchend", onTouchEnd);
      deck.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [go]);

  useEffect(() => {
    if (slideRefs.current[slide]) slideRefs.current[slide].scrollTop = 0;
    document.title = "onchAIn — Pitch";
  }, [slide]);

  return (
    <div ref={deckRef} className={styles.deck} role="region" aria-roledescription="slide deck" aria-label="onchAIn Pitch">
      <div className={styles.viewport}>
        <div className={styles.track} style={{ transform: `translateX(-${slide * 100}vw)` }}>
          {SLIDES.map((SlideComponent, i) => (
            <div key={SLIDE_TITLES[i]} ref={(element) => { slideRefs.current[i] = element; }} className={styles.slideWrap} aria-hidden={i !== slide ? "true" : undefined} {...(i !== slide ? { inert: "" } : {})}>
              <SlideComponent />
            </div>
          ))}
        </div>
      </div>
      <div className={styles.srOnly} aria-live="polite" aria-atomic="true">Slide {slide + 1} of {TOTAL_SLIDES}: {SLIDE_TITLES[slide]}</div>
      <footer className={styles.footer}>
        <button className={styles.arrowBtn} onClick={() => go(-1)} aria-label="Previous slide" disabled={slide === 0}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <nav className={styles.dots} aria-label="Slide navigation">
          {SLIDE_TITLES.map((title, i) => <button key={title} className={`${styles.dot} ${i === slide ? styles.dotActive : ""}`} onClick={() => setSlide(i)} aria-label={`Go to slide ${i + 1}: ${title}`} aria-current={i === slide ? "true" : undefined}><span /></button>)}
        </nav>
        <span className={styles.counter} aria-hidden="true">{slide + 1} / {TOTAL_SLIDES}</span>
        <button className={styles.arrowBtn} onClick={() => go(1)} aria-label="Next slide" disabled={slide === TOTAL_SLIDES - 1}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button className={`${styles.arrowBtn} ${styles.fsBtn}`} onClick={toggleFullscreen} aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
          {isFullscreen
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 3v3a2 2 0 01-2 2H3m18 0h-3a2 2 0 01-2-2V3m0 18v-3a2 2 0 012-2h3M3 16h3a2 2 0 012 2v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 3H5a2 2 0 00-2 2v3m18-5h-3a2 2 0 00-2 2v3m0 8v3a2 2 0 002 2h3M3 16v3a2 2 0 002 2h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          }
        </button>
      </footer>
    </div>
  );
}
