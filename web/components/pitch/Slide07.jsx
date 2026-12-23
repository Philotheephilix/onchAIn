'use client';

import { useState } from 'react';
import SlideFrame from './SlideFrame';
import shared from './slides.module.css';
import styles from './Slide07.module.css';

const markets = [
  {
    id: 'decisioning', title: 'Auditable decisioning', example: 'Credit underwriting triage',
    buyer: 'Risk & lending teams',
    value: 'Replay the same triage decision from a pinned model and inputs; keep human review in the loop.',
    useCase: 'Route applications for review with a reproducible decision record. EU AI Act and SOC 2 audit needs are motivations—not compliance certification.',
  },
  {
    id: 'guardrails', title: 'Agent guardrails', example: 'Policy checks before actions',
    buyer: 'Agent platform & security teams',
    value: 'Put a deterministic policy check before an autonomous action, with a model version that can be inspected later.',
    useCase: 'Allow, deny or escalate a proposed tool call before execution; the surrounding system enforces the result.',
  },
  {
    id: 'moderation', title: 'Moderation & games', example: 'Spam filters · NPC behavior',
    buyer: 'Community & game developers',
    value: 'Give shared environments a stable, replayable rule set instead of a moving inference endpoint.',
    useCase: 'Classify spam or choose bounded NPC responses using small models; test quality and latency for each environment.',
  },
  {
    id: 'archival', title: 'Executable archival', example: 'Permanent micro-models',
    buyer: 'Model publishers & archivists',
    value: 'Preserve a small model as executable logic, not just a file or a promise that an API will stay online.',
    useCase: 'Publish versioned micro-models for future replay, subject to the chosen network’s availability and execution limits.',
  },
];

function MarketArt({ kind }) {
  return <svg className={styles.art} viewBox="0 0 120 90" aria-hidden="true" focusable="false">
    <ellipse cx="60" cy="78" rx="46" ry="7" fill="var(--il-kraft)" />
    <g stroke="var(--il-stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'decisioning' && <>
        <path d="M28 12h43l15 15v48H28z" fill="var(--il-paper)" />
        <path d="M71 12v15h15" fill="var(--il-kraft)" />
        <path d="M40 33h20M40 43h26M40 53h14" />
        <circle cx="81" cy="61" r="19" fill="var(--il-mint)" />
        <path d="m72 61 6 6 12-13" fill="none" />
      </>}
      {kind === 'guardrails' && <>
        <rect x="13" y="30" width="28" height="30" rx="8" fill="var(--il-lav)" />
        <path d="M41 45h15M87 45h17m-7-7 7 7-7 7" fill="none" />
        <path d="m70 14 23 9v23c0 15-13 25-23 31-10-6-23-16-23-31V23z" fill="var(--il-mint)" />
        <rect x="61" y="38" width="18" height="18" rx="3" fill="var(--il-paper)" />
        <path d="M65 38v-5a5 5 0 0 1 10 0v5" fill="none" />
        <circle cx="27" cy="45" r="4" fill="var(--il-paper)" />
      </>}
      {kind === 'moderation' && <>
        <path d="M17 15h58v35H45L31 61V50H17z" fill="var(--il-mint)" />
        <path d="M29 27h33M29 37h20" />
        <path d="M55 44h34c8 0 17 25 14 30-4 7-14-6-18-7H59c-4 1-14 14-18 7-3-5 6-30 14-30z" fill="var(--il-lav)" />
        <path d="M57 52v12m-6-6h12" />
        <circle cx="84" cy="54" r="3" fill="var(--il-paper)" />
        <circle cx="92" cy="61" r="3" fill="var(--il-salmon)" />
      </>}
      {kind === 'archival' && <>
        <rect x="23" y="28" width="74" height="46" rx="4" fill="var(--il-kraft)" />
        <rect x="19" y="20" width="82" height="13" rx="3" fill="var(--il-salmon)" />
        <rect x="43" y="42" width="34" height="22" rx="4" fill="var(--il-paper)" />
        <path d="m55 48 10 5-10 5z" fill="var(--il-mint)" />
        <path d="M42 12h36M48 6h24" fill="none" />
      </>}
    </g>
  </svg>;
}

export default function Slide07() {
  const [selected, setSelected] = useState('decisioning');
  const market = markets.find((item) => item.id === selected);

  return <SlideFrame number={7} eyebrow="04 / Beachhead markets" title="Where permanent, deterministic AI wins first."
    evidence="Target markets: auditable decisions, agent safety, community applications and permanent model archival.">
    <div className={styles.layout}>
      <div className={styles.grid} role="group" aria-label="Explore beachhead market hypotheses">
        {markets.map((item, index) => <button key={item.id} type="button"
          className={`${shared.button} ${styles.marketButton}`}
          aria-pressed={selected === item.id} aria-controls="slide-7-market-detail"
          onClick={() => setSelected(item.id)}>
          <MarketArt kind={item.id} />
          <span className={styles.cardCopy}>
            <span className={styles.number}>0{index + 1} / Hypothesis</span>
            <span className={styles.cardTitle}>{item.title}</span>
            <span className={styles.example}>{item.example}</span>
          </span>
          <span className={styles.selection} aria-hidden="true">{selected === item.id ? '●' : '↗'}</span>
        </button>)}
      </div>
      <div id="slide-7-market-detail" className={styles.detail} aria-live="polite" aria-atomic="true">
        <div className={styles.buyer}><span className={styles.label}>Prospective buyer</span><strong>{market.buyer}</strong></div>
        <div><span className={styles.label}>Product value</span><p>{market.value}</p></div>
        <div><span className={styles.label}>Use case to validate</span><p>{market.useCase}</p></div>
      </div>
    </div>
  </SlideFrame>;
}
