import { expect, test } from '@playwright/test';
import { advance, as, loadScenario } from './helpers';

test.beforeEach(async ({ page }) => { await page.goto('/overview'); });

test('dormant key: owner is asked "Still needed?" and confirms with a justification', async ({ page }) => {
  await as(page, 'neha');
  await page.goto('/approvals');
  await expect(page.getByTestId('inbox-dormant')).toContainText('K-026');
  await page.getByTestId('dormant-open-K-026').click();
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await expect(page.getByTestId('dormant-panel')).toContainText('11 Jan 2027');
  await page.getByTestId('dormant-still-needed').click();
  await page.getByTestId('dormant-justification').fill('yes');
  await page.getByTestId('attest-confirm').click();
  await expect(page.getByTestId('toast-error')).toContainText('at least 15');
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await page.getByTestId('dormant-justification').fill('Quarterly on-call rota import still uses it');
  await page.getByTestId('attest-confirm').click();
  await expect(page.getByTestId('key-state')).toHaveText('Active');
  await page.goto('/audit');
  await page.getByTestId('audit-search').fill('K-026');
  await expect(page.getByText(/attest/i).first()).toBeVisible();
});

test('dormant key: no answer in 14 days escalates to the tool admin; the owner-admin cannot keep it; security decides', async ({ page }) => {
  await as(page, 'ravi');
  await advance(page, 10080);
  await page.goto('/keys/K-008');
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await advance(page, 10080);
  await page.goto('/keys/K-008');
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: admin review');
  await expect(page.getByText('did not answer within 14 days').first()).toBeVisible();
  await as(page, 'kabir');
  await expect(page.getByTestId('keep-dormant')).toHaveCount(0);
  await as(page, 'aditi');
  await page.getByTestId('keep-dormant').click();
  await page.getByTestId('keep-reason').fill('Finance confirmed the quarterly job still needs it');
  await page.getByTestId('keep-confirm').click();
  await expect(page.getByTestId('key-state')).toHaveText('Active');
});

test('dormant key with no valid owner goes straight to the tool admin and the responsible manager', async ({ page }) => {
  await as(page, 'sam');
  await page.goto('/approvals');
  await expect(page.getByTestId('inbox-dormant')).toContainText('K-009');
  await page.getByTestId('dormant-open-K-009').click();
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: admin review');
  await expect(page.getByText('No valid owner: routed to the tool admin and the responsible manager').first()).toBeVisible();
});

test('High request with no end date: submitted as High, but never issued without an end date of at most 30 days', async ({ page }) => {
  await loadScenario(page, 'nikhil');
  await page.getByTestId('bundle-gh-org-admin').click();
  await page.getByTestId('no-end').check();
  await expect(page.getByTestId('risk-preview')).toContainText('No end date');
  await page.getByTestId('purpose').fill('Train recommendation models and publish weights nightly');
  await page.getByTestId('backup').selectOption('anjali');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting approval');
  const reqId = page.url().split('/').pop()!;
  await as(page, 'neha');
  await page.goto(`/requests/${reqId}`);
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('toast-error')).toContainText('granted end date is required');
  await page.getByTestId('grant-end').fill('2027-02-20');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('toast-error').last()).toContainText('at most 30 days');
  await page.getByTestId('grant-end').fill('2027-02-03');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('step-tool_admin')).toContainText('Approved');
  await as(page, 'anjali');
  await page.getByTestId('decide-approve').click();
  await as(page, 'aditi');
  await page.getByTestId('rationale').fill('Org admin needed for the migration window only');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await expect(page.getByTestId('original-grant')).toContainText('High risk');
  await expect(page.getByTestId('original-grant')).toContainText(/No end date|none/i);
  await expect(page.getByTestId('final-grant')).toContainText('3 Feb 2027');
});
