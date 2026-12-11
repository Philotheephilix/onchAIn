"use client";

import Parallax from "@/components/Parallax";
import styles from "./CourseStart.module.css";

/* ----------------------------------------------------------------
   AI Engineering illustration — neural/attention scene
   Token row with one highlighted active token, nodes with soft glow
   connected by edges carrying small flow dots, caption bar,
   screen bezel with glass glare.
   ---------------------------------------------------------------- */
function AIIllustration() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* screen bezel gradient */}
        <linearGradient id="cs-ai-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEFEFE" />
          <stop offset="100%" stopColor="#F0EDE6" />
        </linearGradient>
        {/* inner shadow for screen */}
        <filter id="cs-ai-inset" x="-4%" y="-4%" width="108%" height="108%">
          <feFlood floodColor="#2A2825" floodOpacity="0.08" result="color" />
          <feComposite in="color" in2="SourceGraphic" operator="in" result="shadow" />
          <feGaussianBlur in="shadow" stdDeviation="2" result="blur" />
          <feComposite in="blur" in2="SourceGraphic" operator="out" result="innerShadow" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="innerShadow" />
          </feMerge>
        </filter>
        {/* glass glare */}
        <linearGradient id="cs-ai-glare" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="30%" stopColor="white" stopOpacity="0.06" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        {/* node glow */}
        <radialGradient id="cs-ai-nodeGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        {/* active token highlight gradient */}
        <linearGradient id="cs-ai-activeToken" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.12" />
        </linearGradient>
        {/* edge flow dot gradient */}
        <radialGradient id="cs-ai-flowDot" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.2" />
        </radialGradient>
        {/* node lavender gradient */}
        <linearGradient id="cs-ai-lavNode" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--il-lav)" stopOpacity="1" />
          <stop offset="100%" stopColor="#B0A4D2" stopOpacity="1" />
        </linearGradient>
        {/* gridline pattern */}
        <pattern id="cs-ai-grid" width="20" height="20" patternUnits="userSpaceOnUse" x="30" y="38">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--il-stroke)" strokeWidth="0.3" strokeOpacity="0.06" />
        </pattern>
        {/* caption bar gradient */}
        <linearGradient id="cs-ai-captionBar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--il-stroke)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--il-stroke)" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* screen bezel */}
      <rect x="20" y="8" width="280" height="184" rx="16" fill="url(#cs-ai-bezel)" stroke="var(--il-stroke)" strokeWidth="1.8" strokeOpacity="0.75" />
      {/* inner bevel highlight */}
      <rect x="22" y="10" width="276" height="180" rx="15" fill="none" stroke="white" strokeWidth="0.8" strokeOpacity="0.5" />
      {/* screen area */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="var(--il-paper)" filter="url(#cs-ai-inset)" />
      {/* gridlines background */}
      <rect x="30" y="38" width="260" height="144" fill="url(#cs-ai-grid)" rx="0" />

      {/* glass glare overlay */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="url(#cs-ai-glare)" />

      {/* window chrome dots */}
      <circle cx="44" cy="31" r="3.2" fill="var(--il-salmon)" />
      <circle cx="44" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="55" cy="31" r="3.2" fill="var(--il-kraft)" />
      <circle cx="55" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="66" cy="31" r="3.2" fill="var(--il-mint)" />
      <circle cx="66" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      {/* window title text */}
      <text x="160" y="34" textAnchor="middle" fontFamily="var(--mono)" fontSize="6.5" fill="var(--il-stroke)" opacity="0.3">attention.py</text>

      {/* ---- Parallax layer: screen contents ---- */}
      <g className={styles.plxInner}>
        {/* token tiles row */}
        {[
          { x: 44, label: "The", active: false },
          { x: 92, label: "cat", active: false },
          { x: 140, label: "sat", active: true },
          { x: 188, label: "on", active: false },
          { x: 236, label: "...", active: false },
        ].map((t, i) => (
          <g key={i}>
            <rect
              x={t.x}
              y="44"
              width="42"
              height="20"
              rx="5"
              fill={t.active ? "url(#cs-ai-activeToken)" : "var(--il-kraft)"}
              stroke={t.active ? "var(--accent)" : "var(--il-stroke)"}
              strokeWidth={t.active ? "1.6" : "1"}
              strokeOpacity={t.active ? "0.7" : "0.45"}
            />
            <text x={t.x + 21} y="57.5" textAnchor="middle" fontFamily="var(--mono)" fontSize="7.5" fill={t.active ? "var(--accent)" : "var(--il-stroke)"} opacity={t.active ? "0.9" : "0.6"}>{t.label}</text>
            {t.active && (
              <circle cx={t.x + 21} cy="54" r="8" fill="none" stroke="var(--accent)" strokeWidth="0.6" strokeOpacity="0.3" className={styles.aiPulseRing} />
            )}
          </g>
        ))}

        {/* active token pulse dot */}
        <circle cx={161} cy="54" r="2" fill="var(--accent)" className={styles.aiPulseDot} />

        {/* edges from tokens to hidden layer with dotted texture */}
        {[
          { x1: 65, y1: 64, x2: 82, y2: 90 },
          { x1: 113, y1: 64, x2: 82, y2: 90 },
          { x1: 113, y1: 64, x2: 148, y2: 88 },
          { x1: 161, y1: 64, x2: 148, y2: 88 },
          { x1: 161, y1: 64, x2: 210, y2: 90 },
          { x1: 209, y1: 64, x2: 210, y2: 90 },
          { x1: 257, y1: 64, x2: 210, y2: 90 },
        ].map((e, i) => (
          <g key={i}>
            <line {...e} stroke="var(--il-stroke)" strokeWidth="0.9" strokeOpacity="0.18" strokeLinecap="round" />
            {/* flow dot animated along path */}
            <circle r="1.6" fill="url(#cs-ai-flowDot)" className={styles.aiFlowDot} style={{ "--ai-flow-delay": `${i * 0.3}s` }}>
              <animateMotion dur="2.4s" repeatCount="indefinite" begin={`${i * 0.3}s`}>
                <mpath href={`#cs-ai-epath${i}`} />
              </animateMotion>
            </circle>
            <path id={`cs-ai-epath${i}`} d={`M${e.x1},${e.y1} L${e.x2},${e.y2}`} fill="none" stroke="none" />
          </g>
        ))}

        {/* hidden layer nodes — row 1 with gradient + glow */}
        {[
          { cx: 82, cy: 96 },
          { cx: 148, cy: 94 },
          { cx: 210, cy: 96 },
        ].map((n, i) => (
          <g key={i}>
            <circle cx={n.cx} cy={n.cy} r="16" fill="url(#cs-ai-nodeGlow)" />
            <circle cx={n.cx} cy={n.cy} r="10" fill="url(#cs-ai-lavNode)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity="0.65" />
            {/* inner bevel */}
            <circle cx={n.cx} cy={n.cy - 2} r="6" fill="white" opacity="0.12" />
            {/* tick marks around node */}
            <line x1={n.cx - 13} y1={n.cy} x2={n.cx - 11} y2={n.cy} stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.2" />
            <line x1={n.cx + 11} y1={n.cy} x2={n.cx + 13} y2={n.cy} stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.2" />
          </g>
        ))}

        {/* edges hidden -> output */}
        {[
          { x1: 82, y1: 106, x2: 126, y2: 134, accent: false },
          { x1: 148, y1: 104, x2: 126, y2: 134, accent: true },
          { x1: 210, y1: 106, x2: 126, y2: 134, accent: false },
          { x1: 148, y1: 104, x2: 192, y2: 136, accent: false },
          { x1: 210, y1: 106, x2: 192, y2: 136, accent: false },
        ].map((e, i) => (
          <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={e.accent ? "var(--accent)" : "var(--il-stroke)"} strokeWidth={e.accent ? "1.5" : "0.9"} strokeOpacity={e.accent ? "0.5" : "0.2"} strokeLinecap="round" />
        ))}

        {/* output layer nodes */}
        {/* accent-highlighted output node with glow */}
        <circle cx="126" cy="142" r="18" fill="url(#cs-ai-nodeGlow)" />
        <circle cx="126" cy="142" r="12" fill="none" stroke="var(--accent)" strokeWidth="2" strokeOpacity="0.6" />
        <circle cx="126" cy="142" r="12" fill="var(--accent)" opacity="0.1" />
        <circle cx="126" cy="142" r="5" fill="var(--accent)" opacity="0.35" />
        {/* inner shine */}
        <ellipse cx="124" cy="139" rx="4" ry="2.5" fill="white" opacity="0.15" />

        {/* second output node */}
        <circle cx="192" cy="142" r="10" fill="var(--il-mint)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity="0.65" />
        <circle cx="192" cy="140" r="5" fill="white" opacity="0.1" />

        {/* weight label badges */}
        <rect x="130" y="112" width="22" height="10" rx="3" fill="var(--accent)" opacity="0.12" />
        <text x="141" y="120" textAnchor="middle" fontFamily="var(--mono)" fontSize="6" fontWeight="600" fill="var(--accent)" opacity="0.7">0.87</text>

        {/* caption bar at bottom */}
        <rect x="40" y="164" width="72" height="5" rx="2.5" fill="url(#cs-ai-captionBar)" />
        <rect x="118" y="164" width="40" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.06" />
        {/* dotted texture */}
        {[0, 8, 16, 24, 32, 40, 48, 56, 64].map((dx, i) => (
          <circle key={i} cx={44 + dx} cy="174" r="0.7" fill="var(--il-stroke)" opacity="0.08" />
        ))}
      </g>
    </svg>
  );
}

/* ----------------------------------------------------------------
   Quant Engineering illustration — order book with gradient volume
   bars, price ladder with tick marks, area/candlestick line with
   gradient fill + crosshair + endpoint dot, spread badge.
   ---------------------------------------------------------------- */
function QuantIllustration() {
  const rows = [
    { price: "104.20", vol: 42, side: "ask" },
    { price: "103.80", vol: 68, side: "ask" },
    { price: "103.50", vol: 55, side: "ask" },
    { price: "103.10", vol: 80, side: "mid" },
    { price: "102.70", vol: 60, side: "bid" },
    { price: "102.30", vol: 45, side: "bid" },
    { price: "101.90", vol: 30, side: "bid" },
  ];

  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* screen bezel gradient */}
        <linearGradient id="cs-qt-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEFEFE" />
          <stop offset="100%" stopColor="#F0EDE6" />
        </linearGradient>
        {/* inner shadow */}
        <filter id="cs-qt-inset" x="-4%" y="-4%" width="108%" height="108%">
          <feFlood floodColor="#2A2825" floodOpacity="0.08" result="color" />
          <feComposite in="color" in2="SourceGraphic" operator="in" result="shadow" />
          <feGaussianBlur in="shadow" stdDeviation="2" result="blur" />
          <feComposite in="blur" in2="SourceGraphic" operator="out" result="innerShadow" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="innerShadow" />
          </feMerge>
        </filter>
        {/* glass glare */}
        <linearGradient id="cs-qt-glare" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="30%" stopColor="white" stopOpacity="0.06" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        {/* ask volume bar gradient (salmon) */}
        <linearGradient id="cs-qt-askBar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--il-salmon)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--il-salmon)" stopOpacity="0.2" />
        </linearGradient>
        {/* bid volume bar gradient (mint) */}
        <linearGradient id="cs-qt-bidBar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--il-mint)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--il-mint)" stopOpacity="0.2" />
        </linearGradient>
        {/* trend area fill gradient */}
        <linearGradient id="cs-qt-areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
        {/* trend line gradient */}
        <linearGradient id="cs-qt-trendLine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.9" />
        </linearGradient>
        {/* endpoint glow */}
        <radialGradient id="cs-qt-endGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
        {/* gridline pattern */}
        <pattern id="cs-qt-grid" width="20" height="20" patternUnits="userSpaceOnUse" x="30" y="38">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--il-stroke)" strokeWidth="0.3" strokeOpacity="0.05" />
        </pattern>
        {/* crosshair dashes */}
        <pattern id="cs-qt-dash" width="6" height="1" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0.5" x2="3" y2="0.5" stroke="var(--accent)" strokeWidth="0.8" strokeOpacity="0.4" />
        </pattern>
      </defs>

      {/* screen bezel */}
      <rect x="20" y="8" width="280" height="184" rx="16" fill="url(#cs-qt-bezel)" stroke="var(--il-stroke)" strokeWidth="1.8" strokeOpacity="0.75" />
      <rect x="22" y="10" width="276" height="180" rx="15" fill="none" stroke="white" strokeWidth="0.8" strokeOpacity="0.5" />
      {/* screen area */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="var(--il-paper)" filter="url(#cs-qt-inset)" />
      <rect x="30" y="38" width="260" height="144" fill="url(#cs-qt-grid)" />
      {/* glass glare */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="url(#cs-qt-glare)" />

      {/* window chrome */}
      <circle cx="44" cy="31" r="3.2" fill="var(--il-salmon)" />
      <circle cx="44" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="55" cy="31" r="3.2" fill="var(--il-kraft)" />
      <circle cx="55" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="66" cy="31" r="3.2" fill="var(--il-mint)" />
      <circle cx="66" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <text x="160" y="34" textAnchor="middle" fontFamily="var(--mono)" fontSize="6.5" fill="var(--il-stroke)" opacity="0.3">orderbook.ts</text>

      {/* ---- Parallax layer: screen contents ---- */}
      <g className={styles.plxInner}>
        {/* column headers */}
        <text x="52" y="48" fontFamily="var(--mono)" fontSize="6" fill="var(--il-stroke)" opacity="0.35" letterSpacing="0.05em">PRICE</text>
        <text x="102" y="48" fontFamily="var(--mono)" fontSize="6" fill="var(--il-stroke)" opacity="0.35" letterSpacing="0.05em">SIZE</text>
        <line x1="40" y1="52" x2="168" y2="52" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.1" />

        {/* price ladder rows */}
        {rows.map((r, i) => {
          const y = 56 + i * 17;
          const isAsk = r.side === "ask";
          const isMid = r.side === "mid";
          const barFill = isAsk ? "url(#cs-qt-askBar)" : isMid ? "var(--accent)" : "url(#cs-qt-bidBar)";
          const barOpacity = isMid ? 0.3 : 1;
          return (
            <g key={i}>
              {/* row divider */}
              <line x1="40" y1={y + 14} x2="168" y2={y + 14} stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.06" />
              {/* tick mark */}
              <line x1="38" y1={y + 7} x2="40" y2={y + 7} stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.15" />
              {/* price label */}
              <text x="52" y={y + 10} fontFamily="var(--mono)" fontSize="7.5" fill={isMid ? "var(--accent)" : "var(--il-stroke)"} opacity={isMid ? "0.9" : "0.55"} fontWeight={isMid ? "600" : "400"}>{r.price}</text>
              {/* volume bar with gradient */}
              <rect x="102" y={y + 1} width={r.vol * 0.75} height="11" rx="2.5" fill={barFill} opacity={barOpacity} />
              {/* volume text */}
              <text x={106 + r.vol * 0.75} y={y + 10} fontFamily="var(--mono)" fontSize="6.5" fill="var(--il-stroke)" opacity="0.35">{r.vol}</text>
              {/* side caret indicator */}
              {!isMid && (
                <text x="93" y={y + 10} fontFamily="var(--mono)" fontSize="6" fill={isAsk ? "var(--il-salmon)" : "var(--il-mint)"} opacity="0.5">{isAsk ? "▲" : "▼"}</text>
              )}
            </g>
          );
        })}

        {/* spread badge */}
        <rect x="40" y="108" width="48" height="14" rx="4" fill="var(--accent)" opacity="0.1" />
        <rect x="40" y="108" width="48" height="14" rx="4" fill="none" stroke="var(--accent)" strokeWidth="0.7" strokeOpacity="0.25" />
        <text x="64" y="118" textAnchor="middle" fontFamily="var(--mono)" fontSize="6.5" fontWeight="600" fill="var(--accent)" opacity="0.8">spread 0.4</text>

        {/* ---- area/trend chart (right side overlay) ---- */}
        {/* area fill */}
        <path
          d="M174,154 L190,146 L206,150 L222,136 L238,126 L254,116 L270,104 L270,170 L174,170 Z"
          fill="url(#cs-qt-areaFill)"
        />
        {/* trend line */}
        <polyline
          points="174,154 190,146 206,150 222,136 238,126 254,116 270,104"
          fill="none"
          stroke="url(#cs-qt-trendLine)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* candlestick marks along the line */}
        {[
          { x: 190, o: 148, c: 144, h: 142, l: 150 },
          { x: 222, o: 140, c: 134, h: 132, l: 142 },
          { x: 254, o: 120, c: 114, h: 112, l: 122 },
        ].map((cs, i) => {
          const bull = cs.c < cs.o;
          return (
            <g key={i}>
              <line x1={cs.x} y1={cs.h} x2={cs.x} y2={cs.l} stroke={bull ? "var(--il-mint)" : "var(--il-salmon)"} strokeWidth="0.8" strokeOpacity="0.5" />
              <rect x={cs.x - 2.5} y={Math.min(cs.o, cs.c)} width="5" height={Math.abs(cs.o - cs.c)} rx="1" fill={bull ? "var(--il-mint)" : "var(--il-salmon)"} opacity="0.5" />
            </g>
          );
        })}

        {/* crosshair at endpoint */}
        <line x1="270" y1="42" x2="270" y2="170" stroke="var(--accent)" strokeWidth="0.6" strokeOpacity="0.25" strokeDasharray="3 3" />
        <line x1="174" y1="104" x2="280" y2="104" stroke="var(--accent)" strokeWidth="0.6" strokeOpacity="0.25" strokeDasharray="3 3" />

        {/* endpoint glow + dot */}
        <circle cx="270" cy="104" r="10" fill="url(#cs-qt-endGlow)" />
        <circle cx="270" cy="104" r="3.5" fill="var(--accent)" opacity="0.85" className={styles.qtEndpointDot} />
        <circle cx="270" cy="104" r="3.5" fill="none" stroke="white" strokeWidth="0.8" strokeOpacity="0.4" />

        {/* price label at crosshair */}
        <rect x="246" y="92" width="30" height="10" rx="3" fill="var(--accent)" opacity="0.85" />
        <text x="261" y="100" textAnchor="middle" fontFamily="var(--mono)" fontSize="6" fontWeight="600" fill="white">104.2</text>

        {/* Y-axis tick marks on chart side */}
        {[110, 130, 150, 170].map((ty, i) => (
          <g key={i}>
            <line x1="170" y1={ty} x2="174" y2={ty} stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.15" />
          </g>
        ))}

        {/* bottom time axis ticks */}
        {[190, 210, 230, 250, 270].map((tx, i) => (
          <line key={i} x1={tx} y1="170" x2={tx} y2="173" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.12" />
        ))}

        {/* dotted texture at base */}
        {[0, 7, 14, 21, 28, 35, 42, 49, 56].map((dx, i) => (
          <circle key={i} cx={40 + dx} cy="176" r="0.6" fill="var(--il-stroke)" opacity="0.07" />
        ))}
      </g>
    </svg>
  );
}

/* ----------------------------------------------------------------
   Cybersecurity illustration — login/terminal screen
   Lock with keyhole + shine, two input fields (user + dot-masked
   password with blinking caret), shield with gradient + check,
   request->response line with 200 badge + status dot.
   ---------------------------------------------------------------- */
function SecurityIllustration() {
  return (
    <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={styles.ilSvg}>
      <defs>
        {/* screen bezel gradient */}
        <linearGradient id="cs-sec-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEFEFE" />
          <stop offset="100%" stopColor="#F0EDE6" />
        </linearGradient>
        {/* inner shadow */}
        <filter id="cs-sec-inset" x="-4%" y="-4%" width="108%" height="108%">
          <feFlood floodColor="#2A2825" floodOpacity="0.08" result="color" />
          <feComposite in="color" in2="SourceGraphic" operator="in" result="shadow" />
          <feGaussianBlur in="shadow" stdDeviation="2" result="blur" />
          <feComposite in="blur" in2="SourceGraphic" operator="out" result="innerShadow" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="innerShadow" />
          </feMerge>
        </filter>
        {/* glass glare */}
        <linearGradient id="cs-sec-glare" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="30%" stopColor="white" stopOpacity="0.06" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        {/* lock body gradient */}
        <linearGradient id="cs-sec-lockBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--il-lav)" stopOpacity="1" />
          <stop offset="100%" stopColor="#B0A4D2" stopOpacity="1" />
        </linearGradient>
        {/* lock shine */}
        <radialGradient id="cs-sec-lockShine" cx="0.35" cy="0.25" r="0.6">
          <stop offset="0%" stopColor="white" stopOpacity="0.3" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        {/* shield gradient */}
        <linearGradient id="cs-sec-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--il-mint)" stopOpacity="1" />
          <stop offset="100%" stopColor="#8BC49A" stopOpacity="1" />
        </linearGradient>
        {/* shield inner glow */}
        <radialGradient id="cs-sec-shieldGlow" cx="0.5" cy="0.3" r="0.6">
          <stop offset="0%" stopColor="white" stopOpacity="0.25" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        {/* status dot glow */}
        <radialGradient id="cs-sec-statusGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--il-mint)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--il-mint)" stopOpacity="0" />
        </radialGradient>
        {/* input field inner shadow */}
        <filter id="cs-sec-inputShadow" x="-2%" y="-10%" width="104%" height="130%">
          <feFlood floodColor="#2A2825" floodOpacity="0.04" result="color" />
          <feComposite in="color" in2="SourceGraphic" operator="in" result="shadow" />
          <feGaussianBlur in="shadow" stdDeviation="1" result="blur" />
          <feComposite in="blur" in2="SourceGraphic" operator="out" result="innerShadow" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="innerShadow" />
          </feMerge>
        </filter>
        {/* gridline pattern */}
        <pattern id="cs-sec-grid" width="20" height="20" patternUnits="userSpaceOnUse" x="30" y="38">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--il-stroke)" strokeWidth="0.3" strokeOpacity="0.05" />
        </pattern>
      </defs>

      {/* screen bezel */}
      <rect x="20" y="8" width="280" height="184" rx="16" fill="url(#cs-sec-bezel)" stroke="var(--il-stroke)" strokeWidth="1.8" strokeOpacity="0.75" />
      <rect x="22" y="10" width="276" height="180" rx="15" fill="none" stroke="white" strokeWidth="0.8" strokeOpacity="0.5" />
      {/* screen area */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="var(--il-paper)" filter="url(#cs-sec-inset)" />
      <rect x="30" y="38" width="260" height="144" fill="url(#cs-sec-grid)" />
      {/* glass glare */}
      <rect x="30" y="22" width="260" height="160" rx="8" fill="url(#cs-sec-glare)" />

      {/* window chrome */}
      <circle cx="44" cy="31" r="3.2" fill="var(--il-salmon)" />
      <circle cx="44" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="55" cy="31" r="3.2" fill="var(--il-kraft)" />
      <circle cx="55" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <circle cx="66" cy="31" r="3.2" fill="var(--il-mint)" />
      <circle cx="66" cy="31" r="3.2" fill="none" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.15" />
      <text x="160" y="34" textAnchor="middle" fontFamily="var(--mono)" fontSize="6.5" fill="var(--il-stroke)" opacity="0.3">auth-service</text>

      {/* ---- Parallax layer: screen contents ---- */}
      <g className={styles.plxInner}>
        {/* lock glyph with gradient + keyhole + shine */}
        <g>
          {/* lock shackle */}
          <path d="M148 50 V43 a12 12 0 0 1 24 0 V50" fill="none" stroke="var(--il-stroke)" strokeWidth="2" strokeOpacity="0.65" strokeLinecap="round" />
          {/* seam marks on shackle */}
          <line x1="150" y1="47" x2="150" y2="50" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.2" />
          <line x1="170" y1="47" x2="170" y2="50" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.2" />
          {/* lock body */}
          <rect x="143" y="50" width="34" height="26" rx="6" fill="url(#cs-sec-lockBody)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity="0.6" />
          {/* lock shine overlay */}
          <rect x="143" y="50" width="34" height="26" rx="6" fill="url(#cs-sec-lockShine)" />
          {/* inner bevel */}
          <rect x="145" y="52" width="30" height="1" rx="0.5" fill="white" opacity="0.2" />
          {/* keyhole */}
          <circle cx="160" cy="60" r="3" fill="var(--il-stroke)" opacity="0.5" />
          <rect x="158.5" y="61" width="3" height="6" rx="1.5" fill="var(--il-stroke)" opacity="0.4" />
          {/* keyhole shine */}
          <circle cx="159" cy="59" r="1" fill="white" opacity="0.3" />
        </g>

        {/* input field 1 — user */}
        <g>
          <rect x="58" y="86" width="204" height="24" rx="6" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.1" strokeOpacity="0.25" filter="url(#cs-sec-inputShadow)" />
          {/* label icon */}
          <circle cx="72" cy="98" r="4" fill="none" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.3" />
          <circle cx="72" cy="96.5" r="1.5" fill="var(--il-stroke)" opacity="0.2" />
          <path d="M68 101.5 Q72 100 76 101.5" fill="none" stroke="var(--il-stroke)" strokeWidth="0.7" strokeOpacity="0.2" />
          {/* label */}
          <text x="82" y="100" fontFamily="var(--mono)" fontSize="7.5" fill="var(--il-stroke)" opacity="0.35">user</text>
          {/* typed value placeholder */}
          <rect x="106" y="94" width="68" height="4" rx="2" fill="var(--il-stroke)" opacity="0.1" />
          <rect x="178" y="94" width="24" height="4" rx="2" fill="var(--il-stroke)" opacity="0.06" />
        </g>

        {/* input field 2 — password (dot-masked) with blinking caret */}
        <g>
          <rect x="58" y="118" width="204" height="24" rx="6" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.1" strokeOpacity="0.25" filter="url(#cs-sec-inputShadow)" />
          {/* lock mini icon */}
          <rect x="68" y="128" width="8" height="6" rx="1.5" fill="var(--il-stroke)" opacity="0.2" />
          <path d="M69.5 128 V126 a2.5 2.5 0 0 1 5 0 V128" fill="none" stroke="var(--il-stroke)" strokeWidth="0.7" strokeOpacity="0.25" />
          {/* label */}
          <text x="82" y="133" fontFamily="var(--mono)" fontSize="7.5" fill="var(--il-stroke)" opacity="0.35">pass</text>
          {/* password dots */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((d) => (
            <circle key={d} cx={108 + d * 10} cy="130" r="2.2" fill="var(--il-stroke)" opacity="0.3" />
          ))}
          {/* blinking caret */}
          <line x1="192" y1="124" x2="192" y2="136" stroke="var(--accent)" strokeWidth="1.5" strokeOpacity="0.8" strokeLinecap="round" className={styles.secCaret} />
        </g>

        {/* shield icon with gradient + checkmark */}
        <g>
          <path d="M56 164 L56 155 Q56 148 63 145 L70 142 Q77 146 77 155 L77 164 Q66.5 172 56 164Z" fill="url(#cs-sec-shield)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity="0.55" strokeLinejoin="round" />
          {/* shield inner glow */}
          <path d="M56 164 L56 155 Q56 148 63 145 L70 142 Q77 146 77 155 L77 164 Q66.5 172 56 164Z" fill="url(#cs-sec-shieldGlow)" />
          {/* inner bevel line */}
          <path d="M60 148 Q66.5 145 73 148" fill="none" stroke="white" strokeWidth="0.6" strokeOpacity="0.3" />
          {/* checkmark */}
          <polyline points="62,157 66,161 73,152" fill="none" stroke="white" strokeWidth="1.8" strokeOpacity="0.85" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* request -> response line */}
        <g>
          {/* dotted connection line */}
          <line x1="88" y1="158" x2="154" y2="158" stroke="var(--il-stroke)" strokeWidth="1.1" strokeOpacity="0.2" strokeLinecap="round" strokeDasharray="4 3" />
          {/* arrowhead */}
          <polyline points="148,153 157,158 148,163" fill="none" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity="0.35" strokeLinecap="round" strokeLinejoin="round" />
          {/* 200 response badge */}
          <rect x="162" y="150" width="32" height="16" rx="5" fill="var(--il-mint)" opacity="0.35" />
          <rect x="162" y="150" width="32" height="16" rx="5" fill="none" stroke="var(--il-mint)" strokeWidth="0.7" strokeOpacity="0.4" />
          <text x="178" y="161" textAnchor="middle" fontFamily="var(--mono)" fontSize="7.5" fontWeight="600" fill="var(--il-stroke)" opacity="0.55">200</text>
        </g>

        {/* status dot — authenticated with glow */}
        <g>
          <circle cx="210" cy="158" r="8" fill="url(#cs-sec-statusGlow)" />
          <circle cx="210" cy="158" r="4" fill="var(--il-mint)" opacity="0.2" className={styles.secStatusOuter} />
          <circle cx="210" cy="158" r="2.5" fill="var(--il-mint)" className={styles.secStatusDot} />
          {/* label */}
          <text x="222" y="161" fontFamily="var(--mono)" fontSize="6" fill="var(--il-stroke)" opacity="0.35">OK</text>
        </g>

        {/* bottom caption */}
        <rect x="232" y="156" width="44" height="4" rx="2" fill="var(--il-stroke)" opacity="0.08" />
        <rect x="232" y="164" width="28" height="4" rx="2" fill="var(--il-stroke)" opacity="0.05" />

        {/* dotted texture */}
        {[0, 8, 16, 24, 32, 40, 48].map((dx, i) => (
          <circle key={i} cx={40 + dx} cy="176" r="0.6" fill="var(--il-stroke)" opacity="0.07" />
        ))}
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- */

const subjects = [
  {
    key: "ai",
    title: (
      <>
        Ethereum <em>Sepolia</em>
      </>
    ),
    face: "var(--ai-face)",
    desc: "A Uniswap v4 beforeSwap hook calls the local BNN. Only an allow verdict passes; risk or defer reverts the whole swap atomically.",
    cta: "Try the guarded swap",
    ctaLabel: "Try the guarded swap",
    href: "/demos/gate",
    Illustration: AIIllustration,
    revealClass: "io-reveal",
  },
  {
    key: "quant",
    title: (
      <>
        <em>Hedera</em> agent
      </>
    ),
    face: "var(--quant-face)",
    desc: "An off-chain agent, gated by the same integer BNN, executes a bounded SaucerSwap action — with spend caps, allowlisted routes, and operator approval.",
    cta: "Agent guardrails",
    ctaLabel: "Agent guardrails",
    href: "/demos/agent",
    Illustration: QuantIllustration,
    revealClass: "io-reveal io-reveal-2",
  },
  {
    key: "sec",
    title: (
      <>
        ENS <em>+ HCS</em>
      </>
    ),
    face: "var(--sec-face)",
    desc: "ENS records resolve the live contracts and endpoints; HCS records every decision, receipt, and cost. Discovery drives the app — nothing hardcoded.",
    cta: "Open ENS discovery",
    ctaLabel: "Open ENS discovery",
    href: "/demos/discovery",
    Illustration: SecurityIllustration,
    testnet: true,
    revealClass: "io-reveal io-reveal-3",
  },
];

export default function CourseStart() {
  return (
    <section id="start" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        <Parallax className={styles.headerWrap}>
          <div className={styles.header}>
            <p className="io-eyebrow io-reveal">Live today</p>
            <h2 className="io-center io-reveal io-reveal-2">
              Reference models, already <em>on-chain</em>.
            </h2>
            <p className="io-lead io-center io-reveal io-reveal-3">
              Before opening uploads, we run our own models on the same stack. One risk model gives byte-identical answers on Ethereum and Hedera, with no backend, no floating point and no feature oracle.
            </p>
          </div>
        </Parallax>

        <div className={styles.gridWrap}>
          <div className="io-glow" />
          <div className={styles.grid}>
            {subjects.map((s, i) => (
              <Parallax
                key={s.key}
                className={`${styles.card} ${i === 2 ? styles.cardFull : ""} ${s.revealClass}`}
              >
                <div className={styles.ilPanel} style={{ background: s.face }}>
                  <s.Illustration />
                </div>
                <div className={styles.body}>
                  <div className={styles.titleRow}>
                    <h3>{s.title}</h3>
                    {s.testnet && <span className="io-pill">testnet</span>}
                  </div>
                  <p className={styles.desc}>{s.desc}</p>
                  <a href={s.href} className={styles.cta} aria-label={s.ctaLabel}>
                    {s.cta} <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>
              </Parallax>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
