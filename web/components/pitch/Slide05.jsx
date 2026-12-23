'use client';

import { useState } from 'react';
import SlideFrame from './SlideFrame';
import styles from './Slide05.module.css';

const repo = 'https://github.com/Philotheephilix/onchAIn/blob/main/';
const families = {
  bnn: {
    name: '1-bit BNN', task: 'Tabular / transaction risk', status: 'Implemented · dual-chain testnet',
    metric: '192 → 256 → 96 → 1', detail: 'Binary weights · XNOR + popcount',
    output: 'Packed features → margin + risk score',
    note: 'Identical evaluator bytecode on Hedera and Ethereum Sepolia. Demonstrated with synthetic risk fixtures.',
    source: 'models/risk-guard-bnn/README.md', sourceLabel: 'BNN architecture & deployments',
    topology: 'Binary classifier with densely connected input, two hidden layers and one score output.',
  },
  bert: {
    name: 'BERT-tiny', task: 'NLP / spam classification', status: 'Architecture roadmap',
    metric: '4.39M parameters', detail: 'Hugging Face SMS spam classifier',
    output: 'Text → encoder → spam class (proposed)',
    note: 'Extend the same bytecode-storage approach to compact text encoders.',
    source: 'https://huggingface.co/mrm8488/bert-tiny-finetuned-sms-spam-detection', sourceLabel: 'BERT-tiny on Hugging Face',
    topology: 'Conceptual encoder blocks over sharded weights, ending in a proposed spam classifier. Not a deployed architecture.',
  },
  bytechat: {
    name: 'INT8 ByteChat V20', task: 'Solidity / token generation', status: 'Deployed · frontend upgrade pending',
    metric: 'D40 / 2 layers / 384 tokens', detail: 'INT8 weights · integer attention',
    output: 'Token history → nextToken → append',
    note: 'V20 is deployed and ENS-registered. V15 powers the live demo; V20 frontend integration is next.',
    source: 'models/bytechat-transformer/README.md', sourceLabel: 'ByteChat V20 architecture & scope',
    topology: 'Token history feeds embeddings, integer attention and a token head; generated tokens loop back into history.',
  },
};

function Topology({ family }) {
  return <svg viewBox="0 0 540 240" className={styles.topology} role="img" aria-label={families[family].topology}>
    <defs><marker id="slide05-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" /></marker></defs>
    {family === 'bnn' && <>
      {[70, 200, 330, 470].map((x, layer) => {
        const count = [4, 6, 4, 1][layer];
        return <g key={x}>
          {layer < 3 && Array.from({ length: count }, (_, i) => Array.from({ length: [6, 4, 1][layer] }, (_, j) => {
            const nextCount = [6, 4, 1][layer];
            return <line key={`${i}-${j}`} x1={x} y1={120 + (i - (count - 1) / 2) * 28} x2={[200, 330, 470][layer]} y2={120 + (j - (nextCount - 1) / 2) * 28} className={styles.synapse} />;
          }))}
          {Array.from({ length: count }, (_, i) => <circle key={i} cx={x} cy={120 + (i - (count - 1) / 2) * 28} r={layer === 3 ? 17 : 8} className={layer === 3 ? styles.hotNode : styles.node} />)}
          <text x={x} y="221" textAnchor="middle">{['192 bits', '256', '96', 'score'][layer]}</text>
        </g>;
      })}
      <text x="270" y="21" textAnchor="middle" className={styles.diagramLabel}>EXACT BINARY MATH</text>
    </>}
    {family === 'bert' && <>
      <text x="270" y="21" textAnchor="middle" className={styles.diagramLabel}>PROPOSED TOPOLOGY / NOT DEPLOYED</text>
      <path d="M 95 101 H 168 M 282 101 H 363 M 449 101 H 498" className={styles.proposedFlow} markerEnd="url(#slide05-arrow)" />
      <rect x="22" y="77" width="73" height="48" rx="9" className={styles.nodeBox} /><text x="58" y="106" textAnchor="middle">text</text>
      {[0, 1].map(i => <g key={i}><rect x={171 + i * 8} y={67 - i * 8} width="104" height="74" rx="9" className={styles.proposedBox} /></g>)}
      <text x="231" y="96" textAnchor="middle">encoder</text><text x="231" y="115" textAnchor="middle">blocks</text>
      <rect x="365" y="77" width="84" height="48" rx="9" className={styles.proposedBox} /><text x="407" y="106" textAnchor="middle">spam?</text>
      {Array.from({ length: 18 }, (_, i) => <rect key={i} x={175 + (i % 9) * 20} y={166 + Math.floor(i / 9) * 16} width="14" height="10" rx="2" className={styles.shard} />)}
      <path d="M 231 141 V 159" className={styles.proposedFlow} /><text x="270" y="221" textAnchor="middle">sharded weights · conceptual, not to scale</text>
    </>}
    {family === 'bytechat' && <>
      <text x="270" y="21" textAnchor="middle" className={styles.diagramLabel}>ONE SOLIDITY FORWARD PASS / TOKEN</text>
      <path d="M 114 110 H 142 M 250 110 H 283 M 402 110 H 434" className={styles.signal} markerEnd="url(#slide05-arrow)" />
      {[[22, 92, 'history'], [144, 106, 'embedding'], [285, 116, 'attention ×2'], [436, 82, 'token']].map(([x, width, label]) => <g key={label}><rect x={x} y="80" width={width} height="60" rx="10" className={label === 'token' ? styles.hotBox : styles.nodeBox} /><text x={x + width / 2} y="115" textAnchor="middle">{label}</text></g>)}
      <path d="M 477 143 V 185 Q 477 197 465 197 H 80 Q 68 197 68 185 V 145" className={styles.signal} markerEnd="url(#slide05-arrow)" />
      <text x="270" y="181" textAnchor="middle">append token → repeat</text>
      <text x="270" y="230" textAnchor="middle">INT8 weights / integer arithmetic</text>
    </>}
  </svg>;
}

export default function Slide05() {
  const [family, setFamily] = useState('bert');
  const current = families[family];
  return <SlideFrame number={5} eyebrow="03 / Proof of generality" title="Not one model. A growing architecture frontier." evidence={<>
    Sources: <a href={`${repo}models/risk-guard-bnn/contracts/src/SentinelBNN.sol`} target="_blank" rel="noreferrer">BNN evaluator</a> · <a href={`${repo}models/bytechat-transformer/src/ByteChatV20.sol`} target="_blank" rel="noreferrer">ByteChatV20.sol</a> · <a href={`${repo}README.md`} target="_blank" rel="noreferrer">deployment & frontend scope</a>. BERT remains proposed.
  </>}>
    <div className={styles.explorer}>
      <div className={styles.toolbar}>
        <div><label htmlFor="slide05-family" className={styles.label}>Explore a model family</label><select id="slide05-family" value={family} onChange={event => setFamily(event.target.value)} className={styles.select}>
          <option value="bnn">1-bit BNN / risk</option><option value="bert">BERT-tiny / proposed spam</option><option value="bytechat">INT8 ByteChat V20 / tokens</option>
        </select></div>
        <p className={styles.thesis}>One compiler philosophy. <span>Multiple model families.</span></p>
      </div>
      <div className={styles.stage}>
        <div className={styles.canvas}><span className={styles.label}>Model architecture</span><Topology family={family} /><p className={styles.caption}>Architecture schematic</p></div>
        <div className={styles.readout} aria-live="polite" aria-atomic="true">
          <span className={`${styles.status} ${family === 'bert' ? styles.pending : ''}`}>{current.status}</span>
          <h3>{current.name}</h3><p className={styles.task}>{current.task}</p>
          <div className={styles.measure}><strong>{current.metric}</strong><span>{current.detail}</span></div>
          <p className={styles.output}>{current.output}</p><p className={styles.note}>{current.note}</p>
          <a className={styles.source} href={current.source.startsWith('https://') ? current.source : `${repo}${current.source}`} target="_blank" rel="noreferrer">{current.sourceLabel} ↗</a>
        </div>
      </div>
    </div>
  </SlideFrame>;
}
