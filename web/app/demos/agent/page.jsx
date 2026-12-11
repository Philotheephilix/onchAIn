import AgentDemo from "./AgentDemo";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/demos/agent",
  title: "Risk-gated agent — onchAIn",
  description:
    "An off-chain agent that trades only when the on-chain risk model allows it.",
});

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <AgentDemo />;
}
