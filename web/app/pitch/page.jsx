"use client";

import { useState, useEffect, useCallback } from "react";
import Pinwheel from "@/components/Pinwheel";
import styles from "./page.module.css";

const TOTAL_SLIDES = 5;
const SLIDE_TITLES = ["onchAIn", "Why on-chain ML?", "How the BNN works", "Use cases", "Message flow"];

/* ------------------------------------------------------------------ */
/*  Slide 1 — Intro                                                    */
/* ------------------------------------------------------------------ */
function SlideIntro() {
  return (
    <section className={`${styles.slide} ${styles.slide1}`}>
      <Pinwheel size={80} className={styles.heroPinwheel} />
      <h1 className={styles.heroTitle}>
        onch<em>AI</em>n
      </h1>
      <p className={styles.heroTagline}>Run ML models on-chain</p>
      <span className={styles.heroUrl}>getonchain.tech</span>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Slide 2 — Why On-Chain ML                                         */
/* ------------------------------------------------------------------ */

function TimingGapSVG() {
  return (
    <svg
      className={styles.whyIcon}
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Blockchain block on the left */}
      <rect x="10" y="55" width="58" height="58" rx="10" fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Chain links on the block */}
      <ellipse cx="25" cy="84" rx="6" ry="9" fill="none" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="39" cy="84" rx="6" ry="9" fill="none" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="31" y1="84" x2="33" y2="84" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" />
      {/* Small block hash lines */}
      <line x1="49" y1="68" x2="60" y2="68" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
      <line x1="49" y1="74" x2="57" y2="74" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
      <line x1="49" y1="96" x2="60" y2="96" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.5" />

      {/* Arrow from block to server */}
      <line x1="74" y1="84" x2="102" y2="84" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="97,79 102,84 97,89" fill="none" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Server box */}
      <rect x="108" y="45" width="68" height="78" rx="10" fill="var(--il-kraft)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Server rack lines */}
      <line x1="118" y1="62" x2="166" y2="62" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      <line x1="118" y1="78" x2="166" y2="78" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      <line x1="118" y1="94" x2="166" y2="94" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      {/* Blinking lights */}
      <circle cx="162" cy="70" r="3" fill="var(--il-salmon)" opacity="0.8" />
      <circle cx="162" cy="86" r="3" fill="var(--il-mint)" opacity="0.8" />

      {/* Clock face overlaid on server */}
      <circle cx="142" cy="38" r="18" fill="var(--il-paper)" stroke="var(--il-salmon)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Clock ticks */}
      <line x1="142" y1="23" x2="142" y2="26" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="157" y1="38" x2="154" y2="38" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="142" y1="53" x2="142" y2="50" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="127" y1="38" x2="130" y2="38" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" />
      {/* Clock hands — minute */}
      <line x1="142" y1="38" x2="142" y2="27" stroke="var(--il-salmon)" strokeWidth="2" strokeLinecap="round" />
      {/* Clock hands — hour */}
      <line x1="142" y1="38" x2="151" y2="44" stroke="var(--il-salmon)" strokeWidth="2.5" strokeLinecap="round" />
      {/* Clock center dot */}
      <circle cx="142" cy="38" r="2" fill="var(--il-salmon)" />

      {/* Dashed arrow from server to response — with visible GAP */}
      <line x1="182" y1="84" x2="208" y2="84" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 3" />
      {/* Broken continuation after the gap, in --bad color */}
      <line x1="226" y1="84" x2="248" y2="84" stroke="var(--bad)" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 3" opacity="0.7" />
      <polyline points="243,79 248,84 243,89" fill="none" stroke="var(--bad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />

      {/* Gap indicator */}
      <text x="217" y="78" fontSize="16" textAnchor="middle" fill="var(--bad)" fontFamily="sans-serif">&#x26A1;</text>

      {/* Response box — faded to show it arrives late */}
      <rect x="252" y="62" width="20" height="44" rx="5" fill="none" stroke="var(--bad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 3" opacity="0.5" />
      <text x="262" y="88" fontSize="8" textAnchor="middle" fill="var(--bad)" opacity="0.6" fontFamily="sans-serif">?</text>

      {/* Bottom label: latency window bracket */}
      <line x1="182" y1="140" x2="182" y2="150" stroke="var(--bad)" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="182" y1="150" x2="248" y2="150" stroke="var(--bad)" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="3 2" />
      <line x1="248" y1="140" x2="248" y2="150" stroke="var(--bad)" strokeWidth="1.2" strokeLinecap="round" />
      <text x="215" y="166" fontSize="10" textAnchor="middle" fill="var(--bad)" fontFamily="var(--mono), monospace" fontWeight="500">latency window</text>
    </svg>
  );
}

function TrustFailSVG() {
  return (
    <svg
      className={styles.whyIcon}
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Server box — center top */}
      <rect x="100" y="16" width="80" height="68" rx="10" fill="var(--il-kraft)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Server rack lines */}
      <line x1="112" y1="34" x2="168" y2="34" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      <line x1="112" y1="50" x2="168" y2="50" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      <line x1="112" y1="66" x2="168" y2="66" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      {/* Server status lights — both red (offline) */}
      <circle cx="163" cy="42" r="3" fill="var(--bad)" opacity="0.7" />
      <circle cx="163" cy="58" r="3" fill="var(--bad)" opacity="0.7" />

      {/* Large X overlay on server */}
      <line x1="112" y1="26" x2="168" y2="74" stroke="var(--bad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="168" y1="26" x2="112" y2="74" stroke="var(--bad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* Connection lines from server to clients — disconnected/fading */}
      {/* Left client line */}
      <line x1="130" y1="84" x2="80" y2="110" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="5 4" opacity="0.5" />
      <line x1="80" y1="110" x2="60" y2="125" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="3 6" opacity="0.2" />

      {/* Center client line */}
      <line x1="140" y1="84" x2="140" y2="108" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="5 4" opacity="0.5" />
      <line x1="140" y1="108" x2="140" y2="125" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="3 6" opacity="0.2" />

      {/* Right client line */}
      <line x1="150" y1="84" x2="200" y2="110" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="5 4" opacity="0.5" />
      <line x1="200" y1="110" x2="220" y2="125" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="3 6" opacity="0.2" />

      {/* Client 1 — wallet/user node */}
      <rect x="38" y="130" width="44" height="34" rx="8" fill="var(--il-mint)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="60" cy="143" r="6" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />
      <line x1="57" y1="145" x2="63" y2="145" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />
      <line x1="60" y1="148" x2="60" y2="156" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />

      {/* Client 2 — DeFi protocol (chain link icon) */}
      <rect x="118" y="130" width="44" height="34" rx="8" fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Chain link inside */}
      <ellipse cx="133" cy="147" rx="6" ry="8" fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="147" cy="147" rx="6" ry="8" fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="139" y1="147" x2="141" y2="147" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" />

      {/* Client 3 — another protocol node */}
      <rect x="198" y="130" width="44" height="34" rx="8" fill="var(--il-salmon)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Grid icon inside */}
      <rect x="211" y="139" width="8" height="8" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />
      <rect x="222" y="139" width="8" height="8" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />
      <rect x="211" y="150" width="8" height="8" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />
      <rect x="222" y="150" width="8" height="8" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeLinecap="round" />

      {/* OFFLINE indicator bar */}
      <rect x="98" y="2" width="84" height="14" rx="4" fill="var(--bad)" opacity="0.12" />
      <text x="140" y="12" fontSize="8" textAnchor="middle" fill="var(--bad)" fontFamily="var(--mono), monospace" fontWeight="700" letterSpacing="0.1em">OFFLINE</text>
    </svg>
  );
}

function SlideWhy() {
  return (
    <section className={`${styles.slide} ${styles.slide2}`}>
      <h2 className={styles.slide2heading}>Why <em>on-chain</em> ML?</h2>
      <div className={styles.whyGrid}>
        {/* Card 1: Timing Gap */}
        <div className={styles.whyCard}>
          <TimingGapSVG />
          <span className={styles.whyLabel}>The timing gap</span>
          <h3 className={styles.whyTitle}>Off-chain servers can&apos;t keep up</h3>
          <p className={styles.whyBody}>
            Risk assessment that lives on a server introduces latency between block state
            and evaluation. <span className={styles.whyHighlight}>Mango Markets (Oct 2022): oracle price manipulation
            enabled off-chain/on-chain coordination gap to be exploited — $114M drained.</span>
          </p>
        </div>
        {/* Card 2: Trust/Availability */}
        <div className={styles.whyCard}>
          <TrustFailSVG />
          <span className={styles.whyLabel}>The trust assumption</span>
          <h3 className={styles.whyTitle}>When you need it most, it&apos;s offline</h3>
          <p className={styles.whyBody}>
            Off-chain ML is an invisible trusted intermediary. <span className={styles.whyHighlight}>LUNA collapse (May 2022):
            extreme gas spikes degraded off-chain bot execution. Risk scoring was least reliable
            when it mattered most.</span>
          </p>
        </div>
      </div>
      <div className={styles.whyBottom}>
        <p className={styles.whyPunch}>
          On-chain inference executes in the <strong>same transaction</strong> — no stale data, no extra latency, no off-chain trust assumption.
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Slide 3 — How the BNN Works                                       */
/* ------------------------------------------------------------------ */

function BNNDiagramSVG() {
  /* Layer node positions */
  const inputNodes = [
    { x: 100, y: 120 },
    { x: 100, y: 200 },
    { x: 100, y: 280 },
  ];
  const hidden1Nodes = [
    { x: 300, y: 80 },
    { x: 300, y: 120 },
    { x: 300, y: 160 },
    { x: 300, y: 200 },
    { x: 300, y: 240 },
    { x: 300, y: 280 },
    { x: 300, y: 320 },
  ];
  const hidden2Nodes = [
    { x: 530, y: 100 },
    { x: 530, y: 150 },
    { x: 530, y: 200 },
    { x: 530, y: 250 },
    { x: 530, y: 300 },
  ];
  const outputNode = { x: 720, y: 200 };

  /* Active path: input[1] -> hidden1[3] -> hidden2[2] -> output */
  const activePath = [
    { from: inputNodes[1], to: hidden1Nodes[3] },
    { from: hidden1Nodes[3], to: hidden2Nodes[2] },
    { from: hidden2Nodes[2], to: outputNode },
  ];
  const activeNodeSet = new Set([
    `${inputNodes[1].x},${inputNodes[1].y}`,
    `${hidden1Nodes[3].x},${hidden1Nodes[3].y}`,
    `${hidden2Nodes[2].x},${hidden2Nodes[2].y}`,
    `${outputNode.x},${outputNode.y}`,
  ]);

  /* Connection subsets (not all-to-all, visually clean) */
  const input2hidden1 = [
    { from: 0, to: 0 }, { from: 0, to: 1 }, { from: 0, to: 2 },
    { from: 1, to: 2 }, { from: 1, to: 3 }, { from: 1, to: 4 },
    { from: 2, to: 4 }, { from: 2, to: 5 }, { from: 2, to: 6 },
    { from: 0, to: 4 }, { from: 1, to: 1 }, { from: 2, to: 3 },
  ];
  const hidden1to2 = [
    { from: 0, to: 0 }, { from: 1, to: 0 }, { from: 1, to: 1 },
    { from: 2, to: 1 }, { from: 3, to: 2 }, { from: 4, to: 2 },
    { from: 4, to: 3 }, { from: 5, to: 3 }, { from: 5, to: 4 },
    { from: 6, to: 4 }, { from: 3, to: 1 }, { from: 2, to: 3 },
  ];

  function isActive(from, to) {
    return activePath.some(
      (seg) =>
        seg.from.x === from.x &&
        seg.from.y === from.y &&
        seg.to.x === to.x &&
        seg.to.y === to.y
    );
  }

  function isActiveNode(x, y) {
    return activeNodeSet.has(`${x},${y}`);
  }

  return (
    <svg
      className={styles.nnSvg}
      viewBox="0 0 800 400"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Binary Neural Network architecture: 192-bit input through 256 and 96 binary neuron hidden layers producing a single risk score"
    >
      <defs>
        <filter id="nodeShadow">
          <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="rgba(60,48,30,0.15)" />
        </filter>
      </defs>

      {/* ---- Background connections: Input -> Hidden 1 ---- */}
      {input2hidden1.map(({ from, to }, i) => {
        const src = inputNodes[from];
        const dst = hidden1Nodes[to];
        if (isActive(src, dst)) return null;
        return (
          <line
            key={`ih1-${i}`}
            x1={src.x} y1={src.y} x2={dst.x} y2={dst.y}
            stroke="var(--il-lav)" strokeWidth="0.8"
            opacity={0.15 + (i % 3) * 0.05}
            strokeLinecap="round" strokeLinejoin="round"
          />
        );
      })}

      {/* ---- Background connections: Hidden 1 -> Hidden 2 ---- */}
      {hidden1to2.map(({ from, to }, i) => {
        const src = hidden1Nodes[from];
        const dst = hidden2Nodes[to];
        if (isActive(src, dst)) return null;
        return (
          <line
            key={`h12-${i}`}
            x1={src.x} y1={src.y} x2={dst.x} y2={dst.y}
            stroke="var(--il-mint)" strokeWidth="0.8"
            opacity={0.15 + (i % 3) * 0.05}
            strokeLinecap="round" strokeLinejoin="round"
          />
        );
      })}

      {/* ---- Background connections: Hidden 2 -> Output ---- */}
      {hidden2Nodes.map((node, i) => {
        if (isActive(node, outputNode)) return null;
        return (
          <line
            key={`h2o-${i}`}
            x1={node.x} y1={node.y} x2={outputNode.x} y2={outputNode.y}
            stroke="var(--il-salmon)" strokeWidth="1.2"
            opacity={0.3 + i * 0.04}
            strokeLinecap="round" strokeLinejoin="round"
          />
        );
      })}

      {/* ---- Active signal path (animated) ---- */}
      {activePath.map((seg, i) => (
        <line
          key={`active-${i}`}
          x1={seg.from.x} y1={seg.from.y} x2={seg.to.x} y2={seg.to.y}
          stroke="var(--accent)" strokeWidth="2.5"
          strokeDasharray="10 10"
          strokeLinecap="round" strokeLinejoin="round"
          className={styles.activeFlow}
        />
      ))}

      {/* ---- Layer labels ---- */}
      <text x="100" y="58" fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif">Input</text>
      <text x="300" y="50" fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif">Hidden</text>
      <text x="530" y="68" fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif">Hidden</text>
      <text x="720" y="140" fontSize="13" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif">Output</text>

      {/* ---- Input layer nodes ---- */}
      {inputNodes.map((node, i) => {
        const active = isActiveNode(node.x, node.y);
        return (
          <g key={`in-${i}`} filter="url(#nodeShadow)">
            <circle
              cx={node.x} cy={node.y} r={18}
              fill="var(--il-kraft)"
              stroke="var(--il-stroke)" strokeWidth="1.3"
              opacity={active ? 1 : 0.85}
              className={active ? styles.activeNode : undefined}
            />
            <text
              x={node.x} y={node.y + 4} fontSize="9" textAnchor="middle"
              fill="var(--il-stroke)" fontFamily="var(--mono), monospace"
            >uint64</text>
          </g>
        );
      })}

      {/* ---- Hidden layer 1 nodes ---- */}
      {hidden1Nodes.map((node, i) => {
        const active = isActiveNode(node.x, node.y);
        /* Place ellipsis in the middle gap */
        if (i === 3) {
          return (
            <g key={`h1-${i}`} filter="url(#nodeShadow)">
              <circle
                cx={node.x} cy={node.y} r={10}
                fill="var(--il-lav)"
                opacity={active ? 1 : 0.6}
                className={active ? styles.activeNodeDelay1 : undefined}
              />
            </g>
          );
        }
        return (
          <g key={`h1-${i}`} filter="url(#nodeShadow)">
            <circle
              cx={node.x} cy={node.y} r={10}
              fill="var(--il-lav)"
              opacity={0.6}
            />
          </g>
        );
      })}
      {/* Ellipsis to indicate 256 total */}
      <text x="324" y="204" fontSize="16" textAnchor="start" fill="var(--ink-3)" fontFamily="var(--sans), sans-serif">&#x22EF;</text>

      {/* Hidden 1 labels below */}
      <text x="300" y="352" fontSize="10" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--sans), sans-serif">256 neurons</text>
      <text x="300" y="368" fontSize="10" textAnchor="middle" fill="var(--accent)" fontFamily="var(--mono), monospace">XNOR + popcount</text>

      {/* ---- Hidden layer 2 nodes ---- */}
      {hidden2Nodes.map((node, i) => {
        const active = isActiveNode(node.x, node.y);
        return (
          <g key={`h2-${i}`} filter="url(#nodeShadow)">
            <circle
              cx={node.x} cy={node.y} r={10}
              fill="var(--il-mint)"
              opacity={active ? 1 : 0.6}
              className={active ? styles.activeNodeDelay2 : undefined}
            />
          </g>
        );
      })}
      {/* Hidden 2 labels below */}
      <text x="530" y="336" fontSize="10" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--sans), sans-serif">96 neurons</text>

      {/* ---- Output node ---- */}
      <g filter="url(#nodeShadow)">
        <circle
          cx={outputNode.x} cy={outputNode.y} r={24}
          fill="var(--accent)" fillOpacity="0.15"
          stroke="var(--accent)" strokeWidth="2"
          className={styles.activeNodeDelay3}
        />
        <text
          x={outputNode.x} y={outputNode.y + 4} fontSize="11" textAnchor="middle"
          fill="var(--ink)" fontFamily="var(--serif), serif"
        >Score</text>
      </g>
      <text x="720" y="236" fontSize="11" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--mono), monospace">0 – 1000</text>
    </svg>
  );
}

function SlideHow() {
  return (
    <section className={`${styles.slide} ${styles.slide3}`}>
      <h2 className={styles.nnLabel}>
        How the <em>BNN</em> Works
      </h2>
      <p className={styles.nnArch}>192 → 256 → 96 → 1</p>
      <div className={styles.nnContainer}>
        <BNNDiagramSVG />
      </div>
      <div className={styles.nnAnnotations}>
        <span className={styles.nnChip}>9.7 KB weights as EVM bytecode</span>
        <span className={styles.nnChip}>EXTCODECOPY loads payload</span>
        <span className={styles.nnChip}>~200 gas per neuron</span>
        <span className={styles.nnChip}>View via eth_call — zero caller gas</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Slide 4 — Use Cases                                               */
/* ------------------------------------------------------------------ */

function ShieldCheckMotif() {
  return (
    <svg
      className={styles.useCaseMotif}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Shield shape */}
      <path
        d="M24 4L6 12V24C6 34 14 42 24 44C34 42 42 34 42 24V12L24 4Z"
        fill="var(--il-mint)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
      {/* Checkmark */}
      <polyline
        points="16,24 22,30 32,18"
        fill="none"
        stroke="var(--il-stroke)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChainLinksMotif() {
  return (
    <svg
      className={styles.useCaseMotif}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Left chain link */}
      <rect
        x="4" y="14" width="20" height="20" rx="10"
        fill="var(--il-lav)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
      {/* Right chain link */}
      <rect
        x="24" y="14" width="20" height="20" rx="10"
        fill="var(--il-lav)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
      {/* Equals sign between links */}
      <line x1="21" y1="22" x2="27" y2="22" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="21" y1="26" x2="27" y2="26" stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ChatBubbleMotif() {
  return (
    <svg
      className={styles.useCaseMotif}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Chat bubble */}
      <path
        d="M6 10C6 7.8 7.8 6 10 6H38C40.2 6 42 7.8 42 10V30C42 32.2 40.2 34 38 34H16L8 42V34H10C7.8 34 6 32.2 6 30V10Z"
        fill="var(--il-salmon)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
      {/* Typing indicator dots */}
      <circle cx="17" cy="20" r="2.5" fill="var(--il-stroke)" opacity="0.7" />
      <circle cx="24" cy="20" r="2.5" fill="var(--il-stroke)" opacity="0.7" />
      <circle cx="31" cy="20" r="2.5" fill="var(--il-stroke)" opacity="0.7" />
    </svg>
  );
}

function FolderRegistryMotif() {
  return (
    <svg
      className={styles.useCaseMotif}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {/* Folder body */}
      <path
        d="M4 14H44V40C44 41.1 43.1 42 42 42H6C4.9 42 4 41.1 4 40V14Z"
        fill="var(--il-kraft)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.5"
      />
      {/* Folder tab */}
      <path
        d="M4 14V10C4 8.9 4.9 8 6 8H18L22 14H4Z"
        fill="var(--il-kraft)"
        stroke="var(--il-stroke)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      {/* Document 1 inside */}
      <rect x="12" y="22" width="10" height="13" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="14" y1="26" x2="20" y2="26" stroke="var(--il-stroke)" strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />
      <line x1="14" y1="29" x2="18" y2="29" stroke="var(--il-stroke)" strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />
      {/* Document 2 inside */}
      <rect x="26" y="22" width="10" height="13" rx="1.5" fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="28" y1="26" x2="34" y2="26" stroke="var(--il-stroke)" strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />
      <line x1="28" y1="29" x2="32" y2="29" stroke="var(--il-stroke)" strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

const USE_CASES = [
  {
    title: "Swap Gating",
    body: "Atomic risk check in the same tx as the swap. Contract reverts if score exceeds threshold — evaluated on-chain via eth_call.",
    Motif: ShieldCheckMotif,
  },
  {
    title: "Risk Scoring",
    body: "Deterministic inference — same calldata produces identical output on Hedera and Sepolia testnets.",
    Motif: ChainLinksMotif,
  },
  {
    title: "On-chain Chatbot",
    body: "INT8 transformer, 384 vocab, 2-layer attention. Full forward pass via eth_call.",
    Motif: ChatBubbleMotif,
  },
  {
    title: "ENS Model Registry",
    body: "Models discoverable via ENS subdomains. Weights, schemas, addresses — all on-chain.",
    Motif: FolderRegistryMotif,
  },
];

function SlideUseCases() {
  return (
    <section className={`${styles.slide} ${styles.slide4}`}>
      <h2 className={styles.slide4heading}>Use <em>cases</em></h2>
      <div className={styles.useCaseGrid}>
        {USE_CASES.map((uc) => (
          <div key={uc.title} className={styles.useCaseCard}>
            <uc.Motif />
            <h3 className={styles.useCaseTitle}>{uc.title}</h3>
            <p className={styles.useCaseBody}>{uc.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Slide 5 — Message Flow                                            */
/* ------------------------------------------------------------------ */

function MessageFlowSVG() {
  const nodeY = 150;
  const nodes = [
    { x: 80,  label: "Uniswap\nSwap",     color: "var(--il-lav)" },
    { x: 250, label: "beforeSwap\nHook",   color: "var(--il-salmon)" },
    { x: 420, label: "LayerZero",          color: "var(--il-kraft)" },
    { x: 590, label: "Hedera\nBNN",        color: "var(--il-mint)" },
    { x: 760, label: "Result",             color: "var(--accent)" },
  ];

  return (
    <svg
      className={styles.flowSvg}
      viewBox="0 0 840 300"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Message flow: Uniswap swap triggers beforeSwap hook, crosses LayerZero to Hedera BNN, result determines allow or revert"
    >
      <defs>
        <marker id="flowArrow" viewBox="0 0 10 8" refX="9" refY="4" markerWidth="8" markerHeight="6" orient="auto-start-auto">
          <path d="M0 0L10 4L0 8Z" fill="var(--ink-3)" />
        </marker>
        <marker id="flowArrowReturn" viewBox="0 0 10 8" refX="1" refY="4" markerWidth="8" markerHeight="6" orient="auto-start-auto">
          <path d="M10 0L0 4L10 8Z" fill="var(--accent)" />
        </marker>
      </defs>

      {/* ---- Forward arrows (top path) ---- */}
      <line x1="118" y1={nodeY - 8} x2="210" y2={nodeY - 8} stroke="var(--ink-3)" strokeWidth="1.5" markerEnd="url(#flowArrow)" strokeLinecap="round" />
      <line x1="288" y1={nodeY - 8} x2="380" y2={nodeY - 8} stroke="var(--ink-3)" strokeWidth="1.5" markerEnd="url(#flowArrow)" strokeLinecap="round" />
      <line x1="458" y1={nodeY - 8} x2="550" y2={nodeY - 8} stroke="var(--ink-3)" strokeWidth="1.5" markerEnd="url(#flowArrow)" strokeLinecap="round" />

      {/* ---- Return path (bottom, dashed) ---- */}
      <path
        d={`M${nodes[3].x} ${nodeY + 40} Q${nodes[3].x} ${nodeY + 70} ${(nodes[3].x + nodes[4].x) / 2} ${nodeY + 70} Q${nodes[4].x} ${nodeY + 70} ${nodes[4].x} ${nodeY + 40}`}
        stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="6 4" strokeLinecap="round" fill="none"
      />
      <text x={(nodes[3].x + nodes[4].x) / 2} y={nodeY + 86} fontSize="10" textAnchor="middle" fill="var(--accent)" fontFamily="var(--mono), monospace" fontWeight="500">score</text>

      {/* ---- Nodes ---- */}
      {nodes.map((node, i) => {
        const isLast = i === nodes.length - 1;
        const lines = node.label.split("\n");
        return (
          <g key={node.label}>
            <rect
              x={node.x - 38} y={nodeY - 32} width="76" height="64" rx="12"
              fill={node.color}
              stroke="var(--il-stroke)" strokeWidth="1.5"
              opacity={isLast ? 0.3 : 0.5}
              strokeLinecap="round" strokeLinejoin="round"
            />
            {lines.length === 1 ? (
              <text x={node.x} y={nodeY + 5} fontSize="12" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif" fontWeight="600">
                {lines[0]}
              </text>
            ) : (
              <>
                <text x={node.x} y={nodeY - 2} fontSize="12" textAnchor="middle" fill="var(--ink)" fontFamily="var(--sans), sans-serif" fontWeight="600">
                  {lines[0]}
                </text>
                <text x={node.x} y={nodeY + 14} fontSize="11" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--mono), monospace" fontWeight="500">
                  {lines[1]}
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* ---- Step labels above arrows ---- */}
      <text x="164" y={nodeY - 24} fontSize="9" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono), monospace">1. trigger</text>
      <text x="334" y={nodeY - 24} fontSize="9" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono), monospace">2. cross-chain</text>
      <text x="504" y={nodeY - 24} fontSize="9" textAnchor="middle" fill="var(--ink-3)" fontFamily="var(--mono), monospace">3. invoke</text>

      {/* ---- Decision fork from Result node ---- */}
      {/* Allow branch (down-left, green) */}
      <line x1={nodes[4].x - 16} y1={nodeY + 32} x2={nodes[4].x - 36} y2={nodeY + 70} stroke="var(--green)" strokeWidth="2" strokeLinecap="round" />
      <text x={nodes[4].x - 40} y={nodeY + 86} fontSize="11" textAnchor="middle" fill="var(--green)" fontFamily="var(--sans), sans-serif" fontWeight="700">Allow</text>
      {/* Checkmark */}
      <polyline points={`${nodes[4].x - 47},${nodeY + 94} ${nodes[4].x - 40},${nodeY + 101} ${nodes[4].x - 30},${nodeY + 89}`} fill="none" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Revert branch (down-right, red) */}
      <line x1={nodes[4].x + 16} y1={nodeY + 32} x2={nodes[4].x + 36} y2={nodeY + 70} stroke="var(--bad)" strokeWidth="2" strokeLinecap="round" />
      <text x={nodes[4].x + 40} y={nodeY + 86} fontSize="11" textAnchor="middle" fill="var(--bad)" fontFamily="var(--sans), sans-serif" fontWeight="700">Revert</text>
      {/* X mark */}
      <line x1={nodes[4].x + 33} y1={nodeY + 90} x2={nodes[4].x + 47} y2={nodeY + 104} stroke="var(--bad)" strokeWidth="2" strokeLinecap="round" />
      <line x1={nodes[4].x + 47} y1={nodeY + 90} x2={nodes[4].x + 33} y2={nodeY + 104} stroke="var(--bad)" strokeWidth="2" strokeLinecap="round" />

      {/* ---- Chain labels at bottom ---- */}
      <rect x="40" y="258" width="156" height="24" rx="6" fill="var(--il-lav)" opacity="0.2" />
      <text x="118" y="274" fontSize="10" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--mono), monospace" fontWeight="600">Sepolia (Ethereum)</text>

      <rect x="380" y="258" width="156" height="24" rx="6" fill="var(--il-mint)" opacity="0.2" />
      <text x="458" y="274" fontSize="10" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--mono), monospace" fontWeight="600">Hedera Testnet</text>

      {/* Dashed boundary between chains */}
      <line x1="335" y1="100" x2="335" y2="250" stroke="var(--line)" strokeWidth="1" strokeDasharray="6 4" opacity="0.6" />
    </svg>
  );
}

function SlideMessageFlow() {
  return (
    <section className={`${styles.slide} ${styles.slide5}`}>
      <h2 className={styles.slide5heading}>
        Message <em>flow</em>
      </h2>
      <p className={styles.flowLead}>
        A single swap triggers the full cross-chain inference loop — all atomic.
      </p>
      <div className={styles.flowContainer}>
        <MessageFlowSVG />
      </div>
      <div className={styles.flowSteps}>
        <div className={styles.flowStep}>
          <span className={styles.flowStepNum}>1</span>
          <p>User submits swap on Uniswap v4. The <code>beforeSwap</code> hook fires before any token movement.</p>
        </div>
        <div className={styles.flowStep}>
          <span className={styles.flowStepNum}>2</span>
          <p>Hook sends the swap context cross-chain via LayerZero to Hedera, where the BNN model lives.</p>
        </div>
        <div className={styles.flowStep}>
          <span className={styles.flowStepNum}>3</span>
          <p>BNN evaluates risk (0–1000). Score returns. Below cutoff → swap proceeds. Above → atomic revert.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
export default function PitchDeck() {
  const [slide, setSlide] = useState(0);

  const go = useCallback((delta) => {
    setSlide((prev) => Math.max(0, Math.min(TOTAL_SLIDES - 1, prev + delta)));
  }, []);

  /* keyboard navigation */
  useEffect(() => {
    function onKeyDown(e) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go]);

  /* touch swipe navigation */
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    function onTouchStart(e) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }
    function onTouchEnd(e) {
      const dx = startX - e.changedTouches[0].clientX;
      const dy = startY - e.changedTouches[0].clientY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        go(dx > 0 ? 1 : -1);
      }
    }
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [go]);

  /* document title */
  useEffect(() => {
    document.title = "onchAIn — Pitch";
  }, []);

  const SLIDES = [SlideIntro, SlideWhy, SlideHow, SlideUseCases, SlideMessageFlow];

  return (
    <div className={styles.deck} role="region" aria-roledescription="slide deck" aria-label="onchAIn Pitch">
      <div
        className={styles.track}
        style={{ transform: `translateX(-${slide * 100}vw)` }}
      >
        {SLIDES.map((SlideComponent, i) => (
          <div key={i} className={styles.slideWrap} aria-hidden={i !== slide ? "true" : undefined} {...(i !== slide ? { inert: "" } : {})}>
            <SlideComponent />
          </div>
        ))}
      </div>

      {/* Live region for screen reader announcements */}
      <div className={styles.srOnly} aria-live="polite" aria-atomic="true">
        Slide {slide + 1} of {TOTAL_SLIDES}: {SLIDE_TITLES[slide]}
      </div>

      {/* Left arrow */}
      <button
        className={`${styles.arrowBtn} ${styles.arrowLeft} ${slide === 0 ? styles.arrowHidden : ""}`}
        onClick={() => go(-1)}
        aria-label="Previous slide"
        tabIndex={slide === 0 ? -1 : 0}
        disabled={slide === 0}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path
            d="M15 6L9 12L15 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Right arrow */}
      <button
        className={`${styles.arrowBtn} ${styles.arrowRight} ${slide === TOTAL_SLIDES - 1 ? styles.arrowHidden : ""}`}
        onClick={() => go(1)}
        aria-label="Next slide"
        tabIndex={slide === TOTAL_SLIDES - 1 ? -1 : 0}
        disabled={slide === TOTAL_SLIDES - 1}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path
            d="M9 6L15 12L9 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Dot indicators */}
      <nav className={styles.dots} aria-label="Slide navigation">
        {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
          <button
            key={i}
            className={`${styles.dot} ${i === slide ? styles.dotActive : ""}`}
            onClick={() => setSlide(i)}
            aria-label={`Go to slide ${i + 1}: ${SLIDE_TITLES[i]}`}
            aria-current={i === slide ? "true" : undefined}
          />
        ))}
      </nav>
    </div>
  );
}
