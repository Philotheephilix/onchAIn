import Pinwheel from "@/components/Pinwheel";
import styles from "./Footer.module.css";

const columns = [
  {
    heading: "Protocol",
    links: [
      { label: "Overview", href: "#top" },
      { label: "How it works", href: "#how" },
      { label: "Surfaces", href: "#start" },
      { label: "Audit", href: "#more" },
    ],
  },
  {
    heading: "Chains",
    links: [
      { label: "Ethereum Sepolia", href: "#start" },
      { label: "Hedera", href: "#start" },
      { label: "ENS discovery", href: "#more" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "The spec", href: "#" },
      { label: "FAQ", href: "#faq" },
      { label: "GitHub", href: "#" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      {/* ---- top: paper band with link columns ---- */}
      <div className={styles.topBand}>
        <div className={`io-container ${styles.topInner}`}>
          <div className={styles.grid}>
            {/* brand blurb */}
            <div className={styles.brandCol}>
              <a href="#top" className={styles.brand}>
                <Pinwheel size={26} />
                <span className={styles.brandName}>onch<em>AI</em>n</span>
              </a>
              <p className={styles.tagline}>Models that run on-chain.</p>
              <a href="#" className={styles.email}>Read the spec</a>
            </div>

            {/* link columns */}
            {columns.map((col) => (
              <div key={col.heading} className={styles.linkCol}>
                <p className={styles.colHeading}>{col.heading}</p>
                <ul className={styles.colList}>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className={styles.colLink}>
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---- bottom: deep dark band with giant wordmark ---- */}
      <div className={styles.deepBand}>
        <div className={styles.deepInner}>
          <div className={styles.wordmarkRow}>
            <span className={styles.wordmark}>
              onch<em>AI</em>n
            </span>
            <span className={styles.wordmarkPin}>
              <Pinwheel className={styles.wordmarkPinwheel} />
            </span>
          </div>

          <div className={`io-container ${styles.legalRow}`}>
            <span className={styles.legalItem}>&copy; 2026 onchAIn</span>
            <a href="#" className={styles.legalLink}>Terms</a>
            <a href="#" className={styles.legalLink}>Privacy</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
