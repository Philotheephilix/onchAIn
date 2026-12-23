'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import styles from './Slide04.module.css';

const repo = 'https://github.com/Philotheephilix/onchAIn/blob/main/';
const steps = [
  {
    name: 'Compile', caption: 'Model → integer math',
  },
  {
    name: 'Etch', caption: 'Frozen bytes → chain', badge: 'Frozen artifact',
    title: 'Give the model a verifiable, fixed identity.',
    text: 'Pack frozen weights into immutable bytecode data shards and deploy the evaluator. Pin the artifact SHA-256 in a manifest; verify the deployed model identity separately. ByteChat publishes a 64,000-byte payload and its SHA-256.',
    detail: 'Artifact SHA-256 ≠ on-chain modelHash',
  },
  {
    name: 'Execute', caption: 'Input → on-chain answer', badge: 'Two call paths',
    title: 'Read from an app. Compose inside a transaction.',
    text: 'Apps use eth_call: no transaction and no transaction gas fee to the caller. Contracts invoke inference inside a paid transaction, so a model verdict can atomically allow or revert an action. RPC limits and execution costs still apply.',
    detail: 'Read-only calls / atomic, paid transactions',
  },
];

function Pipeline({ selected }) {
  const id = useId();
  return <div className={styles.diagramScroll} data-pitch-gesture="local" tabIndex={0} aria-label="Product pipeline diagram; scroll horizontally on small screens">
    <svg className={styles.diagram} viewBox="0 0 900 180" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Compile, etch, execute: an on-chain model pipeline</title>
      <desc id={`${id}-desc`}>A trained neural network becomes checked integer operations, then frozen bytecode shards with a pinned artifact hash. The evaluator serves app reads or atomic contract transactions. Selected step: {steps[selected].name}.</desc>
      <defs><marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="currentColor" /></marker></defs>
      <path className={styles.connector} d="M266 86H321 M574 86H629" markerEnd={`url(#${id}-arrow)`} />
      <g className={selected === 0 ? styles.activeStage : styles.stage}>
        <rect className={styles.stageBox} x="4" y="7" width="260" height="164" rx="14" />
        <text className={styles.svgHeading} x="20" y="31">01 / COMPILE</text>
        <g className={styles.network}>
          {[58, 82, 106].map((y) => [52, 76, 100].map((target) => <path key={`${y}-${target}`} d={`M32 ${y}L79 ${target}`} />))}
          {[52, 76, 100].map((y) => <path key={y} d={`M79 ${y}L122 76`} />)}
          {[58, 82, 106].map((y) => <circle key={y} cx="32" cy={y} r="5" />)}
          {[52, 76, 100].map((y) => <circle key={y} cx="79" cy={y} r="5" />)}
          <circle cx="122" cy="76" r="6" />
        </g>
        <rect className={styles.chip} x="158" y="53" width="86" height="49" rx="7" />
        <text className={styles.svgCode} x="201" y="75" textAnchor="middle">INT8 / BNN</text>
        <text className={styles.svgSmall} x="201" y="92" textAnchor="middle">quantize</text>
        <path className={styles.shortLink} d="M133 76H153" />
        <text className={styles.svgLabel} x="20" y="137">Python ↔ Solidity parity</text>
        <text className={styles.svgSmall} x="20" y="155">Broad importer: roadmap</text>
      </g>
      <g className={selected === 1 ? styles.activeStage : styles.stage}>
        <rect className={styles.stageBox} x="322" y="7" width="250" height="164" rx="14" />
        <text className={styles.svgHeading} x="338" y="31">02 / ETCH</text>
        {[0, 1, 2].map((i) => <g key={i}>
          <rect className={styles.shard} x={340 + i * 68} y={53 + (i % 2) * 7} width="56" height="51" rx="5" />
          <text className={styles.svgCode} x={368 + i * 68} y={76 + (i % 2) * 7} textAnchor="middle">0x…</text>
          <path className={styles.byteLines} d={`M${350 + i * 68} ${88 + (i % 2) * 7}h35`} />
        </g>)}
        <text className={styles.svgLabel} x="338" y="137">Immutable bytecode shards</text>
        <text className={styles.svgSmall} x="338" y="155">Manifest → pinned SHA-256</text>
      </g>
      <g className={selected === 2 ? styles.activeStage : styles.stage}>
        <rect className={styles.stageBox} x="630" y="7" width="266" height="164" rx="14" />
        <text className={styles.svgHeading} x="646" y="31">03 / EXECUTE</text>
        <rect className={styles.chip} x="646" y="64" width="88" height="41" rx="7" />
        <text className={styles.svgCode} x="690" y="89" textAnchor="middle">evaluate()</text>
        <path className={styles.shortLink} d="M734 85H750V59H766 M750 85V112H766" />
        <text className={styles.svgLabel} x="774" y="62">App read</text>
        <text className={styles.svgSmall} x="774" y="78">eth_call</text>
        <text className={styles.svgLabel} x="774" y="113">Contract</text>
        <text className={styles.svgSmall} x="774" y="129">paid, atomic tx</text>
        <text className={styles.svgSmall} x="646" y="155">Same frozen model. Two paths.</text>
      </g>
      <circle className={styles.packet} r="3" cx="287" cy="86" />
      <circle className={styles.packet} r="3" cx="595" cy="86" />
    </svg>
  </div>;
}

export default function Slide04() {
  const [selected, setSelected] = useState(0);
  const step = steps[selected];
  return <SlideFrame number={4} eyebrow="03 / The product" title="Train anywhere. Etch once. Run forever."
    evidence={<><a href={`${repo}models/risk-guard-bnn/README.md#verification`}>BNN parity</a> · <a href={`${repo}models/bytechat-transformer/README.md#artifact-identity`}>ByteChat artifact</a> · <a href={`${repo}README.md#how-an-on-chain-model-stops-a-risky-swap`}>Atomic execution</a></>}>
    <div className={styles.product}>
      <div className={styles.steps} role="group" aria-label="Explore the three product steps">
        {steps.map((item, index) => <button type="button" key={item.name} className={styles.stepButton} aria-pressed={selected === index} aria-controls="slide04-explainer" onClick={() => setSelected(index)}>
          <span className={styles.stepNumber}>0{index + 1}</span><span><strong>{item.name}</strong><span className={styles.caption}>{item.caption}</span></span><span className={styles.stepArrow} aria-hidden="true">↗</span>
        </button>)}
      </div>
      <Pipeline selected={selected} />
       <div id="slide04-explainer" className={selected === 0 ? undefined : styles.explainer} aria-live="polite" aria-atomic="true">
         {selected !== 0 && <>
        <div><span className={styles.badge}>{step.badge}</span><h3>{step.title}</h3></div>
         <div><p>{step.text}</p><span className={styles.detail}>{step.detail}</span></div>
         </>}
      </div>
    </div>
  </SlideFrame>;
}
