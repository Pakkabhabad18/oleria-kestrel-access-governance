import { expect, test } from '@playwright/test';
import { advance, as, sim } from './helpers';

test.beforeEach(async ({ page }) => { await page.goto('/overview'); });

test('approve with less access while the grant stays High: 30-day limit and security step kept', async ({ page }) => {
  await as(page, 'fatima');
  await page.goto('/requests/new?tool=Salesforce');
  await page.getByTestId('bundle-sf-admin').click();
  if (await page.getByTestId('dup-override').count()) await page.getByTestId('dup-override').click();
  await page.getByTestId('purpose').fill('Quarterly pipeline export for the sales review');
  await page.getByTestId('backup').selectOption('elena');
  await expect(page.getByTestId('risk-preview')).toContainText('High risk');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting approval');
  await as(page, 'omar');
  await page.getByTestId('narrow-to').selectOption('sf-read-all');
  await expect(page.getByTestId('decision-panel')).toContainText('High risk');
  await page.getByTestId('rationale').fill('Read access is enough for the export');
  await page.getByTestId('grant-end').fill('2027-03-01');
  await page.getByTestId('decide-narrow').click();
  await expect(page.getByTestId('toast-error')).toContainText('30 days');
  await page.getByTestId('grant-end').fill('2027-02-01');
  await page.getByTestId('decide-narrow').click();
  await expect(page.getByTestId('final-grant')).toContainText('Read all objects');
  await expect(page.getByTestId('final-grant')).toContainText('High risk');
  await expect(page.getByTestId('original-grant')).toContainText('High risk');
  await expect(page.getByTestId('step-security')).toContainText('Is the high-risk access justified?');
});

test('working hours: a Friday-afternoon request does not escalate over the weekend', async ({ page }) => {
  await as(page, 'karan');
  for (let i = 0; i < 4; i++) await advance(page, 1440); // Fri 8 Jan, 10:00 IST
  await advance(page, 240);                               // Fri 14:00
  await page.goto('/requests/new?tool=Slack');
  await page.getByTestId('bundle-slack-post').click();
  await page.getByTestId('purpose').fill('Post nightly QA run results to qa-alerts');
  await page.getByTestId('backup').selectOption('ananya');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting approval');
  const url = page.url();
  await advance(page, 240);                               // Fri 18:00: 3 working hours
  await advance(page, 1440); await advance(page, 1440);   // Sun 18:00: still 3
  await page.goto(url);
  await expect(page.getByTestId('step-tool_admin')).not.toContainText('Escalated');
  await advance(page, 1440);                              // Mon 18:00: 11 working hours
  await page.goto(url);
  await expect(page.getByTestId('step-tool_admin')).toContainText('Escalated');
  await expect(page.getByTestId('step-tool_admin')).toContainText('4 working hours');
});

test('renewal grace: a critical key past its end date stays on and is escalated, never silently off', async ({ page }) => {
  await as(page, 'rahul');
  await page.goto('/keys/K-031');
  await page.getByTestId('request-renewal').click();
  await expect(page).toHaveURL(/\/requests\/REQ-/);
  for (let i = 0; i < 7; i++) await advance(page, 1440);
  await page.goto('/keys/K-031');
  await expect(page.getByTestId('key-state')).toHaveText('Renewal overdue');
  await expect(page.getByText(/grace/i).first()).toBeVisible();
});

test('notification failure during the dormant flow: the answer is saved, the failure is shown', async ({ page }) => {
  await as(page, 'neha');
  await sim(page, async () => { await page.getByTestId('sim-notifyFail').check(); });
  await page.goto('/keys/K-026');
  await page.getByTestId('dormant-not-needed').click();
  await page.getByTestId('release-confirm').click();
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: admin review');
  await expect(page.getByText('Notification failed (simulated)').first()).toBeVisible();
});

test('a persona without the right role cannot act: no decision, dormant or revocation controls', async ({ page }) => {
  await as(page, 'karan');
  await page.goto('/keys/K-008');
  for (const id of ['dormant-still-needed', 'dormant-not-needed', 'keep-dormant', 'plan-revocation']) await expect(page.getByTestId(id)).toHaveCount(0);
  await page.goto('/requests/REQ-2401');
  await expect(page.getByTestId('decision-panel')).toHaveCount(0);
  await page.goto('/approvals');
  await expect(page.getByTestId('inbox-dormant')).toHaveCount(0);
});
