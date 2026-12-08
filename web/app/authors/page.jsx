import styles from "./page.module.css";
import Pinwheel from "@/components/Pinwheel";

export const metadata = {
  title: "Authors · onchAIn",
  description: "Meet the team behind onchAIn — on-chain AI inference.",
};

const AUTHORS = [
  {
    name: "Philo Sanjay Chamberline",
    links: [
      { label: "𝕏 (Twitter)", handle: "philotheephilix", url: "https://x.com/philotheephilix" },
      { label: "Instagram", handle: "philotheephilix", url: "https://instagram.com/philotheephilix" },
    ],
  },
  {
    name: "Freedan Jeremiah",
    links: [
      { label: "𝕏 (Twitter)", handle: "FreedanJeremiah", url: "https://x.com/FreedanJeremiah" },
      { label: "Instagram", handle: "freedanjeremiah", url: "https://instagram.com/freedanjeremiah" },
    ],
  },
  {
    name: "Jayasurya R",
    links: [
      { label: "𝕏 (Twitter)", handle: "_jayasurya_r", url: "https://x.com/_jayasurya_r" },
    ],
  },
];

export default function AuthorsPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Pinwheel size={48} />
          <span className={styles.brandName}>onch<em>AI</em>n</span>
        </div>
        <h1 className={styles.title}>Meet the team</h1>
        <div className={styles.list}>
          {AUTHORS.map((author) => (
            <div key={author.name} className={styles.author}>
              <h2 className={styles.authorName}>{author.name}</h2>
              <div className={styles.links}>
                {author.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.link}
                  >
                    <span className={styles.linkLabel}>{link.label}</span>
                    <span className={styles.linkHandle}>@{link.handle}</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 18L18 6M6 6H18V18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <a href="https://getonchain.tech" className={styles.backLink}>← getonchain.tech</a>
      </div>
    </main>
  );
}
