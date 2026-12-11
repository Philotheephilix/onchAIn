/* Site-wide product copy and links that more than one component uses. */

export const GITHUB_URL = "https://github.com/Philotheephilix/onchAIn";

/* ETHGlobal recognition.
   Change RECOGNITION_ROLE here if the wording needs updating
   (for example "finalist" vs a prize name); every badge follows it. */
export const RECOGNITION_EVENT = "ETHGlobal Agentic Markets 2026";
export const RECOGNITION_ROLE = "finalist";
export const RECOGNITION_LABEL = `${RECOGNITION_EVENT} ${RECOGNITION_ROLE}`;

/* Closing ceremony stream; onchAIn is announced at 41:40. */
export const RECOGNITION_VIDEO_ID = "Pn1-UcrZVXU";
export const RECOGNITION_VIDEO_START = 41 * 60 + 40; // 2500 s
export const RECOGNITION_VIDEO_URL =
  `https://www.youtube.com/watch?v=${RECOGNITION_VIDEO_ID}&t=${RECOGNITION_VIDEO_START}s`;
