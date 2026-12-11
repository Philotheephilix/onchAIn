/* Site identity, author and per-page metadata helpers for SEO and AI answer
   engines. Safe to import from server and client code (no secrets here). */

import { RECOGNITION_LABEL, RECOGNITION_VIDEO_URL } from "@/lib/site";

export const SITE_URL = "https://getonchain.tech";
export const SITE_NAME = "onchAIn";
export const SITE_TAGLINE = "Run small ML models on-chain";
export const SITE_DESCRIPTION =
  "onchAIn turns small ML models, like classifiers and risk scorers, into integer-only contract code that any smart contract can call and anyone can verify. No GPU server, no oracle. Self-serve upload is coming soon; join the waitlist.";
export const SITE_X = "@0xgetonchAIn";

/* The author, as described on his own site, philotheephilix.in. */
export const AUTHOR = {
  name: "Philo Sanjay Chamberline",
  url: "https://philotheephilix.in",
  jobTitle: "Full Stack Web & App Developer",
  description: "Full-stack builder at the intersection of Web3 and AI.",
  x: "@philotheephilix",
  sameAs: [
    "https://x.com/philotheephilix",
    "https://linkedin.com/in/philotheephilix",
  ],
};

export const KEYWORDS = [
  "on-chain machine learning",
  "on-chain inference",
  "verifiable inference",
  "ML models in smart contracts",
  "Solidity machine learning",
  "binary neural network",
  "INT8 quantization",
  "integer-only inference",
  "EVM",
  "Ethereum",
  "Hedera",
  "risk scoring",
  "Uniswap v4 hook",
  "ETHGlobal",
];

/* The share card from app/opengraph-image.jsx. Pages that set their own
   Open Graph fields have to name it, or Next.js leaves the image out. */
const SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "onchAIn: run small ML models on-chain",
};

/* Metadata for one page: title, description, canonical URL, Open Graph and
   X card text, with the share card. */
export function pageMetadata({ path, title, description }) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: path,
      title,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      site: SITE_X,
      creator: AUTHOR.x,
      title,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

/* Structured data (schema.org JSON-LD). */
export const ORG_ID = `${SITE_URL}/#organization`;
export const AUTHOR_ID = `${AUTHOR.url}/#person`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export function siteGraph() {
  return [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/brand/logo/icon-512.png`,
      description: SITE_DESCRIPTION,
      founder: { "@id": AUTHOR_ID },
      sameAs: ["https://x.com/0xgetonchAIn"],
    },
    {
      "@type": "Person",
      "@id": AUTHOR_ID,
      name: AUTHOR.name,
      url: AUTHOR.url,
      jobTitle: AUTHOR.jobTitle,
      description: AUTHOR.description,
      sameAs: AUTHOR.sameAs,
    },
    {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": ORG_ID },
      author: { "@id": AUTHOR_ID },
    },
  ];
}

export function productGraph(faqItems) {
  return [
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web, EVM-compatible blockchains",
      description: SITE_DESCRIPTION,
      author: { "@id": AUTHOR_ID },
      publisher: { "@id": ORG_ID },
      award: RECOGNITION_LABEL,
      subjectOf: {
        "@type": "VideoObject",
        name: "ETHGlobal Agentic Markets 2026 closing ceremony",
        embedUrl: RECOGNITION_VIDEO_URL,
      },
      featureList: [
        "Runs small ML models, such as classifiers and risk scorers, inside smart contracts",
        "Integer-only inference: 1-bit and INT8 networks, no floating point",
        "The same input gives the same output on every EVM chain",
        "Callable from Solidity in a single view call",
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: faqItems.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];
}
