/* Renders schema.org structured data as a JSON-LD script tag (server only).
   "<" is escaped so the JSON can never close the script element early. */
export default function JsonLd({ graph }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph })
    .replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
