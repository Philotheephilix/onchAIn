'use client';

import { useId, useState } from 'react';
import SlideFrame from './SlideFrame';
import shared from './slides.module.css';
import styles from './Slide03.module.css';

const modes = {
  '1-bit': {
    title: 'Pack weights. Count bits.',
    detail: 'Binary classifiers and scorers use packed weights with XNOR + popcount for compact integer execution.',
    primitive: 'Repo primitive: SentinelBNN',
  },
  INT8: {
    title: 'Small integers. Wider model palette.',
    detail: '8-bit weights bring integer multiply-accumulate to scorers and micro-transformers. Validate task quality, bytecode size and execution budget per model.',
    primitive: 'Repo primitive: ByteChatV20',
  },
};

export default function Slide03() {
  const [quantization, setQuantization] = useState('1-bit');
  const id = useId();
  const mode = modes[quantization];

  return (
    <SlideFrame
      number={3}
      eyebrow="02 / Why now"
      title="Two curves just crossed for small models."
      evidence={<><a href="https://github.com/Philotheephilix/onchAIn/blob/main/models/risk-guard-bnn/contracts/src/SentinelBNN.sol">SentinelBNN</a> + <a href="https://github.com/Philotheephilix/onchAIn/blob/main/models/bytechat-transformer/src/ByteChatV20.sol">ByteChatV20</a> · Integer execution today; lower deployment costs expand the opportunity.</>}
    >
      <div className={styles.layout}>
        <figure className={styles.schematic}>
          <div className={styles.figureHeading}><span>MODEL × EXECUTION</span><span>Conceptual crossover</span></div>
          <svg className={styles.chart} viewBox="0 0 580 290" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
            <title id={`${id}-title`}>A conceptual crossover of smaller models and affordable EVM execution</title>
            <desc id={`${id}-desc`}>A descending model footprint curve crosses a rising affordable execution envelope. This diagram has no measured scale or date and does not establish economic feasibility.</desc>
            <path className={styles.grid} d="M30 65H550 M30 130H550 M30 195H550" />
            <path className={styles.axis} d="M30 35V245H550" />
            <path className={styles.modelCurve} d="M45 60C145 60 205 95 290 145S420 211 535 216" />
            <path className={styles.chainCurve} d="M45 219C140 215 218 193 290 145S430 80 535 63" />
            <circle className={styles.crossHalo} cx="290" cy="145" r="28" />
            <circle className={styles.crossDot} cx="290" cy="145" r="6" />
            <circle className={`${styles.packet} ${styles.modelPacket}`} r="4" />
            <circle className={`${styles.packet} ${styles.chainPacket}`} r="4" />
            <text className={styles.modelLabel} x="48" y="39">Smaller model footprint</text>
            <text className={styles.chainLabel} x="315" y="44">Affordable execution envelope</text>
            <text className={styles.annotation} x="308" y="158">THE OPPORTUNITY</text>
            <text className={styles.axisLabel} x="30" y="273">Earlier</text>
            <text className={styles.axisLabel} x="550" y="273" textAnchor="end">Now →</text>
          </svg>
          <figcaption>Quantization meets low-cost EVM chains.<br /><strong>Small, bounded tasks—not frontier models.</strong></figcaption>
        </figure>

        <div className={styles.explanation}>
          <div className={styles.selectorRow}>
            <label htmlFor={`${id}-mode`}>Quantization</label>
            <select id={`${id}-mode`} value={quantization} onChange={(event) => setQuantization(event.target.value)}>
              <option value="1-bit">1-bit</option>
              <option value="INT8">INT8</option>
            </select>
          </div>
          <div className={styles.readout} aria-live="polite" aria-atomic="true">
            <span className={styles.kicker}>{mode.primitive}</span>
            <h3>{mode.title}</h3>
            <p>{mode.detail}</p>
          </div>
          <div className={styles.execution}>
            <span className={styles.kicker}>The other curve</span>
            <h3>Weights in immutable bytecode.</h3>
            <p>Low-cost EVM chains make deployment worth testing. Read-only <code>eth_call</code> runs inference with no transaction gas fee; RPC provider caps and execution gas budgets still apply.</p>
          </div>
        </div>
      </div>
      <p className={`${shared.muted} ${styles.bottomLine}`}>Benchmark the intersection: task quality · deployment cost · call latency · gas / RPC budget.</p>
    </SlideFrame>
  );
}
