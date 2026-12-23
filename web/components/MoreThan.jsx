"use client";

import styles from "./MoreThan.module.css";
import Parallax from "@/components/Parallax";

/* ------------------------------------------------------------------ */
/*  Original SVG illustrations — detailed with <defs>, gradients,     */
/*  bevels, specular highlights, grain, and layered sub-parts.        */
/*  Every id is prefixed per tile to avoid collisions.                */
/* ------------------------------------------------------------------ */

function IllusPractice() {
  return (
    <svg viewBox="0 0 300 220" fill="none" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* Card face gradient */}
        <linearGradient id="mt-dp-cardFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F5F3EE" stopOpacity="0.9" />
        </linearGradient>
        {/* Card shadow gradient for flip effect */}
        <linearGradient id="mt-dp-flipShadow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2A2825" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#2A2825" stopOpacity="0" />
        </linearGradient>
        {/* Specular highlight on card */}
        <linearGradient id="mt-dp-specular" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* Accent glow for active dot */}
        <radialGradient id="mt-dp-accentGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.6" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        {/* Flame gradient */}
        <linearGradient id="mt-dp-flame" x1="0.5" y1="1" x2="0.5" y2="0">
          <stop offset="0%" stopColor="var(--accent)" />
          <stop offset="60%" stopColor="#FF9E64" />
          <stop offset="100%" stopColor="#FFD700" />
        </linearGradient>
        {/* Paper grain texture */}
        <filter id="mt-dp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="2" stitchTiles="stitch" result="noise" />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feBlend in="SourceGraphic" in2="mono" mode="multiply" result="grained" />
          <feComponentTransfer in="grained">
            <feFuncA type="linear" slope="1" />
          </feComponentTransfer>
        </filter>
        {/* Inner shadow for card bevel */}
        <filter id="mt-dp-bevel" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="2" result="blur" />
          <feOffset dx="0" dy="1.5" in="blur" result="offsetBlur" />
          <feComposite in="SourceGraphic" in2="offsetBlur" operator="over" />
        </filter>
        {/* Card shimmer sweep for flip animation */}
        <linearGradient id="mt-dp-shimmer" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* Check mark green gradient */}
        <linearGradient id="mt-dp-checkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--green)" />
          <stop offset="100%" stopColor="#1A6E48" />
        </linearGradient>
      </defs>

      {/* ---- Layer 0: Back card (tilted, behind) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * -3px), calc(var(--my, 0) * -2px), 0)" }}>
        <g transform="rotate(-8 130 85)">
          <rect x="82" y="22" width="96" height="128" rx="12"
            fill="url(#mt-dp-cardFace)"
            stroke="var(--il-stroke)" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round"
            opacity="0.7"
          />
          {/* Back card texture lines */}
          <line x1="96" y1="50" x2="148" y2="50" stroke="var(--il-stroke)" strokeWidth="1.1" opacity="0.12" strokeLinecap="round" />
          <line x1="96" y1="60" x2="140" y2="60" stroke="var(--il-stroke)" strokeWidth="1.1" opacity="0.09" strokeLinecap="round" />
          <line x1="96" y1="70" x2="144" y2="70" stroke="var(--il-stroke)" strokeWidth="1.1" opacity="0.07" strokeLinecap="round" />
          {/* Check on back card */}
          <path d="M118 90 L126 98 L142 80" stroke="url(#mt-dp-checkGrad)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.5" />
        </g>
      </g>

      {/* ---- Layer 1: Front card mid-flip ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 5px), calc(var(--my, 0) * 4px), 0)" }}>
        <g transform="translate(90, 14)">
          {/* Flip shadow on the left edge */}
          <rect x="-6" y="4" width="16" height="128" rx="3"
            fill="url(#mt-dp-flipShadow)" opacity="0.5"
          />
          {/* Main card body */}
          <rect x="0" y="0" width="96" height="128" rx="12"
            fill="url(#mt-dp-cardFace)"
            stroke="var(--il-stroke)" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round"
            filter="url(#mt-dp-bevel)"
          />
          {/* Specular highlight */}
          <rect x="2" y="2" width="92" height="60" rx="11"
            fill="url(#mt-dp-specular)"
          />
          {/* Grain overlay on card */}
          <rect x="2" y="2" width="92" height="124" rx="11"
            fill="var(--il-paper)" opacity="0.04"
            filter="url(#mt-dp-grain)"
          />
          {/* Question mark */}
          <text x="48" y="68" textAnchor="middle"
            fontFamily="var(--serif)" fontSize="42" fontWeight="400"
            fontStyle="italic" fill="var(--il-stroke)" opacity="0.45"
          >?</text>
          {/* Thin decorative lines (text placeholder) */}
          <line x1="22" y1="88" x2="74" y2="88" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.18" strokeLinecap="round" />
          <line x1="28" y1="97" x2="68" y2="97" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.12" strokeLinecap="round" />
          <line x1="32" y1="106" x2="64" y2="106" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.08" strokeLinecap="round" />
          {/* Corner fold detail */}
          <path d="M84 0 L96 0 Q96 0 96 12 L96 0 Z" fill="var(--il-stroke)" opacity="0.04" />

          {/* Shimmer sweep animation overlay */}
          <rect x="0" y="0" width="96" height="128" rx="12"
            fill="url(#mt-dp-shimmer)"
            className={styles.shimmer}
            opacity="0.8"
          />
        </g>
      </g>

      {/* ---- Flip arrow (curved) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 7px), calc(var(--my, 0) * 3px), 0)" }}>
        <path d="M196 48 C210 36, 216 56, 204 54"
          stroke="var(--il-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.45"
          fill="none"
        />
        <path d="M204 54 L208 49 L202 51"
          stroke="var(--il-stroke)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.45"
          fill="none"
        />
        {/* Small sparkle near flip */}
        <g opacity="0.3">
          <line x1="210" y1="38" x2="210" y2="32" stroke="var(--accent)" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="207" y1="35" x2="213" y2="35" stroke="var(--accent)" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </g>

      {/* ---- Layer 2: Week streak row ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 2px), calc(var(--my, 0) * 6px), 0)" }}>
        {/* Subtle ground line */}
        <line x1="40" y1="175" x2="260" y2="175" stroke="var(--il-stroke)" strokeWidth="1" opacity="0.08" strokeLinecap="round" />

        {/* Day 1 - Mon (completed) */}
        <g>
          <circle cx="62" cy="175" r="9" fill="url(#mt-dp-cardFace)" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.85" />
          <path d="M57.5 175 L60.5 178 L66.5 171.5" stroke="url(#mt-dp-checkGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
        {/* Day 2 - Tue */}
        <g>
          <circle cx="88" cy="175" r="9" fill="url(#mt-dp-cardFace)" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.85" />
          <path d="M83.5 175 L86.5 178 L92.5 171.5" stroke="url(#mt-dp-checkGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
        {/* Day 3 - Wed */}
        <g>
          <circle cx="114" cy="175" r="9" fill="url(#mt-dp-cardFace)" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.85" />
          <path d="M109.5 175 L112.5 178 L118.5 171.5" stroke="url(#mt-dp-checkGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
        {/* Day 4 - Thu */}
        <g>
          <circle cx="140" cy="175" r="9" fill="url(#mt-dp-cardFace)" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.85" />
          <path d="M135.5 175 L138.5 178 L144.5 171.5" stroke="url(#mt-dp-checkGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>

        {/* Day 5 - Fri (TODAY, active accent dot) */}
        <g>
          {/* Glow behind active dot */}
          <circle cx="166" cy="175" r="18" fill="url(#mt-dp-accentGlow)" className={styles.pulseGlow} />
          <circle cx="166" cy="175" r="10" fill="var(--accent)" className={styles.pulseActive} />
          <circle cx="166" cy="175" r="3.5" fill="var(--il-paper)" opacity="0.9" />
          {/* Specular on accent dot */}
          <ellipse cx="163" cy="172" rx="3" ry="2" fill="white" opacity="0.25" />
        </g>

        {/* Day 6 - Sat (empty future) */}
        <circle cx="192" cy="175" r="9" fill="none" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.2" strokeDasharray="2.5 2.5" />
        {/* Day 7 - Sun (empty future) */}
        <circle cx="218" cy="175" r="9" fill="none" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.15" strokeDasharray="2.5 2.5" />

        {/* Connector dots between days */}
        <circle cx="75" cy="175" r="1" fill="var(--il-stroke)" opacity="0.15" />
        <circle cx="101" cy="175" r="1" fill="var(--il-stroke)" opacity="0.15" />
        <circle cx="127" cy="175" r="1" fill="var(--il-stroke)" opacity="0.15" />
        <circle cx="153" cy="175" r="1" fill="var(--il-stroke)" opacity="0.15" />
        <circle cx="179" cy="175" r="1" fill="var(--il-stroke)" opacity="0.1" />
        <circle cx="205" cy="175" r="1" fill="var(--il-stroke)" opacity="0.08" />
      </g>

      {/* ---- Flame glyph near active dot ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 8px), calc(var(--my, 0) * 5px), 0)" }}>
        <g transform="translate(166, 150)" className={styles.flameBob}>
          <path d="M0 0 C-1 -6, -5 -10, -3 -16 C-1 -12, 2 -14, 3 -18 C5 -13, 6 -10, 4 -6 C6 -9, 7 -13, 5 -18 C9 -12, 8 -5, 4 0 Z"
            fill="url(#mt-dp-flame)" opacity="0.85"
          />
          {/* Inner flame core */}
          <path d="M0 0 C-0.5 -3, -2 -5, -1 -9 C0 -7, 1 -8, 2 -10 C3 -7, 3 -4, 1 0 Z"
            fill="#FFD700" opacity="0.7"
          />
        </g>
      </g>

      {/* ---- "5-DAY STREAK" label ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 1px), calc(var(--my, 0) * 4px), 0)" }}>
        <text x="140" y="202" textAnchor="middle"
          fontFamily="var(--mono)" fontSize="9.5" fontWeight="600"
          letterSpacing="0.1em" fill="var(--il-stroke)" opacity="0.35"
        >5-DAY STREAK</text>
      </g>
    </svg>
  );
}

function IllusProjects() {
  return (
    <svg viewBox="0 0 300 220" fill="none" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* Block face gradient */}
        <linearGradient id="mt-bi-blockFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F0EDE6" stopOpacity="0.9" />
        </linearGradient>
        {/* Lavender block gradient */}
        <linearGradient id="mt-bi-lavBlock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D6CCF0" />
          <stop offset="100%" stopColor="#C0B4DC" />
        </linearGradient>
        {/* Accent block gradient */}
        <linearGradient id="mt-bi-accentBlock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF7A42" />
          <stop offset="100%" stopColor="var(--accent)" />
        </linearGradient>
        {/* Specular on accent block */}
        <linearGradient id="mt-bi-accentSpec" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* Play triangle glow */}
        <radialGradient id="mt-bi-playGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        {/* Bolt metallic gradient */}
        <linearGradient id="mt-bi-bolt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A09888" />
          <stop offset="50%" stopColor="#C8C0B4" />
          <stop offset="100%" stopColor="#8A8278" />
        </linearGradient>
        {/* Side module face */}
        <linearGradient id="mt-bi-sideFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#F5F3EE" stopOpacity="0.85" />
        </linearGradient>
        {/* Inner shadow for 3D bevel */}
        <filter id="mt-bi-bevel" x="-5%" y="-5%" width="110%" height="115%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#2A2825" floodOpacity="0.1" />
        </filter>
        {/* Motion dot animated gradient */}
        <radialGradient id="mt-bi-motionDot" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        {/* Connector dash pattern */}
        <pattern id="mt-bi-dashPat" patternUnits="userSpaceOnUse" width="8" height="1" patternTransform="rotate(0)">
          <rect width="4" height="1" fill="var(--il-stroke)" opacity="0.25" />
        </pattern>
      </defs>

      {/* ---- Ground plane ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * -1px), calc(var(--my, 0) * 1px), 0)" }}>
        <line x1="30" y1="180" x2="270" y2="180" stroke="var(--il-stroke)" strokeWidth="1.2" opacity="0.12" strokeLinecap="round" />
        {/* Ground shadow */}
        <ellipse cx="130" cy="181" rx="60" ry="3" fill="var(--il-stroke)" opacity="0.06" />
      </g>

      {/* ---- Layer 0: Bottom block (foundation) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * -2px), calc(var(--my, 0) * -1px), 0)" }}>
        <rect x="62" y="128" width="116" height="48" rx="10"
          fill="url(#mt-bi-blockFace)"
          stroke="var(--il-stroke)" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round"
          filter="url(#mt-bi-bevel)"
        />
        {/* Inner bevel highlight */}
        <rect x="64" y="130" width="112" height="20" rx="9"
          fill="white" opacity="0.15"
        />
        {/* Text lines inside */}
        <line x1="78" y1="148" x2="118" y2="148" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.15" strokeLinecap="round" />
        <line x1="78" y1="157" x2="104" y2="157" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.1" strokeLinecap="round" />
        {/* Bolt on bottom-left */}
        <circle cx="72" cy="138" r="3.5" fill="url(#mt-bi-bolt)" opacity="0.5" />
        <circle cx="72" cy="138" r="1.2" fill="white" opacity="0.3" />
        {/* Bolt on bottom-right */}
        <circle cx="168" cy="138" r="3.5" fill="url(#mt-bi-bolt)" opacity="0.5" />
        <circle cx="168" cy="138" r="1.2" fill="white" opacity="0.3" />
      </g>

      {/* ---- Connector between bottom & middle ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 0px), calc(var(--my, 0) * -1px), 0)" }}>
        <line x1="120" y1="118" x2="120" y2="130" stroke="var(--il-stroke)" strokeWidth="1.6" opacity="0.3" strokeLinecap="round" strokeDasharray="3 2" />
        {/* Motion dot on connector */}
        <circle cx="120" cy="124" r="2.5" fill="var(--accent)" opacity="0.7" className={styles.connectorDot1} />
      </g>

      {/* ---- Layer 1: Middle block (lavender) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 3px), calc(var(--my, 0) * 2px), 0)" }}>
        <rect x="70" y="78" width="100" height="44" rx="10"
          fill="url(#mt-bi-lavBlock)"
          stroke="var(--il-stroke)" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round"
          filter="url(#mt-bi-bevel)"
        />
        {/* Bevel highlight */}
        <rect x="72" y="80" width="96" height="18" rx="9"
          fill="white" opacity="0.2"
        />
        {/* Gear icon */}
        <circle cx="120" cy="100" r="10" fill="none" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.35" />
        <circle cx="120" cy="100" r="4" fill="var(--il-stroke)" opacity="0.2" />
        {/* Gear teeth (subtle) */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <line key={angle}
            x1={120 + Math.cos(angle * Math.PI / 180) * 9}
            y1={100 + Math.sin(angle * Math.PI / 180) * 9}
            x2={120 + Math.cos(angle * Math.PI / 180) * 12}
            y2={100 + Math.sin(angle * Math.PI / 180) * 12}
            stroke="var(--il-stroke)" strokeWidth="2" opacity="0.2" strokeLinecap="round"
          />
        ))}
        {/* Bolt on middle-left */}
        <circle cx="80" cy="88" r="3" fill="url(#mt-bi-bolt)" opacity="0.5" />
        <circle cx="80" cy="88" r="1" fill="white" opacity="0.3" />
        {/* Bolt on middle-right */}
        <circle cx="160" cy="88" r="3" fill="url(#mt-bi-bolt)" opacity="0.5" />
        <circle cx="160" cy="88" r="1" fill="white" opacity="0.3" />
      </g>

      {/* ---- Connector between middle & top ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 2px), calc(var(--my, 0) * 1px), 0)" }}>
        <line x1="120" y1="66" x2="120" y2="80" stroke="var(--il-stroke)" strokeWidth="1.6" opacity="0.3" strokeLinecap="round" strokeDasharray="3 2" />
        {/* Motion dot on connector */}
        <circle cx="120" cy="73" r="2.5" fill="var(--accent)" opacity="0.7" className={styles.connectorDot2} />
      </g>

      {/* ---- Layer 2: Top block (accent, being placed) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 6px), calc(var(--my, 0) * 5px), 0)" }}>
        <rect x="78" y="28" width="84" height="40" rx="10"
          fill="url(#mt-bi-accentBlock)"
          stroke="var(--il-stroke)" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round"
          filter="url(#mt-bi-bevel)"
        />
        {/* Specular on accent */}
        <rect x="80" y="30" width="80" height="18" rx="9"
          fill="url(#mt-bi-accentSpec)"
        />
        {/* Glowing play triangle */}
        <g className={styles.playGlow}>
          <circle cx="120" cy="48" r="12" fill="url(#mt-bi-playGlow)" opacity="0.4" />
          <polygon points="114,40 114,56 130,48" fill="var(--il-paper)" opacity="0.92" />
          {/* Triangle bevel */}
          <polygon points="115,41 115,55 128,48" fill="white" opacity="0.15" />
        </g>
      </g>

      {/* ---- Placing arrow ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 8px), calc(var(--my, 0) * 7px), 0)" }}>
        <path d="M120 10 L120 24" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.35" strokeLinecap="round" />
        <path d="M115 20 L120 26 L125 20" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.35" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>

      {/* ---- Floating side module ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 9px), calc(var(--my, 0) * 4px), 0)" }}>
        <g opacity="0.75" className={styles.floatModule}>
          <rect x="198" y="80" width="58" height="36" rx="8"
            fill="url(#mt-bi-sideFace)"
            stroke="var(--il-stroke)" strokeWidth="1.4"
            filter="url(#mt-bi-bevel)"
          />
          {/* Highlight */}
          <rect x="200" y="82" width="54" height="14" rx="7"
            fill="white" opacity="0.15"
          />
          {/* Mint circle icon */}
          <circle cx="214" cy="98" r="5" fill="var(--il-mint)" stroke="var(--il-stroke)" strokeWidth="1.1" />
          <circle cx="214" cy="98" r="2" fill="white" opacity="0.4" />
          {/* Text lines */}
          <line x1="224" y1="95" x2="246" y2="95" stroke="var(--il-stroke)" strokeWidth="1.2" opacity="0.2" strokeLinecap="round" />
          <line x1="224" y1="102" x2="240" y2="102" stroke="var(--il-stroke)" strokeWidth="1.2" opacity="0.14" strokeLinecap="round" />
        </g>

        {/* Dashed connector to stack */}
        <line x1="170" y1="98" x2="198" y2="98"
          stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.2"
          strokeLinecap="round" strokeDasharray="4 3"
        />
        {/* Motion dots on dashed connector */}
        <circle r="2" fill="var(--accent)" opacity="0.6" className={styles.connectorDotH}>
          <animateMotion dur="2.5s" repeatCount="indefinite" path="M170,98 L198,98" />
        </circle>
      </g>

      {/* ---- Placing arrow for side module ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 10px), calc(var(--my, 0) * 6px), 0)" }}>
        <path d="M227 70 L227 78" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.25" strokeLinecap="round" />
        <path d="M223 75 L227 80 L231 75" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.25" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
    </svg>
  );
}

function IllusInterview() {
  return (
    <svg viewBox="0 0 300 220" fill="none" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* Bubble gradient */}
        <linearGradient id="mt-ip-bubbleFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F5F3EE" stopOpacity="0.9" />
        </linearGradient>
        {/* Bubble inner shadow */}
        <filter id="mt-ip-bubbleShadow" x="-5%" y="-5%" width="110%" height="115%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#2A2825" floodOpacity="0.08" />
        </filter>
        {/* Avatar gradient - interviewer */}
        <radialGradient id="mt-ip-avatarInt" cx="0.4" cy="0.35" r="0.6">
          <stop offset="0%" stopColor="#D6CCF0" />
          <stop offset="100%" stopColor="#B0A4D0" />
        </radialGradient>
        {/* Avatar gradient - candidate */}
        <radialGradient id="mt-ip-avatarCand" cx="0.4" cy="0.35" r="0.6">
          <stop offset="0%" stopColor="var(--il-mint)" />
          <stop offset="100%" stopColor="#8FC4A0" />
        </radialGradient>
        {/* Accent chip gradient */}
        <linearGradient id="mt-ip-chipGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF7A42" />
          <stop offset="100%" stopColor="var(--accent)" />
        </linearGradient>
        {/* Green completed gradient */}
        <linearGradient id="mt-ip-greenGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2AA066" />
          <stop offset="100%" stopColor="var(--green)" />
        </linearGradient>
        {/* Active round glow */}
        <radialGradient id="mt-ip-activeGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        {/* Specular for bubbles */}
        <linearGradient id="mt-ip-bubbleSpec" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        {/* Connector dot between rounds */}
        <radialGradient id="mt-ip-connDot" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--il-stroke)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--il-stroke)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ---- Layer 0: Interviewer bubble ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * -3px), calc(var(--my, 0) * -2px), 0)" }}>
        {/* Avatar dot - interviewer */}
        <circle cx="38" cy="36" r="10" fill="url(#mt-ip-avatarInt)" />
        <circle cx="38" cy="36" r="4" fill="white" opacity="0.4" />
        {/* Specular on avatar */}
        <ellipse cx="36" cy="33" rx="3" ry="2" fill="white" opacity="0.3" />

        {/* Bubble */}
        <g filter="url(#mt-ip-bubbleShadow)">
          <rect x="56" y="14" width="168" height="52" rx="12"
            fill="url(#mt-ip-bubbleFace)"
            stroke="var(--il-stroke)" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round"
          />
          {/* Bubble specular */}
          <rect x="58" y="16" width="164" height="22" rx="11"
            fill="url(#mt-ip-bubbleSpec)"
          />
        </g>
        {/* Tail */}
        <path d="M66 66 L56 76 L78 66" fill="url(#mt-ip-bubbleFace)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeLinejoin="round" />

        {/* Text lines */}
        <line x1="72" y1="34" x2="148" y2="34" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.2" strokeLinecap="round" />
        <line x1="72" y1="44" x2="128" y2="44" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.13" strokeLinecap="round" />
        <line x1="72" y1="54" x2="110" y2="54" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.08" strokeLinecap="round" />
        {/* Code bracket decoration */}
        <text x="200" y="42" fontFamily="var(--mono)" fontSize="14" fill="var(--il-stroke)" opacity="0.12">{"{ }"}</text>
      </g>

      {/* ---- Layer 1: Candidate reply bubble ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 4px), calc(var(--my, 0) * 3px), 0)" }}>
        {/* Bubble */}
        <g filter="url(#mt-ip-bubbleShadow)">
          <rect x="76" y="82" width="168" height="52" rx="12"
            fill="url(#mt-ip-bubbleFace)"
            stroke="var(--il-stroke)" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round"
          />
          {/* Bubble specular */}
          <rect x="78" y="84" width="164" height="22" rx="11"
            fill="url(#mt-ip-bubbleSpec)"
          />
        </g>
        {/* Tail on right */}
        <path d="M226 134 L236 144 L214 134" fill="url(#mt-ip-bubbleFace)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeLinejoin="round" />

        {/* Text lines */}
        <line x1="92" y1="102" x2="192" y2="102" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.2" strokeLinecap="round" />
        <line x1="92" y1="112" x2="162" y2="112" stroke="var(--il-stroke)" strokeWidth="1.4" opacity="0.13" strokeLinecap="round" />
        <line x1="92" y1="122" x2="140" y2="122" stroke="var(--il-stroke)" strokeWidth="1.3" opacity="0.08" strokeLinecap="round" />

        {/* Avatar dot - candidate */}
        <circle cx="262" cy="108" r="10" fill="url(#mt-ip-avatarCand)" />
        <circle cx="262" cy="108" r="4" fill="white" opacity="0.4" />
        <ellipse cx="260" cy="105" rx="3" ry="2" fill="white" opacity="0.3" />
      </g>

      {/* ---- Layer 2: Role chip + round markers ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 2px), calc(var(--my, 0) * 6px), 0)" }}>
        {/* Role chip */}
        <g>
          <rect x="30" y="162" width="78" height="30" rx="15"
            fill="url(#mt-ip-chipGrad)"
          />
          {/* Chip highlight */}
          <rect x="32" y="164" width="74" height="12" rx="10"
            fill="white" opacity="0.15"
          />
          <text x="69" y="181" textAnchor="middle"
            fontFamily="var(--mono)" fontSize="11" fontWeight="700"
            letterSpacing="0.08em" fill="var(--il-paper)"
          >SWE</text>
        </g>

        {/* Connector line behind rounds */}
        <line x1="136" y1="177" x2="250" y2="177" stroke="var(--il-stroke)" strokeWidth="1.2" opacity="0.1" strokeLinecap="round" />

        {/* Round 1: completed (green) */}
        <g>
          <circle cx="148" cy="177" r="11" fill="url(#mt-ip-greenGrad)" />
          {/* Bevel highlight */}
          <ellipse cx="146" cy="174" rx="5" ry="3.5" fill="white" opacity="0.2" />
          <path d="M143 177 L146 180 L153 173" stroke="var(--il-paper)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>

        {/* Connector dot */}
        <circle cx="166" cy="177" r="2" fill="url(#mt-ip-connDot)" className={styles.roundConnDot} />

        {/* Round 2: active (accent, pulsing) */}
        <g>
          <circle cx="184" cy="177" r="16" fill="url(#mt-ip-activeGlow)" className={styles.roundPulse} />
          <circle cx="184" cy="177" r="11" fill="var(--accent)" />
          {/* Bevel highlight */}
          <ellipse cx="182" cy="174" rx="5" ry="3.5" fill="white" opacity="0.2" />
          <text x="184" y="181" textAnchor="middle"
            fontFamily="var(--mono)" fontSize="11" fontWeight="700"
            fill="var(--il-paper)"
          >2</text>
          {/* Active ring */}
          <circle cx="184" cy="177" r="13" fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.4" className={styles.roundRing} />
        </g>

        {/* Connector dot */}
        <circle cx="204" cy="177" r="2" fill="url(#mt-ip-connDot)" className={styles.roundConnDot} />

        {/* Round 3: upcoming (empty) */}
        <g>
          <circle cx="222" cy="177" r="11" fill="none" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.22" />
          <text x="222" y="181" textAnchor="middle"
            fontFamily="var(--mono)" fontSize="11" fontWeight="500"
            fill="var(--il-stroke)" opacity="0.28"
          >3</text>
        </g>

        {/* Connector dot */}
        <circle cx="240" cy="177" r="2" fill="url(#mt-ip-connDot)" className={styles.roundConnDot} />

        {/* Round 4: upcoming (empty) */}
        <g>
          <circle cx="258" cy="177" r="11" fill="none" stroke="var(--il-stroke)" strokeWidth="1.5" opacity="0.18" strokeDasharray="3 3" />
          <text x="258" y="181" textAnchor="middle"
            fontFamily="var(--mono)" fontSize="11" fontWeight="500"
            fill="var(--il-stroke)" opacity="0.22"
          >4</text>
        </g>
      </g>

      {/* ---- Typing indicator dots (between bubbles) ---- */}
      <g style={{ transform: "translate3d(calc(var(--mx, 0) * 6px), calc(var(--my, 0) * 5px), 0)" }}>
        <g className={styles.typingDots} opacity="0.3">
          <circle cx="68" cy="78" r="2" fill="var(--il-stroke)">
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.4s" repeatCount="indefinite" begin="0s" />
          </circle>
          <circle cx="78" cy="78" r="2" fill="var(--il-stroke)">
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.4s" repeatCount="indefinite" begin="0.2s" />
          </circle>
          <circle cx="88" cy="78" r="2" fill="var(--il-stroke)">
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.4s" repeatCount="indefinite" begin="0.4s" />
          </circle>
        </g>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Card data                                                         */
/* ------------------------------------------------------------------ */

const cards = [
  {
    key: "practice",
    Illus: IllusPractice,
    face: "ilMint",
    revealClass: "io-reveal",
    title: (
      <>
        Bounded <em>agents</em>
      </>
    ),
    desc: "The Hedera agent can’t overspend. Fixed inventory, per-action caps, epoch budgets, allowlisted routes, and operator approval gate every trade.",
    cta: "See the guardrails",
    ctaHref: "/demos/agent",
  },
  {
    key: "projects",
    Illus: IllusProjects,
    face: "ilLav",
    revealClass: "io-reveal io-reveal-2",
    title: (
      <>
        Verifiable <em>decisions</em>
      </>
    ),
    desc: "Every verdict, receipt, and cost is written to Hedera Consensus Service — ordered, tamper-evident, and linked to block explorers.",
    cta: "View the ledger",
    ctaHref: "/demos/ledger",
  },
  {
    key: "interview",
    Illus: IllusInterview,
    face: "ilKraft",
    revealClass: "io-reveal io-reveal-3",
    title: (
      <>
        Honest <em>scope</em>
      </>
    ),
    desc: "Inputs are synthetic and admitted on-chain. This is a deterministic prototype on testnet — not a production oracle, and it doesn’t pretend to be.",
    cta: "Read the FAQ",
    ctaHref: "#faq",
  },
];

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export default function MoreThan() {
  return (
    <section id="more" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        {/* Header */}
        <div className={styles.header}>
          <p className="io-eyebrow">By design</p>
          <h2 className="io-center">
            Bounded agents, verifiable <em>decisions</em>.
          </h2>
          <p className="io-lead io-center">A deterministic verdict isn&apos;t a security proof. onchAIn ships guardrails, audit trails, and honest boundaries about what it does.</p>
        </div>

        {/* Cards */}
        <div className={styles.grid}>
          <div className="io-glow" />
          {cards.map(({ key, Illus, face, revealClass, title, desc, cta, ctaHref }) => (
            <Parallax key={key} className={`${styles.card} ${revealClass}`}>
              {/* Illustration panel */}
              <div className={`${styles.ilPanel} ${styles[face]}`}>
                <Illus />
              </div>

              {/* Body */}
              <div className={styles.body}>
                <h3>{title}</h3>
                <p className={styles.desc}>{desc}</p>
                <a href={ctaHref} className={styles.cta}>
                  {cta} <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </Parallax>
          ))}
        </div>
      </div>
    </section>
  );
}
