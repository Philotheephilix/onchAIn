import Link from "next/link";

export const metadata = { title: "Terms of Use — onchAIn" };

export default function TermsPage() {
  return (
    <section className="io-section">
      <div className="io-container" style={{ maxWidth: 680, paddingTop: "clamp(32px, 5vw, 64px)", paddingBottom: 64 }}>
        <Link href="/" className="io-back">&larr; Home</Link>

        <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(28px, 4vw, 44px)", marginTop: 24 }}>
          Terms of Use
        </h1>
        <p className="io-lead" style={{ marginTop: 16, maxWidth: "55ch" }}>
          onchAIn is an open-source research project. All inference runs on public
          testnets — no mainnet funds are involved.
        </p>

        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 32, fontFamily: "var(--sans)", fontSize: 15, lineHeight: 1.7, color: "var(--ink-2)" }}>
          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Testnet only
            </h2>
            <p>
              Every contract call targets Hedera testnet or Ethereum Sepolia. Tokens used
              in demos are synthetic test tokens with no monetary value. No real assets are
              at risk.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              No guarantees
            </h2>
            <p>
              Model outputs are experimental. The BNN risk classifier and the on-chain chatbot
              are research prototypes — not financial advice, not production risk engines.
              Use at your own discretion.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Open source
            </h2>
            <p>
              All contracts, models, and frontend code are publicly auditable. Weights are
              stored as EVM bytecode on-chain. Nothing is hidden behind a server.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Wallet interactions
            </h2>
            <p>
              When you connect a wallet, the site requests only read access and testnet
              transaction signing. No private keys are transmitted or stored. All signing
              happens locally in your wallet.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              No tracking
            </h2>
            <p>
              This site does not use cookies, analytics, or any form of user tracking.
              There is no server-side logging of wallet addresses or prompts. Every
              interaction is a direct RPC call from your browser to the public chain.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
