import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy — onchAIn",
  description:
    "What onchAIn collects when you join the waitlist or request a model, how it is used and how to have it removed.",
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

export default function PrivacyPage() {
  return (
    <section className="io-section">
      <div className="io-container" style={{ maxWidth: 680, paddingTop: "clamp(32px, 5vw, 64px)", paddingBottom: 64 }}>
        <Link href="/" className="io-back">&larr; Home</Link>

        <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(28px, 4vw, 44px)", marginTop: 24 }}>
          Privacy
        </h1>
        <p className="io-lead" style={{ marginTop: 16, maxWidth: "55ch" }}>
          onchAIn collects as little as it can. Inference runs on-chain, called from
          your browser. The only personal data we keep is what you give us when you
          join the waitlist.
        </p>
        <p style={{ marginTop: 12, fontSize: 13, color: "var(--ink-3)" }}>Last updated December 11, 2026</p>

        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 32, fontFamily: "var(--sans)", fontSize: 15, lineHeight: 1.7, color: "var(--ink-2)" }}>
          <Section title="No cookies">
            This site sets no cookies, for analytics, sessions or anything else, so
            there is no cookie banner. The one thing it saves in your browser is a
            small setting in local storage that remembers you connected a wallet in
            the guarded swap example, so it can reconnect next time. Clearing this
            site&rsquo;s data in your browser removes it.
          </Section>

          <Section title="No analytics or tracking">
            We use no analytics, pixels or fingerprinting, and we don&rsquo;t track what
            you do on the site. Like any website, our hosting provider keeps standard
            request logs, such as IP addresses, for a limited time to run and secure
            the service.
          </Section>

          <Section title="What reaches our server">
            Chat prompts and classifier inputs never reach our server. Those contract
            calls go straight from your browser to a public blockchain node. Three things
            do reach our server: the waitlist and model request forms, described
            below, and the guarded
            swap example&rsquo;s test-token faucet and admission step, which send your
            testnet wallet address so we can fund and register the swap. To stop the
            demo from being drained, we count requests per wallet address and per
            one-way hash of your IP address, and delete those counts within a day.
            We don&rsquo;t otherwise keep those addresses, beyond the transactions
            themselves, which are public on the testnet.
          </Section>

          <Section title="Waitlist">
            If you join the waitlist, we store your email, the role, model type,
            model size and description you choose to enter, the time you signed up, and a one-way hash
            of your IP address that we use only to limit spam. We use it to contact you
            about onchAIn access, and to send product updates only if you tick
            that box. We don&rsquo;t sell it, and we don&rsquo;t share it
            with anyone except the database service that stores it. To be removed,
            reply to any email we send you.
          </Section>

          <Section title="Model requests">
            If you request a model, we store what you write, the options you pick,
            the time and the same one-way IP hash used to limit spam. We don&rsquo;t
            ask for your email. We use requests to decide which models to build.
          </Section>

          <Section title="Embedded video">
            The ETHGlobal video on the home page is embedded from YouTube in its
            privacy-enhanced mode (youtube-nocookie.com). YouTube may store data in your
            browser when the player loads or when you press play, under Google&rsquo;s
            own policies.
          </Section>

          <Section title="Wallet data">
            When you connect a wallet, it talks to the chain directly through your
            browser&rsquo;s wallet extension. The site never sees your private key, and
            every transaction is signed in your wallet after you approve it. Your
            wallet address is held in browser memory while the page is open. Anything
            you do on-chain, like a test swap, is public on that chain and can&rsquo;t
            be deleted.
          </Section>

          <Section title="On-chain transparency">
            Model weights, contract code and inference results live on public chains,
            so anyone can check them.
          </Section>

          <Section title="Third-party RPC nodes">
            Your browser reads the chains through public RPC endpoints (Hashio,
            thirdweb and PublicNode). These providers may log IP addresses under their own
            policies. We don&rsquo;t control that, but we chose providers that need no
            API keys or accounts.
          </Section>
        </div>
      </div>
    </section>
  );
}
