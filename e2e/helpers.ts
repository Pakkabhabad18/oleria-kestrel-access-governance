import { expect, type Page } from '@playwright/test';

export async function as(page: Page, personId: string) {
  await page.getByTestId('persona').selectOption(personId);
}
export async function sim(page: Page, fn: () => Promise<void>) {
  await page.getByTestId('open-simulation').click();
  await fn();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
export async function advance(page: Page, minutes: 15 | 240 | 1440 | 10080) {
  await sim(page, async () => { await page.getByTestId(`adv-${minutes}`).click(); });
}
export async function loadScenario(page: Page, id: string) {
  await page.goto('/overview');
  await page.getByTestId('load-scenario').click();
  await page.getByTestId(`load-${id}`).click();
}
/** Asserts nothing on the page claims success when a failure toast is showing. */
export async function noSuccessToast(page: Page) { await expect(page.getByTestId('toast-success')).toHaveCount(0); }
