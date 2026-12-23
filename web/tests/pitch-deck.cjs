const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.PITCH_BASE || 'http://127.0.0.1:3000';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const response = await page.goto(`${BASE}/pitch`);
    assert.equal(response.status(), 200);
    await page.getByRole('heading', { level: 1 }).waitFor();
    const downloadLink = page.getByRole('link', { name: 'Download PDF' });
    assert.equal(await downloadLink.getAttribute('href'), '/onchain-pitch.pdf');
    assert.equal(await downloadLink.getAttribute('download'), 'onchain-pitch.pdf');
    assert.equal(await page.getByRole('link', { name: 'Explore the app' }).count(), 0);
    {
      const pdf = await page.request.get(`${BASE}/onchain-pitch.pdf`);
      assert.equal(pdf.status(), 200);
      assert.match(pdf.headers()['content-type'], /application\/pdf/);
      assert.equal((await pdf.body()).subarray(0, 5).toString(), '%PDF-');
    }
    assert.match(await page.locator('[data-slide="1"]').innerText(), /Ethereum/);
    assert.match(await page.locator('[data-slide="1"]').innerText(), /Etch AI models permanently onto the blockchain/);
    assert.doesNotMatch(await page.locator('[data-slide="1"]').textContent(), /\bsmall\b/i);
    assert.doesNotMatch(await page.locator('[data-slide="1"]').textContent(), /Zero servers|Zero oracles|Zero silent weight swaps|Permanent bytecode on Ethereum/);
    const copy = await page.locator('main').textContent();
    for (const removed of ['MARKETING + FUNDRAISING', 'FIELD NOTES', 'Confirm before submission', 'user declaration', 'Local confirmation checklist', '24-month founder commitment', 'Pre-Series A stage', 'Clean IP ownership', 'Family-specific today', 'Preserve the answer, not the training stack.', 'Today: family-specific export', 'BNN evidence: 1,542 vectors', 'Family-specific exports today.']) assert.ok(!copy.includes(removed), `removed internal copy: ${removed}`);
    assert.equal(await page.locator('[data-slide="10"]').getByRole('checkbox').count(), 0);
    assert.equal(await page.locator('#slide05-family').inputValue(), 'bert');
    assert.equal(await page.locator('[data-slide="5"] a').filter({ hasText: 'BERT-tiny on Hugging Face' }).getAttribute('href'), 'https://huggingface.co/mrm8488/bert-tiny-finetuned-sms-spam-detection');
    assert.match(await page.locator('[data-slide="6"]').textContent(), /BERT-tiny/);
    assert.doesNotMatch(await page.locator('[data-slide="6"]').textContent(), /2,239|1,542|831,300|3,160,505|BNN/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const indicators = page.getByRole('navigation', { name: 'Slide navigation' }).getByRole('button');
    const active = () => page.locator('[aria-live="polite"][aria-atomic="true"]').filter({ hasText: /^Slide \d+ of 10:/ }).textContent();
    const blur = () => page.evaluate(() => document.activeElement.blur());
    assert.equal(await indicators.count(), 10);
    await indicators.nth(2).click();
    await page.keyboard.press('Home');
    assert.match(await active(), /Slide 3 of 10/);
    const gesture = async (selector, dx, dy, kind = 'normal') => page.evaluate(({ selector, dx, dy, kind }) => {
      const el = document.querySelector(selector);
      const touch = new Touch({ identifier: 8, target: el, clientX: 250, clientY: 200 });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch] }));
      if (kind === 'cancel') el.dispatchEvent(new TouchEvent('touchcancel', { bubbles: true }));
      if (kind === 'multi') el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [touch, new Touch({ identifier: 9, target: el, clientX: 240, clientY: 210 })] }));
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [new Touch({ identifier: 8, target: el, clientX: 250 - dx, clientY: 200 - dy })] }));
    }, { selector, dx, dy, kind });
    await gesture('[data-slide="3"]', 10, 150);
    assert.match(await active(), /Slide 3 of 10/);
    await gesture('[data-slide="3"] select', 150, 5);
    assert.match(await active(), /Slide 3 of 10/);
    await gesture('[data-slide="3"]', 150, 5, 'multi');
    assert.match(await active(), /Slide 3 of 10/);
    await gesture('[data-slide="3"]', 150, 5, 'cancel');
    assert.match(await active(), /Slide 3 of 10/, 'vertical, control, multitouch and cancel do not navigate');
    await indicators.nth(3).click();
    const localDiagram = page.locator('[data-pitch-gesture="local"]');
    await localDiagram.focus();
    await page.keyboard.press('ArrowRight');
    await gesture('[data-pitch-gesture="local"]', 150, 5);
    assert.match(await active(), /Slide 4 of 10/, 'focused and touched scroll regions keep local navigation');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (let i = 0; i < 10; i++) {
      await indicators.nth(i).click();
      const section = page.locator(`[data-slide="${i + 1}"]`);
      assert.ok(await section.locator('svg').evaluateAll(svgs => svgs.some(svg => [svg, ...svg.querySelectorAll('*')].some(node => getComputedStyle(node).animationName !== 'none'))), `slide ${i + 1} animated SVG`);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await blur();
    await page.keyboard.press('End');
    assert.match(await active(), /Slide 10 of 10/);
    await page.keyboard.press('ArrowRight');
    assert.match(await active(), /Slide 10 of 10/);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Control+ArrowRight');
    assert.match(await active(), /Slide 1 of 10/);
    await page.keyboard.press('ArrowRight');
    assert.match(await active(), /Slide 2 of 10/);
    assert.equal(await page.locator('[inert]').count(), 9);

    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 1024, height: 600 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      for (let i = 0; i < 10; i++) {
        await indicators.nth(i).click();
        const section = page.locator(`[data-slide="${i + 1}"]`);
        await section.waitFor({ state: 'visible' });
        assert.match(await active(), new RegExp(`Slide ${i + 1} of 10`));
        const geometry = await section.evaluate(section => {
          const wrapper = section.parentElement;
          return { width: wrapper.clientWidth, scrollWidth: section.scrollWidth, height: wrapper.clientHeight, scrollHeight: wrapper.scrollHeight, top: wrapper.scrollTop, bottom: wrapper.getBoundingClientRect().bottom, footer: document.querySelector('footer').getBoundingClientRect().top };
        });
        assert.ok(geometry.scrollWidth <= geometry.width + 1, `slide ${i + 1} overflow ${viewport.width}: ${geometry.scrollWidth}>${geometry.width}`);
        assert.ok(geometry.bottom <= geometry.footer + 1, 'footer cannot overlap slide viewport');
        assert.equal(geometry.top, 0, 'slide resets scroll');
        if (viewport.width >= 1366) assert.ok(geometry.scrollHeight <= geometry.height + 1, `slide ${i + 1} desktop clipping ${viewport.width}: ${geometry.scrollHeight}>${geometry.height}`);
        else {
          await section.evaluate(section => { section.parentElement.scrollTop = section.parentElement.scrollHeight; });
          assert.ok(await section.evaluate(section => section.lastElementChild.getBoundingClientRect().bottom <= section.parentElement.getBoundingClientRect().bottom + 1), 'evidence footer is reachable');
        }
        const buttons = section.getByRole('button');
        const selects = section.getByRole('combobox');
        assert.ok(await buttons.count() + await selects.count() > 0, `slide ${i + 1} has meaningful interaction`);
        // Exercise each native interaction without triggering presentation navigation.
        const before = await section.innerText();
        let changed = false;
        for (let j = 0; j < await buttons.count(); j++) {
          await buttons.nth(j).click();
          if (await section.innerText() !== before) changed = true;
          await page.keyboard.press('ArrowRight');
          assert.match(await active(), new RegExp(`Slide ${i + 1} of 10`), 'focused interaction guards deck keys');
        }
        for (let j = 0; j < await selects.count(); j++) {
          const select = selects.nth(j);
          const values = await select.locator('option').evaluateAll(options => options.map(option => option.value));
          for (const value of values) {
            await select.selectOption(value);
            if (await section.innerText() !== before) changed = true;
          }
          await select.focus();
          await page.keyboard.press('ArrowRight');
          assert.match(await active(), new RegExp(`Slide ${i + 1} of 10`));
        }
        assert.ok(changed, `slide ${i + 1} interaction changes explanatory content`);
        const checkboxes = section.getByRole('checkbox');
        for (let j = 0; j < await checkboxes.count(); j++) {
          await checkboxes.nth(j).check();
          assert.ok(await checkboxes.nth(j).isChecked());
          await checkboxes.nth(j).uncheck();
        }
        if (viewport.width >= 1366) assert.ok(await section.evaluate(el => el.parentElement.scrollHeight <= el.parentElement.clientHeight + 1), `slide ${i + 1} expanded state fits desktop`);
        const svg = section.locator('svg');
        assert.ok(await svg.count(), `slide ${i + 1} SVG artwork`);
        const unlabelled = await svg.evaluateAll(elements => elements.filter(svg => svg.getAttribute('aria-hidden') !== 'true' && !(svg.getAttribute('role') === 'img' && (svg.getAttribute('aria-label') || svg.getAttribute('aria-labelledby')))).length);
        assert.equal(unlabelled, 0, `slide ${i + 1} SVG accessibility`);
        // Inline source links use the WCAG inline-text target exception; standalone controls do not.
        const targets = await page.locator('button, a, select').evaluateAll(elements => elements.filter(el => !el.closest('[inert]') && el.getBoundingClientRect().width > 0 && !(el.tagName === 'A' && getComputedStyle(el).display === 'inline')).map(el => ({ label: el.getAttribute('aria-label') || el.textContent.trim(), width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })));
        for (const target of targets) assert.ok(target.width >= 43.9 && target.height >= 43.9, `${target.label} target ${target.width}x${target.height}`);
        const animations = await section.evaluate(section => [section, ...section.querySelectorAll('*')].filter(el => getComputedStyle(el).animationName !== 'none').length);
        assert.equal(animations, 0, 'reduced motion stops all slide animations');
      }
      console.log(`PASS ten slides ${viewport.width}x${viewport.height}`);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await indicators.nth(0).click();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.ok(await page.locator('[data-slide="1"]').evaluate(el => [...el.querySelectorAll('*')].some(node => getComputedStyle(node).animationName !== 'none')), 'ordinary motion enabled');
    await indicators.nth(1).click();
    assert.ok(await page.locator('[data-slide="1"]').evaluate(el => [...el.querySelectorAll('*')].filter(node => getComputedStyle(node).animationName !== 'none').every(node => getComputedStyle(node).animationPlayState === 'paused')), 'inactive animations paused');
    // Real Touch events: horizontal swipe navigates, vertical scrolling and interactive starts do not.
    await page.evaluate(() => {
      const el = document.querySelector('[data-slide="2"]');
      const touch = new Touch({ identifier: 7, target: el, clientX: 250, clientY: 200 });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch] }));
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [new Touch({ identifier: 7, target: el, clientX: 100, clientY: 205 })] }));
    });
    assert.match(await active(), /Slide 3 of 10/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${BASE}/pitch#slide-9`);
    await page.waitForFunction(() => document.querySelector('[aria-current="step"]')?.getAttribute('aria-label')?.startsWith('Go to slide 9:'));
    assert.match(await active(), /Slide 9 of 10/);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: 'test-results/pitch-grant-desktop.png' });
    console.log('PASS bounds, keyboard guards, interactions, source reachability, targets, motion, swipe, deep link, runtime');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
