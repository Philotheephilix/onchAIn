import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/terms",
  title: "Terms of Use — onchAIn",
  description:
    "The terms for using the onchAIn website, its live examples on testnets and the waitlist.",
});

const H2 = { fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 };

function Section({ title, children }) {
  return (
    <div>
      <h2 style={H2}>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

export default function TermsPage() {
  return (
    <section className="io-section">
      <div className="io-container" style={{ maxWidth: 680, paddingTop: "clamp(32px, 5vw, 64px)", paddingBottom: 64 }}>
        <Link href="/" className="io-back">&larr; Home</Link>

        <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(28px, 4vw, 44px)", marginTop: 24 }}>
          Terms of Use
        </h1>
        <p className="io-lead" style={{ marginTop: 16, maxWidth: "55ch" }}>
          onchAIn is in early development. The live examples run on public testnets,
          and no real funds are involved.
        </p>
        <p style={{ marginTop: 12, fontSize: 13, color: "var(--ink-3)" }}>Last updated December 11, 2026</p>

        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 32, fontFamily: "var(--sans)", fontSize: 15, lineHeight: 1.7, color: "var(--ink-2)" }}>
          <Section title="Testnet only">
            Every transaction the site asks you to sign is on Hedera testnet or Ethereum
            Sepolia. The site never sends mainnet transactions. Tokens in the examples
            are test tokens with no monetary value.
          </Section>

          <Section title="No guarantees">
            Model outputs are experimental. The risk classifier and the on-chain chatbot
            are reference models, not financial advice and not production risk engines.
            The site and the contracts are provided as they are, and you use them at
            your own discretion.
          </Section>

          <Section title="Early access">
            Uploading your own model isn&rsquo;t available yet. Joining the waitlist
            doesn&rsquo;t guarantee access or a date, and the product may change before
            it launches.
          </Section>

          <Section title="Open source">
            The contracts, models and site code are publicly auditable, and model
            weights are stored on-chain as contract bytecode.
          </Section>

          <Section title="Wallet interactions">
            When you connect a wallet, the site asks to read your address and to send
            testnet transactions that you approve. Your private keys are never sent or
            stored, and all signing happens in your wallet.
          </Section>

          <Section title="Privacy">
            The site uses no cookies, analytics or tracking. The{" "}
            <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy page</Link>{" "}
            explains the little data that does reach us, such as waitlist signups and the
            testnet wallet address the guarded swap example uses.
          </Section>
        </div>
      </div>
    </section>
  );
}
