import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

const LEAD = 'demo-lead';

test.describe('Donor Wall smoke & acceptance criteria', () => {
  test('loads brass donor wall, switches lenses, Today focuses overdue plaque, list view matches, no console errors', async ({
    page,
  }, info) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/', LEAD);

    await expect(page.getByRole('heading', { name: 'Winter Hearth Charity Gala' })).toBeVisible();
    await expect(page.getByTestId('donor-wall-svg')).toBeVisible();
    await assertNoHorizontalScroll(page);

    // Switch lens to Ageing
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Ageing/ }).click();

    // Open Today on phone, or click directly on desktop
    if (info.project.name === 'phone') {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    await page.getByRole('button', { name: /Crescent Energy invoice 61d overdue/ }).click();
    if (info.project.name === 'phone') {
      await page.keyboard.press('Escape');
    }

    // Switch to accessible List view
    await page.getByRole('radio', { name: 'List' }).click();
    const listView = page.getByTestId('donor-list-view');
    await expect(listView).toBeVisible();
    await expect(listView.getByRole('cell', { name: 'Harbour Trust Bank' })).toBeVisible();
    await expect(listView.getByRole('cell', { name: 'Crescent Energy' })).toBeVisible();

    consoleWatch.assertClean();
  });

  test('AC1: pledge below tier minimum is blocked with gap; within 10% below next tier shows upgrade nudge', async ({
    page,
  }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/engraver', LEAD);

    await page.getByLabel('Organisation').fill('Summit Advisory');
    await page.getByLabel('Industry category').fill('Advisory');
    // Default tier is Gold ($20,000 min). Enter $18,500 -> blocked with $1,500 shortfall
    await page.getByLabel('Pledged amount ($)').fill('18500');
    await expect(page.getByTestId('engraver-shortfall')).toContainText('$1,500');
    await expect(page.getByTestId('engraver-submit')).toBeDisabled();

    // Enter $37,000 -> within 10% below Platinum ($40,000) -> upgrade nudge with $3,000 gap
    await page.getByLabel('Pledged amount ($)').fill('37000');
    await expect(page.getByTestId('engraver-upgrade-nudge')).toContainText('$3,000');
    await expect(page.getByTestId('engraver-submit')).toBeEnabled();

    consoleWatch.assertClean();
  });

  test('AC2: second exclusive-category sponsor is rejected; lapsing the first allows it', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/engraver', LEAD);

    // Gold already has Crescent Energy in category Energy
    await page.getByLabel('Organisation').fill('Solaris Grid');
    await page.getByLabel('Industry category').fill('Energy');
    await page.getByLabel('Pledged amount ($)').fill('22000');
    await expect(page.getByTestId('engraver-exclusivity-block')).toContainText('Crescent Energy');
    await expect(page.getByTestId('engraver-submit')).toBeDisabled();

    // Go to Ageing and lapse Crescent Energy
    await page.goto('/?as=demo-lead#/ageing');
    await page.getByTestId('lapse-btn-Crescent Energy').click();
    await expect(page.getByTestId('lapse-btn-Crescent Energy')).toHaveCount(0);

    // Return to Engraver -> Solaris Grid in Energy now succeeds
    await page.goto('/?as=demo-lead#/engraver');
    await page.getByLabel('Organisation').fill('Solaris Grid');
    await page.getByLabel('Industry category').fill('Energy');
    await page.getByLabel('Pledged amount ($)').fill('22000');
    await expect(page.getByTestId('engraver-submit')).toBeEnabled();
    await page.getByTestId('engraver-submit').click();
    await expect(page.getByText(/Engraved Solaris Grid/)).toBeVisible();

    consoleWatch.assertClean();
  });

  test('AC3: table plan prevents overbooking a table beyond seatsPerTable', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/tables', LEAD);

    // Table 1 already has Harbour Trust Bank (10/10 seats). Try assigning Northwind Maritime (10 seats) to Table 1.
    await page.getByLabel('Table for Northwind Maritime').selectOption('1');
    await expect(page.getByTestId('table-plan-error')).toContainText(/exceed 10 seats/i);

    consoleWatch.assertClean();
  });

  test('AC4: receipt shows pledged, fair value and deductible gift matching formula', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/receipts', LEAD);

    // Harbour Trust Bank (first eligible): $45,000 pledged, Platinum 10 seats × $250 = $2,500 fair value -> $42,500 deductible
    await expect(page.getByTestId('receipt-pledged')).toHaveText('$45,000');
    await expect(page.getByTestId('receipt-fair-value')).toHaveText('−$2,500');
    await expect(page.getByTestId('receipt-deductible')).toHaveText('$42,500');

    consoleWatch.assertClean();
  });

  test('AC5: seeded 61-day overdue plaque shows patina and appears in 61-90 bucket and Today', async ({
    page,
  }, info) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/', LEAD);

    const crescentPlaque = page.locator('[data-org="Crescent Energy"]');
    await expect(crescentPlaque).toHaveAttribute('data-patina', 'true');
    await expect(crescentPlaque).toHaveAttribute('data-ageing-bucket', '61-90');

    if (info.project.name === 'phone') {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    await expect(page.getByRole('button', { name: /Crescent Energy invoice 61d overdue/ })).toBeVisible();

    await openApp(page, '/ageing', LEAD);
    await expect(page.getByTestId('bucket-61-90')).toHaveText('$22,000');

    consoleWatch.assertClean();
  });
});
