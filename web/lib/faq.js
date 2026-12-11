/* FAQ questions and answers. Shared by the FAQ section and the FAQPage
   structured data, so search engines and AI answer engines read the same text. */

export const FAQ_ITEMS = [
  {
    q: "Can I deploy my own model today?",
    a: "Not yet. Self-serve upload is in development. Join the waitlist and we will reach out as we open access. In the meantime, you can try reference models running on-chain in the live examples.",
  },
  {
    q: "Can I deploy an LLM?",
    a: "No. Large language models have billions of weights, which is gigabytes of data, and running one takes far more computation than a contract call allows. onchAIn is for small ML models. The largest model running today is the on-chain chatbot, a tiny 2-layer transformer with a 64 KB INT8 weight payload and a 96-token context.",
  },
  {
    q: "What kinds of models fit?",
    a: "Small models that run on integer math: classifiers, risk and fraud scorers, anomaly detectors and other compact networks. Binary (1-bit) and INT8 networks work today. The live risk classifier is a binary network with about 74,000 one-bit weights. If yours doesn't fit, we'll tell you before anything is deployed.",
  },
  {
    q: "Does the model really run on-chain?",
    a: "Yes. The classifier is integer-only and evaluates packed inputs inside the contract, reading authenticated model bytes stored on-chain. No server or floating point is needed to reproduce a verdict.",
  },
  {
    q: "So there’s no off-chain component?",
    a: "There is one: an off-chain agent handles scheduling, transaction signing, feature preparation, quotes, and HCS submissions. The inference itself runs on-chain.",
  },
  {
    q: "Are the reference models production risk engines?",
    a: "No. Inputs are synthetic and admitted on-chain; it’s a deterministic prototype on testnet, not a trained real-market oracle.",
  },
  {
    q: "Where can I verify decisions?",
    a: "On Hedera Consensus Service: decisions, receipts, and costs are recorded with explorer links.",
  },
];
