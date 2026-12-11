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
          onchAIn collects as little as it can. Inference runs on-chain, from your
          browser, with no intermediary. The only personal data we keep is the
          email you give us if you join the waitlist.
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
              Chat prompts and classifier inputs are never sent to our servers. Every
              contract call is a direct JSON-RPC request from your browser to the
              public blockchain node. The guarded swap example is the one exception:
              its test-token faucet and admission step send your testnet wallet
              address to our server so it can fund and register the swap.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Waitlist
            </h2>
            <p>
              If you join the waitlist we store your email, the optional role and model
              description you enter, the time you signed up, and a one-way hash of your
              IP address used only to limit spam. We use it only to contact you about
              onchAIn access and never sell or share it. To be removed, reply to any
              email we send you.
            </p>
          </div>

          <div>
            <h2 style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 8 }}>
              Embedded video
            </h2>
            <p>
              The ETHGlobal video on the home page is embedded from YouTube in
              privacy-enhanced mode (youtube-nocookie.com). YouTube may store data in your
              browser once you press play, under Google&rsquo;s own policies.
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
