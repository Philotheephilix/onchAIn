import Link from "next/link";

export const metadata = { title: "Privacy — onchAIn" };

export default function PrivacyPage() {
  return (
    <section className="io-section">
      <div className="io-container" style={{ maxWidth: 680, paddingTop: "clamp(32px, 5vw, 64px)", paddingBottom: 64 }}>
        <Link href="/" className="io-back">&larr; Home</Link>

        <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(28px, 4vw, 44px)", marginTop: 24 }}>
          Privacy
        </h1>
        <p className="io-lead" style={{ marginTop: 16, maxWidth: "55ch" }}>
          onchAIn collects nothing. Everything runs on-chain, from your browser,
          with no intermediary.
        </p>

        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 32, fontFamily: "var(--sans)", fontSize: 15, lineHeight: 1.7, color: "var(--ink-2)" }}>
          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              No cookies
            </h2>
            <p>
              This site sets no cookies — not for analytics, not for sessions, not
              for anything. There is no cookie banner because there are no cookies.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              No analytics or tracking
            </h2>
            <p>
              No Google Analytics, no Mixpanel, no Plausible, no pixel tags, no
              fingerprinting. We do not know who visits this site or what they do on it.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              No server-side logging
            </h2>
            <p>
              Chat prompts, classifier inputs, and wallet addresses are never sent to
              our servers. Every contract call is a direct JSON-RPC request from your
              browser to the public blockchain node. We have no backend that could
              log them.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Wallet data
            </h2>
            <p>
              When you connect a wallet, it communicates with the chain directly via
              your browser&rsquo;s injected provider. The site never sees or stores your
              private key. Your wallet address is held in browser memory only for the
              duration of the session and is discarded on page close.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              On-chain transparency
            </h2>
            <p>
              All model weights, contract code, and inference results are publicly
              verifiable on-chain. The ENS model registry resolves live records. Every
              decision receipt is logged to Hedera Consensus Service. Nothing is opaque.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Third-party RPC nodes
            </h2>
            <p>
              Browser requests go through public RPC endpoints (Hashio, ThirdWeb,
              PublicNode). These providers may log IP addresses per their own policies.
              We have no control over that, but we chose providers that do not require
              API keys or authentication.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
