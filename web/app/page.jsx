import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import CourseStart from "@/components/CourseStart";
import LessonPreview from "@/components/LessonPreview";
import MoreThan from "@/components/MoreThan";
import TrustedBy from "@/components/TrustedBy";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <a className="io-skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero />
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
