import ClassifierDemo from "./ClassifierDemo";

export const metadata = {
  title: "Determinism check — onchAIn",
  description: "Run the integer risk classifier on Hedera testnet and get the same verdict from the same bytes.",
};

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <ClassifierDemo />;
}
