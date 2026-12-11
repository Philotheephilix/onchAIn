import Parallax from "@/components/Parallax";
import styles from "./LessonPreview.module.css";

export default function LessonPreview() {
  return (
    <section id="inference" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        <Parallax className={styles.parallaxRoot}>
          {/* header */}
          <p className={`io-eyebrow io-center io-reveal ${styles.eyebrow}`}>
            How inference works
          </p>
          <h2 className="io-center io-reveal io-reveal-2">
            The same bytes, <em>everywhere</em>.
          </h2>
          <p className={`io-lead io-center io-reveal io-reveal-3 ${styles.lead}`}>
            Inference is XNOR plus popcount over packed weights — pure integer
            math. Identical model bytes and identical instructions produce
            identical results on every chain.
          </p>

          {/* prose */}
          <div className={`io-reveal io-reveal-3 ${styles.prose}`}>
            <p>
              Weights are packed bipolar and compared with the input by XNOR;
              counting the set bits (popcount) gives each hidden unit's score
              against a signed threshold.
            </p>
            <p>
              The signed margin maps to a score from 0 to 1000. Allow is at or
              below 488, risk is at or above 552, and anything between defers —
              the same cutoffs on every chain.
            </p>
          </div>

          {/* centrepiece book illustration */}
          <div className={`${styles.bookWrap} io-reveal io-reveal-3`}>
            <div className={styles.bookGlowParent}>
              <div className="io-glow" aria-hidden="true" />
              <svg
                className={`io-illus ${styles.book}`}
                viewBox="0 0 720 500"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="An open book showing lesson content with a magnifying glass hovering over a highlighted term"
              >
                <defs>
                  {/* --- GRADIENTS --- */}
                  {/* cover sheen: subtle top-to-bottom highlight */}
                  <linearGradient id="lp-coverSheen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff" stopOpacity="0.18" />
                    <stop offset="40%" stopColor="#fff" stopOpacity="0.04" />
                    <stop offset="100%" stopColor="#000" stopOpacity="0.06" />
                  </linearGradient>
                  {/* page shading: warm top highlight fading to slight shadow */}
                  <linearGradient id="lp-pageShade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#E8E4DA" stopOpacity="0.3" />
                  </linearGradient>
                  {/* gutter shadow: radial darkening at the spine */}
                  <radialGradient id="lp-gutterShadow" cx="0.5" cy="0.5" rx="0.12" ry="0.5">
                    <stop offset="0%" stopColor="#2A2825" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#2A2825" stopOpacity="0" />
                  </radialGradient>
                  {/* magnifier rim: metallic ring gradient */}
                  <linearGradient id="lp-rimGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#D4D0C8" />
                    <stop offset="30%" stopColor="#A8A49B" />
                    <stop offset="60%" stopColor="#8A857C" />
                    <stop offset="100%" stopColor="#B8B4AB" />
                  </linearGradient>
                  {/* magnifier glass: subtle blue-ish tint */}
                  <radialGradient id="lp-glassGrad" cx="0.4" cy="0.35" r="0.6">
                    <stop offset="0%" stopColor="#E8E4F8" stopOpacity="0.22" />
                    <stop offset="60%" stopColor="#CBC0E8" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#B0A8C8" stopOpacity="0.06" />
                  </radialGradient>
                  {/* magnifier drop shadow */}
                  <filter id="lp-magShadow" x="-30%" y="-20%" width="160%" height="160%">
                    <feDropShadow dx="2" dy="4" stdDeviation="6" floodColor="#2A2825" floodOpacity="0.22" />
                  </filter>
                  {/* bookmark ribbon gradient */}
                  <linearGradient id="lp-ribbonGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF5A1F" />
                    <stop offset="100%" stopColor="#D94518" />
                  </linearGradient>
                  {/* page edge stacking gradient */}
                  <linearGradient id="lp-edgeStack" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E8E4DA" />
                    <stop offset="100%" stopColor="#D8D4CA" />
                  </linearGradient>
                  {/* cover side edge */}
                  <linearGradient id="lp-coverSide" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#9B92C0" />
                    <stop offset="100%" stopColor="#B5ACD0" />
                  </linearGradient>
                  {/* margin note connector gradient */}
                  <linearGradient id="lp-noteConn" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--il-stroke)" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.3" />
                  </linearGradient>
                  {/* specular highlight for cover */}
                  <linearGradient id="lp-coverSpec" x1="0.1" y1="0" x2="0.9" y2="1">
                    <stop offset="0%" stopColor="#fff" stopOpacity="0.12" />
                    <stop offset="50%" stopColor="#fff" stopOpacity="0" />
                    <stop offset="100%" stopColor="#fff" stopOpacity="0.04" />
                  </linearGradient>

                  {/* paper grain filter */}
                  <filter id="lp-grain" x="0" y="0" width="100%" height="100%">
                    <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="42" result="noise" />
                    <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
                    <feBlend in="SourceGraphic" in2="mono" mode="multiply" result="grained" />
                    <feComponentTransfer in="grained">
                      <feFuncA type="linear" slope="1" />
                    </feComponentTransfer>
                  </filter>

                  {/* clip for magnifier lens */}
                  <clipPath id="lp-lensClip">
                    <circle cx="502" cy="168" r="33" />
                  </clipPath>

                  {/* clip for left page content area */}
                  <clipPath id="lp-leftPage">
                    <rect x="94" y="68" width="258" height="368" />
                  </clipPath>

                  {/* clip for right page content area */}
                  <clipPath id="lp-rightPage">
                    <rect x="368" y="68" width="258" height="368" />
                  </clipPath>
                </defs>

                {/* ============================================================
                    LAYER 0 — BOOK COVER + STRUCTURE (depth: slowest parallax)
                    ============================================================ */}
                <g className={styles.layerCover} style={{ willChange: "transform" }}>
                  {/* book cover bottom shadow area */}
                  <rect
                    x="58" y="52" width="604" height="410" rx="18"
                    fill="#2A2825" opacity="0.06"
                  />

                  {/* === book cover (lavender) === */}
                  <rect
                    x="60" y="44" width="600" height="406" rx="18"
                    fill="var(--il-lav)" stroke="var(--il-stroke)" strokeWidth="1.6"
                    strokeOpacity="0.85" strokeLinecap="round" strokeLinejoin="round"
                  />
                  {/* cover sheen overlay */}
                  <rect
                    x="60" y="44" width="600" height="406" rx="18"
                    fill="url(#lp-coverSheen)" style={{ pointerEvents: "none" }}
                  />
                  {/* specular edge highlight */}
                  <rect
                    x="60" y="44" width="600" height="406" rx="18"
                    fill="url(#lp-coverSpec)" style={{ pointerEvents: "none" }}
                  />

                  {/* spine — a subtle vertical ridge at the center */}
                  <line x1="360" y1="44" x2="360" y2="450" stroke="#8A82A8" strokeWidth="2.4" strokeOpacity="0.25" />
                  <line x1="359" y1="44" x2="359" y2="450" stroke="#fff" strokeWidth="0.8" strokeOpacity="0.12" />

                  {/* left spine edge highlight */}
                  <line x1="61" y1="62" x2="61" y2="432" stroke="#fff" strokeWidth="1.8" strokeOpacity="0.18" />

                  {/* right spine edge */}
                  <line x1="659" y1="62" x2="659" y2="432" stroke="#000" strokeWidth="0.6" strokeOpacity="0.04" />

                  {/* cover side-edge (visible bottom of book) */}
                  <rect x="62" y="446" width="596" height="4" rx="2" fill="url(#lp-coverSide)" opacity="0.5" />

                  {/* === PAGE-EDGE STACKS (many thin lines for realism) === */}
                  {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
                    <rect
                      key={`lp-edge-${i}`}
                      x={80 + i * 0.8}
                      y={56 + i * 1.1}
                      width={560 - i * 1.6}
                      height={390 - i * 2.2}
                      rx={5 - i * 0.2}
                      fill="none"
                      stroke="var(--il-stroke)"
                      strokeWidth="0.4"
                      strokeOpacity={0.08 + i * 0.015}
                    />
                  ))}
                  {/* thicker edge lines at edges of page stack */}
                  <rect x="84" y="60" width="552" height="382" rx="4.5" fill="url(#lp-edgeStack)" opacity="0.4" />
                  <rect x="86" y="62" width="548" height="378" rx="4.2" fill="var(--il-kraft)" opacity="0.25" />
                  <rect x="88" y="64" width="544" height="374" rx="4" fill="#F0ECE2" opacity="0.5" />

                  {/* main page base */}
                  <rect
                    x="90" y="66" width="540" height="370" rx="4"
                    fill="var(--il-paper)" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.3"
                  />
                  {/* page shade overlay */}
                  <rect x="90" y="66" width="540" height="370" rx="4" fill="url(#lp-pageShade)" style={{ pointerEvents: "none" }} />

                  {/* gutter shadow overlay */}
                  <rect x="320" y="66" width="80" height="370" fill="url(#lp-gutterShadow)" style={{ pointerEvents: "none" }} />

                  {/* gutter lines */}
                  <line x1="360" y1="68" x2="360" y2="434" stroke="var(--il-stroke)" strokeWidth="1.0" strokeOpacity="0.10" />
                  <line x1="358.5" y1="68" x2="358.5" y2="434" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.05" />
                  <line x1="361.5" y1="68" x2="361.5" y2="434" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.05" />
                  <line x1="357" y1="68" x2="357" y2="434" stroke="var(--il-stroke)" strokeWidth="0.3" strokeOpacity="0.03" />
                  <line x1="363" y1="68" x2="363" y2="434" stroke="var(--il-stroke)" strokeWidth="0.3" strokeOpacity="0.03" />

                  {/* bookmark ribbon (peeking from top of right page) */}
                  <g className={styles.ribbon}>
                    <path
                      d="M 540 44 L 540 92 L 534 82 L 528 92 L 528 44"
                      fill="url(#lp-ribbonGrad)"
                      stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.3"
                    />
                    {/* ribbon shadow on page */}
                    <ellipse cx="534" cy="94" rx="8" ry="2" fill="var(--il-stroke)" opacity="0.06" />
                    {/* ribbon specular */}
                    <line x1="536" y1="48" x2="536" y2="80" stroke="#fff" strokeWidth="1.2" strokeOpacity="0.25" />
                  </g>
                </g>

                {/* ============================================================
                    LAYER 1 — PAGE CONTENT (depth: medium parallax)
                    ============================================================ */}
                <g className={styles.layerPages} style={{ willChange: "transform" }}>
                  {/* ---- LEFT PAGE CONTENT ---- */}
                  <g clipPath="url(#lp-leftPage)">
                    {/* page number */}
                    <text x="116" y="84" fontSize="8" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.3">42</text>

                    {/* chapter heading */}
                    <rect x="116" y="96" width="140" height="11" rx="5.5" fill="var(--il-stroke)" opacity="0.65" />
                    <rect x="116" y="112" width="80" height="7" rx="3.5" fill="var(--il-stroke)" opacity="0.35" />

                    {/* horizontal rule */}
                    <line x1="116" y1="128" x2="336" y2="128" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.12" />

                    {/* text paragraph 1 — justified varied widths */}
                    <rect x="116" y="138" width="220" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="150" width="208" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="162" width="224" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="174" width="195" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="186" width="216" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="198" width="168" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* inline diagram: token row */}
                    <g className={styles.diagram}>
                      {/* diagram background */}
                      <rect x="112" y="218" width="232" height="56" rx="10" fill="var(--il-mint)" opacity="0.22" />
                      <rect x="112" y="218" width="232" height="56" rx="10" fill="none" stroke="var(--il-stroke)" strokeWidth="0.7" strokeOpacity="0.15" />

                      {/* diagram label */}
                      <text x="120" y="232" fontSize="7" fontFamily="var(--mono)" fontWeight="500" fill="var(--il-stroke)" opacity="0.45">TOKENIZATION</text>

                      {/* token chips */}
                      <rect x="120" y="240" width="40" height="26" rx="7" fill="var(--il-salmon)" opacity="0.5"
                        stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.4" />
                      <rect x="168" y="240" width="52" height="26" rx="7" fill="var(--il-lav)" opacity="0.45"
                        stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.4" />
                      <rect x="228" y="240" width="36" height="26" rx="7" fill="var(--il-kraft)" opacity="0.5"
                        stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.4" />
                      <rect x="272" y="240" width="46" height="26" rx="7" fill="var(--il-mint)" opacity="0.5"
                        stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.4" />

                      {/* tiny labels inside tokens */}
                      <text x="140" y="258" textAnchor="middle" fontSize="8.5" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.65">the</text>
                      <text x="194" y="258" textAnchor="middle" fontSize="8.5" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.65">cat</text>
                      <text x="246" y="258" textAnchor="middle" fontSize="8.5" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.65">sat</text>
                      <text x="295" y="258" textAnchor="middle" fontSize="8.5" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.65">on</text>

                      {/* arrows beneath tokens pointing to numbers */}
                      {[140, 194, 246, 295].map((cx, i) => (
                        <g key={`lp-arr-${i}`}>
                          <line x1={cx} y1="268" x2={cx} y2="274" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.3" />
                        </g>
                      ))}
                    </g>

                    {/* text paragraph 2 */}
                    <rect x="116" y="290" width="218" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="302" width="192" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="314" width="224" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="326" width="206" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="338" width="178" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* text paragraph 3 */}
                    <rect x="116" y="358" width="210" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="370" width="224" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="382" width="186" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="394" width="200" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="116" y="406" width="152" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* page footer line */}
                    <line x1="116" y1="424" x2="336" y2="424" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.08" />
                  </g>

                  {/* ---- RIGHT PAGE CONTENT ---- */}
                  <g clipPath="url(#lp-rightPage)">
                    {/* page number */}
                    <text x="610" y="84" textAnchor="end" fontSize="8" fontFamily="var(--mono)" fill="var(--il-stroke)" opacity="0.3">43</text>

                    {/* text paragraph top */}
                    <rect x="386" y="92" width="216" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="104" width="198" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="116" width="224" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="128" width="176" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="140" width="210" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* highlighted term chip with underline */}
                    <g className={styles.termChip}>
                      <rect x="386" y="162" width="102" height="28" rx="14"
                        fill="var(--accent)" opacity="0.12" />
                      <rect x="386" y="162" width="102" height="28" rx="14"
                        fill="none" stroke="var(--accent)" strokeWidth="1.2" strokeOpacity="0.45" />
                      <text x="437" y="181" textAnchor="middle" fontSize="10.5" fontFamily="var(--mono)"
                        fontWeight="600" fill="var(--accent)">embedding</text>
                      {/* wavy underline */}
                      <path
                        d="M 392 192 Q 397 189, 402 192 T 412 192 T 422 192 T 432 192 T 442 192 T 452 192 T 462 192 T 472 192 T 482 192"
                        fill="none" stroke="var(--accent)" strokeWidth="1" strokeOpacity="0.35"
                        strokeLinecap="round"
                      />
                    </g>

                    {/* text after term */}
                    <rect x="386" y="204" width="220" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="216" width="200" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="228" width="214" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="240" width="160" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* answer/callout block */}
                    <rect x="384" y="262" width="228" height="90" rx="11"
                      fill="var(--il-mint)" opacity="0.18" />
                    <rect x="384" y="262" width="228" height="90" rx="11"
                      fill="none" stroke="var(--il-stroke)" strokeWidth="0.8" strokeOpacity="0.18" />
                    {/* callout icon (small lightbulb) */}
                    <circle cx="400" cy="278" r="5" fill="var(--il-kraft)" opacity="0.6" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.3" />
                    <text x="400" y="281" textAnchor="middle" fontSize="6" fill="var(--il-stroke)" opacity="0.5">💡</text>

                    {/* answer heading line */}
                    <rect x="412" y="274" width="120" height="7" rx="3.5" fill="var(--il-stroke)" opacity="0.4" />
                    {/* answer content lines */}
                    <rect x="398" y="292" width="196" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.14" />
                    <rect x="398" y="304" width="180" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.14" />
                    <rect x="398" y="316" width="192" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.14" />
                    <rect x="398" y="328" width="140" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.14" />
                    <rect x="398" y="340" width="168" height="5" rx="2.5" fill="var(--il-stroke)" opacity="0.14" />

                    {/* margin note with connector */}
                    <g className={styles.marginNote}>
                      {/* connector line from text to margin note */}
                      <line x1="612" y1="118" x2="626" y2="110" stroke="url(#lp-noteConn)" strokeWidth="0.8" strokeDasharray="2 2" />
                      {/* margin note box */}
                      <rect x="618" y="96" width="6" height="30" rx="3" fill="var(--accent)" opacity="0.18" />
                      {/* margin note tiny text lines */}
                      <rect x="620" y="100" width="2" height="6" rx="1" fill="var(--accent)" opacity="0.4" />
                      <rect x="620" y="110" width="2" height="4" rx="1" fill="var(--accent)" opacity="0.3" />
                      <rect x="620" y="118" width="2" height="5" rx="1" fill="var(--accent)" opacity="0.35" />
                    </g>

                    {/* more text below answer */}
                    <rect x="386" y="368" width="210" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="380" width="192" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="392" width="220" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />
                    <rect x="386" y="404" width="174" height="5.5" rx="2.75" fill="var(--il-stroke)" opacity="0.16" />

                    {/* page footer line */}
                    <line x1="386" y1="424" x2="612" y2="424" stroke="var(--il-stroke)" strokeWidth="0.4" strokeOpacity="0.08" />
                  </g>
                </g>

                {/* ============================================================
                    LAYER 2 — MAGNIFIER (depth: fastest parallax, idle float)
                    ============================================================ */}
                <g className={styles.layerMagnifier} style={{ willChange: "transform" }} filter="url(#lp-magShadow)">
                  <g className={styles.magnifier}>
                    {/* handle with metallic gradient */}
                    <line
                      x1="522" y1="188" x2="558" y2="224"
                      stroke="url(#lp-rimGrad)" strokeWidth="5" strokeLinecap="round"
                    />
                    {/* handle inner highlight */}
                    <line
                      x1="524" y1="186" x2="556" y2="218"
                      stroke="#fff" strokeWidth="1.2" strokeOpacity="0.2" strokeLinecap="round"
                    />
                    {/* handle grip lines */}
                    <line x1="540" y1="206" x2="548" y2="214" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.15" strokeLinecap="round" />
                    <line x1="543" y1="209" x2="551" y2="217" stroke="var(--il-stroke)" strokeWidth="0.5" strokeOpacity="0.12" strokeLinecap="round" />

                    {/* outer rim — metallic ring */}
                    <circle
                      cx="502" cy="168" r="36"
                      fill="none" stroke="url(#lp-rimGrad)" strokeWidth="4"
                    />
                    {/* rim specular highlight (top-left) */}
                    <path
                      d="M 476 142 A 36 36 0 0 1 518 140"
                      fill="none" stroke="#fff" strokeWidth="1.4" strokeOpacity="0.3" strokeLinecap="round"
                    />
                    {/* rim inner edge */}
                    <circle
                      cx="502" cy="168" r="33.5"
                      fill="none" stroke="var(--il-stroke)" strokeWidth="0.6" strokeOpacity="0.2"
                    />

                    {/* glass background */}
                    <circle cx="502" cy="168" r="33" fill="url(#lp-glassGrad)" />

                    {/* magnified content (faint duplicate of text beneath, scaled up) */}
                    <g clipPath="url(#lp-lensClip)">
                      {/* slightly zoomed version of the highlighted term area */}
                      <g transform="translate(502, 168) scale(1.6) translate(-502, -168)" opacity="0.6">
                        {/* background page */}
                        <rect x="460" y="145" width="90" height="50" fill="var(--il-paper)" />
                        {/* magnified text lines */}
                        <rect x="466" y="152" width="68" height="4" rx="2" fill="var(--il-stroke)" opacity="0.14" />
                        {/* magnified highlight chip */}
                        <rect x="466" y="162" width="62" height="17" rx="8.5"
                          fill="var(--accent)" opacity="0.12" />
                        <rect x="466" y="162" width="62" height="17" rx="8.5"
                          fill="none" stroke="var(--accent)" strokeWidth="0.8" strokeOpacity="0.4" />
                        <text x="497" y="175" textAnchor="middle" fontSize="7" fontFamily="var(--mono)"
                          fontWeight="600" fill="var(--accent)" opacity="0.85">embedding</text>
                        {/* magnified text below */}
                        <rect x="466" y="184" width="58" height="3.5" rx="1.75" fill="var(--il-stroke)" opacity="0.12" />
                      </g>

                      {/* subtle lens distortion ring */}
                      <circle cx="502" cy="168" r="32" fill="none" stroke="var(--il-lav)" strokeWidth="0.6" strokeOpacity="0.15" />
                    </g>

                    {/* glare highlights */}
                    <ellipse
                      cx="492" cy="156" rx="12" ry="8"
                      fill="#fff" opacity="0.22"
                      transform="rotate(-25 492 156)"
                    />
                    <ellipse
                      cx="510" cy="178" rx="5" ry="3"
                      fill="#fff" opacity="0.08"
                      transform="rotate(-25 510 178)"
                    />
                  </g>
                </g>
              </svg>
            </div>
          </div>

          {/* caption and link */}
          <div className={`${styles.foot} io-reveal io-reveal-4`}>
            <p className={styles.caption}>
              artifact 192→256→96→1 &middot; one STOP-prefixed data contract &middot; integer-only
            </p>
            <a className={styles.read} href="https://github.com/Philotheephilix/onchAIn#readme" target="_blank" rel="noopener noreferrer">
              Read the spec &rarr;
            </a>
          </div>
        </Parallax>
      </div>
    </section>
  );
}
