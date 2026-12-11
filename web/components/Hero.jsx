import Parallax from "@/components/Parallax";
import { RECOGNITION_LABEL } from "@/lib/site";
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
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

/* Deterministic 1-bit weight pattern, so server and client render the same. */
const WEIGHT_BITS = [
  "10110100", "01101011", "11010010", "00111101", "10100110",
  "01011001", "11100101", "10011010", "01110110",
];
const INPUT_BITS = ["1011010", "0110011"];

/* Point on a circle, with angles in degrees clockwise from 3 o'clock. */
function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}
function arc(cx, cy, r, from, to) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${large} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
}

/* A card's base: body, grain, top bevel, a paper tab and an edge shadow. */
function CardBase({ x = 46, y, w = 228, h = 196, fill, tabX, tabW = 44, bevel = 0.2 }) {
  return (
    <>
      <rect x={x + 2} y={y + 4} width={w} height={h} rx="18" fill="var(--il-stroke)" opacity="0.06" />
      <rect x={x} y={y} width={w} height={h} rx="18"
        fill={fill} stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".85" />
      <rect x={x} y={y} width={w} height={h} rx="18" fill="url(#hx-grainPat)" />
      <rect x={x + 2} y={y + 1} width={w - 4} height="4" rx="2" fill="#fff" opacity={bevel} />
      <rect x={tabX} y={y} width={tabW} height="12" rx="5"
        fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".3" />
    </>
  );
}

function CardLabel({ x = 66, y, children }) {
  return (
    <text x={x} y={y} fontFamily="var(--mono)" fontSize="9" fontWeight="700"
      letterSpacing=".08em" fill="var(--il-stroke)" fillOpacity=".55">{children}</text>
  );
}

/* ------------------------------------------------------------------ */
/*  Left illustration – a stack of cards that reads top to bottom:     */
/*  1-bit weights, quantized to integers, compiled into a small        */
/*  network, on a tray of upload / compile / deploy                    */
/* ------------------------------------------------------------------ */
function ModelCards() {
  /* quantization strip: a smooth float curve and its integer steps */
  const qx = [166, 178, 190, 202, 214, 226, 238, 250];
  const qy = [80, 80, 74, 68, 62, 62, 56, 56];
  const steps = qx.slice(0, -1).map((x, i) =>
    `${i === 0 ? "M" : "L"}${x},${qy[i]} L${qx[i + 1]},${qy[i]}`).join(" ");

  /* network: 3 inputs, 4 hidden units, 1 output */
  const inputs = [[98, 150], [98, 186], [98, 222]];
  const hidden = [[158, 136], [158, 166], [158, 196], [158, 226]];
  const out = [220, 181];

  return (
    <div className={`io-illus ${styles.sideIllus} ${styles.leftIllus} ${styles.leftFloat} ${styles.clusterWrap}`}>
      <svg viewBox="0 0 320 370" width="100%" aria-hidden="true" focusable="false" className={styles.illusSvg}>
        <HeroDefs />

        {/* === BACK: weights (mint) === */}
        <g className={styles.driftBg} transform="rotate(-3 160 112)">
          <CardBase y={14} fill="url(#hx-mintGrad)" tabX={52} tabW={40} />
          <CardLabel y={42}>WEIGHTS · 1-BIT</CardLabel>
          {WEIGHT_BITS.slice(0, 2).map((row, r) =>
            row.split("").map((b, c) => {
              const accent = r === 1 && c === 5;
              return (
                <rect key={`w-${r}-${c}`} x={170 + c * 11} y={26 + r * 11} width="8.5" height="8.5" rx="2"
                  fill={accent ? "var(--accent)" : b === "1" ? "var(--il-stroke)" : "var(--il-paper)"}
                  fillOpacity={accent ? 0.75 : b === "1" ? 0.4 : 0.7}
                  stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity=".25" />
              );
            }))}
        </g>

        {/* === MIDDLE: quantization (lavender) === */}
        <g className={styles.driftMid} transform="rotate(2 160 150)">
          <CardBase y={50} fill="url(#hx-lavGrad)" tabX={112} bevel={0.18} />
          <CardLabel y={76}>FLOAT → INT8</CardLabel>
          {[56, 62, 68, 74, 80].map((y) => (
            <line key={`q-${y}`} x1="164" y1={y} x2="254" y2={y}
              stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".14" strokeDasharray="2 3" />
          ))}
          <path d="M166,82 C190,81 196,58 254,55" fill="none"
            stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".35" strokeDasharray="3 3" strokeLinecap="round" />
          <path d={steps} fill="none" stroke="var(--accent)" strokeWidth="2" strokeOpacity=".85"
            strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* === FRONT: the compiled network (salmon) === */}
        <g className={styles.driftFg} transform="rotate(-1.5 160 186)">
          <CardBase y={88} fill="url(#hx-salmonGrad)" tabX={200} bevel={0.22} />
          <CardLabel y={116}>MODEL</CardLabel>
          <g transform="translate(196, 105)">
            <rect x="0" y="0" width="58" height="16" rx="8" fill="var(--il-paper)" fillOpacity=".85"
              stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
            <circle cx="10" cy="8" r="3" fill="var(--green)" fillOpacity=".8" />
            <text x="17" y="11.2" fontFamily="var(--mono)" fontSize="8" fontWeight="600"
              fill="var(--il-stroke)" fillOpacity=".65">on-chain</text>
          </g>

          {inputs.flatMap(([ix, iy], i) => hidden.map(([hx, hy], h) => (
            <line key={`e-${i}-${h}`} x1={ix} y1={iy} x2={hx} y2={hy}
              stroke="var(--il-stroke)" strokeWidth="1.1" strokeOpacity=".2" strokeLinecap="round" />
          )))}
          {hidden.map(([hx, hy], h) => (
            <line key={`o-${h}`} x1={hx} y1={hy} x2={out[0]} y2={out[1]}
              stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".3" strokeLinecap="round" />
          ))}

          {/* a signal moving through the network */}
          <path d={`M${inputs[0][0]},${inputs[0][1]} L${hidden[1][0]},${hidden[1][1]} L${out[0]},${out[1]}`}
            fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeOpacity=".7"
            strokeLinecap="round" strokeLinejoin="round" className={styles.signal} />
          <path d={`M${inputs[2][0]},${inputs[2][1]} L${hidden[2][0]},${hidden[2][1]} L${out[0]},${out[1]}`}
            fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeOpacity=".45"
            strokeLinecap="round" strokeLinejoin="round" className={`${styles.signal} ${styles.signalLate}`} />

          {inputs.map(([x, y], i) => (
            <g key={`in-${i}`}>
              <circle cx={x} cy={y} r="8" fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".5" />
              <ellipse cx={x - 2} cy={y - 2.5} rx="3.5" ry="2" fill="#fff" opacity="0.3" />
            </g>
          ))}
          {hidden.map(([x, y], i) => (
            <g key={`h-${i}`}>
              <circle cx={x} cy={y} r="9" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".6" />
              <ellipse cx={x - 2} cy={y - 3} rx="4" ry="2.5" fill="#fff" opacity="0.35" />
            </g>
          ))}
          <circle cx={out[0]} cy={out[1]} r="12" fill="var(--accent)" filter="url(#hx-glowNode)" className={styles.accentNode} />
          <circle cx={out[0]} cy={out[1]} r="12" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".5" fill="none" />
          <ellipse cx={out[0] - 2} cy={out[1] - 3.5} rx="5" ry="3" fill="#fff" opacity="0.38" />

          <text x={inputs[0][0]} y="250" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--il-stroke)" fillOpacity=".5">in</text>
          <text x={hidden[0][0]} y="250" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--il-stroke)" fillOpacity=".5">hidden</text>
          <text x={out[0]} y="210" textAnchor="middle" fontFamily="var(--mono)" fontSize="8" fill="var(--il-stroke)" fillOpacity=".5">score</text>
        </g>

        {/* === TRAY: upload, compile, deploy === */}
        <g className={styles.driftTop} transform="translate(52, 298)">
          <rect x="0" y="0" width="210" height="50" rx="12"
            fill="url(#hx-kraftGrad)" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".6" />
          <rect x="0" y="0" width="210" height="50" rx="12" fill="url(#hx-grainPat)" />
          <line x1="10" y1="25" x2="200" y2="25" stroke="var(--il-stroke)" strokeWidth="0.7" strokeOpacity=".15"
            strokeDasharray="6 3" strokeLinecap="round" />
          <rect x="4" y="2" width="202" height="8" rx="4" fill="var(--il-stroke)" opacity="0.05" />
          {[
            { x: 14, w: 56, y: -14, h: 26, fill: "var(--il-paper)", label: "upload" },
            { x: 78, w: 60, y: -16, h: 28, fill: "var(--card-2)", label: "compile" },
            { x: 146, w: 52, y: -12, h: 24, fill: "var(--il-mint)", label: "deploy" },
          ].map((t, i) => (
            <g key={t.label}>
              <rect x={t.x} y={t.y} width={t.w} height={t.h} rx="7"
                fill={t.fill} stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".45" />
              <text x={t.x + t.w / 2} y={t.y + t.h / 2 + 3} textAnchor="middle"
                fontFamily="var(--mono)" fontSize="8.5" fontWeight="600" fill="var(--il-stroke)" fillOpacity=".6">{t.label}</text>
              {i < 2 && (
                <path d={`M${t.x + t.w + 1},${t.y + t.h / 2} l5,0`} stroke="var(--il-stroke)"
                  strokeWidth="1" strokeOpacity=".35" strokeLinecap="round" />
              )}
            </g>
          ))}
          <ellipse cx="105" cy="56" rx="90" ry="6" fill="var(--il-stroke)" opacity="0.06" />
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Right illustration – inference: input bits, a score, the same      */
/*  result on two chains, and the verdict                              */
/* ------------------------------------------------------------------ */
function InferencePanel() {
  const ticks = [150, 180, 210, 240, 270, 300, 330, 360, 390];
  const chains = [{ name: "Sepolia", y: 58 }, { name: "Hedera", y: 88 }];

  return (
    <div className={`io-illus ${styles.sideIllus} ${styles.rightIllus} ${styles.rightFloat} ${styles.clusterWrap}`}>
      <svg viewBox="0 0 320 370" width="100%" aria-hidden="true" focusable="false" className={styles.illusSvg}>
        <HeroDefs />

        {/* === BACKGROUND: kraft panel board === */}
        <g className={styles.driftBg}>
          <rect x="16" y="12" width="280" height="194" rx="18"
            fill="url(#hx-kraftGrad2)" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".85" />
          <rect x="16" y="12" width="280" height="194" rx="18" fill="url(#hx-grainPat)" />
          <rect x="18" y="13" width="276" height="5" rx="2.5" fill="#fff" opacity="0.15" />
          <rect x="16" y="12" width="280" height="194" rx="18" fill="url(#hx-dotGrid)" opacity="0.6" />
          {[[32, 26], [280, 26], [32, 192], [280, 192]].map(([cx, cy], i) => (
            <g key={`screw-${i}`}>
              <circle cx={cx} cy={cy} r="5" fill="var(--il-stroke)" fillOpacity="0.08" />
              <circle cx={cx} cy={cy} r="3.5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".35" />
              <line x1={cx - 2} y1={cy} x2={cx + 2} y2={cy} stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
              <line x1={cx} y1={cy - 2} x2={cx} y2={cy + 2} stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
              <ellipse cx={cx - 1} cy={cy - 1} rx="1.5" ry="1" fill="#fff" opacity="0.3" />
            </g>
          ))}
        </g>

        {/* === MID: score gauge with safe, review and risky zones === */}
        <g className={styles.driftMid}>
          <circle cx="75" cy="82" r="34" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".6" />
          <circle cx="75" cy="82" r="32" fill="url(#hx-dialGlass)" />
          <path d={arc(75, 82, 29, 150, 290)} fill="none" stroke="var(--green)" strokeWidth="3.5" strokeOpacity=".7" strokeLinecap="round" />
          <path d={arc(75, 82, 29, 296, 330)} fill="none" stroke="#E0A33A" strokeWidth="3.5" strokeOpacity=".75" strokeLinecap="round" />
          <path d={arc(75, 82, 29, 336, 390)} fill="none" stroke="var(--bad)" strokeWidth="3.5" strokeOpacity=".65" strokeLinecap="round" />
          {ticks.map((deg) => {
            const [x1, y1] = polar(75, 82, 20, deg);
            const [x2, y2] = polar(75, 82, 24, deg);
            return (
              <line key={`dt-${deg}`} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="var(--il-stroke)" strokeWidth="0.9" strokeOpacity=".3" strokeLinecap="round" />
            );
          })}
          <g className={styles.dialHand}>
            <line x1="75" y1="82" x2="62" y2="66" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="75" y1="83" x2="62" y2="67" stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".08" strokeLinecap="round" />
          </g>
          <circle cx="75" cy="82" r="4" fill="var(--accent)" />
          <ellipse cx="74" cy="80" rx="2" ry="1.2" fill="#fff" opacity="0.4" />
          <text x="75" y="103" textAnchor="middle" fontFamily="var(--mono)" fontSize="7" fontWeight="600"
            letterSpacing=".1em" fill="var(--il-stroke)" fillOpacity=".5">SCORE</text>
          <ellipse cx="68" cy="68" rx="12" ry="6" fill="#fff" opacity="0.08" transform="rotate(-30 68 68)" />
        </g>

        {/* === MID: the same score on two chains === */}
        <g className={styles.driftMid}>
          <text x="136" y="48" fontFamily="var(--mono)" fontSize="7.5" fontWeight="600"
            letterSpacing=".08em" fill="var(--il-stroke)" fillOpacity=".5">SAME INPUT, SAME SCORE</text>
          {chains.map((c) => (
            <g key={c.name}>
              <rect x="136" y={c.y} width="122" height="22" rx="11"
                fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".4" />
              <circle cx="149" cy={c.y + 11} r="3.5" fill="var(--green)" fillOpacity=".75" />
              <text x="159" y={c.y + 14.5} fontFamily="var(--mono)" fontSize="9" fill="var(--il-stroke)" fillOpacity=".7">{c.name}</text>
              <text x="248" y={c.y + 15.5} textAnchor="end" fontFamily="var(--dot)" fontSize="13" fontWeight="800"
                fill="var(--il-stroke)" fillOpacity=".8">412</text>
            </g>
          ))}
        </g>

        {/* === MID: the call — input bits go in, a score comes out === */}
        <g className={styles.driftMid}>
          <path d="M128,150 L110,150" fill="none" stroke="var(--accent)" strokeWidth="1.4"
            strokeOpacity=".7" strokeLinecap="round" className={styles.flow} />
          <path d="M76,140 L76,119" fill="none" stroke="var(--accent)" strokeWidth="1.4"
            strokeOpacity=".7" strokeLinecap="round" className={styles.flow} />
          <rect x="44" y="140" width="66" height="20" rx="10" fill="var(--il-stroke)" fillOpacity=".86" />
          <text x="77" y="153.5" textAnchor="middle" fontFamily="var(--mono)" fontSize="8.5" fontWeight="600"
            fill="#F7F6F3">eth_call</text>
        </g>

        {/* === MID: input bits read by the contract === */}
        <g className={styles.driftMid} transform="translate(130, 128)">
          <text x="0" y="6" fontFamily="var(--mono)" fontSize="7.5" fontWeight="600"
            letterSpacing=".08em" fill="var(--il-stroke)" fillOpacity=".5">INPUT BITS</text>
          {INPUT_BITS.map((row, r) =>
            row.split("").map((b, c) => (
              <g key={`ib-${r}-${c}`}>
                <rect x={c * 17} y={14 + r * 20} width="14" height="15" rx="3.5"
                  fill={b === "1" ? "url(#hx-tealGrad)" : "var(--il-paper)"} fillOpacity={b === "1" ? 0.75 : 0.85}
                  stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".3" />
                <text x={c * 17 + 7} y={25 + r * 20} textAnchor="middle" fontFamily="var(--mono)" fontSize="8.5"
                  fontWeight="600" fill="var(--il-stroke)" fillOpacity=".65">{b}</text>
              </g>
            )))}
        </g>

        {/* === FOREGROUND: hanging verdict card === */}
        <g className={styles.driftFg} transform="translate(48, 220)">
          <path d="M90,-20 Q92,-8 90,0" fill="none" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".35" strokeLinecap="round" />
          <line x1="88" y1="-18" x2="88" y2="0" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity=".15" strokeDasharray="2 2" />
          <line x1="92" y1="-18" x2="92" y2="0" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity=".15" strokeDasharray="2 2" />
          <circle cx="90" cy="-20" r="5" fill="none" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".4" />
          <ellipse cx="89" cy="-22" rx="2" ry="1.2" fill="#fff" opacity="0.2" />

          <rect x="10" y="0" width="160" height="115" rx="14"
            fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".75" />
          <rect x="14" y="2" width="152" height="6" rx="3" fill="var(--il-stroke)" opacity="0.04" />
          <rect x="12" y="1" width="156" height="3" rx="1.5" fill="#fff" opacity="0.2" />
          <circle cx="90" cy="12" r="5" fill="var(--paper-2)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".25" />
          <ellipse cx="89" cy="11" rx="2.5" ry="1.5" fill="#fff" opacity="0.15" />

          <rect x="10" y="88" width="160" height="14" fill="url(#hx-magStripe)" />
          <line x1="10" y1="88" x2="170" y2="88" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".2" />
          <line x1="10" y1="102" x2="170" y2="102" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity=".15" />

          <g clipPath="url(#hx-passClip)">
            <rect className={styles.sheenBar} x="-40" y="-5" width="40" height="130" rx="4" fill="url(#hx-sheenGrad)" opacity="0.6" />
          </g>

          <text x="24" y="24" fontFamily="var(--mono)" fontSize="7.5" fontWeight="700"
            letterSpacing=".1em" fill="var(--il-stroke)" fillOpacity=".5">VERDICT</text>
          <circle cx="150" cy="21" r="3.2" fill="var(--green)" fillOpacity=".8" />

          {/* verdict flip tile */}
          <rect x="24" y="30" width="104" height="52" rx="8"
            fill="url(#hx-kraftGrad)" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".5" />
          <rect x="26" y="31" width="100" height="4" rx="2" fill="#fff" opacity="0.12" />
          <text x="76" y="65" textAnchor="middle" fontFamily="var(--dot)" fontSize="22"
            fontWeight="800" fill="var(--il-stroke)" fillOpacity=".78">ALLOW</text>
          <line x1="24" y1="56" x2="128" y2="56" stroke="var(--il-stroke)" strokeWidth=".9" strokeOpacity=".2" />
          <line x1="26" y1="57" x2="126" y2="57" stroke="var(--il-stroke)" strokeWidth=".5" strokeOpacity=".08" />

          {/* spinning pinwheel */}
          <g transform="translate(149, 50)">
            <g className={styles.pinwheelSpin}>
              <g fill="var(--accent)" fillOpacity=".65">
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(90)" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(180)" />
                <path d="M0 0 L0 -13 A13 13 0 0 1 11 -6 Z" transform="rotate(270)" />
              </g>
              <circle cx="0" cy="-8" r="0.8" fill="#fff" opacity="0.3" />
              <circle cx="8" cy="0" r="0.8" fill="#fff" opacity="0.2" />
            </g>
            <circle cx="0" cy="0" r="2.5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".4" />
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
      <svg viewBox="0 0 260 120" width="100%" aria-hidden="true" focusable="false">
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

        {/* weights */}
        <g transform="rotate(-6 130 55)">
          <rect x="10" y="12" width="78" height="86" rx="12" fill="url(#hx-mobMint)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="12" y="13" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          {WEIGHT_BITS.slice(0, 5).map((row, r) =>
            row.slice(0, 5).split("").map((b, c) => (
              <rect key={`mw-${r}-${c}`} x={20 + c * 10} y={30 + r * 10} width="7" height="7" rx="1.5"
                fill={b === "1" ? "var(--il-stroke)" : "var(--il-paper)"} fillOpacity={b === "1" ? 0.35 : 0.55} />
            )))}
        </g>

        {/* quantized steps */}
        <g transform="rotate(3 130 55)">
          <rect x="46" y="8" width="78" height="86" rx="12" fill="url(#hx-mobLav)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="48" y="9" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          <path d="M56,74 C74,73 80,42 112,40" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".3" strokeDasharray="3 3" />
          <path d="M56,74 L64,74 L64,66 L72,66 L72,58 L80,58 L80,50 L90,50 L90,42 L112,42" fill="none"
            stroke="var(--accent)" strokeWidth="1.6" strokeOpacity=".75" strokeLinejoin="round" />
          <line x1="54" y1="78" x2="114" y2="78" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".2" />
        </g>

        {/* network */}
        <g transform="rotate(-1 130 55)">
          <rect x="82" y="10" width="78" height="86" rx="12" fill="url(#hx-mobSalmon)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".6" />
          <rect x="84" y="11" width="74" height="3" rx="1.5" fill="#fff" opacity="0.15" />
          {[36, 54, 72].flatMap((iy) => [42, 66].map((hy) => (
            <line key={`me-${iy}-${hy}`} x1="98" y1={iy} x2="120" y2={hy} stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".25" />
          )))}
          {[42, 66].map((hy) => (
            <line key={`mo-${hy}`} x1="120" y1={hy} x2="142" y2="54" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".3" />
          ))}
          {[36, 54, 72].map((y) => (
            <circle key={`mi-${y}`} cx="98" cy={y} r="4" fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".45" />
          ))}
          {[42, 66].map((y) => (
            <circle key={`mh-${y}`} cx="120" cy={y} r="4.5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".5" />
          ))}
          <circle cx="142" cy="54" r="6" fill="var(--accent)" opacity=".85" />
          <circle cx="142" cy="54" r="6" fill="none" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".4" />
        </g>

        {/* small inference panel: score gauge and verdict */}
        <rect x="175" y="14" width="72" height="78" rx="12" fill="url(#hx-mobKraft)" stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".5" />
        <rect x="177" y="15" width="68" height="3" rx="1.5" fill="#fff" opacity="0.1" />
        <circle cx="211" cy="42" r="16" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".45" />
        <circle cx="211" cy="42" r="14" fill="url(#hx-mobGlass)" />
        <path d={arc(211, 42, 13, 150, 290)} fill="none" stroke="var(--green)" strokeWidth="2.2" strokeOpacity=".7" strokeLinecap="round" />
        <path d={arc(211, 42, 13, 300, 390)} fill="none" stroke="var(--bad)" strokeWidth="2.2" strokeOpacity=".6" strokeLinecap="round" />
        <line x1="211" y1="42" x2="203" y2="33" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="211" cy="42" r="2.5" fill="var(--accent)" />
        <rect x="184" y="66" width="54" height="18" rx="5" fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity=".35" />
        <text x="211" y="79" textAnchor="middle" fontFamily="var(--dot)" fontSize="11" fontWeight="800"
          fill="var(--il-stroke)" fillOpacity=".75">ALLOW</text>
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
          <div className="io-glow" aria-hidden="true" />

          <MobileIllus />

          <div className={styles.row}>
            <ModelCards />

            <div className={styles.center}>
              <a href="#recognition" className={`io-reveal ${styles.badge}`}>
                <span className={styles.badgeDot} aria-hidden="true" />
                {RECOGNITION_LABEL}
                <span aria-hidden="true">&rarr;</span>
              </a>

              <h1 className={`${styles.headline} io-reveal io-reveal-2`}>
                Run <span className="io-doto">ML models</span>
                <br />
                <em>on&#8209;chain</em>
              </h1>

              <p className={`io-lead io-center io-reveal io-reveal-3 ${styles.sub}`}>
                onchAIn turns small ML models, like classifiers and risk scorers,
                into contract code that any smart contract can call and anyone can
                verify. No GPU server, no oracle.
              </p>

              <div className={`${styles.ctas} io-reveal io-reveal-4`}>
                <a className={`io-btn io-btn--primary ${styles.ctaMain}`} href="#waitlist">
                  Join the waitlist
                </a>
                <a className="io-btn io-btn--ghost" href="/demos">
                  See it running live
                </a>
              </div>
            </div>

            <InferencePanel />
          </div>
        </Parallax>
      </div>
    </section>
  );
}
