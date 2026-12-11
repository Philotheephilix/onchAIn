import "./globals.css";
import Providers from "@/components/Providers";
import JsonLd from "@/components/JsonLd";
import { RECOGNITION_LABEL } from "@/lib/site";
import {
  SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_X, AUTHOR, KEYWORDS, siteGraph,
} from "@/lib/seo";

const TITLE = "onchAIn — run your ML model on-chain";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: KEYWORDS,
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
  creator: AUTHOR.name,
  publisher: SITE_NAME,
  category: "technology",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: TITLE,
    description:
      `Verifiable on-chain inference for your own small ML models. ${RECOGNITION_LABEL}. Join the waitlist.`,
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_X,
    creator: AUTHOR.x,
    title: TITLE,
    description:
      `Verifiable on-chain inference for your own small ML models. ${RECOGNITION_LABEL}. Join the waitlist.`,
  },
  icons: {
    icon: "/brand/logo/favicon.svg",
    apple: "/brand/logo/apple-touch-icon.png",
  },
};

export const viewport = {
  themeColor: "#F7F6F3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="light">
      <body>
        <JsonLd graph={siteGraph()} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
