/* Choices shown in the public forms. Safe to import from client and server:
   the API routes accept only these values. */

export const MODEL_TYPE_OPTIONS = [
  { value: "classifier", label: "Classifier (fraud, spam, risk)" },
  { value: "scorer", label: "Scoring or regression model" },
  { value: "anomaly", label: "Anomaly detector" },
  { value: "ranking", label: "Ranking or recommendation" },
  { value: "tiny-sequence", label: "Tiny sequence or text model" },
  { value: "other", label: "Something else" },
];

export const MODEL_SIZE_OPTIONS = [
  { value: "under-10k", label: "Under 10,000" },
  { value: "10k-100k", label: "10,000 to 100,000" },
  { value: "100k-1m", label: "100,000 to 1 million" },
  { value: "over-1m", label: "Over 1 million" },
  { value: "unsure", label: "Not sure" },
];

export const CHAIN_OPTIONS = [
  { value: "ethereum", label: "Ethereum" },
  { value: "hedera", label: "Hedera" },
  { value: "l2", label: "An Ethereum L2 (Base, Arbitrum, Optimism)" },
  { value: "other", label: "Another chain" },
  { value: "any", label: "Any chain" },
];

export const values = (options) => options.map((o) => o.value);
