import { expect, test } from '@playwright/test';
test('product messaging, navigation, and responsive layout', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Resolved with control.');
  await expect(page.getByRole('link', { name: 'Explore the platform' }).first()).toHaveAttribute(
    'href',
    '/signup',
  );
  await expect(page.getByText('ILLUSTRATIVE APPROVAL · MOCK COMMERCE').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: test.info().outputPath('landing.png'), fullPage: true });
  expect(errors).toEqual([]);
});
test('signup, password reset and deployment information have working routes', async ({ page }) => {
  await page.goto('/signup');
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: false })).toHaveAttribute('minlength', '12');
  await page.goto('/forgot-password');
  await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
  await page.goto('/pricing');
  await expect(
    page.getByRole('heading', { name: 'Built to run in your environment.' }),
  ).toBeVisible();
  await page.goto('/features');
  await expect(page.getByRole('heading', { name: /Built around.*the work\./ })).toBeVisible();
});
test('authentication and private workspace require configuration or a valid session', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await expect(
    page
      .getByRole('heading', { name: 'Connect your workspace' })
      .or(page.getByRole('heading', { name: 'Welcome back.' })),
  ).toBeVisible();
});
