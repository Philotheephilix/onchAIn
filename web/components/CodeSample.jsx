import Parallax from "@/components/Parallax";
import styles from "./CodeSample.module.css";

/* How a contract calls a model. The interface matches the live risk model
   (SentinelBNN.evaluate on Sepolia and Hedera testnet), and 488 is its
   "safe" cutoff from the model manifest (BNN_CUTOFFS.lower). */
const FILE = "GuardedSwap.sol";
const CODE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

interface IRiskModel {
    function evaluate(uint64[3] calldata features)
        external view returns (int32 margin, uint16 score);
}

contract GuardedSwap {
    IRiskModel public immutable riskModel;
    uint16 public constant SAFE_CUTOFF = 488;

    constructor(IRiskModel model) {
        riskModel = model;
    }

    function swap(uint64[3] calldata features) external {
        // The ML model runs inside this call, in integer math
        (, uint16 score) = riskModel.evaluate(features);
        require(score <= SAFE_CUTOFF, "risky swap blocked");
        // ...carry on with the swap
    }
}`;

const KEYWORDS = new Set([
  "pragma", "solidity", "interface", "contract", "function", "external", "view",
  "returns", "public", "immutable", "constant", "constructor", "calldata", "memory",
  "return", "if", "else",
]);
const TYPES = /^(u?int\d*|address|bool|bytes\d*|string)$/;
const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*")|(\^?\d[\d.]*)|([A-Za-z_]\w*)|(\s+)|(.)/g;

/* A tiny Solidity highlighter, run on the server so no script ships for it. */
function highlight(line) {
  const out = [];
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    const [text, comment, str, num, ident] = m;
    let cls = null;
    if (comment) cls = styles.com;
    else if (str) cls = styles.str;
    else if (num) cls = styles.num;
    else if (ident) {
      const next = line.slice(TOKEN.lastIndex).trimStart()[0];
      if (KEYWORDS.has(ident)) cls = styles.kw;
      else if (TYPES.test(ident) || /^[A-Z][a-z]/.test(ident) || /^I[A-Z]/.test(ident)) cls = styles.type;
      else if (next === "(") cls = styles.fn;
      else if (/^[A-Z_]+$/.test(ident)) cls = styles.num;
    }
    out.push(cls ? <span key={m.index} className={cls}>{text}</span> : text);
  }
  return out;
}

export default function CodeSample() {
  const lines = CODE.split("\n");
  return (
    <section id="code" className={`io-section ${styles.sec}`}>
      <Parallax className={`io-container ${styles.wrap}`}>
        <div className={styles.copy}>
          <p className="io-eyebrow io-reveal">In your contract</p>
          <h2 className="io-reveal io-reveal-2">
            Call a model from <em>Solidity</em>.
          </h2>
          <p className="io-lead io-reveal io-reveal-3">
            A model is a contract with one view function. Pass in the inputs and
            get the result back in the same transaction, then decide what happens.
          </p>
          <ul className={`${styles.points} io-reveal io-reveal-4`}>
            <li>One call, no oracle or callback</li>
            <li>The same input gives the same score on every chain</li>
            <li>This is the interface of the live risk model</li>
          </ul>
        </div>

        <figure className={`${styles.term} io-reveal io-reveal-3`}>
          <figcaption className={styles.bar}>
            <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
            <span className={styles.file}>{FILE}</span>
            <span className={styles.lang}>Solidity</span>
          </figcaption>
          <pre className={styles.pre}>
            <code>
              {lines.map((l, i) => (
                <span key={i} className={styles.line}>
                  <span className={styles.ln} aria-hidden="true">{i + 1}</span>
                  <span>{highlight(l)}{"\n"}</span>
                </span>
              ))}
            </code>
          </pre>
        </figure>
      </Parallax>
    </section>
  );
}
