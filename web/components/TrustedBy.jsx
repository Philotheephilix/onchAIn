import Parallax from "@/components/Parallax";
import styles from './TrustedBy.module.css';

const chips = [
  "Uniswap v4",
  "Hedera",
  "ENS",
  "LayerZero",
  "HCS",
  "SaucerSwap",
  "Foundry",
  "viem",
];

export default function TrustedBy() {
  return (
    <section id="trust" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        <Parallax>
          <p className={`io-eyebrow io-center io-reveal ${styles.eyebrow}`}>
            Built with
          </p>
          <div
            className={`${styles.chipRow} io-reveal io-reveal-2`}
            role="list"
            aria-label="Technologies used"
          >
            {chips.map((name) => (
              <span key={name} className={styles.chip} role="listitem">
                {name}
              </span>
            ))}
          </div>
        </Parallax>
      </div>
    </section>
  );
}
