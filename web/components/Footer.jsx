import Pinwheel from "@/components/Pinwheel";
import { GITHUB_URL as GH } from "@/lib/site";
import styles from "./Footer.module.css";

const columns = [
  {
    heading: "Product",
    links: [
      { label: "How it works", href: "/#how" },
      { label: "Inference engine", href: "/#inference" },
      { label: "Live today", href: "/#start" },
      { label: "Join the waitlist", href: "/#waitlist" },
    ],
  },
  {
    heading: "Live examples",
    links: [
      { label: "ENS discovery", href: "/demos/discovery" },
      { label: "Hedera audit log", href: "/demos/ledger" },
      { label: "Guarded swap", href: "/demos/gate" },
      { label: "On-chain chatbot", href: "/demos/chatbot" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "The spec", href: `${GH}#readme`, external: true },
      { label: "FAQ", href: "/#faq" },
      { label: "GitHub", href: GH, external: true },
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
              <a href="/" className={styles.brand}>
                <Pinwheel size={26} />
                <span className={styles.brandName}>onch<em>AI</em>n</span>
              </a>
              <p className={styles.tagline}>Verifiable inference for your own models.</p>
              <a href={`${GH}#readme`} target="_blank" rel="noopener noreferrer" className={styles.email}>Read the spec</a>
            </div>

            {/* link columns */}
            {columns.map((col) => (
              <div key={col.heading} className={styles.linkCol}>
                <p className={styles.colHeading}>{col.heading}</p>
                <ul className={styles.colList}>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className={styles.colLink}
                        {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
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
            <a href="/terms" className={styles.legalLink}>Terms</a>
            <a href="/privacy" className={styles.legalLink}>Privacy</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
