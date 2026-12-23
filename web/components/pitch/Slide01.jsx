'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import shared from './slides.module.css';
import styles from './Slide01.module.css';

const bytes = [
  '60 80 60 40 52 34 80 15',
  '60 00 35 60 E0 1C 80 63',
  '5B 60 20 81 01 90 50 56',
  '01 02 16 17 18 19 1B 1C',
  '60 01 60 00 52 60 20 56',
  '5B 80 82 10 15 60 00 F3',
];

export default function Slide01() {
  const [etched, setEtched] = useState(false);
  const id = useId().replace(/:/g, '');
  return (
    <SlideFrame number={1} eyebrow="The permanent AI primitive" titleInContent
      evidence={<><span>Live now · </span><a className={styles.demoLink} href="https://getonchain.tech" target="_blank" rel="noopener noreferrer">getonchain.tech ↗<span className={styles.srOnly}> (opens in a new tab)</span></a><span className={styles.evidenceNote}>Explore the live demo.</span></>}>
      <div className={`${shared.split} ${styles.layout}`}>
        <div className={styles.copy}>
          <h1 id="pitch-slide-1" className={styles.wordmark}>onch<em>AI</em>n</h1>
          <p className={styles.statement}>Etch AI models permanently onto the blockchain.</p>
        </div>
        <div className={styles.hero} data-etched={etched}>
          <div className={styles.heroTop}><span>MODEL → BYTECODE</span><span className={styles.tag}>Ethereum / EVM</span></div>
          <svg className={styles.art} viewBox="0 0 600 330" role="img" aria-label={etched ? 'Illustration of a model etched into immutable blockchain bytecode. The displayed bytes are illustrative.' : 'Illustration of a neural network ready to be etched permanently onto the blockchain.'}>
            <defs>
              <pattern id={`${id}-grid`} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M 22 0 L 0 0 0 22" fill="none" stroke="var(--ink)" strokeOpacity=".07" /></pattern>
              <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--card)" /><stop offset="1" stopColor="var(--il-kraft)" /></linearGradient>
            </defs>
            <ellipse cx="314" cy="297" rx="204" ry="15" fill="var(--ink)" opacity=".07" />
            <g className={styles.slab}>
              <path d="M93 65 476 43 513 264 130 286Z" fill="var(--il-kraft)" stroke="var(--ink)" strokeWidth="1.5" />
              <path d="M82 49 465 27 502 248 119 270Z" fill={`url(#${id}-paper)`} stroke="var(--ink)" strokeWidth="1.5" />
              <path d="M82 49 465 27 502 248 119 270Z" fill={`url(#${id}-grid)`} />
              <path d="m119 270 11 16m372-38 11 16" stroke="var(--ink)" strokeWidth="1.5" />
              <g className={styles.modelLayer}>
                {[0, 1, 2].flatMap((column) => [0, 1, 2].flatMap((row) => [0, 1, 2].map((target) => (
                  <line key={`${column}-${row}-${target}`} x1={154 + column * 88} y1={104 + row * 51 - column * 5} x2={242 + column * 88} y2={99 + target * 51 - column * 5} stroke="var(--accent)" strokeOpacity=".38" strokeWidth="1.5" />
                ))))}
                {[0, 1, 2, 3].flatMap((column) => [0, 1, 2].map((row) => (
                  <circle key={`${column}-${row}`} className={styles.node} cx={154 + column * 88} cy={104 + row * 51 - column * 5} r={10} fill={column === 3 ? 'var(--accent)' : 'var(--card)'} stroke="var(--ink)" strokeWidth="1.5" style={{ animationDelay: `${column * 180 + row * 90}ms` }} />
                )))}
                <text x="142" y="244" className={styles.svgSmall}>WEIGHTS + INFERENCE</text>
              </g>
              <g className={styles.byteLayer}>
                {bytes.map((line, index) => <text key={line} x={136 + index * 4} y={95 + index * 24} className={styles.byteRow}>{line}</text>)}
                <path d="m410 211 8 8 17-21" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <text x="158" y="252" className={styles.svgSmall}>ILLUSTRATIVE EVM BYTECODE</text>
              </g>
              <path className={styles.scan} d="M119 81 466 61" stroke="var(--accent)" strokeWidth="3" />
            </g>
            <g transform="translate(439 16) rotate(7)"><rect width="115" height="44" rx="4" fill="var(--accent)" /><text x="57.5" y="27" textAnchor="middle" className={styles.stamp}>{etched ? 'ETCHED' : 'AI MODEL'}</text></g>
            <path d="m40 171 17 0m-8-8 0 16m497 41 17 0m-8-8 0 16" stroke="var(--ink)" strokeWidth="1.5" opacity=".5" />
          </svg>
          <div className={styles.heroBottom}>
            <span className={styles.status} aria-live="polite"><span className={styles.statusDot} aria-hidden="true" />{etched ? 'Same weights. Every call.' : 'Model ready to etch.'}</span>
            <button type="button" className={`${shared.button} ${styles.toggle}`} aria-pressed={etched} onClick={() => setEtched((value) => !value)}>{etched ? 'View model' : 'Etch model'}<span aria-hidden="true">{etched ? '↶' : '→'}</span></button>
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}
