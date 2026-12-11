import "./globals.css";
import Providers from "@/components/Providers";
import { RECOGNITION_LABEL } from "@/lib/site";

export const metadata = {
  title: "onchAIn — run your ML model on-chain",
  description:
    "Upload a small ML model, like a classifier or risk scorer, compile it to integer-only contract code, and serve inference any chain can verify. Self-serve upload is coming soon; join the waitlist.",
  metadataBase: new URL("https://getonchain.tech"),
  openGraph: {
    title: "onchAIn — run your ML model on-chain",
    description:
      `Verifiable on-chain inference for your own small ML models. ${RECOGNITION_LABEL}. Join the waitlist.`,
    type: "website",
    siteName: "onchAIn",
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
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
