import Parallax from "@/components/Parallax";
import styles from "./Hero.module.css";

/* ------------------------------------------------------------------ */
/*  SVG Defs — shared gradients, filters, patterns (all hx- prefixed) */
/* ------------------------------------------------------------------ */
function HeroDefs() {
  return (
    <defs>
      {/* ---- card gradients ---- */}
      <linearGradient id="hx-salmonGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#EFC4BC" />
        <stop offset="100%" stopColor="#D9A69C" />
      </linearGradient>
      <linearGradient id="hx-lavGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D6CDEF" />
        <stop offset="100%" stopColor="#B9ACD8" />
      </linearGradient>
      <linearGradient id="hx-mintGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#CEE4D2" />
        <stop offset="100%" stopColor="#A8C4AD" />
      </linearGradient>
      <linearGradient id="hx-kraftGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ECDEBB" />
        <stop offset="100%" stopColor="#D4BF94" />
      </linearGradient>
      <linearGradient id="hx-kraftGrad2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ECDEBB" />
        <stop offset="100%" stopColor="#D4BF94" />
      </linearGradient>

      {/* ---- accent / bar gradients ---- */}
      <linearGradient id="hx-accentGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FF7A45" />
        <stop offset="100%" stopColor="#FF5A1F" />
      </linearGradient>
      <linearGradient id="hx-blueGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#5B8FE8" />
        <stop offset="100%" stopColor="#2F6BD8" />
      </linearGradient>
      <linearGradient id="hx-purpleGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9B75E8" />
        <stop offset="100%" stopColor="#7B4FD3" />
      </linearGradient>
      <linearGradient id="hx-greenGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3CAA72" />
        <stop offset="100%" stopColor="#23885A" />
      </linearGradient>
      <linearGradient id="hx-tealGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9BC3C5" />
        <stop offset="100%" stopColor="#6E9B9D" />
      </linearGradient>

      {/* ---- chart area fill ---- */}
      <linearGradient id="hx-areaFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
        <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
      </linearGradient>
      <linearGradient id="hx-areaFillBlue" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="var(--blue)" stopOpacity="0.18" />
        <stop offset="100%" stopColor="var(--blue)" stopOpacity="0.01" />
      </linearGradient>

      {/* ---- dial glass radial ---- */}
      <radialGradient id="hx-dialGlass" cx="40%" cy="35%" r="60%">
        <stop offset="0%" stopColor="#fff" stopOpacity="0.5" />
        <stop offset="60%" stopColor="#fff" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#000" stopOpacity="0.04" />
      </radialGradient>

      {/* ---- inner shadow filter ---- */}
      <filter id="hx-innerShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="blur" />
        <feOffset dx="0" dy="2" result="offsetBlur" />
        <feComposite in="offsetBlur" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1" result="shadowDiff" />
        <feFlood floodColor="#000" floodOpacity="0.12" result="color" />
        <feComposite in="color" in2="shadowDiff" operator="in" result="shadow" />
        <feComposite in="shadow" in2="SourceGraphic" operator="over" />
      </filter>

      {/* ---- bevel highlight filter ---- */}
      <filter id="hx-bevel" x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="blur" />
        <feOffset dx="0" dy="-1" result="offsetBlur" />
        <feComposite in="offsetBlur" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1" result="diff" />
        <feFlood floodColor="#fff" floodOpacity="0.3" result="color" />
        <feComposite in="color" in2="diff" operator="in" result="highlight" />
        <feComposite in="highlight" in2="SourceGraphic" operator="over" />
      </filter>

      {/* ---- paper texture ---- */}
      <filter id="hx-paperNoise" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" result="noise" />
        <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
        <feComposite in="gray" in2="SourceGraphic" operator="in" result="clipped" />
        <feBlend in="clipped" in2="SourceGraphic" mode="soft-light" />
      </filter>

      {/* ---- glow node filter ---- */}
      <filter id="hx-glowNode" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      {/* ---- kraft grain pattern ---- */}
      <pattern id="hx-grainPat" width="4" height="4" patternUnits="userSpaceOnUse">
        <rect width="4" height="4" fill="transparent" />
        <circle cx="1" cy="1" r="0.4" fill="var(--il-stroke)" opacity="0.06" />
        <circle cx="3" cy="3" r="0.3" fill="var(--il-stroke)" opacity="0.04" />
      </pattern>

      {/* ---- dotted grid pattern ---- */}
      <pattern id="hx-dotGrid" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="6" r="0.8" fill="var(--il-stroke)" opacity="0.1" />
      </pattern>

      {/* ---- stitching pattern ---- */}
      <pattern id="hx-stitch" width="8" height="2" patternUnits="userSpaceOnUse">
        <line x1="0" y1="1" x2="4" y2="1" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.3" strokeLinecap="round" />
      </pattern>

      {/* ---- stripe for magnetic stripe ---- */}
      <linearGradient id="hx-magStripe" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#2A2825" stopOpacity="0.65" />
        <stop offset="15%" stopColor="#3D3A35" stopOpacity="0.75" />
        <stop offset="30%" stopColor="#2A2825" stopOpacity="0.7" />
        <stop offset="50%" stopColor="#3D3A35" stopOpacity="0.8" />
        <stop offset="70%" stopColor="#2A2825" stopOpacity="0.65" />
        <stop offset="85%" stopColor="#3D3A35" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#2A2825" stopOpacity="0.7" />
      </linearGradient>

      {/* ---- sheen gradient ---- */}
      <linearGradient id="hx-sheenGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#fff" stopOpacity="0" />
        <stop offset="40%" stopColor="#fff" stopOpacity="0.15" />
        <stop offset="60%" stopColor="#fff" stopOpacity="0.15" />
        <stop offset="100%" stopColor="#fff" stopOpacity="0" />
      </linearGradient>

      {/* ---- clip for sheen on pass card ---- */}
      <clipPath id="hx-passClip">
        <rect x="10" y="0" width="160" height="115" rx="14" />
      </clipPath>
    </defs>
  );
}

/* ------------------------------------------------------------------ */
/*  Left illustration – fanned study cards with detailed motifs + tray */
/* ------------------------------------------------------------------ */
function StudyCards() {
  return (
    <div className={`io-illus ${styles.sideIllus} ${styles.leftIllus} ${styles.leftFloat} ${styles.clusterWrap}`}>
      <svg
        viewBox="0 0 320 370"
        width="100%"
        aria-hidden="true"
        focusable="false"
        className={styles.illusSvg}
      >
        <HeroDefs />

        {/* === BACKGROUND LAYER: card 3 (mint) — text lines motif === */}
        <g className={styles.driftBg} transform="rotate(-8 160 180)">
          {/* card base */}
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-mintGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".85" />
          {/* paper texture overlay */}
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-grainPat)" />
          {/* top bevel highlight */}
          <rect x="60" y="49" width="192" height="4" rx="2"
            fill="#fff" opacity="0.2" />
          {/* tab cutout */}
          <rect x="62" y="48" width="40" height="14" rx="5"
            fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1" strokeOpacity=".3" />
          <rect x="66" y="52" width="12" height="2" rx="1"
            fill="var(--il-stroke)" opacity="0.15" />

          {/* text lines motif */}
          <line x1="84" y1="110" x2="186" y2="110" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".28" strokeLinecap="round" />
          <line x1="84" y1="126" x2="210" y2="126" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".28" strokeLinecap="round" />
          <line x1="84" y1="142" x2="176" y2="142" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".28" strokeLinecap="round" />
          {/* highlighted line */}
          <rect x="82" y="153" width="118" height="12" rx="3"
            fill="var(--accent)" opacity="0.14" />
          <line x1="84" y1="159" x2="196" y2="159" stroke="var(--accent)" strokeWidth="1.6" strokeOpacity=".5" strokeLinecap="round" />
          <line x1="84" y1="176" x2="192" y2="176" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".2" strokeLinecap="round" />
          <line x1="84" y1="192" x2="162" y2="192" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".18" strokeLinecap="round" />
          <line x1="84" y1="208" x2="204" y2="208" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".15" strokeLinecap="round" />
          {/* margin line */}
          <line x1="78" y1="90" x2="78" y2="230" stroke="var(--accent)" strokeWidth="0.6" strokeOpacity=".2" strokeDasharray="3 3" />
          {/* bottom edge shadow */}
          <rect x="62" y="284" width="188" height="4" rx="2"
            fill="var(--il-stroke)" opacity="0.06" />
        </g>

        {/* === MID LAYER: card 2 (lavender) — bar chart motif === */}
        <g className={styles.driftMid} transform="rotate(3 160 180)">
          {/* card base */}
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-lavGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".85" />
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-grainPat)" />
          {/* top bevel */}
          <rect x="60" y="49" width="192" height="4" rx="2"
            fill="#fff" opacity="0.18" />
          {/* tab cutout */}
          <rect x="120" y="48" width="44" height="14" rx="5"
            fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1" strokeOpacity=".3" />

          {/* gridlines */}
          {[135, 155, 175, 195, 215].map((y, i) => (
            <line key={`grid-${i}`}
              x1="82" y1={y} x2="210" y2={y}
              stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity=".12"
              strokeDasharray="2 4" />
          ))}

          {/* gradient bars */}
          <rect x="88" y="180" width="22" height="40" rx="4" fill="url(#hx-tealGrad)" opacity="0.7" />
          <rect x="88" y="181" width="22" height="3" rx="1.5" fill="#fff" opacity="0.15" />

          <rect x="118" y="155" width="22" height="65" rx="4" fill="url(#hx-blueGrad)" opacity="0.7" />
          <rect x="118" y="156" width="22" height="3" rx="1.5" fill="#fff" opacity="0.15" />

          <rect x="148" y="138" width="22" height="82" rx="4" fill="url(#hx-purpleGrad)" opacity="0.7" />
          <rect x="148" y="139" width="22" height="3" rx="1.5" fill="#fff" opacity="0.15" />

          <rect x="178" y="162" width="22" height="58" rx="4" fill="url(#hx-accentGrad)" opacity="0.7" />
          <rect x="178" y="163" width="22" height="3" rx="1.5" fill="#fff" opacity="0.15" />

          {/* baseline */}
          <line x1="82" y1="224" x2="210" y2="224" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".35" strokeLinecap="round" />
          {/* tick labels */}
          {[94, 124, 154, 184].map((x, i) => (
            <rect key={`tlbl-${i}`} x={x} y="228" width="12" height="2" rx="1"
              fill="var(--il-stroke)" opacity="0.15" />
          ))}

          {/* Y axis labels */}
          {[140, 160, 180, 200].map((y, i) => (
            <rect key={`ylbl-${i}`} x="68" y={y} width="10" height="2" rx="1"
              fill="var(--il-stroke)" opacity="0.12" />
          ))}

          {/* bottom edge shadow */}
          <rect x="62" y="284" width="188" height="4" rx="2"
            fill="var(--il-stroke)" opacity="0.06" />
        </g>

        {/* === FOREGROUND LAYER: card 1 (salmon) — node graph motif === */}
        <g className={styles.driftFg} transform="rotate(-2 160 180)">
          {/* card body */}
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-salmonGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".85" />
          <rect x="58" y="48" width="196" height="244" rx="18"
            fill="url(#hx-grainPat)" />
          {/* top bevel */}
          <rect x="60" y="49" width="192" height="4" rx="2"
            fill="#fff" opacity="0.22" />
          {/* tab cutout */}
          <rect x="192" y="48" width="44" height="14" rx="5"
            fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1" strokeOpacity=".3" />

          {/* node graph — edges first */}
          <line x1="112" y1="130" x2="176" y2="148" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="176" y1="148" x2="148" y2="200" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="112" y1="130" x2="148" y2="200" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="176" y1="148" x2="210" y2="195" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="112" y1="130" x2="92" y2="170" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="92" y1="170" x2="148" y2="200" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".25" strokeLinecap="round" />

          {/* flow dots on edges */}
          <circle cx="144" cy="139" r="1.8" fill="var(--accent)" opacity="0.5">
            <animate attributeName="opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />
          </circle>
          <circle cx="162" cy="174" r="1.8" fill="var(--accent)" opacity="0.4">
            <animate attributeName="opacity" values="0.4;0.9;0.4" dur="2.5s" repeatCount="indefinite" />
          </circle>
          <circle cx="130" cy="165" r="1.5" fill="var(--accent)" opacity="0.35">
            <animate attributeName="opacity" values="0.35;0.85;0.35" dur="3s" repeatCount="indefinite" />
          </circle>

          {/* nodes with bevels */}
          {/* node 1 — regular */}
          <circle cx="112" cy="130" r="10" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".6" />
          <ellipse cx="110" cy="127" rx="5" ry="3" fill="#fff" opacity="0.3" />

          {/* node 2 — ACCENT glowing node */}
          <circle cx="176" cy="148" r="11" fill="var(--accent)" filter="url(#hx-glowNode)" className={styles.accentNode} />
          <circle cx="176" cy="148" r="11" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".5" fill="none" />
          <ellipse cx="174" cy="145" rx="5" ry="3" fill="#fff" opacity="0.35" />

          {/* node 3 */}
          <circle cx="148" cy="200" r="9" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".6" />
          <ellipse cx="146" cy="197" rx="4" ry="2.5" fill="#fff" opacity="0.3" />

          {/* node 4 */}
          <circle cx="210" cy="195" r="8" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".6" />
          <ellipse cx="208" cy="193" rx="3.5" ry="2" fill="#fff" opacity="0.3" />

          {/* node 5 */}
          <circle cx="92" cy="170" r="7" fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".5" />
          <ellipse cx="90" cy="168" rx="3" ry="2" fill="#fff" opacity="0.2" />

          {/* card edge shadow */}
          <rect x="62" y="284" width="188" height="5" rx="2.5"
            fill="var(--il-stroke)" opacity="0.07" />
        </g>

        {/* === TOP LAYER: kraft index tray === */}
        <g className={styles.driftTop} transform="translate(52, 298)">
          {/* tray body */}
          <rect x="0" y="0" width="210" height="50" rx="12"
            fill="url(#hx-kraftGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.5" strokeOpacity=".6" />
          {/* grain overlay */}
          <rect x="0" y="0" width="210" height="50" rx="12"
            fill="url(#hx-grainPat)" />
          {/* seam line */}
          <line x1="10" y1="25" x2="200" y2="25"
            stroke="var(--il-stroke)" strokeWidth="0.7" strokeOpacity=".15"
            strokeDasharray="6 3" strokeLinecap="round" />
          {/* inner shadow at top */}
          <rect x="4" y="2" width="202" height="8" rx="4"
            fill="var(--il-stroke)" opacity="0.05" />

          {/* tabbed index cards */}
          <rect x="18" y="-14" width="52" height="26" rx="7"
            fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1.2" strokeOpacity=".45" />
          <rect x="24" y="-8" width="18" height="2" rx="1"
            fill="var(--il-stroke)" opacity="0.15" />
          <rect x="24" y="-3" width="12" height="2" rx="1"
            fill="var(--il-stroke)" opacity="0.1" />

          <rect x="80" y="-16" width="52" height="28" rx="7"
            fill="var(--card-2)" stroke="var(--il-stroke)"
            strokeWidth="1.2" strokeOpacity=".45" />
          <rect x="86" y="-10" width="20" height="2" rx="1"
            fill="var(--il-stroke)" opacity="0.15" />
          <rect x="86" y="-5" width="14" height="2" rx="1"
            fill="var(--il-stroke)" opacity="0.1" />

          <rect x="142" y="-12" width="48" height="24" rx="7"
            fill="var(--il-mint)" stroke="var(--il-stroke)"
            strokeWidth="1.2" strokeOpacity=".35" opacity="0.6" />

          {/* shadow below the tray */}
          <ellipse cx="105" cy="56" rx="90" ry="6"
            fill="var(--il-stroke)" opacity="0.06" />
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Right illustration – instrument panel + pass card                  */
/* ------------------------------------------------------------------ */
function InstrumentPanel() {
  /* Tick marks for the dial */
  const ticks = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  /* Line chart data points (x,y) */
  const lineData = [
    [140, 100], [155, 82], [170, 92], [185, 65], [200, 72], [215, 55], [230, 62], [245, 58]
  ];
  const lineStr = lineData.map(p => p.join(",")).join(" ");
  /* Area fill path */
  const areaPath = `M${lineData[0][0]},112 L${lineData.map(p => `${p[0]},${p[1]}`).join(" L")} L${lineData[lineData.length - 1][0]},112 Z`;

  return (
    <div className={`io-illus ${styles.sideIllus} ${styles.rightIllus} ${styles.rightFloat} ${styles.clusterWrap}`}>
      <svg
        viewBox="0 0 320 370"
        width="100%"
        aria-hidden="true"
        focusable="false"
        className={styles.illusSvg}
      >
        <HeroDefs />

        {/* === BACKGROUND LAYER: main kraft panel board === */}
        <g className={styles.driftBg}>
          {/* board body */}
          <rect x="16" y="12" width="280" height="194" rx="18"
            fill="url(#hx-kraftGrad2)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".85" />
          {/* kraft grain */}
          <rect x="16" y="12" width="280" height="194" rx="18"
            fill="url(#hx-grainPat)" />
          {/* inner bevel highlight */}
          <rect x="18" y="13" width="276" height="5" rx="2.5"
            fill="#fff" opacity="0.15" />

          {/* faint dotted texture */}
          <rect x="16" y="12" width="280" height="194" rx="18"
            fill="url(#hx-dotGrid)" opacity="0.6" />

          {/* pinned corners / screws */}
          {[[32, 26], [280, 26], [32, 192], [280, 192]].map(([cx, cy], i) => (
            <g key={`screw-${i}`}>
              <circle cx={cx} cy={cy} r="5" fill="var(--il-stroke)" fillOpacity="0.08" />
              <circle cx={cx} cy={cy} r="3.5" fill="var(--il-paper)" stroke="var(--il-stroke)"
                strokeWidth="1" strokeOpacity=".35" />
              <line x1={cx - 2} y1={cy} x2={cx + 2} y2={cy}
                stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
              <line x1={cx} y1={cy - 2} x2={cx} y2={cy + 2}
                stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
              {/* specular */}
              <ellipse cx={cx - 1} cy={cy - 1} rx="1.5" ry="1" fill="#fff" opacity="0.3" />
            </g>
          ))}
        </g>

        {/* === MID LAYER: dial / gauge === */}
        <g className={styles.driftMid}>
          {/* dial outer ring */}
          <circle cx="75" cy="82" r="34" fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".6" />
          {/* glass reflective gradient */}
          <circle cx="75" cy="82" r="32" fill="url(#hx-dialGlass)" />
          {/* inner ring */}
          <circle cx="75" cy="82" r="27" fill="none" stroke="var(--il-stroke)"
            strokeWidth="0.8" strokeOpacity=".15" />

          {/* tick marks — 12 marks, every 30deg */}
          {ticks.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const isMajor = deg % 90 === 0;
            const r1 = isMajor ? 22 : 24;
            const r2 = 28;
            const x1 = 75 + r1 * Math.cos(rad);
            const y1 = 82 + r1 * Math.sin(rad);
            const x2 = 75 + r2 * Math.cos(rad);
            const y2 = 82 + r2 * Math.sin(rad);
            return (
              <line key={`dtick-${deg}`}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="var(--il-stroke)" strokeWidth={isMajor ? 1.5 : 0.8}
                strokeOpacity={isMajor ? 0.5 : 0.25} strokeLinecap="round" />
            );
          })}

          {/* dial hand with tick animation */}
          <g className={styles.dialHand}>
            <line x1="75" y1="82" x2="92" y2="62"
              stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
            {/* hand shadow */}
            <line x1="75" y1="83" x2="92" y2="63"
              stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".08" strokeLinecap="round" />
          </g>
          {/* center pin */}
          <circle cx="75" cy="82" r="4" fill="var(--accent)" />
          <ellipse cx="74" cy="80" rx="2" ry="1.2" fill="#fff" opacity="0.4" />

          {/* glass edge highlight */}
          <ellipse cx="68" cy="68" rx="12" ry="6" fill="#fff" opacity="0.08"
            transform="rotate(-30 68 68)" />
        </g>

        {/* === MID LAYER: line chart === */}
        <g className={styles.driftMid}>
          {/* baseline */}
          <line x1="136" y1="112" x2="252" y2="112"
            stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".2" strokeLinecap="round" />
          {/* Y gridlines */}
          {[65, 78, 92].map((y, i) => (
            <line key={`ygrid-${i}`}
              x1="136" y1={y} x2="252" y2={y}
              stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".1"
              strokeDasharray="3 4" />
          ))}

          {/* area gradient fill */}
          <path d={areaPath} fill="url(#hx-areaFill)" />

          {/* line */}
          <polyline points={lineStr} fill="none"
            stroke="var(--accent)" strokeWidth="2" strokeOpacity=".7"
            strokeLinecap="round" strokeLinejoin="round" />

          {/* chart dots with outlines */}
          {lineData.map(([cx, cy], i) => (
            <g key={`lcd-${i}`}>
              <circle cx={cx} cy={cy} r="3.5"
                fill={i === 3 ? "var(--accent)" : "var(--il-paper)"}
                stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".45" />
              {i === 3 && (
                <circle cx={cx} cy={cy} r="6" fill="none"
                  stroke="var(--accent)" strokeWidth="1" strokeOpacity=".25" />
              )}
              {/* specular dot */}
              <circle cx={cx - 1} cy={cy - 1} r="1" fill="#fff" opacity="0.3" />
            </g>
          ))}
        </g>

        {/* === MID LAYER: distribution bars === */}
        <g className={styles.driftMid} transform="translate(130, 128)">
          {/* gridlines behind bars */}
          {[0, 14, 28, 42].map((y, i) => (
            <line key={`dbg-${i}`}
              x1="0" y1={y} x2="115" y2={y}
              stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".08"
              strokeDasharray="2 3" />
          ))}

          {[
            { h: 30, fill: "url(#hx-tealGrad)" },
            { h: 50, fill: "url(#hx-blueGrad)" },
            { h: 40, fill: "url(#hx-purpleGrad)" },
            { h: 56, fill: "url(#hx-accentGrad)" },
            { h: 24, fill: "url(#hx-greenGrad)" },
            { h: 44, fill: "url(#hx-tealGrad)" },
            { h: 34, fill: "url(#hx-blueGrad)" },
          ].map(({ h, fill }, i) => (
            <g key={`db-${i}`}>
              <rect x={i * 16} y={56 - h} width="11" height={h} rx="3"
                fill={fill} opacity="0.65" />
              {/* top bevel */}
              <rect x={i * 16} y={56 - h + 1} width="11" height="3" rx="1.5"
                fill="#fff" opacity="0.12" />
            </g>
          ))}
          {/* baseline */}
          <line x1="0" y1="58" x2="115" y2="58"
            stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".2" />
        </g>

        {/* === FOREGROUND LAYER: hanging pass card === */}
        <g className={styles.driftFg} transform="translate(48, 220)">
          {/* lanyard cord */}
          <path d="M90,-20 Q92,-8 90,0" fill="none"
            stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".35"
            strokeLinecap="round" />
          {/* stitching on lanyard */}
          <line x1="88" y1="-18" x2="88" y2="0"
            stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity=".15"
            strokeDasharray="2 2" />
          <line x1="92" y1="-18" x2="92" y2="0"
            stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity=".15"
            strokeDasharray="2 2" />
          {/* clip ring */}
          <circle cx="90" cy="-20" r="5" fill="none"
            stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".4" />
          <ellipse cx="89" cy="-22" rx="2" ry="1.2" fill="#fff" opacity="0.2" />

          {/* card body */}
          <rect x="10" y="0" width="160" height="115" rx="14"
            fill="var(--il-paper)" stroke="var(--il-stroke)"
            strokeWidth="1.6" strokeOpacity=".75" />
          {/* inner shadow at top */}
          <rect x="14" y="2" width="152" height="6" rx="3"
            fill="var(--il-stroke)" opacity="0.04" />
          {/* card edge bevel */}
          <rect x="12" y="1" width="156" height="3" rx="1.5"
            fill="#fff" opacity="0.2" />

          {/* hole punch */}
          <circle cx="90" cy="12" r="5" fill="var(--paper-2)" stroke="var(--il-stroke)"
            strokeWidth="1" strokeOpacity=".25" />
          <ellipse cx="89" cy="11" rx="2.5" ry="1.5" fill="#fff" opacity="0.15" />

          {/* magnetic stripe */}
          <rect x="10" y="88" width="160" height="14" rx="0"
            fill="url(#hx-magStripe)" />
          {/* stripe edge lines */}
          <line x1="10" y1="88" x2="170" y2="88"
            stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".2" />
          <line x1="10" y1="102" x2="170" y2="102"
            stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".15" />

          {/* sheen sweep across card */}
          <g clipPath="url(#hx-passClip)">
            <rect className={styles.sheenBar} x="-40" y="-5" width="40" height="130" rx="4"
              fill="url(#hx-sheenGrad)" opacity="0.6" />
          </g>

          {/* flip number tile 1 */}
          <rect x="26" y="30" width="46" height="52" rx="8"
            fill="url(#hx-kraftGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.3" strokeOpacity=".5" />
          <rect x="28" y="31" width="42" height="4" rx="2"
            fill="#fff" opacity="0.12" />
          <text x="49" y="68" textAnchor="middle" fontFamily="var(--dot)" fontSize="28"
            fontWeight="800" fill="var(--il-stroke)" fillOpacity=".75">0x</text>
          {/* seam line */}
          <line x1="26" y1="56" x2="72" y2="56"
            stroke="var(--il-stroke)" strokeWidth=".9" strokeOpacity=".2" />
          {/* shadow under seam */}
          <line x1="28" y1="57" x2="70" y2="57"
            stroke="var(--il-stroke)" strokeWidth=".5" strokeOpacity=".08" />

          {/* flip number tile 2 */}
          <rect x="82" y="30" width="46" height="52" rx="8"
            fill="url(#hx-kraftGrad)" stroke="var(--il-stroke)"
            strokeWidth="1.3" strokeOpacity=".5" />
          <rect x="84" y="31" width="42" height="4" rx="2"
            fill="#fff" opacity="0.12" />
          <text x="105" y="68" textAnchor="middle" fontFamily="var(--dot)" fontSize="28"
            fontWeight="800" fill="var(--il-stroke)" fillOpacity=".75">00</text>
          <line x1="82" y1="56" x2="128" y2="56"
            stroke="var(--il-stroke)" strokeWidth=".9" strokeOpacity=".2" />
          <line x1="84" y1="57" x2="126" y2="57"
            stroke="var(--il-stroke)" strokeWidth=".5" strokeOpacity=".08" />

          {/* spinning pinwheel */}
          <g transform="translate(148, 50)">
            <g className={styles.pinwheelSpin}>
              <g fill="var(--accent)" fillOpacity=".65">
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(90)" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(180)" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(270)" />
              </g>
              {/* pinwheel pin highlights */}
              <circle cx="0" cy="-8" r="0.8" fill="#fff" opacity="0.3" />
              <circle cx="8" cy="0" r="0.8" fill="#fff" opacity="0.2" />
            </g>
            {/* center pin */}
            <circle cx="0" cy="0" r="2.5" fill="var(--il-paper)" stroke="var(--il-stroke)"
              strokeWidth="1" strokeOpacity=".4" />
            <ellipse cx="-0.5" cy="-0.5" rx="1" ry="0.7" fill="#fff" opacity="0.3" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mobile compact illustration                                        */
/* ------------------------------------------------------------------ */
function MobileIllus() {
  return (
    <div className={`io-illus ${styles.mobileIllus}`}>
      <svg
        viewBox="0 0 260 120"
        width="100%"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id="hx-mobSalmon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EFC4BC" />
            <stop offset="100%" stopColor="#D9A69C" />
          </linearGradient>
          <linearGradient id="hx-mobLav" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D6CDEF" />
            <stop offset="100%" stopColor="#B9ACD8" />
          </linearGradient>
          <linearGradient id="hx-mobMint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CEE4D2" />
            <stop offset="100%" stopColor="#A8C4AD" />
          </linearGradient>
          <linearGradient id="hx-mobKraft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ECDEBB" />
            <stop offset="100%" stopColor="#D4BF94" />
          </linearGradient>
          <radialGradient id="hx-mobGlass" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.03" />
          </radialGradient>
        </defs>

        {/* three mini overlapping cards */}
        <g transform="rotate(-6 130 55)">
          <rect x="10" y="12" width="78" height="86" rx="12"
            fill="url(#hx-mobMint)" stroke="var(--il-stroke)"
            strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="12" y="13" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          {/* text lines */}
          <line x1="22" y1="40" x2="62" y2="40" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".2" strokeLinecap="round" />
          <line x1="22" y1="50" x2="70" y2="50" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".2" strokeLinecap="round" />
          <rect x="20" y="56" width="38" height="6" rx="2" fill="var(--accent)" opacity="0.1" />
          <line x1="22" y1="59" x2="56" y2="59" stroke="var(--accent)" strokeWidth="1" strokeOpacity=".35" strokeLinecap="round" />
          <line x1="22" y1="68" x2="58" y2="68" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".15" strokeLinecap="round" />
        </g>

        <g transform="rotate(3 130 55)">
          <rect x="46" y="8" width="78" height="86" rx="12"
            fill="url(#hx-mobLav)" stroke="var(--il-stroke)"
            strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="48" y="9" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          {/* mini bars */}
          <rect x="58" y="52" width="10" height="22" rx="2" fill="var(--il-stroke)" fillOpacity=".15" />
          <rect x="72" y="42" width="10" height="32" rx="2" fill="var(--il-stroke)" fillOpacity=".2" />
          <rect x="86" y="48" width="10" height="26" rx="2" fill="var(--il-stroke)" fillOpacity=".17" />
          <line x1="54" y1="76" x2="102" y2="76" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".2" />
        </g>

        <g transform="rotate(-1 130 55)">
          <rect x="82" y="10" width="78" height="86" rx="12"
            fill="url(#hx-mobSalmon)" stroke="var(--il-stroke)"
            strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="84" y="11" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          {/* node graph */}
          <line x1="102" y1="40" x2="124" y2="52" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="124" y1="52" x2="110" y2="70" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round" />
          <line x1="102" y1="40" x2="110" y2="70" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".25" strokeLinecap="round" />
          <circle cx="102" cy="40" r="5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".5" />
          <circle cx="124" cy="52" r="6" fill="var(--accent)" opacity=".8" />
          <circle cx="124" cy="52" r="6" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".4" />
          <circle cx="110" cy="70" r="4.5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".5" />
        </g>

        {/* small instrument panel */}
        <rect x="175" y="14" width="72" height="78" rx="12"
          fill="url(#hx-mobKraft)" stroke="var(--il-stroke)"
          strokeWidth="1.4" strokeOpacity=".5" />
        <rect x="177" y="15" width="68" height="3" rx="1.5" fill="#fff" opacity="0.1" />
        {/* mini dial */}
        <circle cx="200" cy="42" r="16" fill="var(--il-paper)" stroke="var(--il-stroke)"
          strokeWidth="1" strokeOpacity=".45" />
        <circle cx="200" cy="42" r="14" fill="url(#hx-mobGlass)" />
        {/* ticks */}
        {[0, 90, 180, 270].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <line key={`mt-${deg}`}
              x1={200 + 11 * Math.cos(rad)} y1={42 + 11 * Math.sin(rad)}
              x2={200 + 14 * Math.cos(rad)} y2={42 + 14 * Math.sin(rad)}
              stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" strokeLinecap="round" />
          );
        })}
        <line x1="200" y1="42" x2="209" y2="34" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="200" cy="42" r="2.5" fill="var(--accent)" />
        <ellipse cx="199" cy="41" rx="1.2" ry="0.8" fill="#fff" opacity="0.35" />

        {/* mini bars */}
        <rect x="225" y="34" width="6" height="12" rx="1.5" fill="var(--il-stroke)" fillOpacity=".12" />
        <rect x="233" y="30" width="6" height="16" rx="1.5" fill="var(--il-stroke)" fillOpacity=".16" />

        {/* mini line chart */}
        <polyline points="182,72 190,66 198,70 206,62 214,65 222,60 230,64"
          fill="none" stroke="var(--accent)" strokeWidth="1.2" strokeOpacity=".5"
          strokeLinecap="round" strokeLinejoin="round" />
        <line x1="180" y1="78" x2="232" y2="78"
          stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity=".15" />
      </svg>
    </div>
  );
}

/* ================================================================== */
/*  Hero                                                               */
/* ================================================================== */
export default function Hero() {
  return (
    <section id="top" className={`io-section ${styles.hero}`}>
      <div className="io-container">
        <Parallax className={styles.heroInner}>
          {/* Soft radial glow behind the hero */}
          <div className="io-glow" />

          {/* Mobile-only small illustration */}
          <MobileIllus />

          <div className={styles.row}>
            {/* Left illustration — study cards */}
            <StudyCards />

            {/* Center text block */}
            <div className={styles.center}>
              <span className={`io-eyebrow io-reveal ${styles.eyebrow}`}>
                Integer-only BNN &middot; on-chain inference
              </span>

              <h1 className={`${styles.headline} io-reveal io-reveal-2`}>
                Run the <span className="io-doto">model</span>
                <br />
                <em>on&#8209;chain</em>
              </h1>

              <p className={`io-lead io-center io-reveal io-reveal-3 ${styles.sub}`}>
                onchAIn runs an integer-only binary neural network inside the
                contract itself, reading authenticated model bytes from chain.
                The same verdict gates a Uniswap&nbsp;v4 swap on Sepolia and a
                risk-gated agent action on Hedera.
              </p>

              <div className={`${styles.ctas} io-reveal io-reveal-4`}>
                <a className="io-btn io-btn--primary" href="#how">
                  See the determinism
                </a>
                <a
                  className={styles.seeLesson}
                  href="#start"
                  aria-label="The three surfaces"
                >
                  The three surfaces &rarr;
                </a>
              </div>

              <p className={`io-small io-center io-reveal io-reveal-4 ${styles.sub}`}
                style={{ marginTop: '-8px', opacity: 0.7 }}>
                Testnet prototype &middot; synthetic admitted inputs &middot; off-chain agent for signing, scheduling &amp;&nbsp;audit
              </p>
            </div>

            {/* Right illustration — instrument panel */}
            <InstrumentPanel />
          </div>
        </Parallax>
      </div>
    </section>
  );
}
