'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import shared from './slides.module.css';
import styles from './Slide10.module.css';

const repo = 'https://github.com/Philotheephilix/onchAIn';

export default function Slide10() {
  const id = useId();
  const [view, setView] = useState('proof');

  return (
    <SlideFrame
      number={10}
      eyebrow="Builder edge"
      title="Built end-to-end. Ready to scale."
      evidence={<><a href={`${repo}/blob/main/README.md`}>Technical overview</a> · <a href={`${repo}/tree/main/models`}>Model artifacts</a> · <a href={`${repo}/blob/main/README.md#whats-deployed-all-verifiable-on-chain`}>Deployment records</a></>}
    >
      <div className={styles.layout}>
        <figure className={styles.dossier}>
          <div className={styles.kicker}>ENGINEERING FOUNDATION</div>
          <svg className={styles.art} viewBox="0 0 440 280" role="img" aria-labelledby={`${id}-title ${id}-description`}>
            <title id={`${id}-title`}>A repository evidence dossier and verification receipt</title>
            <desc id={`${id}-description`}>A folder contains integer kernels, a differential harness, and model artifacts. A receipt identifies two evidenced model families and three weight chunks. These are repository references, not an independent verification stamp.</desc>
            <path className={styles.folder} d="M35 65V42Q35 32 45 32H150L170 53H380Q392 53 392 65V240Q392 250 380 250H45Q35 250 35 240Z" />
            <g className={styles.receipt}>
              <path className={styles.sheet} d="M89 67H334V239L321 231L308 239L295 231L282 239L269 231L256 239L243 231L230 239L217 231L204 239L191 231L178 239L165 231L152 239L139 231L126 239L113 231L100 239L89 231Z" />
              <text className={styles.svgLabel} x="110" y="94">REPOSITORY / EVIDENCE</text>
              <path className={styles.rule} d="M110 107H313" />
              <path className={styles.check} d="M110 128l5 5 9-11 M110 159l5 5 9-11 M110 190l5 5 9-11" />
              <text className={styles.svgText} x="139" y="132">Float-free kernels</text>
              <text className={styles.svgText} x="139" y="163">Differential harness</text>
              <text className={styles.svgText} x="139" y="194">2 model families</text>
              <text className={styles.svgSmall} x="110" y="217">BNN + INT8 TRANSFORMER</text>
            </g>
            <rect className={styles.tag} x="277" y="22" width="129" height="48" rx="6" />
            <text className={styles.svgSmall} x="290" y="42">WEIGHT STORAGE</text>
            <text className={styles.svgText} x="290" y="59">3 chunks / V20</text>
          </svg>
          <figcaption>From model math to deployed contracts.<br /><strong>A working foundation for permanent AI.</strong></figcaption>
        </figure>

        <div className={styles.review}>
          <div className={styles.switcher} aria-label="Investor overview">
            <button type="button" aria-pressed={view === 'proof'} aria-controls={`${id}-panel`} onClick={() => setView('proof')}>Technical proof</button>
            <button type="button" aria-pressed={view === 'next'} aria-controls={`${id}-panel`} onClick={() => setView('next')}>What comes next</button>
          </div>
          <div id={`${id}-panel`} className={styles.panel}>
            {view === 'proof' ? <>
              <h3>The hard parts are built.</h3>
              <ul className={styles.proofList}>
                <li><span aria-hidden="true">↗</span><div><a href={`${repo}/blob/main/models/risk-guard-bnn/contracts/src/SentinelBNN.sol`}>Float-free inference kernels</a><p>BNN XNOR + popcount; transformer INT8 arithmetic.</p></div></li>
                <li><span aria-hidden="true">↗</span><div><a href={`${repo}/blob/main/models/risk-guard-bnn/contracts/test/sentinel-differential.test.mjs`}>Differential test harness</a><p>1,542 BNN test vectors. Zero recorded mismatches.</p></div></li>
                <li><span aria-hidden="true">↗</span><div><a href={`${repo}/blob/main/models/bytechat-transformer/src/ByteChatV20.sol`}>Weight sharding in V20</a><p>Three STOP-prefixed data-contract chunks, with hash checks.</p></div></li>
              </ul>
            </> : <>
              <h3>Turn the primitive into a platform.</h3>
              <ul className={styles.proofList}>
                <li><span aria-hidden="true">→</span><div><strong>Make deployment self-serve</strong><p>A unified CLI, model uploads and a public registry.</p></div></li>
                <li><span aria-hidden="true">→</span><div><strong>Expand supported architectures</strong><p>Standard model families with reproducible parity reports.</p></div></li>
                <li><span aria-hidden="true">→</span><div><strong>Win production teams</strong><p>Multichain deployment, audit receipts and enterprise support.</p></div></li>
              </ul>
            </>}
          </div>
          <div className={styles.actions}>
            <a className={`${shared.button} ${styles.primary}`} href="https://getonchain.tech">Open live demo <span aria-hidden="true">↗</span></a>
            <a className={shared.button} href={repo}>GitHub repository <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}
