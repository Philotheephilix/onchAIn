import SpamDemo from "./SpamDemo";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/demos/spam",
  title: "On-chain spam filter — onchAIn",
  description:
    "A Hugging Face BERT spam classifier compiled to int8 and run entirely inside one eth_call on Sepolia. Type a message and the contract says ham or spam.",
});

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <SpamDemo />;
}
