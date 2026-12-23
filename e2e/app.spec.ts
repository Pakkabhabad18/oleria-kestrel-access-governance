import { expect, test } from '@playwright/test';
import { as } from './helpers';

const ROUTES: [string, string][] = [
  ['/', 'Every key at Kestrel'], ['/overview', 'Overview'], ['/keys', 'API key inventory'], ['/keys/K-003', 'K-003'], ['/requests/new', 'Request access'], ['/requests', 'Requests'],
  ['/requests/REQ-2401', 'REQ-2401'], ['/approvals', 'Approval inbox'], ['/incidents', 'Incident center'], ['/governance', 'Governance and policy'],
  ['/audit', 'Audit history'], ['/scenarios', 'Demo scenarios'],
];

test('every route loads directly and survives a refresh, with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  for (const [path, heading] of ROUTES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
  }
  await page.goto('/no-such-page');
  await expect(page.getByText('Page not found')).toBeVisible();
  expect(errors).toEqual([]);
});

test('state persists across a refresh and Reset restores the seed', async ({ page }) => {
  await page.goto('/overview');
  await as(page, 'fatima');
  await page.reload();
  await expect(page.getByTestId('persona')).toHaveValue('fatima');
  await page.getByTestId('reset-demo').click();
  await expect(page.getByTestId('persona')).toHaveValue('ravi');
});

test('sidebar navigation reaches all nine screens', async ({ page }) => {
  await page.goto('/overview');
  for (const name of ['API key inventory', 'Request access', 'Requests', 'Approval inbox', 'Incident center', 'Governance and policy', 'Audit history', 'Overview']) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: new RegExp(`^${name}(\\s|$)`) }).click(); // the inbox link may carry a count
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name === 'Request access' ? 'Request access' : name);
  }
});

test('inventory search, filters and sorting', async ({ page }) => {
  await page.goto('/keys');
  await expect(page.getByTestId('inv-count')).toContainText('35 of 35');
  await page.getByTestId('f-owner').selectOption('none');
  await expect(page.getByTestId('inv-count')).toContainText('14 of 35');
  await page.getByTestId('f-tool').selectOption('GitHub');
  const n = Number((await page.getByTestId('inv-count').textContent())!.split(' ')[0]);
  expect(n).toBeGreaterThan(0);
  await page.goto('/keys');
  await page.getByTestId('inv-search').fill('hubspot');
  await expect(page.getByTestId('row-K-013')).toBeVisible();
  await page.goto('/keys');
  await page.getByTestId('sort-id').click();
  await expect(page.locator('tbody tr').first()).toContainText('K-001');
  await page.getByTestId('sort-id').click();
  await expect(page.locator('tbody tr').first()).toContainText('K-035');
  await page.locator('tbody tr').first().click();
  await expect(page).toHaveURL(/\/keys\/K-035/);
});

test('people see only their own keys unless they are security or IT', async ({ page }) => {
  await page.goto('/keys');
  await as(page, 'fatima');
  const n = Number((await page.getByTestId('inv-count').textContent())!.split(' ')[0]);
  expect(n).toBeLessThan(35);
  await page.goto('/keys/K-003');
  await expect(page.getByText("You can't see this key")).toBeVisible();
});

test('the secret value is never rendered', async ({ page }) => {
  await page.goto('/keys/K-003');
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/(sk_live|ghp_|xox[abp]-|AKIA)/);
  await expect(page.getByText(/•+/).first()).toBeVisible();
});

for (const vp of [{ name: 'tablet', width: 820, height: 1180 }, { name: 'small laptop', width: 1024, height: 768 }]) {
  test(`responsive layout: ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const path of ['/', '/overview', '/keys', '/requests/new?tool=GitHub', '/governance', '/requests/REQ-2401']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1);
    }
    if (vp.width < 1024) {
      await page.getByLabel('Open navigation').click();
      await page.getByRole('link', { name: 'Audit history' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Audit history');
    }
  });
}
