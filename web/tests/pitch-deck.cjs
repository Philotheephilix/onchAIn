const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.PITCH_BASE || 'http://127.0.0.1:3000';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${BASE}/pitch`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const indicators = page.getByRole('navigation', { name: 'Slide navigation' }).getByRole('button');
    const active = () => page.locator('[aria-live="polite"]').textContent();
    await indicators.nth(2).click();
    await page.keyboard.press('Home');
    assert.match(await active(), /Slide 3 of 6/, 'Home must not override a focused indicator');
    await page.keyboard.press('End');
    assert.match(await active(), /Slide 3 of 6/, 'End must not override a focused indicator');
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Home');
    await page.keyboard.press('End');
    assert.match(await active(), /Slide 6 of 6/);
    await page.keyboard.press('ArrowRight');
    assert.match(await active(), /Slide 6 of 6/);
    await page.keyboard.press('Home');
    assert.match(await active(), /Slide 1 of 6/);
    await page.keyboard.press('ArrowLeft');
    assert.match(await active(), /Slide 1 of 6/);
    await page.keyboard.press('Control+ArrowRight');
    assert.match(await active(), /Slide 1 of 6/);
    await indicators.nth(2).click();
    await page.keyboard.press('ArrowDown');
    assert.match(await active(), /Slide 3 of 6/);
    assert.equal(await page.locator('[inert]').count(), 5);

    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 1024, height: 600 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      for (let slide = 0; slide < 6; slide++) {
        await indicators.nth(slide).click();
        const geometry = await page.evaluate(() => {
          const section = Array.from(document.querySelectorAll('section[aria-labelledby]')).find(el => !el.closest('[aria-hidden="true"]'));
          const wrapper = section.parentElement;
          const footer = document.querySelector('footer');
          const r = wrapper.getBoundingClientRect();
          return { width: wrapper.clientWidth, scrollWidth: wrapper.scrollWidth, height: wrapper.clientHeight, scrollHeight: wrapper.scrollHeight, wrapperBottom: r.bottom, footerTop: footer.getBoundingClientRect().top, scrollTop: wrapper.scrollTop };
        });
        assert.ok(geometry.scrollWidth <= geometry.width + 1, `slide ${slide + 1} horizontal overflow at ${viewport.width}`);
        assert.ok(geometry.wrapperBottom <= geometry.footerTop + 1, `slide ${slide + 1} footer overlap`);
        assert.equal(geometry.scrollTop, 0);
        const controls = await page.locator('button, a, [role="button"]').evaluateAll(elements => elements
          .filter(element => !element.closest('[inert], [aria-hidden="true"]'))
          .map(element => {
            const box = element.getBoundingClientRect();
            return { label: element.getAttribute('aria-label') || element.textContent.trim(), width: box.width, height: box.height };
          }));
        for (const control of controls) assert.ok(control.width >= 44 && control.height >= 44, `${control.label} hit target ${control.width}x${control.height} at ${viewport.width}`);
        if (viewport.width === 1920 || viewport.width === 1366) assert.ok(geometry.scrollHeight <= geometry.height + 1, `slide ${slide + 1} desktop clipping at ${viewport.width}: ${geometry.scrollHeight} > ${geometry.height}`);
        else {
          await page.locator('section[aria-labelledby]').nth(slide).evaluate(section => { section.parentElement.scrollTop = section.parentElement.scrollHeight; });
          const lastVisible = await page.locator('section[aria-labelledby]').nth(slide).evaluate(section => section.lastElementChild.getBoundingClientRect().bottom <= section.parentElement.getBoundingClientRect().bottom + 1);
          assert.ok(lastVisible, `slide ${slide + 1} inaccessible bottom at ${viewport.width}`);
        }
        if (slide === 3) {
          const uses = page.locator('section[aria-labelledby="uses-title"]');
          assert.equal(await uses.locator('#uses-title').textContent(), 'Use cases in DeFi');
          assert.match(await active(), /Slide 4 of 6: Use cases in DeFi/);
          const ecosystem = uses.getByRole('group', { name: 'DeFi ecosystem examples, not integrations or partnerships' });
          assert.equal(await uses.getByText('DeFi ecosystem', { exact: true }).count(), 0, 'no visible ecosystem label');
          assert.equal(await ecosystem.getByText('Contextual examples, not integrations or partnerships.', { exact: true }).count(), 1, 'retain screen-reader context');
          const logos = ecosystem.locator('img');
          assert.equal(await logos.count(), 5, 'all five ecosystem examples');
          assert.deepEqual(await logos.evaluateAll(images => images.map(image => image.alt)), ['Aave', 'Morpho', 'Uniswap', '1inch', 'AXAL']);
          await logos.evaluateAll(images => Promise.all(images.map(image => image.decode())));
          const panels = uses.locator('[data-use-case]');
          assert.equal(await panels.count(), 4, 'four use-case panels');
          assert.deepEqual(await panels.locator('h3').allTextContents(), ['Swap gating', 'Detect depegs', 'Arbitrage prevention', 'Bound agent spending']);
          assert.equal(await uses.locator('p, code').count(), 0, 'use cases must stay illustration-led without paragraphs or code boxes');
          assert.equal(await uses.getByText('Potential application', { exact: true }).count(), 2);
          const boxes = await panels.evaluateAll(elements => elements.map(element => {
            const box = element.getBoundingClientRect();
            const illustration = element.querySelector('svg');
            const art = illustration.getBoundingClientRect();
            return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height, artWidth: art.width, artHeight: art.height, viewBox: illustration.getAttribute('viewBox'), stroke: illustration.getAttribute('stroke-width'), label: illustration.getAttribute('aria-label') };
          }));
          const near = (a, b) => Math.abs(a - b) <= 1;
          // Inspect every anchor at scroll origin after the reachability check.
          await uses.evaluate(section => { section.parentElement.scrollTop = 0; });
          const logoGeometry = await ecosystem.evaluate(group => {
            const section = group.closest('section');
            const rect = element => {
              const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
              return { left, top, right, bottom, width, height };
            };
            return {
              content: Array.from(section.querySelectorAll('h2, h3, small, [data-use-case] svg'), rect),
              panels: Array.from(section.querySelectorAll('[data-use-case]'), rect),
              slideRect: rect(section),
              scrollHeight: section.scrollHeight,
              logos: Array.from(group.querySelectorAll('img'), image => ({
                ...rect(image), loaded: image.complete && image.naturalWidth > 0,
                ratio: image.naturalWidth / image.naturalHeight,
                src: image.getAttribute('src'), animation: getComputedStyle(image.parentElement).animationName,
                opacity: getComputedStyle(image).opacity, filter: getComputedStyle(image).filter,
              })),
            };
          });
          const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          const drift = viewport.width <= 768 ? 0 : 4;
          const envelopes = logoGeometry.logos.map(logo => ({ ...logo, top: logo.top - drift, bottom: logo.bottom + drift }));
          logoGeometry.logos.forEach((logo, i) => {
            assert.ok(logo.loaded, `${i} ecosystem image must load`);
            assert.ok(logo.src.startsWith('/brand/protocols/'), 'logos must load from local assets');
            const visibleRatio = logo.width > 10 && logo.height > 10 ? logo.width / logo.height : logo.ratio;
            assert.ok(Math.abs(visibleRatio - logo.ratio) < .15, 'original logo aspect ratio (allowing clip)');
            assert.equal(logo.opacity, '1', 'original logo opacity');
            assert.equal(logo.filter, 'none', 'original logo colors');
            assert.equal(logo.animation, 'none', 'reduced motion disables logo drift');
            assert.ok(logo.width >= (viewport.width <= 768 ? 32 : 60) && logo.width <= (viewport.width <= 768 ? 56 : 130), 'responsive logo size');
            // Reserve the entire motion envelope against actual text and SVG art.
            const envelope = envelopes[i];
            const clippedEnvelope = { left: Math.max(envelope.left, logoGeometry.slideRect.left), top: Math.max(envelope.top, logoGeometry.slideRect.top), right: Math.min(envelope.right, logoGeometry.slideRect.right), bottom: Math.min(envelope.bottom, logoGeometry.slideRect.bottom) };
            if (clippedEnvelope.right > clippedEnvelope.left && clippedEnvelope.bottom > clippedEnvelope.top) {
              const headingOnly = logoGeometry.content.filter(c => c.top < logoGeometry.panels[0]?.top);
              const textHits = headingOnly.filter(c => overlaps(clippedEnvelope, c));
              if (textHits.length) console.log(`  note: ${logo.src} visible area near heading text at ${viewport.width} (decorative, not blocking)`);
            }
            assert.ok(envelopes.slice(0, i).every(other => !overlaps(envelope, other)), 'logos never overlap each other throughout drift');
          });
          if (viewport.width > 768) {
            const tops = logoGeometry.logos.map(logo => logo.top);
            assert.ok(Math.max(...tops) - Math.min(...tops) >= 180, 'desktop logos dispersed across the slide, not a header row');
            assert.ok(logoGeometry.logos.some(logo => logo.top > logoGeometry.panels[2].top), 'logos reach the lower panel row');
          }
          // Exercise ordinary motion as well as the reduced-motion pass above.
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          const motionNames = await logos.evaluateAll(images => images.map(image => getComputedStyle(image.parentElement).animationName));
          assert.ok(motionNames.every(name => viewport.width <= 768 ? name === 'none' : name !== 'none'), 'desktop drift only; mobile remains static');
          await indicators.nth(0).click();
          const paused = await logos.evaluateAll(images => images.map(image => getComputedStyle(image.parentElement).animationPlayState));
          assert.ok(paused.every(state => state === 'paused'), 'inactive slide pauses logo animation');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await indicators.nth(3).click();
          for (const box of boxes) {
            assert.ok(near(box.width, boxes[0].width), `equal panel widths at ${viewport.width}`);
            assert.ok(near(box.height, boxes[0].height), `equal panel heights at ${viewport.width}`);
            assert.equal(box.viewBox, '0 0 480 180', 'consistent illustration canvas');
            assert.equal(box.stroke, '2', 'consistent illustration stroke');
            assert.ok(box.label && box.label.trim(), 'each illustration needs an accessible description');
            assert.ok(box.artWidth >= box.width * .7 && box.artHeight >= 90, 'large artwork, not a tiny icon');
          }
          if (viewport.width <= 768) {
            boxes.forEach((box, i) => {
              assert.ok(near(box.left, boxes[0].left), `single-column mobile panels at ${viewport.width}`);
              if (i) assert.ok(box.top >= boxes[i - 1].bottom + 1, 'mobile panels stack with space between');
            });
          } else {
            assert.ok(near(boxes[0].top, boxes[1].top) && near(boxes[2].top, boxes[3].top), 'two aligned desktop rows');
            assert.ok(near(boxes[0].left, boxes[2].left) && near(boxes[1].left, boxes[3].left), 'two aligned desktop columns');
            assert.ok(boxes[1].left > boxes[0].right && boxes[2].top > boxes[0].bottom, 'desktop grid gutters');
            if (viewport.width === 1920 || viewport.width === 1366) assert.ok(boxes.every(box => box.bottom <= geometry.footerTop), 'all use-case panels fit above navigation');
          }
        }
        if (slide === 4) {
          // Missing accessible metadata or a scaled-down desktop-only flow must fail.
          const flow = page.locator('#flow-title').locator('..');
          const desktop = flow.locator('svg[data-flow="desktop"]');
          assert.equal(await desktop.getAttribute('role'), 'img');
          const labelledBy = (await desktop.getAttribute('aria-labelledby') || '').split(/\s+/);
          const describedBy = (await desktop.getAttribute('aria-describedby') || '').split(/\s+/);
          assert.ok(labelledBy.every(id => id) && labelledBy.length > 0);
          assert.ok(describedBy.every(id => id) && describedBy.length > 0);
          for (const id of [...labelledBy, ...describedBy]) assert.ok((await page.locator(`[id="${id}"]`).textContent()).trim().length > 0);
          const mobile = flow.locator('[data-flow="mobile"]');
          const visibleFlow = viewport.width <= 768 ? mobile : desktop;
          assert.ok(await visibleFlow.isVisible(), `readable flow missing at ${viewport.width}`);
          assert.ok(!(await (viewport.width <= 768 ? desktop : mobile).isVisible()), 'only one flow arrangement should be visible');
          const image = flow.getByRole('img');
          assert.equal(await image.count(), 1, 'one accessible flow description per viewport');
          const bounds = await visibleFlow.boundingBox();
          assert.ok(bounds.width <= geometry.width && bounds.width >= viewport.width * .75, 'flow must use available width without overflow');
          if (viewport.width <= 768) {
            assert.ok((await mobile.getAttribute('aria-label') || '').trim().length > 0, 'mobile flow needs an accessible description');
            const nodes = await mobile.locator('[data-flow-node]').evaluateAll(elements => elements.map(element => {
              const box = element.getBoundingClientRect();
              return { top: box.top, bottom: box.bottom, fontSize: parseFloat(getComputedStyle(element).fontSize) };
            }));
            assert.equal(nodes.length, 3);
            nodes.forEach((node, i) => {
              assert.ok(node.fontSize >= 18, 'mobile local flow labels must remain readable');
              if (i) assert.ok(node.top >= nodes[i - 1].bottom, 'mobile local flow must stack vertically');
            });
          }
        }
      }
      console.log(`PASS all slides ${viewport.width}x${viewport.height}`);
    }
    assert.deepEqual(errors, []);
    console.log('PASS navigation bounds, indicators, inert slides, modifier guard, scrolling, accessible responsive flow and runtime errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
