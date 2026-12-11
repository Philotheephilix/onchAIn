import Parallax from "@/components/Parallax";
import { RECOGNITION_LABEL } from "@/lib/site";
import styles from "./Hero.module.css";

/* Product hero: one message, two actions, one example of what using it looks like. */
export default function Hero() {
  return (
    <section id="top" className={`io-section ${styles.hero}`}>
      <div className="io-container">
        <Parallax className={styles.inner}>
          <div className="io-glow" aria-hidden="true" />

          <a href="#recognition" className={`io-reveal ${styles.badge}`}>
            <span className={styles.badgeDot} aria-hidden="true" />
            {RECOGNITION_LABEL}
            <span aria-hidden="true">&rarr;</span>
          </a>

          <h1 className={`${styles.headline} io-reveal io-reveal-2`}>
            Run <span className="io-doto">ML models</span> <em>on&#8209;chain</em>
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

          <figure className={`${styles.code} io-reveal io-reveal-4`}>
            <figcaption className={styles.codeBar}>
              <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
              <span>Calling an ML model from Solidity</span>
            </figcaption>
            <pre><code>{`// The ML model runs inside this call: integer math, same answer on every chain
(, uint16 score) = riskModel.evaluate(features); // features: uint64[3]

require(score <= 488, "risky swap blocked");`}</code></pre>
          </figure>
        </Parallax>
      </div>
    </section>
  );
}
