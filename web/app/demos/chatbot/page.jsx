import ChatbotDemo from "./ChatbotDemo";

export const metadata = {
  title: "On-chain chatbot — onchAIn",
  description: "A tiny INT8 transformer that generates every reply inside a smart contract on Hedera testnet.",
};

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <ChatbotDemo />;
}
