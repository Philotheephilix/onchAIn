import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import CourseStart from "@/components/CourseStart";
import LessonPreview from "@/components/LessonPreview";
import MoreThan from "@/components/MoreThan";
import TrustedBy from "@/components/TrustedBy";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import Link from "next/link";

export default function Home() {
  return (
    <>
      <a className="io-skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
        <div
          style={{
            textAlign: "center",
            paddingBlock: "0 var(--section-y)",
            marginTop: "-24px",
          }}
        >
          <Link
            href="/demos"
            className="io-btn io-btn--ghost"
            style={{ gap: "8px" }}
          >
            Explore live demos
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
        <CourseStart />
        <LessonPreview />
        <MoreThan />
        <TrustedBy />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
