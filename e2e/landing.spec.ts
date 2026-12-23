import { expect, test } from '@playwright/test';

test('front page: each of the four requests and three decider moments opens the real flow', async ({ page }) => {
  for (const id of ['fatima', 'nikhil', 'lisa', 'sana']) {
    await page.goto('/');
    await page.getByTestId(`play-${id}`).click();
    await expect(page).toHaveURL(/\/requests\/new/);
    await expect(page.getByTestId('persona')).toHaveValue(id);
  }
  for (const [key, persona, url] of [['slack', 'marcus', /REQ-2401/], ['dormant', 'neha', /K-026/], ['revoke', 'kabir', /K-008/]] as const) {
    await page.goto('/');
    await page.getByTestId(`decide-${key}`).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByTestId('persona')).toHaveValue(persona);
  }
  await page.goto('/');
  await page.getByTestId('open-workspace').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Overview');
  await page.getByTestId('home-link').click();
  await expect(page.getByTestId('landing')).toBeVisible();
});
