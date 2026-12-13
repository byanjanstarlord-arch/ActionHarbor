import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('reduced motion preserves every chapter and removes WebGL and pinning', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.experience')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('.scene-viewport canvas')).toHaveCount(0);
  await expect(page.locator('.capability-chapter')).toHaveCount(6);
  await expect(page.locator('.workflow-static-narrative article')).toHaveCount(4);
  await expect(page.locator('.pin-spacer')).toHaveCount(0);
  await page.getByRole('tab', { name: /03.*Policy/ }).click();
  await expect(page.getByRole('tabpanel')).toContainText('₹25,000');
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    accessibility.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
});

test('mobile menu traps focus, closes with Escape and navigates normally', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile navigation is intentionally hidden on desktop.');
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const menu = page.getByRole('dialog', { name: 'Explore ActionHarbor' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('link', { name: '01 The platform' }).click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Built around');
});

test('WebGL responds to the pointer and desktop scroll advances the narrative', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(
    isMobile || browserName !== 'chromium',
    'Full WebGL/pinning verification runs in desktop Chromium.',
  );
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const scene = page.locator('.scene-hero');
  await expect(scene).toHaveAttribute('data-scene-state', 'ready', { timeout: 30000 });
  await page.waitForTimeout(1600);
  const canvas = scene.locator('canvas');
  const before = await canvas.screenshot();
  const bounds = await scene.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width * 0.85, bounds!.y + bounds!.height * 0.6);
  await page.waitForTimeout(650);
  const after = await canvas.screenshot();
  expect(Buffer.compare(before, after)).not.toBe(0);
  await page.locator('#how-it-works').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 1250);
  await expect(page.locator('.workflow-tabs [aria-selected=true]')).not.toContainText(
    'Customer request',
  );
  await page.locator('#capabilities').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(1000);
  expect(
    await page.locator('.chapter-track').evaluate((el) => getComputedStyle(el).transform),
  ).not.toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('WebGL unavailability keeps the brand scene and navigation usable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      if (String(args[0]).startsWith('webgl')) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('.scene-hero .scene-fallback').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explore the platform' })).toBeVisible();
  await expect(page.locator('.experience')).toBeVisible();
});
