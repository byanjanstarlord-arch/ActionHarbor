import { chromium, firefox } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.PREVIEW_URL ?? 'http://127.0.0.1:3000';
const results = [];
await mkdir('artifacts/redesign', { recursive: true });
for (const scenario of [
  {
    name: 'desktop-chromium',
    browser: chromium,
    width: 1440,
    height: 900,
    motion: 'no-preference',
  },
  { name: 'mobile-chromium', browser: chromium, width: 390, height: 844, motion: 'reduce' },
  { name: 'desktop-firefox', browser: firefox, width: 1440, height: 900, motion: 'reduce' },
]) {
  const browser = await scenario.browser.launch(
    scenario.browser === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {},
  );
  const context = await browser.newContext({
    viewport: { width: scenario.width, height: scenario.height },
    reducedMotion: scenario.motion,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.__frontendMetrics = { lcpMs: null, longTaskCount: 0, longTaskMs: 0 };
    if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint'))
      new PerformanceObserver((list) => {
        window.__frontendMetrics.lcpMs = list.getEntries().at(-1)?.startTime ?? null;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__frontendMetrics.longTaskCount++;
          window.__frontendMetrics.longTaskMs += entry.duration;
        }
      }).observe({ type: 'longtask', buffered: true });
  });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (scenario.motion === 'no-preference')
    await page.locator('.scene-hero[data-scene-state=ready]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1600);
  const profile = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const scripts = performance
      .getEntriesByType('resource')
      .filter((entry) => entry.initiatorType === 'script');
    return {
      ...window.__frontendMetrics,
      loadEventMs: navigation.loadEventEnd,
      scriptRequests: scripts.length,
      scriptTransferBytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
      scriptDecodedBytes: scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
      overflow: document.documentElement.scrollWidth > innerWidth,
      canvasCount: document.querySelectorAll('canvas').length,
    };
  });
  await page.screenshot({ path: `artifacts/redesign/final-${scenario.name}.png`, fullPage: false });
  const accessibility = [];
  for (const path of ['/', '/features', '/pricing', '/login']) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    accessibility.push({
      path,
      violations: report.violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
      overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    });
  }
  const result = { scenario: scenario.name, profile, errors, accessibility };
  results.push(result);
  console.log(JSON.stringify(result));
  await browser.close();
}
await writeFile(
  'artifacts/redesign/production-profile.json',
  JSON.stringify(
    {
      note: 'Local production build on this Windows machine. Software WebGL in headless Chromium. These are observed timings, not Lighthouse scores or field Web Vitals guarantees.',
      results,
    },
    null,
    2,
  ),
);
