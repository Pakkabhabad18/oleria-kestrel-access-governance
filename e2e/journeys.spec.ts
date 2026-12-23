import { expect, test } from '@playwright/test';
import { advance, as, loadScenario } from './helpers';

test('Fatima: catalog recommendation, mandatory ownership, fast path, status', async ({ page }) => {
  await loadScenario(page, 'fatima');
  await expect(page).toHaveURL(/\/requests\/new\?tool=Salesforce/);
  await expect(page.getByTestId('scenario-guide')).toBeVisible();
  await page.getByTestId('bundle-sf-read-sales').click();
  await expect(page.getByTestId('risk-preview')).toContainText('Low risk');
  await expect(page.getByTestId('risk-preview')).toContainText('issued as soon as you submit');
  // Ownership is mandatory: submitting without a backup is refused with a field error.
  await page.getByTestId('purpose').fill('Weekly renewal dashboard in Looker reads accounts');
  await page.getByTestId('submit').click();
  await expect(page.getByText('A backup owner is required', { exact: false }).first()).toBeVisible();
  await expect(page).toHaveURL(/requests\/new/);
  await page.getByTestId('backup').selectOption('elena');
  await page.getByTestId('submit').click();
  await expect(page).toHaveURL(/\/requests\/REQ-\d+/);
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await expect(page.getByText('Pre-approved bundle: no human decision needed')).toBeVisible();
  await expect(page.getByTestId('scenario-guide')).toContainText('1/1 checkpoints');
  // The key exists with owner, backup and end date; the secret is masked.
  await page.getByRole('link', { name: 'Open key' }).click();
  await expect(page.getByText('•••••••')).toBeVisible();
  await expect(page.getByText('Fatima Khan, CS Operations Analyst')).toBeVisible();
});

test('Nikhil: High risk, least-privilege recommendation, revised risk, independent approval', async ({ page }) => {
  await loadScenario(page, 'nikhil');
  await page.getByTestId('bundle-gh-org-admin').click();
  await page.getByTestId('no-end').check();
  const preview = page.getByTestId('risk-preview');
  await expect(preview).toContainText('High risk');
  for (const reason of ['Administrator privileges', 'Organization-wide scope', 'No end date']) await expect(preview).toContainText(reason);
  await expect(preview).toContainText('“Routine” is shown for information only and was ignored');
  await expect(page.getByTestId('route-preview')).toContainText('Security');
  await page.getByTestId('use-gh-ml-pipeline').click();
  await expect(preview).toContainText('Original request (kept on record)');
  await expect(preview).toContainText('Standard risk');
  await expect(page.getByTestId('route-preview')).not.toContainText('Security');
  await page.getByTestId('purpose').fill('Train recommendation models and publish weights nightly');
  await page.getByTestId('backup').selectOption('anjali');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting approval');
  const url = page.url();
  // No self-approval.
  await expect(page.getByText("You can't approve your own request")).toBeVisible();
  await expect(page.getByTestId('decision-panel')).toHaveCount(0);
  // Tool admin approves from the inbox.
  await as(page, 'neha');
  await page.goto('/approvals');
  const reqId = url.split('/').pop()!;
  await page.getByTestId(`review-${reqId}`).click();
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('step-tool_admin')).toContainText('Approved');
  await as(page, 'anjali');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await expect(page.getByTestId('original-grant')).toContainText('Organization administrator');
  await expect(page.getByTestId('original-grant')).toContainText('High risk');
  await expect(page.getByTestId('final-grant')).toContainText('Read 3 ML repos');
  await expect(page.getByTestId('final-grant')).toContainText('Standard risk');
});

test('Lisa: detects K-013, shows ownership and dependencies, transfers instead of duplicating', async ({ page }) => {
  await loadScenario(page, 'lisa');
  await page.getByTestId('bundle-sf-write-leads').click();
  await page.getByTestId('purpose-tag').selectOption('hubspot-sync');
  const dup = page.getByTestId('dup-K-013');
  await expect(dup).toContainText('Already does this exact job');
  await expect(dup).toContainText('Owner: none');
  await expect(dup).toContainText('Depends on it');
  await expect(page.getByTestId('submit')).toBeDisabled();
  await page.getByTestId('takeover-K-013').click();
  await page.getByTestId('tk-backup').selectOption('carlos');
  await page.getByTestId('tk-reason').fill('Marketing Ops runs the HubSpot lead sync every hour');
  await page.getByTestId('takeover-confirm').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting tool admin');
  await as(page, 'omar');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('request-state')).toHaveText('Ownership transferred');
  await expect(page.getByText('Duplicate avoided: no new key was created.')).toBeVisible();
  await page.goto('/keys/K-013');
  await expect(page.getByText('Lisa Wong, Marketing Ops Manager')).toBeVisible();
  await expect(page.getByText('Carlos Reyes, Marketing Director')).toBeVisible();
  await as(page, 'ravi');
  await page.goto('/keys');
  await expect(page.getByTestId('inv-count')).toContainText('35 of 35');
});

test('Sana: incident reference, timeout to break-glass, 24h expiry, independent review', async ({ page }) => {
  await loadScenario(page, 'sana');
  await page.getByTestId('incident-ref').fill('INC-4402');
  await page.getByTestId('emergency-justification').fill('On-call sync key revoked; pages are not reaching responders');
  await page.getByTestId('emergency-backup').selectOption('neha');
  await page.getByTestId('emergency-submit').click();
  await expect(page.getByTestId('toast-error')).toContainText('resolved');
  await page.getByTestId('incident-ref').fill('INC-4471');
  await page.getByTestId('emergency-submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Awaiting on-call lead');
  await expect(page.getByTestId('break-glass')).toHaveCount(0);
  await advance(page, 15);
  await expect(page.getByTestId('request-state')).toHaveText('Break-glass available');
  await page.getByTestId('break-glass').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await expect(page.getByText('Permanent replacement filed automatically')).toBeVisible();
  await expect(page.getByText(/Simulated: no real credential/).first()).toBeVisible();
  // Security was notified on submission and paged on break-glass.
  await page.goto('/audit');
  await page.getByTestId('audit-type').selectOption('Emergency overrides');
  await expect(page.getByText(/BREAK-GLASS used by Sana Qureshi/)).toBeVisible();
  await page.goBack();
  // Independent review: the requester can't do it; security can.
  await as(page, 'aditi');
  await page.getByTestId('review-notes').fill('Break-glass was justified: SEV-1 and on-call did not answer.');
  await page.getByTestId('complete-review').click();
  await expect(page.locator('[data-testid^="review-REV"]')).toContainText('Done');
  await expect(page.locator('[data-testid^="review-REV"]')).toContainText('Aditi Joshi');
  await advance(page, 1440);
  await page.getByRole('link', { name: 'Open key' }).click();
  await expect(page.getByTestId('key-state')).toHaveText('Expired, not revoked');
  await expect(page.getByText('Expired is not revoked', { exact: true })).toBeVisible();
  await expect(page.getByTestId('scenario-guide')).toContainText('4/4 checkpoints');
});

test('Sana: on-call lead approves in one tap', async ({ page }) => {
  await loadScenario(page, 'sana');
  await page.getByTestId('incident-ref').fill('INC-4471');
  await page.getByTestId('emergency-justification').fill('On-call sync key revoked; pages are not reaching responders');
  await page.getByTestId('emergency-backup').selectOption('neha');
  await page.getByTestId('emergency-submit').click();
  await as(page, 'rahul');
  await page.getByTestId('oncall-approve').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
});
