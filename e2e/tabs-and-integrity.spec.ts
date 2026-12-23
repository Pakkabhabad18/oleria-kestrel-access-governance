import { expect, test } from '@playwright/test';
import { as } from './helpers';

test('two tabs: a decision in one tab appears in the other, and a stale tab cannot overwrite it', async ({ context }) => {
  const a = await context.newPage();
  await a.goto('/overview');
  await as(a, 'neha');
  const b = await context.newPage();
  await b.goto('/keys/K-026');
  await a.goto('/keys/K-026');
  await expect(b.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  // Tab A confirms the key is still needed.
  await a.getByTestId('dormant-still-needed').click();
  await a.getByTestId('dormant-justification').fill('Quarterly on-call rota import still uses it');
  await a.getByTestId('attest-confirm').click();
  await expect(a.getByTestId('key-state')).toHaveText('Active');
  // Tab B picks up the change without a reload.
  await expect(b.getByTestId('key-state')).toHaveText('Active');
  // Simulate a race: another tab saved after B last read. B's next action must be refused, not saved over it.
  await b.goto('/keys/K-008');
  await as(b, 'kabir');
  await b.evaluate(() => { const k = Object.keys(localStorage).find(x => x.endsWith(':rev'))!; localStorage.setItem(k, String(Number(localStorage.getItem(k)) + 5)); });
  await b.getByTestId('dormant-not-needed').click();
  await b.getByTestId('release-confirm').click();
  await expect(b.getByTestId('toast-warn')).toContainText('Another tab changed the demo data first');
  await b.reload();
  await expect(b.getByTestId('key-state')).toHaveText('Dormant: owner asked');
  await a.goto('/overview');
  await as(a, 'ravi');
  await a.goto('/keys/K-026');
  await expect(a.getByTestId('key-state')).toHaveText('Active');
});
