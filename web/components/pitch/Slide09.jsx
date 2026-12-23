'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import styles from './Slide09.module.css';

const tiers = [
  {
    amount: '$10k',
    name: 'Open-source foundation',
    summary: 'etch CLI: ONNX / scikit-learn / PyTorch → bytecode + parity; automated gas / latency benchmarks.',
    gate: 'Reproducible CLI release',
    detail: 'Target: open-source etch with model-to-bytecode conversion, parity checks and automated gas / latency reporting.',
    checkpoints: ['CLI + conversion', 'Parity + benchmarks', 'Open-source release'],
  },
  {
    amount: '$50k',
    name: 'Self-serve deployment',
    summary: 'Upload + public registry at getonchain.tech. Linear, Tree, MLP, CNN, TinyTransformer; core-math security audit.',
    gate: 'Self-serve flow + audit',
    detail: 'Target: self-serve uploading and a public registry for five model families, with a security audit of core math.',
    checkpoints: ['Five model families', 'Upload + registry', 'Core-math audit'],
  },
  {
    amount: '$100k',
    name: 'Production adoption',
    summary: 'Production multichain engine, audit-receipt SDK; target first 10 production teams across auditable Web2 / Web3 apps.',
    gate: 'Production evidence',
    detail: 'Target: production multichain deployment, an audit-receipt SDK and adoption by the first 10 production teams.',
    checkpoints: ['Multichain engine', 'Audit-receipt SDK', '10-team adoption target'],
  },
];

export default function Slide09() {
  const [selected, setSelected] = useState(0);
  const svgId = useId();
  const tier = tiers[selected];

  return (
    <SlideFrame
      number={9}
      eyebrow="05 / The equity-free ask"
      title="Six months. Milestone-gated progress."
      evidence="Proposed funding scopes · Six-month delivery targets, gated by working releases and adoption evidence."
    >
      <div className={styles.content}>
        <div className={styles.tiers} role="group" aria-label="Explore proposed funding scopes">
          {tiers.map((item, index) => (
            <button
              key={item.amount}
              type="button"
              className={styles.tier}
              aria-pressed={selected === index}
              aria-controls="slide-09-detail"
              onClick={() => setSelected(index)}
            >
              <span className={styles.tierHeading}><span className={styles.amount}>{item.amount}</span><span className={styles.marker} aria-hidden="true">{selected === index ? '↗' : '→'}</span></span>
              <span className={styles.name}>{item.name}</span>
              <span className={styles.summary}>{item.summary}</span>
            </button>
          ))}
        </div>

        <div className={styles.selectedScope}>
          <div className={styles.diagram}>
            <span className={styles.label}>Proposed six-month path / {tier.amount}</span>
            <svg className={styles.ladder} viewBox="0 0 600 166" role="img" aria-labelledby={`${svgId}-title ${svgId}-description`}>
              <title id={`${svgId}-title`}>{`${tier.amount} proposed milestone ladder`}</title>
              <desc id={`${svgId}-description`}>An illustrative six-month sequence: months 1–2, {tier.checkpoints[0]}; months 3–4, {tier.checkpoints[1]}; months 5–6, {tier.checkpoints[2]}. Timing and release gates are proposals.</desc>
              <path className={styles.baseline} d="M35 135H565" />
              <path className={styles.stairs} d="M55 115H210V80H390V45H545" />
              <path key={selected} className={styles.progress} d="M55 115H210V80H390V45H545" />
              {[{ x: 95, y: 115 }, { x: 285, y: 80 }, { x: 475, y: 45 }].map((point, index) => (
                <g key={index}>
                  <circle className={styles.node} cx={point.x} cy={point.y} r="12" />
                  <text className={styles.nodeNumber} x={point.x} y={point.y + 4} textAnchor="middle">{index + 1}</text>
                  <text className={styles.svgLabel} x={point.x} y={point.y - 24} textAnchor="middle">{tier.checkpoints[index]}</text>
                  <text className={styles.month} x={point.x} y="158" textAnchor="middle">M{index * 2 + 1}–{index * 2 + 2}</text>
                </g>
              ))}
            </svg>
          </div>
          <div id="slide-09-detail" className={styles.detail} aria-live="polite" aria-atomic="true">
            <span className={styles.label}>Selected proposal / {tier.amount}</span>
            <h3>{tier.gate}</h3>
            <p>{tier.detail}</p>
            <span className={styles.gateNote}>Working releases and adoption evidence unlock the next milestone.</span>
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}
