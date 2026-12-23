'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import shared from './slides.module.css';
import styles from './Slide02.module.css';

const scenarios = {
  weights: {
    label: 'Weight swap',
    output: 'APPROVE → DENY',
    detail: 'Same input, a different verdict. The API alone does not prove which weights ran.',
    description: 'An input enters a hosted black-box model. Hidden weights change from version A to version B, and the illustrated verdict changes from approve to deny.',
  },
  offline: {
    label: 'Host offline',
    output: 'NO RESPONSE',
    detail: 'The host disappears. An API endpoint alone cannot keep the model available.',
    description: 'An input reaches a hosted black-box model whose host is offline. The connection to the output is broken and there is no response.',
  },
};

export default function Slide02() {
  const [scenario, setScenario] = useState('weights');
  const id = useId();
  const current = scenarios[scenario];
  const offline = scenario === 'offline';

  return (
    <SlideFrame
      number={2}
      eyebrow="01 / The problem"
      title="Deployed AI models are ephemeral black boxes."
      evidence="The opportunity: verifiable weights, reproducible decisions and no model-host dependency."
    >
      <div className={styles.layout}>
        <div className={styles.top}>
          <figure className={styles.figure}>
            <div className={styles.figureHeading}>
              <span>THE API IS NOT THE MODEL</span>
              <span className={styles.tag}>Illustrative failure modes</span>
            </div>
            <svg className={styles.diagram} viewBox="0 0 660 210" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
              <title id={`${id}-title`}>{`Hosted model: ${current.label}`}</title>
              <desc id={`${id}-desc`}>{current.description}</desc>
              <path d="M112 109H236" className={styles.connection} />
              <path d="M422 109H540" className={offline ? styles.broken : styles.connection} />
              <path d="m226 104 10 5-10 5m304-10 10 5-10 5" className={styles.arrow} />
              <rect x="16" y="77" width="96" height="64" rx="14" className={styles.input} />
              <text x="64" y="103" className={styles.svgLabel}>SAME</text>
              <text x="64" y="123" className={styles.svgLabel}>INPUT</text>
              <path d="m236 58 31-20h155l-31 20Z" className={styles.boxTop} />
              <path d="m391 58 31-20v120l-31 20Z" className={styles.boxSide} />
              <rect x="236" y="58" width="155" height="120" rx="5" className={styles.box} />
              <text x="314" y="93" className={styles.boxLabel}>BLACK BOX</text>
              <text x="314" y="120" className={styles.boxDetail}>{offline ? 'HOST OFFLINE' : 'WEIGHTS A → B'}</text>
              <text x="314" y="147" className={styles.question}>?</text>
              <rect x="540" y="77" width="104" height="64" rx="14" className={styles.result} />
              <text x="592" y="103" className={styles.svgLabel}>{offline ? 'NO' : 'NEW'}</text>
              <text x="592" y="123" className={styles.svgLabel}>{offline ? 'RESPONSE' : 'VERDICT'}</text>
              <text x="314" y="199" className={styles.smallLabel}>hidden behind an endpoint</text>
              {offline && <g className={styles.disconnect}><circle cx="481" cy="109" r="21" /><path d="m474 96 14 26m0-26-14 26" /></g>}
              {!offline && <g><rect x="282" y="7" width="125" height="25" rx="12" className={styles.swap} /><text x="344" y="24" className={styles.smallLabel}>silent update</text></g>}
            </svg>
            <div className={styles.controls} role="group" aria-label="Illustrated model scenario">
              {Object.entries(scenarios).map(([key, value]) => (
                <button key={key} type="button" className={`${shared.button} ${styles.toggle}`} aria-pressed={scenario === key} aria-controls={`${id}-output`} onClick={() => setScenario(key)}>
                  {value.label}
                </button>
              ))}
            </div>
            <figcaption id={`${id}-output`} className={styles.output} aria-live="polite" aria-atomic="true">
              <strong>{current.output}</strong><span>{current.detail}</span>
            </figcaption>
          </figure>

          <div className={styles.problem}>
            <p className={styles.intro}>A response is not a receipt.</p>
            <p className={styles.context}>An API alone cannot guarantee:</p>
            <ul className={styles.guarantees}>
              <li><span>01</span><div><strong>Weight provenance</strong><p>Prove the exact weights used.</p></div></li>
              <li><span>02</span><div><strong>Reproducible verdicts</strong><p>Replay the same execution.</p></div></li>
              <li><span>03</span><div><strong>Update integrity</strong><p>Prevent silent model changes.</p></div></li>
              <li><span>04</span><div><strong>Model persistence</strong><p>Survive the host shutting down.</p></div></li>
            </ul>
          </div>
        </div>

        <div className={styles.alternatives} aria-label="Alternative verification approaches and trade-offs">
          <div className={styles.alternative}><h3>zkML</h3><p>Cryptographic proofs; prover compute and latency can constrain deployment.</p></div>
          <div className={styles.alternative}><h3>opML</h3><p>Optimistic verification; challenge windows introduce a finality trade-off.</p></div>
          <div className={styles.alternative}><h3>TEEs</h3><p>Attested execution; trust shifts toward hardware and its security assumptions.</p></div>
        </div>
      </div>
    </SlideFrame>
  );
}
