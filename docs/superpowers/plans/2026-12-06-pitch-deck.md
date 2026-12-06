# Pitch Deck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 4-slide, arrow-navigable, full-screen pitch deck at `/pitch` with inline SVG artwork matching the onchAIn design system.

**Architecture:** Single "use client" Next.js page with CSS Modules. Slide state via `useState`, arrow/touch navigation via `useEffect`. Each slide is an inline component in the same file. All artwork is inline SVG using the illustration palette. CSS `translateX` transitions between slides.

**Tech Stack:** Next.js 14 App Router, React 18, CSS Modules, inline SVG.

**Spec:** Approved in conversation — 4 slides (Intro, Why, How, Use Cases), arrow key + touch + click navigation, existing design system.

## Global Constraints

- No external images — all SVG inline in JSX
- No new npm dependencies
- "use client" directive required (useState, useEffect, useCallback)
- Use ONLY existing CSS custom properties from globals.css (`--paper`, `--ink`, `--accent`, `--serif`, `--sans`, `--mono`, `--il-*`, `--ease`, `--lift-*`, `--radius`, etc.)
- Import Pinwheel from `@/components/Pinwheel`
- File naming: `page.jsx` + `page.module.css` (matches all existing pages)

## Review Focus

1. **Touch swipe threshold too low** — a casual scroll might advance slides. Use 50px minimum delta.
2. **Keyboard nav fires during text input** — if a future search/input element is added, arrow keys should not navigate. Guard with `e.target.tagName` check.
3. **SVG viewBox overflow on small screens** — the neural network diagram (Slide 3) has many nodes. Test at 320px viewport width; use `preserveAspectRatio="xMidYMid meet"`.
4. **Slide transition during rapid key presses** — debounce or ignore input during CSS transition (500ms).
5. **prefers-reduced-motion** — pulse/flow animations on Slide 3 should respect the media query and fall back to static.

---

## File Structure

| File | Responsibility |
|------|---------------|
| `web/app/pitch/page.jsx` | Page component: slide state, navigation (keys/touch/click), 4 slide sub-components with inline SVG, slide indicator dots |
| `web/app/pitch/page.module.css` | Full-viewport slide layout, translateX track, arrow buttons, dot indicators, per-slide typography/layout, SVG animation keyframes, responsive breakpoints |

---

### Task 1: Navigation Shell + Slide 1 (Intro)

**Files:**
- Create: `web/app/pitch/page.module.css`
- Create: `web/app/pitch/page.jsx`

**Interfaces:**
- Consumes: `@/components/Pinwheel` (existing, `size` prop)
- Produces: `PitchDeck` default export (the page), CSS module with `.deck`, `.track`, `.slide`, `.arrowBtn`, `.dots`, `.dot`, `.dotActive`, `.slide1` classes

- [ ] **Step 1: Create `web/app/pitch/page.module.css` with the navigation shell styles**

Core layout classes:

```
.deck — position: fixed, inset: 0, overflow: hidden, background: var(--paper)
.track — display: flex, width: 400vw, height: 100vh, transition: transform .5s var(--ease)
.slide — width: 100vw, height: 100vh, display: flex, flex-direction: column, align-items: center, justify-content: center, position: relative, overflow: hidden, padding: clamp(32px, 5vw, 80px)
.arrowBtn — position: fixed, top: 50%, z-index: 10, width: 56px, height: 56px, border-radius: 50%, background: var(--card), border: 1px solid var(--line), box-shadow: var(--lift-2), cursor: pointer, transition: transform .2s var(--ease), opacity .2s var(--ease). Left arrow: left: 24px. Right arrow: right: 24px. Hover: translateY(-2px), lift-3. Hidden class: opacity 0, pointer-events none.
.dots — position: fixed, bottom: 32px, left: 50%, transform: translateX(-50%), display: flex, gap: 10px, z-index: 10
.dot — width: 10px, height: 10px, border-radius: 50%, background: var(--ink-3), opacity: .35, transition: all .3s var(--ease), cursor: pointer
.dotActive — opacity: 1, background: var(--accent), transform: scale(1.3)
```

Paper grain overlay on `.deck`:

```
.deck::before — content: "", position: absolute, inset: 0, z-index: 0, pointer-events: none, opacity: .05, mix-blend-mode: multiply, background via inline SVG url('data:image/svg+xml,...') using feTurbulence fractalNoise
```

Dot grid on `.deck::after` matching globals.css pattern.

Slide 1 specific styles:

```
.slide1 — text-align: center
.heroTitle — font: 400 clamp(56px, 8vw, 120px)/1 var(--serif), color: var(--ink), letter-spacing: -0.03em
.heroTitle em — font-style: italic, color: var(--accent)
.heroTagline — font: 500 clamp(18px, 2.2vw, 28px)/1.4 var(--sans), color: var(--ink-2), margin-top: 20px
.heroUrl — font: 500 14px var(--mono), letter-spacing: .08em, color: var(--ink-3), margin-top: 32px, text-transform: uppercase
.heroPinwheel — margin-bottom: 32px, color: var(--ink), opacity: .9
```

`@media (prefers-reduced-motion: reduce)` — disable `.track` transition, set transition: none on arrows/dots.

Responsive: at max-width 768px, arrow buttons shrink to 44px, move to left: 12px / right: 12px. Dots bottom: 20px.

- [ ] **Step 2: Create `web/app/pitch/page.jsx` with navigation shell + Slide 1**

```jsx
"use client";
imports: { useState, useEffect, useCallback } from "react", Pinwheel from "@/components/Pinwheel", styles from "./page.module.css"
```

Constants: `TOTAL_SLIDES = 4`

State: `const [slide, setSlide] = useState(0)`

Navigation logic (in a `useCallback` named `go`):
- Accepts delta (+1 or -1)
- Clamps to `[0, TOTAL_SLIDES - 1]`
- Sets slide state

`useEffect` for keyboard: listen for `keydown`, if `ArrowRight`/`ArrowDown` → `go(1)`, if `ArrowLeft`/`ArrowUp` → `go(-1)`. Guard: return early if `e.target.tagName` is `INPUT`, `TEXTAREA`, or `SELECT`. Cleanup on unmount.

`useEffect` for touch: `touchstart` stores `e.touches[0].clientX` in a ref. `touchend` computes delta. If `Math.abs(delta) > 50`, go(delta > 0 ? -1 : 1). Passive listeners. Cleanup on unmount.

`useEffect` for metadata: `document.title = "onchAIn — Pitch"`.

JSX structure:

```
<div className={styles.deck}>
  <div className={styles.track} style={{ transform: `translateX(-${slide * 100}vw)` }}>
    <SlideIntro />
    {/* slides 2-4 placeholder divs with className={styles.slide} */}
  </div>
  {/* Left arrow (hidden when slide === 0) */}
  {/* Right arrow (hidden when slide === TOTAL_SLIDES - 1) */}
  {/* Dot indicators — map 0..3, onClick sets slide directly */}
</div>
```

Arrow buttons render an inline SVG chevron (8px stroke, currentColor).

`SlideIntro` component (in same file):

```jsx
function SlideIntro() {
  return (
    <section className={`${styles.slide} ${styles.slide1}`}>
      <Pinwheel size={80} className={styles.heroPinwheel} />
      <h1 className={styles.heroTitle}>onch<em>AI</em>n</h1>
      <p className={styles.heroTagline}>Run ML models on-chain</p>
      <span className={styles.heroUrl}>getonchain.tech</span>
    </section>
  );
}
```

Export metadata: `export const metadata = { title: "onchAIn — Pitch" }` — wait, this is "use client" so metadata export won't work. Use the useEffect approach for document.title instead.

- [ ] **Step 3: Verify Slide 1 renders and navigation works**

Run: `cd web && npx next build 2>&1 | tail -5`
Expected: Compiles successfully, `/pitch` route listed.

Then start dev server and manually verify:
- Page loads at localhost:3777/pitch
- Pinwheel + heading + tagline + URL visible
- Arrow keys move between slides (2-4 are blank placeholders)
- Dot indicators update
- Touch swipe works
- Left arrow hidden on first slide, right arrow hidden on last

- [ ] **Step 4: Commit**

```bash
git add web/app/pitch/page.jsx web/app/pitch/page.module.css
git commit -m "feat(pitch): add arrow-navigable pitch deck shell + intro slide"
```

---

### Task 2: Slide 2 — Why On-Chain ML

**Files:**
- Modify: `web/app/pitch/page.jsx` (add `SlideWhy` component, replace placeholder)
- Modify: `web/app/pitch/page.module.css` (add slide2 styles)

**Interfaces:**
- Consumes: `.slide` base class from Task 1
- Produces: `SlideWhy` component (internal, not exported)

- [ ] **Step 1: Add Slide 2 CSS to `page.module.css`**

```
.slide2 — text-align: left
.whyGrid — display: grid, grid-template-columns: 1fr 1fr, gap: clamp(24px, 4vw, 56px), max-width: 1000px, width: 100%
.whyCard — background: var(--card), border: 1px solid var(--line), border-radius: var(--radius), padding: clamp(24px, 3vw, 40px), box-shadow: var(--lift-1)
.whyIcon — width: 100%, max-width: 280px, height: auto, margin-bottom: 20px (the SVG diagram container)
.whyLabel — font: 500 12.5px var(--mono), letter-spacing: .14em, text-transform: uppercase, color: var(--ink-3), margin-bottom: 8px
.whyTitle — font: 400 clamp(20px, 2.5vw, 28px)/1.2 var(--serif), color: var(--ink), margin-bottom: 12px
.whyBody — font: 400 15px/1.6 var(--sans), color: var(--ink-2)
.whyHighlight — font-weight: 700, color: var(--bad) (for "$114M drained", "failed when it mattered most")
.whyBottom — max-width: 1000px, width: 100%, text-align: center, margin-top: clamp(20px, 3vw, 40px)
.whyPunch — font: 400 clamp(16px, 1.8vw, 22px)/1.4 var(--serif), color: var(--ink), font-style: italic
.whyPunch strong — color: var(--accent), font-style: normal
.slide2heading — font: 400 clamp(28px, 4vw, 48px)/1.1 var(--serif), color: var(--ink), text-align: center, margin-bottom: clamp(24px, 3vw, 48px)
.slide2heading em — font-style: italic, color: var(--accent)
```

Responsive at max-width 768px: `.whyGrid` becomes single column.

- [ ] **Step 2: Add `SlideWhy` component to `page.jsx`**

Replace slide 2 placeholder with `<SlideWhy />`.

`SlideWhy` renders:

```jsx
<section className={`${styles.slide} ${styles.slide2}`}>
  <h2 className={styles.slide2heading}>Why <em>on-chain</em> ML?</h2>
  <div className={styles.whyGrid}>
    {/* Card 1: Timing Gap */}
    <div className={styles.whyCard}>
      <TimingGapSVG />  {/* inline SVG */}
      <span className={styles.whyLabel}>The timing gap</span>
      <h3 className={styles.whyTitle}>Off-chain servers can't keep up</h3>
      <p className={styles.whyBody}>
        Risk assessment that lives on a server introduces latency between block state
        and evaluation. <span className={styles.whyHighlight}>Mango Markets (2022): oracle price
        manipulated 1300%, off-chain engine couldn't re-evaluate atomically. $114M drained.</span>
      </p>
    </div>
    {/* Card 2: Trust/Availability */}
    <div className={styles.whyCard}>
      <TrustFailSVG />  {/* inline SVG */}
      <span className={styles.whyLabel}>The trust assumption</span>
      <h3 className={styles.whyTitle}>When you need it most, it's offline</h3>
      <p className={styles.whyBody}>
        Off-chain ML is an invisible trusted intermediary. <span className={styles.whyHighlight}>LUNA collapse (2022):
        gas spike prevented off-chain bots from landing transactions. Risk scoring failed
        when it mattered most.</span>
      </p>
    </div>
  </div>
  <div className={styles.whyBottom}>
    <p className={styles.whyPunch}>
      On-chain inference executes in the <strong>same transaction</strong>. No stale data. No latency. No trust.
    </p>
  </div>
</section>
```

**TimingGapSVG** — inline SVG, ~200x140 viewBox. Illustration palette:
- A rounded server box (--il-kraft fill, --il-stroke outline)
- A clock face with hands showing delay (--il-salmon)
- A dashed arrow to a chain icon, with a gap/break in the middle (--bad color)
- Text label "latency" in mono font

**TrustFailSVG** — inline SVG, ~200x140 viewBox:
- A rounded server box (--il-kraft fill, --il-stroke outline)
- A large X overlay (--bad stroke, 3px)
- A disconnected chain link (--il-lav)
- Text label "offline" in mono font

Both SVGs use `fill="none"` base, strokes from illustration palette, rounded line caps/joins.

- [ ] **Step 3: Verify Slide 2 renders**

Run: `cd web && npx next build 2>&1 | tail -5`
Expected: Compiles successfully.

Visually: navigate to slide 2 via arrow key. Two-column cards visible with SVG diagrams, text content, and bottom punchline.

- [ ] **Step 4: Commit**

```bash
git add web/app/pitch/page.jsx web/app/pitch/page.module.css
git commit -m "feat(pitch): add slide 2 — why on-chain ML"
```

---

### Task 3: Slide 3 — How the BNN Works (Neural Network Diagram)

**Files:**
- Modify: `web/app/pitch/page.jsx` (add `SlideHow` component with animated neural network SVG)
- Modify: `web/app/pitch/page.module.css` (add slide3 styles + animation keyframes)

**Interfaces:**
- Consumes: `.slide` base class from Task 1
- Produces: `SlideHow` component (internal)

- [ ] **Step 1: Add Slide 3 CSS to `page.module.css`**

```
.slide3 — text-align: center
.nnContainer — max-width: 900px, width: 100%, position: relative
.nnSvg — width: 100%, height: auto
.nnLabel — font: 400 clamp(28px, 4vw, 48px)/1.1 var(--serif), color: var(--ink), margin-bottom: 12px
.nnLabel em — font-style: italic, color: var(--accent)
.nnArch — font: 500 14px var(--mono), letter-spacing: .08em, color: var(--ink-3), margin-bottom: clamp(16px, 2vw, 32px)
.nnAnnotations — display: flex, flex-wrap: wrap, justify-content: center, gap: 12px 24px, margin-top: clamp(16px, 2vw, 32px), max-width: 900px
.nnChip — font: 400 13px var(--mono), color: var(--ink-2), background: var(--card), border: 1px solid var(--line), border-radius: 999px, padding: 6px 16px, box-shadow: var(--lift-1)
```

Keyframe animations:

```
@keyframes pulse — 0% { opacity: .3 } 50% { opacity: 1 } 100% { opacity: .3 }
@keyframes flowRight — 0% { stroke-dashoffset: 20 } 100% { stroke-dashoffset: 0 }
```

`@media (prefers-reduced-motion: reduce)` — `.nnSvg *` animation: none.

Responsive at max-width 768px: `.nnAnnotations` gap: 8px 16px. Chips font-size: 11px, padding: 4px 12px.

- [ ] **Step 2: Add `SlideHow` component to `page.jsx`**

Replace slide 3 placeholder with `<SlideHow />`.

The neural network SVG (viewBox="0 0 800 400", preserveAspectRatio="xMidYMid meet"):

**Layer layout (left to right):**
- x=80: Input layer — 3 circles (r=18), vertically spaced at y=120, 200, 280. Labels inside: "uint64" in 9px mono.
- x=300: Hidden 1 — 7 visible circles (r=10) representing 256 neurons, vertically stacked y=80..320 with "..." text in middle. Label below: "256 neurons". Group label: "XNOR + popcount" in 10px mono, --accent color.
- x=520: Hidden 2 — 5 visible circles (r=10) representing 96 neurons, y=100..300. Label below: "96 neurons".
- x=720: Output — 1 circle (r=22), y=200. Label inside: "Score" in 10px serif. Accent fill ring.

**Connections:**
- Lines from each input node to each hidden-1 visible node (--il-lav stroke, 1px, opacity .3)
- Lines from hidden-1 nodes to hidden-2 nodes (--il-mint stroke, 1px, opacity .3)
- Lines from hidden-2 nodes to output (--il-salmon stroke, 1.5px, opacity .4)
- One "active" path from input[1] → hidden1[3] → hidden2[2] → output: thicker (2.5px), --accent stroke, animated with `flowRight` keyframe, stroke-dasharray="10 10"

**Node fills:**
- Input nodes: --il-kraft fill, --il-stroke thin stroke
- Hidden-1 nodes: --il-lav fill, .6 opacity
- Hidden-2 nodes: --il-mint fill, .6 opacity  
- Output node: --accent fill at .15 opacity, --accent stroke 2px
- Active nodes along the highlight path: full opacity, subtle `pulse` animation with staggered delays (0s, .3s, .6s, .9s)

**Text labels in SVG:**
- Above input layer: "Input" (12px sans, --ink)
- Below hidden-1: "XNOR + popcount" (10px mono, --accent)
- Below output: "0 – 1000" (11px mono, --ink-2)

Below the SVG, render annotation chips:

```jsx
<div className={styles.nnAnnotations}>
  <span className={styles.nnChip}>9.7 KB weights as EVM bytecode</span>
  <span className={styles.nnChip}>EXTCODECOPY loads payload</span>
  <span className={styles.nnChip}>~200 gas per neuron</span>
  <span className={styles.nnChip}>Pure view — zero user gas</span>
</div>
```

- [ ] **Step 3: Verify Slide 3 renders**

Run: `cd web && npx next build 2>&1 | tail -5`
Expected: Compiles successfully.

Visually: navigate to slide 3. Neural network SVG diagram visible with animated data flow, all 4 layers, connection lines, and annotation chips below. Check at 320px width — SVG should scale down cleanly.

- [ ] **Step 4: Commit**

```bash
git add web/app/pitch/page.jsx web/app/pitch/page.module.css
git commit -m "feat(pitch): add slide 3 — animated BNN architecture diagram"
```

---

### Task 4: Slide 4 — Use Cases

**Files:**
- Modify: `web/app/pitch/page.jsx` (add `SlideUseCases` component)
- Modify: `web/app/pitch/page.module.css` (add slide4 styles)

**Interfaces:**
- Consumes: `.slide` base class from Task 1
- Produces: `SlideUseCases` component (internal), complete pitch deck

- [ ] **Step 1: Add Slide 4 CSS to `page.module.css`**

```
.slide4 — text-align: center
.slide4heading — font: 400 clamp(28px, 4vw, 48px)/1.1 var(--serif), color: var(--ink), margin-bottom: clamp(24px, 3vw, 48px)
.slide4heading em — font-style: italic, color: var(--accent)
.useCaseGrid — display: grid, grid-template-columns: 1fr 1fr, gap: clamp(16px, 2vw, 24px), max-width: 900px, width: 100%
.useCaseCard — background: var(--card), border: 1px solid var(--line), border-radius: var(--radius), padding: clamp(20px, 2.5vw, 32px), text-align: left, box-shadow: var(--lift-1), display: flex, flex-direction: column, gap: 12px
.useCaseMotif — width: 48px, height: 48px (SVG container)
.useCaseTitle — font: 500 clamp(16px, 1.8vw, 20px)/1.3 var(--sans), color: var(--ink)
.useCaseBody — font: 400 14px/1.6 var(--sans), color: var(--ink-2)
```

Responsive at max-width 768px: `.useCaseGrid` becomes single column.

- [ ] **Step 2: Add `SlideUseCases` component to `page.jsx`**

Replace slide 4 placeholder with `<SlideUseCases />`.

4 use case cards, each with a small inline SVG motif (48x48):

1. **Swap Gating** — motif: shield with checkmark (--il-mint fill, --il-stroke)
   - "Atomic risk check in the same tx as the swap. Contract reverts if score exceeds threshold."

2. **Risk Scoring** — motif: two chain links connected (--il-lav fill, --il-stroke)
   - "Deterministic, cross-chain verified. Same input, same output on Hedera and Sepolia."

3. **On-chain Chatbot** — motif: chat bubble with dots (--il-salmon fill, --il-stroke)
   - "INT8 transformer, 384 vocab, 2-layer attention. Full forward pass via eth_call."

4. **ENS Model Registry** — motif: folder/directory tree (--il-kraft fill, --il-stroke)
   - "Models discoverable via ENS subdomains. Weights, schemas, addresses — all on-chain."

```jsx
<section className={`${styles.slide} ${styles.slide4}`}>
  <h2 className={styles.slide4heading}>Use <em>cases</em></h2>
  <div className={styles.useCaseGrid}>
    {USE_CASES.map(uc => (
      <div key={uc.title} className={styles.useCaseCard}>
        <uc.Motif />
        <h3 className={styles.useCaseTitle}>{uc.title}</h3>
        <p className={styles.useCaseBody}>{uc.body}</p>
      </div>
    ))}
  </div>
</section>
```

Define `USE_CASES` as a const array at the top of the file with `{ title, body, Motif }` objects where Motif is an inline SVG component.

- [ ] **Step 3: Final verification — full deck**

Run: `cd web && npx next build 2>&1 | tail -5`
Expected: Compiles successfully, `/pitch` in route list.

Full walkthrough:
- Load /pitch — Slide 1 renders with Pinwheel, heading, tagline, URL
- Press right arrow — Slide 2 with two problem cards + SVG diagrams + punchline
- Press right arrow — Slide 3 with animated neural network + annotation chips
- Press right arrow — Slide 4 with 2x2 use case grid + motifs
- Press right arrow — blocked (last slide)
- Press left arrow — navigates back
- Click dots — jumps to correct slide
- Touch swipe — navigates correctly
- Check 320px mobile — all slides stack/scale appropriately
- Verify prefers-reduced-motion — animations stop

- [ ] **Step 4: Commit**

```bash
git add web/app/pitch/page.jsx web/app/pitch/page.module.css
git commit -m "feat(pitch): add slide 4 — use cases, complete pitch deck"
```
