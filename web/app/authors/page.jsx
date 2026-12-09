import styles from "./page.module.css";
import Pinwheel from "@/components/Pinwheel";

export const metadata = {
  title: "Authors · onchAIn",
  description: "Meet the team behind onchAIn — on-chain AI inference.",
};

/* -- Platform icons (inline SVG, no extra deps) -- */
function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 18L18 6M6 6H18V18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PLATFORM_ICON = {
  x: XIcon,
  instagram: InstagramIcon,
};

const AUTHORS = [
  {
    name: "Philo Sanjay Chamberline",
    links: [
      { platform: "x", handle: "philotheephilix", url: "https://x.com/philotheephilix" },
      { platform: "instagram", handle: "philotheephilix", url: "https://instagram.com/philotheephilix" },
    ],
  },
  {
    name: "Freedan Jeremiah",
    links: [
      { platform: "x", handle: "FreedanJeremiah", url: "https://x.com/FreedanJeremiah" },
      { platform: "instagram", handle: "freedanjeremiah", url: "https://instagram.com/freedanjeremiah" },
    ],
  },
  {
    name: "Jayasurya R",
    links: [
      { platform: "x", handle: "_jayasurya_r", url: "https://x.com/_jayasurya_r" },
    ],
  },
  {
    name: "onchAIn",
    links: [
      { platform: "x", handle: "0xgetonchAIn", url: "https://x.com/0xgetonchAIn" },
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
                {author.links.map((link) => {
                  const Icon = PLATFORM_ICON[link.platform];
                  return (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.link}
                      aria-label={`${link.platform} — @${link.handle}`}
                    >
                      {Icon && <Icon />}
                      <span className={styles.linkHandle}>@{link.handle}</span>
                      <ArrowIcon />
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <a href="https://getonchain.tech" className={styles.backLink}>← getonchain.tech</a>
      </div>
    </main>
  );
}
