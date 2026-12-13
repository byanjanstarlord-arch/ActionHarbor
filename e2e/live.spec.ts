import { expect, test } from '@playwright/test';
test.describe('configured live Supabase sessions', () => {
  test.skip(
    !process.env.TEST_ADMIN_EMAIL || !process.env.TEST_ADMIN_PASSWORD,
    'Requires dedicated development credentials and a running configured Express API.',
  );
  test('administrator can sign in and inspect operational modules', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(process.env.TEST_ADMIN_EMAIL!);
    await page.getByLabel('Password', { exact: true }).fill(process.env.TEST_ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'A clear view of every request.' }),
    ).toBeVisible();
    for (const [path, title] of [
      ['/orders', 'Orders'],
      ['/approvals', 'Your judgment. At the right moment.'],
      ['/agent/traces', 'The story behind every action.'],
      ['/agent/tools', 'A deliberate set of capabilities.'],
    ]) {
      await page.goto(path!);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    }
  });
});
