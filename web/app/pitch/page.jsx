import PitchDeck from "./PitchDeck";

export const metadata = {
  title: "Pitch — onchAIn",
  description: "The onchAIn pitch: verifiable ML inference that runs inside smart contracts.",
};

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <PitchDeck />;
}
