import { notFound } from "next/navigation";

/* The pitch deck is not public. /pitch returns the site's 404 page.
   The deck itself is kept in PitchDeck.jsx; to show it again, render
   <PitchDeck /> here instead of calling notFound(). */
export default function Page() {
  notFound();
}
