import { expect, test } from '@playwright/test';
import { as, loadScenario } from './helpers';

test('simulated Slack card uses the same decision engine: rules hold, the decision shows on the web', async ({ page }) => {
  await loadScenario(page, 'nikhil');
  await page.getByTestId('bundle-gh-org-admin').click();
  await page.getByTestId('no-end').check();
  await page.getByTestId('purpose').fill('Train recommendation models and publish weights nightly');
  await page.getByTestId('backup').selectOption('anjali');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting approval');
  await as(page, 'neha');
  await page.getByTestId('view-slack').click();
  const card = page.getByTestId('slack-card');
  await expect(card).toContainText('Nikhil');
  await expect(card).toContainText('High risk');
  await expect(card).toContainText('No end date requested');
  await expect(page.getByText('Simulated Slack')).toBeVisible();
  // Same rule as the web panel: no grant without an end date.
  await card.getByTestId('decide-approve').click();
  await expect(page.getByTestId('toast-error')).toContainText('granted end date is required');
  // Narrow from Slack: re-classified to Standard, 90-day limit, original kept.
  await card.getByTestId('narrow-to').selectOption('gh-ml-pipeline');
  await expect(card).toContainText('Standard risk');
  await card.getByTestId('rationale').fill('Only the 3 ML repos and the weights repo are needed');
  await card.getByTestId('decide-narrow').click();
  await expect(page.getByTestId('step-tool_admin')).toContainText('Approved');
  await expect(page.getByTestId('final-grant')).toContainText('Standard risk');
  await expect(page.getByTestId('original-grant')).toContainText('High risk');
});

test('two-minute tour: each step opens a real flow, and Skip is remembered', async ({ page }) => {
  await page.goto('/overview');
  await expect(page.getByTestId('start-here')).toBeVisible();
  await page.getByTestId('tour-5').click();
  await expect(page).toHaveURL(/\/keys\/K-026$/);
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await expect(page.getByTestId('dormant-still-needed')).toBeVisible();
  await page.goto('/overview');
  await page.getByTestId('tour-2').click();
  await expect(page).toHaveURL(/\/requests\/new/);
  await expect(page.getByTestId('scenario-guide')).toBeVisible();
  await page.goto('/overview');
  await page.getByTestId('tour-hide').click();
  await page.reload();
  await expect(page.getByTestId('start-here')).toHaveCount(0);
  await expect(page.getByTestId('tour-show')).toBeVisible();
});
