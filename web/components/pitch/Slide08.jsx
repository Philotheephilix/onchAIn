'use client';

import { useState } from 'react';
import SlideFrame from './SlideFrame';
import styles from './Slide08.module.css';

const audiences = {
  Developer: {
    job: 'Ship a permanent model without building the deployment toolchain.',
    layers: ['Managed quantization', 'Gas optimization', 'Deployment receipts'],
    focus: 'From local experiment to repeatable deployment.',
  },
  Platform: {
    job: 'Operate model releases across chains with one repeatable pipeline.',
    layers: ['Multi-chain pipelines', 'Release automation', 'Attestation receipts'],
    focus: 'From one deployment to a managed release workflow.',
  },
  Enterprise: {
    job: 'Integrate specialized inference with traceable deployment evidence.',
    layers: ['Custom-kernel support', 'Compliance workflows', 'Attestation receipts'],
    focus: 'From bespoke requirements to supported operations.',
  },
};

export default function Slide08() {
  const [audience, setAudience] = useState('Developer');
  const selected = audiences[audience];

  return (
    <SlideFrame
      number={8}
      eyebrow="04 / Business model + GTM"
      title="Netlify for permanent AI models."
      evidence="Open-source adoption → managed deployment → enterprise support. Pricing discovery: 5–10 developer teams planned."
    >
      <div className={styles.layout}>
        <div className={styles.explorer}>
          <div className={styles.toolbar}>
            <label htmlFor="slide08-audience" className={styles.label}>Buying lens</label>
            <select id="slide08-audience" className={styles.select} value={audience} onChange={(event) => setAudience(event.target.value)} aria-controls="slide08-value-stack slide08-buying-job">
              {Object.keys(audiences).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
          <svg id="slide08-value-stack" className={styles.diagram} viewBox="0 0 560 250" role="img" aria-labelledby="slide08-stack-title slide08-stack-description">
            <title id="slide08-stack-title">{`${audience} value stack: open-source adoption to a proposed paid operational layer`}</title>
            <desc id="slide08-stack-description">Free open-source Solidity EVM kernels and CLI foundation lead to proposed paid services: {selected.layers.join(', ')}. A unified CLI is planned.</desc>
            <rect x="8" y="42" width="205" height="166" rx="16" className={styles.coreBox} />
            <text x="26" y="69" className={styles.svgLabel}>OPEN-SOURCE / FREE</text>
            <text x="26" y="105" className={styles.svgHeading}>Adoption engine</text>
            <text x="26" y="136" className={styles.svgBody}>Solidity EVM kernels</text>
            <text x="26" y="160" className={styles.svgBody}>Free CLI foundation</text>
            <text x="26" y="187" className={styles.svgNote}>Unified CLI · planned</text>
            <path d="M218 125 H276" className={styles.bridge} />
            <path d="m268 118 8 7-8 7" className={styles.arrow} />
            <g key={audience} className={styles.valueStack}>
              <rect x="288" y="10" width="264" height="230" rx="16" className={styles.paidBox} />
              <text x="306" y="38" className={styles.svgLabel}>PAID LAYER / PROPOSED</text>
              <text x="306" y="71" className={styles.svgHeading}>{audience} operations</text>
              {selected.layers.map((layer, index) => (
                <g key={layer}>
                  <rect x="306" y={89 + index * 44} width="228" height="36" rx="7" className={styles.layerBox} />
                  <text x="320" y={112 + index * 44} className={styles.svgBody}>{layer}</text>
                </g>
              ))}
            </g>
          </svg>
          <div id="slide08-buying-job" className={styles.buyingJob} aria-live="polite" aria-atomic="true">
            <span className={styles.label}>{audience} buying job</span>
            <p>{selected.job}</p>
            <span className={styles.focus}>{selected.focus}</span>
          </div>
        </div>
        <div className={styles.strategy}>
          <div className={styles.offer}>
            <span className={styles.label}>Commercial hypothesis</span>
            <h3>Keep the core free.<br />Charge for operations.</h3>
            <p>Proposed cloud services: managed quantization, gas optimization and multi-chain pipelines.</p>
            <p>Enterprise: compliance workflows, attestation receipts and custom-kernel support.</p>
          </div>
          <div className={styles.validation}>
            <span className={styles.label}>Next / planned validation</span>
            <div className={styles.validationHeading}><strong>5–10</strong><span>developer teams<br />to interview</span></div>
            <p>Validate the buying job, willingness to pay and pricing before committing to packaging.</p>
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}
