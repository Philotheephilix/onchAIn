import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import ValueProps from "@/components/ValueProps";
import BuildFlow from "@/components/BuildFlow";
import Recognition from "@/components/Recognition";
import Waitlist from "@/components/Waitlist";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <a className="io-skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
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
