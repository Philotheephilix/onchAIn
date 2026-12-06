import "./globals.css";
import Providers from "@/components/Providers";

export const metadata = {
  title: "onchAIn — run the model on-chain",
  description:
    "onchAIn runs an integer-only binary neural network inside the contract, reading authenticated model bytes from chain. The same verdict gates a Uniswap v4 swap on Sepolia and a risk-gated agent action on Hedera. Testnet prototype.",
  metadataBase: new URL("https://getonchain.tech"),
  openGraph: {
    title: "onchAIn — run the model on-chain",
    description:
      "An integer-only neural network that runs inside the contract. Same verdict gates a Uniswap v4 swap and a risk-gated Hedera agent. Testnet prototype, synthetic inputs.",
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
