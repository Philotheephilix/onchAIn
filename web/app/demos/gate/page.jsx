import GateDemo from "./GateDemo";

export const metadata = {
  title: "Guarded swap — onchAIn",
  description: "A risk model running on-chain decides whether a swap goes through: live on Sepolia, simulated on Hedera.",
};

/* Server-rendered page. The interactive parts live in the client component,
   which is still rendered to HTML on the server and then hydrated. */
export default function Page() {
  return <GateDemo />;
}
