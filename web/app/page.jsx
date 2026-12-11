import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import CodeSample from "@/components/CodeSample";
import ValueProps from "@/components/ValueProps";
import BuildFlow from "@/components/BuildFlow";
import Recognition from "@/components/Recognition";
import Waitlist from "@/components/Waitlist";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { FAQ_ITEMS } from "@/lib/faq";
import { RECOGNITION_LABEL } from "@/lib/site";
import { pageMetadata, productGraph } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/",
  title: "onchAIn — run your ML model on-chain",
  description:
    `Verifiable on-chain inference for your own small ML models, like classifiers and risk scorers. ${RECOGNITION_LABEL}. Join the waitlist.`,
});

export default function Home() {
  return (
    <>
      <JsonLd graph={productGraph(FAQ_ITEMS)} />
      <a className="io-skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
        <CodeSample />
        <ValueProps />
        <BuildFlow />
        <Recognition />
        <Waitlist />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
