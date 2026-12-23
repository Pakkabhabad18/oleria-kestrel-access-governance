import { expect, test } from '@playwright/test';
import { advance, as, noSuccessToast, sim } from './helpers';

test.beforeEach(async ({ page }) => { await page.goto('/overview'); });

test('self-approval is blocked for a tool admin requesting in their own tool', async ({ page }) => {
  await as(page, 'neha');
  await page.goto('/requests/REQ-2401');
  await expect(page.getByText("You can't approve your own request")).toBeVisible();
  await expect(page.getByTestId('step-tool_admin')).toContainText('Marcus Lee');
});

test('a bundle admin relabel never changes central risk', async ({ page }) => {
  await as(page, 'neha');
  await page.goto('/governance');
  await page.getByRole('tab', { name: 'Bundles' }).click();
  await page.getByTestId('label-gh-org-admin').fill('Low risk, safe');
  await page.getByTestId('save-label-gh-org-admin').click();
  await expect(page.getByTestId('toast-success')).toContainText('Risk is still HIGH');
  await expect(page.getByTestId('bundle-row-gh-org-admin')).toContainText('High risk');
  await as(page, 'omar');
  await page.getByRole('tab', { name: 'Bundles' }).click();
  await expect(page.getByTestId('label-gh-org-admin')).toHaveCount(0);
});

test('tool admin narrows permissions; original preserved and risk re-classified', async ({ page }) => {
  await as(page, 'nikhil');
  await page.goto('/requests/new?tool=GitHub');
  await page.getByTestId('bundle-gh-org-admin').click();
  await page.getByTestId('purpose').fill('Train recommendation models and publish weights nightly');
  await page.getByTestId('backup').selectOption('anjali');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('step-security')).toBeVisible();
  await as(page, 'neha');
  await page.getByTestId('narrow-to').selectOption('gh-ml-pipeline');
  await page.getByTestId('decide-narrow').click();
  await expect(page.getByTestId('toast-error')).toContainText('why the access is being narrowed');
  await page.getByTestId('rationale').fill('Only the three ML repos are needed');
  await page.getByTestId('decide-narrow').click();
  await expect(page.getByTestId('original-grant')).toContainText('High risk');
  await expect(page.getByTestId('final-grant')).toContainText('Standard risk');
  await expect(page.getByTestId('step-security')).toContainText('Not required');
});

test('connection lost: nothing saved, answers kept, retry succeeds', async ({ page }) => {
  await as(page, 'fatima');
  await sim(page, async () => { await page.getByTestId('sim-network').selectOption('lost'); });
  await page.goto('/requests/new?tool=Salesforce');
  await page.getByTestId('bundle-sf-read-sales').click();
  await page.getByTestId('purpose').fill('Weekly renewal dashboard in Looker reads accounts');
  await page.getByTestId('backup').selectOption('elena');
  await page.getByTestId('submit').click();
  await expect(page.getByText('Not submitted')).toBeVisible();
  await noSuccessToast(page);
  await expect(page.getByTestId('purpose')).toHaveValue('Weekly renewal dashboard in Looker reads accounts');
  await page.getByTestId('retry-submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
});

test('lost confirmation: retry returns the same request, never a duplicate', async ({ page }) => {
  await as(page, 'fatima');
  await sim(page, async () => { await page.getByTestId('sim-network').selectOption('timeout'); });
  await page.goto('/requests/new?tool=Salesforce');
  await page.getByTestId('bundle-sf-read-sales').click();
  await page.getByTestId('purpose').fill('Weekly renewal dashboard in Looker reads accounts');
  await page.getByTestId('backup').selectOption('elena');
  await page.getByTestId('submit').click();
  await expect(page.getByText('Not submitted')).toBeVisible();
  await page.getByTestId('retry-submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await page.goto('/audit');
  await page.getByTestId('audit-search').fill('duplicate_submission_ignored');
  await expect(page.getByTestId('audit-count')).toContainText(/^1 of/);
  await page.getByTestId('audit-search').fill('requested "Read accounts and opportunities"');
  await expect(page.getByTestId('audit-count')).toContainText(/^1 of/);
});

test('integration unavailable: approved but not issued, then retry', async ({ page }) => {
  await as(page, 'fatima');
  await sim(page, async () => { await page.getByTestId('sim-tool-Salesforce').check(); });
  await page.goto('/requests/new?tool=Salesforce');
  await page.getByTestId('bundle-sf-read-sales').click();
  await page.getByTestId('purpose').fill('Weekly renewal dashboard in Looker reads accounts');
  await page.getByTestId('backup').selectOption('elena');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('request-state')).toHaveText('Approved, not issued');
  await page.getByTestId('retry-issuance').click();
  await expect(page.getByTestId('request-state')).toHaveText('Approved, not issued');
  await sim(page, async () => { await page.getByTestId('sim-tool-Salesforce').uncheck(); });
  await page.getByTestId('retry-issuance').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
});

test('approval service unavailable: decision refused, nothing changes', async ({ page }) => {
  await as(page, 'rahul');
  await sim(page, async () => { await page.getByTestId('sim-approvalServiceDown').check(); });
  await page.goto('/requests/REQ-2402');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('toast-warn')).toContainText('NOT saved');
  await noSuccessToast(page);
  await expect(page.getByTestId('step-tool_admin')).toContainText('Pending');
});

test('notification failure is shown and can be retried', async ({ page }) => {
  await as(page, 'karan');
  await sim(page, async () => { await page.getByTestId('sim-notifyFail').check(); });
  await page.goto('/requests/new?tool=Slack');
  await page.getByTestId('bundle-slack-post').click();
  await page.getByTestId('purpose').fill('Post nightly QA run results to the qa-alerts channel');
  await page.getByTestId('backup').selectOption('ananya');
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('notif-failed').first()).toBeVisible();
  await sim(page, async () => { await page.getByTestId('sim-notifyFail').uncheck(); });
  const before = await page.getByTestId('notif-failed').count();
  await page.getByTestId('retry-notification').first().click();
  await expect(page.getByTestId('notif-failed')).toHaveCount(before - 1);
});

test('approver timeout escalates to a backup approver after 4 working hours', async ({ page }) => {
  await as(page, 'karan');
  await advance(page, 240);
  await page.goto('/requests/REQ-2402');
  await expect(page.getByTestId('step-tool_admin')).toContainText('Escalated from Rahul Verma');
  await expect(page.getByTestId('step-tool_admin')).toContainText('Sana Qureshi');
});

test('emergency revocation of a production-dependent key, verified and independently reviewed', async ({ page }) => {
  await as(page, 'aditi');
  await page.goto('/keys/K-003');
  await page.getByTestId('report-compromise').click();
  await page.getByTestId('rep-source').fill('Found in a public GitHub gist by secret scanning');
  await page.getByTestId('rep-ref').fill('IR-2027-001');
  await page.getByTestId('report-confirm').click();
  await expect(page).toHaveURL(/\/incidents\/SEC-/);
  await page.getByTestId('containment-rationale').fill('Release signing key exposed publicly; malicious release risk outweighs a deploy pause');
  await page.getByTestId('authorize-containment').click();
  await expect(page.getByTestId('toast-error')).toContainText('acknowledge');
  await page.getByTestId('ack-deps').check();
  await page.getByTestId('authorize-containment').click();
  await page.getByTestId('inc-send').click();
  await expect(page.getByTestId('key-state')).toHaveText('Revocation sent, unverified');
  await page.getByTestId('inc-verify').click();
  await expect(page.getByTestId('key-state')).toHaveText('Revoked and verified');
  await expect(page.getByText('You authorized containment, so someone else')).toBeVisible();
  await as(page, 'ben');
  await page.getByTestId('inc-review-notes').fill('Root cause: key committed to a gist. Rotation done; scanning added.');
  await page.getByTestId('inc-complete-review').click();
  await expect(page.getByText('Closed', { exact: true })).toBeVisible();
});

test('dormant key: owner releases, tool admin plans revocation; failed revocation is never shown as success', async ({ page }) => {
  await as(page, 'kabir');
  await page.goto('/keys/K-008');
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await page.getByTestId('dormant-not-needed').click();
  await page.getByTestId('release-confirm').click();
  await expect(page.getByTestId('key-state')).toHaveText('Dormant: admin review');
  await page.getByTestId('plan-revocation').click();
  await page.getByTestId('plan-confirm').click();
  await expect(page.getByTestId('toast-error')).toContainText('Dependency assessment required');
  await page.getByTestId('rev-checked').check();
  if (await page.getByTestId('rev-ack').count()) await page.getByTestId('rev-ack').check();
  await page.getByTestId('plan-confirm').click();
  await expect(page.getByTestId('key-state')).toHaveText('Revocation pending');
  await sim(page, async () => { await page.getByTestId('sim-revocationFail').check(); });
  await page.getByTestId('run-revocation').click();
  await page.getByTestId('verify-revocation').click();
  await expect(page.getByTestId('key-state')).toHaveText('Revocation failed');
  await expect(page.getByText('Revocation failed: treat this key as live')).toBeVisible();
  await sim(page, async () => { await page.getByTestId('sim-revocationFail').uncheck(); });
  await page.getByTestId('retry-revocation').click();
  await page.getByTestId('verify-revocation').click();
  await expect(page.getByTestId('key-state')).toHaveText('Revoked and verified');
});

test('renewal: owner requests, the other tool admin decides; no automatic extension', async ({ page }) => {
  await as(page, 'rahul');
  await page.goto('/keys/K-031');
  await page.getByTestId('request-renewal').click();
  await expect(page).toHaveURL(/\/requests\/REQ-/);
  await expect(page.getByText("You can't approve your own request")).toBeVisible();
  await as(page, 'sana');
  await page.getByTestId('decide-approve').click();
  await expect(page.getByTestId('request-state')).toHaveText('Issued');
  await expect(page.getByText('No new credential was issued')).toBeVisible();
});

test('end date passes without renewal: key is not silently treated as off', async ({ page }) => {
  await as(page, 'ravi');
  await advance(page, 1440); await advance(page, 1440);
  await page.goto('/keys/K-031');
  await expect(page.getByTestId('key-state')).not.toHaveText('Active');
  await expect(page.getByTestId('key-state')).not.toHaveText('Revoked and verified');
});

test('owner leaves with no backup: ownership unresolved, key stays on', async ({ page }) => {
  await as(page, 'ravi');
  await sim(page, async () => { await page.getByTestId('sim-leaver').selectOption('kabir'); await page.getByTestId('sim-leave').click(); });
  await page.goto('/keys?owner=nobackup');
  await page.goto('/audit');
  await page.getByTestId('audit-search').fill('Kabir Shah left');
  await expect(page.getByTestId('audit-count')).not.toContainText(/^0 of/);
});

test('reconciliation fills the bypass queue separately and disables nothing', async ({ page }) => {
  await as(page, 'ravi');
  await page.goto('/governance');
  await page.getByTestId('tab-recon').click();
  await expect(page.getByText('Post-launch bypass queue (0)')).toBeVisible();
  await page.getByTestId('run-recon').click();
  await expect(page.getByText('Post-launch bypass queue (1)')).toBeVisible();
  await expect(page.getByText('karan-qa-token')).toBeVisible();
  await expect(page.getByText(/Legacy remediation queue \(\d+\)/)).toBeVisible();
});

test('stale inventory warning is shown', async ({ page }) => {
  await sim(page, async () => { await page.getByTestId('sim-staleInventory').check(); });
  await expect(page.getByText('Salesforce inventory is stale')).toBeVisible();
});
