'use client';

import { useState } from 'react';
import SlideFrame from './SlideFrame';
import styles from './Slide06.module.css';

const MODEL = 'https://huggingface.co/mrm8488/bert-tiny-finetuned-sms-spam-detection';

export default function Slide06() {
  const [view, setView] = useState('model');
  return <SlideFrame number={6} eyebrow="BERT-tiny / Model evidence" title="Real model. Verifiable foundation."
    evidence={<><a href={MODEL} target="_blank" rel="noopener noreferrer">Hugging Face model card ↗</a> · Validation accuracy reported by the model author; not an on-chain parity benchmark.</>}>
    <div className={styles.layout}>
      <div className={styles.metrics}>
        <article className={styles.metric}><span className={styles.label}>BERT-tiny model size</span><strong>4.39M <small>parameters</small></strong><p>A compact transformer for text classification.</p></article>
        <article className={styles.metric}><span className={styles.label}>Reported validation accuracy</span><strong>98<small>%</small></strong><p>SMS spam detection · Hugging Face model card.</p></article>
        <article className={styles.metric}><span className={styles.label}>Training dataset</span><strong>SMS <small>spam</small></strong><p>English messages → spam / non-spam classification.</p></article>
      </div>
      <div className={styles.comparison}>
        <div className={styles.comparisonHeader}>
          <div><h3>{view === 'model' ? 'From message to classification.' : 'From model to permanent bytecode.'}</h3><p>BERT-tiny · SMS spam classifier</p></div>
          <button type="button" className={styles.compareButton} aria-pressed={view === 'etch'} onClick={() => setView(value => value === 'model' ? 'etch' : 'model')}>{view === 'model' ? 'Explore etching' : 'View model flow'} <span aria-hidden="true">↗</span></button>
        </div>
        <svg className={styles.bertDiagram} viewBox="0 0 900 200" role="img" aria-label={view === 'model' ? 'Architecture schematic: an SMS message passes through tokenization and BERT-tiny to spam classification. No inference is executed here.' : 'Proposed etching flow: BERT-tiny weights are compiled, checked for parity and stored in immutable bytecode.'}>
          {[['SMS message', 'text input'], ['BERT-tiny', view === 'model' ? 'tokenize + encode' : 'compile + parity'], [view === 'model' ? 'Classification' : 'Immutable bytecode', view === 'model' ? 'spam / non-spam' : 'proposed deployment']].map(([title, subtitle], index) => <g key={index}>
            <rect x={10 + index * 300} y="45" width="270" height="112" rx="14" className={index === 1 ? styles.inputBox : styles.outputBox} />
            <text x={145 + index * 300} y="92" textAnchor="middle" className={styles.svgValue}>{title}</text>
            <text x={145 + index * 300} y="125" textAnchor="middle" className={styles.svgEnvironment}>{subtitle}</text>
            {index < 2 && <path d={`M${280 + index * 300} 100h30`} className={styles.connector} />}
          </g>)}
        </svg>
        <div className={styles.bertReadout} aria-live="polite">{view === 'model' ? 'Published model weights and an inspectable model card. A concrete NLP use case for permanent AI.' : 'Etching roadmap: frozen weights, reproducible integer execution and a pinned model identity.'}</div>
      </div>
    </div>
  </SlideFrame>;
}
