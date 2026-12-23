const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs/promises');

// Run against the production preview after changing pitch content.
// Text, SVG artwork and source hyperlinks remain native PDF content.
async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${process.env.PITCH_BASE_URL || 'http://localhost:3000'}/pitch`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      const deck = document.querySelector('main');
      deck.dataset.pdf = 'deck';
      const viewport = deck.querySelector('header').nextElementSibling;
      viewport.dataset.pdf = 'viewport';
      viewport.firstElementChild.dataset.pdf = 'track';
      for (const section of deck.querySelectorAll('[data-slide]')) {
        section.dataset.pdf = 'slide';
        section.parentElement.dataset.pdf = 'page';
        section.parentElement.removeAttribute('aria-hidden');
        section.parentElement.removeAttribute('inert');
      }
    });
    await page.emulateMedia({ media: 'screen' });
    await page.addStyleTag({ content: `
      @page { size: 1600px 900px; margin: 0; }
      html, body { width: 1600px !important; margin: 0 !important; }
      * { animation: none !important; transition: none !important; }
      [data-pdf="deck"] { position: static !important; display: block !important; overflow: visible !important; }
      [data-pdf="deck"]::before, [data-pdf="deck"] > header,
      [data-pdf="deck"] > footer, [data-pdf="deck"] > [aria-live] { display: none !important; }
      [data-pdf="viewport"] { overflow: visible !important; }
      [data-pdf="track"] { display: block !important; width: 1600px !important; height: auto !important; transform: none !important; }
      [data-pdf="page"] { width: 1600px !important; height: 900px !important; overflow: hidden !important; break-after: page; }
      [data-pdf="page"]:last-child { break-after: auto; }
      [data-pdf="slide"] { width: 1600px !important; max-width: none !important; height: 900px !important; min-height: 0 !important; padding: 60px 80px !important; }
    ` });
    const pages = await page.locator('[data-pdf="page"]').count();
    if (pages !== 10) throw new Error(`Expected 10 slides, found ${pages}`);
    const clipping = await page.locator('[data-pdf="slide"]').evaluateAll(slides => slides.filter(slide => slide.scrollHeight > slide.clientHeight + 2).map(slide => slide.dataset.slide));
    if (clipping.length) throw new Error(`PDF slides overflow: ${clipping.join(', ')}`);
    const output = path.resolve(__dirname, '../public/onchain-pitch.pdf');
    await fs.mkdir(path.dirname(output), { recursive: true });
    await page.pdf({ path: output, width: '1600px', height: '900px', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false });
    console.log(`Exported ${pages} slides to ${output}`);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
