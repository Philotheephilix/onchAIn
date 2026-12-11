import "./globals.css";
import Providers from "@/components/Providers";
import { RECOGNITION_LABEL } from "@/lib/site";

export const metadata = {
  title: "onchAIn — run your model on-chain",
  description:
    "Upload a model, compile it to integer-only contract code, and serve inference any chain can verify. ENS discovery and a Hedera audit log built in. Self-serve upload is coming soon; join the waitlist.",
  metadataBase: new URL("https://getonchain.tech"),
  openGraph: {
    title: "onchAIn — run your model on-chain",
    description:
      `Verifiable on-chain inference for your own models, with ENS discovery and a Hedera audit log. ${RECOGNITION_LABEL}. Join the waitlist.`,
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
