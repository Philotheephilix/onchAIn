import styles from './slides.module.css';

export default function SlideFrame({ number, eyebrow, title, titleInContent = false, children, evidence }) {
  const id = `pitch-slide-${number}`;
  return <section className={styles.slide} aria-labelledby={id} data-slide={number}>
    <div className={styles.headingRow}><span className={styles.eyebrow}>{eyebrow.replace(/^\d+\s*\/\s*/, '')}</span></div>
    {!titleInContent && (number === 1 ? <h1 id={id} className={styles.title}>{title}</h1> : <h2 id={id} className={styles.title}>{title}</h2>)}
    <div className={styles.content}>{children}</div>
    <div className={styles.evidence}><span className={styles.evidenceMark} aria-hidden="true">↳</span><div>{evidence}</div></div>
  </section>;
}
