import Parallax from "@/components/Parallax";
import {
  RECOGNITION_EVENT,
  RECOGNITION_ROLE,
  RECOGNITION_VIDEO_ID,
  RECOGNITION_VIDEO_START,
  RECOGNITION_VIDEO_URL,
} from "@/lib/site";
import styles from "./Recognition.module.css";

export default function Recognition() {
  const src =
    `https://www.youtube-nocookie.com/embed/${RECOGNITION_VIDEO_ID}` +
    `?start=${RECOGNITION_VIDEO_START}&rel=0&modestbranding=1`;

  return (
    <section id="recognition" className={`io-section ${styles.sec}`}>
      <Parallax className="io-container">
        <div className={styles.header}>
          <p className="io-eyebrow io-reveal">Recognition</p>
          <h2 className="io-center io-reveal io-reveal-2">
            Announced at <em>ETHGlobal</em>.
          </h2>
          <p className="io-lead io-center io-reveal io-reveal-3">
            onchAIn was announced as a {RECOGNITION_ROLE} at {RECOGNITION_EVENT}.
            Watch the moment from the closing ceremony.
          </p>
        </div>

        <div className={`${styles.frame} io-reveal io-reveal-3`}>
          <div className="io-glow" aria-hidden="true" />
          <div className={styles.player}>
            <iframe
              src={src}
              title={`onchAIn at the ${RECOGNITION_EVENT} closing ceremony`}
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </div>

        <p className={`${styles.caption} io-reveal io-reveal-4`}>
          Starts at 41:40.{" "}
          <a href={RECOGNITION_VIDEO_URL} target="_blank" rel="noopener noreferrer">
            Watch on YouTube <span aria-hidden="true">&rarr;</span>
          </a>
        </p>
      </Parallax>
    </section>
  );
}
