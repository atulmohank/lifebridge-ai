import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ANALYSIS } from './fixture';

async function expectAccessible(page: Page): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const found = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(found).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/analyze', (route) =>
    route.fulfill({ json: { ok: true, analysis: ANALYSIS } }),
  );
});

test('full journey: describe, act, resolve, hand off', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Call 112/ }).first()).toHaveAttribute(
    'href',
    'tel:112',
  );
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  await page.getByRole('button', { name: 'Mixed-up location (Hinglish + screenshot)' }).click();
  await expect(page.getByRole('img', { name: 'Photo you added' })).toBeVisible();
  await page.getByRole('button', { name: 'Get my next step' }).click();

  await expect(page.getByRole('heading', { name: 'Do this now' })).toBeVisible();
  await expect(page.getByText('Urgency: Critical').first()).toBeVisible();
  await expect(page.getByText(/Your inputs disagree\. Choose/)).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  const option = page.getByRole('listitem').filter({ hasText: 'Sector 41 bus depot' });
  await option.getByRole('button', { name: 'Use this' }).click();
  await expect(page.getByLabel('Location', { exact: true })).toHaveValue('Sector 41 bus depot');
  await expect(page.getByRole('button', { name: 'Update my plan' })).toBeVisible();

  await page.getByRole('button', { name: 'Prepare a message for responders' }).click();
  await expect(page.getByText(/I'm reporting an incident near Sector 41 bus depot/)).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  await page.getByRole('button', { name: 'Review before sharing' }).click();
  const sheet = page.getByRole('dialog', { name: 'Review before sharing' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('checkbox', { name: 'Leave out the exact location' }).check();
  // The location was corrected, so the old coarse area ("Sector 14") is not current: withheld.
  const preview = sheet.getByLabel('Preview');
  await expect(preview).toContainText('Location: [location withheld]');
  await expect(preview).not.toContainText('Sector 14');
  await expect(preview).not.toContainText('Sector 41');
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);
});

test('Hindi interface and no-AI fallback', async ({ page }) => {
  await page.route('**/api/analyze', (route) =>
    route.fulfill({
      status: 503,
      json: { ok: false, error: { code: 'model_unavailable', retryable: true, message: 'Down.' } },
    }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: /^हिं\s*हिंदी$/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('क्या हो रहा है?');
  await page.getByLabel('स्थिति बताएँ').fill('धुआँ निकल रहा है');
  await page.getByRole('button', { name: 'मेरा अगला कदम बताएँ' }).click();
  await expect(page.getByText('अभी AI योजना नहीं मिल सकी')).toBeVisible();
  await expect(page.getByText('धुआँ निकल रहा है')).toBeVisible();
  await expect(page.getByRole('link', { name: '112 पर कॉल करें' }).first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText(/सहायक अभी उपलब्ध नहीं है/);
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);
});

test('layout adapts: side-by-side on wide screens, stacked on phones', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Describe the situation').fill('Fire behind the market, 3 people stuck');
  await page.getByRole('button', { name: 'Get my next step' }).click();
  const hero = await page.getByRole('heading', { name: 'Do this now' }).boundingBox();
  const review = await page
    .getByRole('heading', { name: 'Check what we understood' })
    .boundingBox();
  if (!hero || !review) throw new Error('headings not found');
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  expect(wide ? review.x > hero.x + 400 : review.y > hero.y).toBe(true);
});

test('hand-off and share sheet work by keyboard, and Escape closes the sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Describe the situation').fill('Fire behind the market, 3 people stuck');
  await page.getByLabel('Describe the situation').press('Tab');
  await page.getByRole('button', { name: 'Get my next step' }).press('Enter');
  await page.getByRole('button', { name: 'Prepare a message for responders' }).press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expectNoHorizontalScroll(page);

  const open = page.getByRole('button', { name: 'Review before sharing' });
  await open.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Review before sharing' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();
});

test('a file the platform rejects as too large gets a clear, specific message', async ({
  page,
}) => {
  await page.route('**/api/analyze', (route) =>
    route.fulfill({ status: 413, contentType: 'text/plain', body: 'Request Entity Too Large' }),
  );
  await page.goto('/');
  await page.getByLabel('Describe the situation').fill('Smoke in the stairwell');
  await page.getByRole('button', { name: 'Get my next step' }).click();
  await expect(page.getByRole('alert')).toHaveText(/That file is too large/);
  await expect(page.getByRole('link', { name: /Call 112/ }).first()).toBeVisible();
});

test('an over-long fact is flagged, and a corrected count is the only one handed off', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mixed-up location (Hinglish + screenshot)' }).click();
  await page.getByRole('button', { name: 'Get my next step' }).click();
  await expect(page.getByRole('heading', { name: 'Do this now' })).toBeVisible();

  const location = page.getByLabel('Location', { exact: true });
  await location.fill('a'.repeat(201));
  await expect(location).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/shorten it to 200 characters/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Update my plan' })).toBeDisabled();
  await expectAccessible(page);
  await expectNoHorizontalScroll(page);

  await location.fill('Sector 41 bus depot');
  await page.getByLabel('Number of people', { exact: true }).fill('5');
  await expect(page.getByRole('button', { name: 'Update my plan' })).toBeEnabled();
  await page.getByRole('button', { name: 'Prepare a message for responders' }).click();
  const script = page.getByText(/I'm reporting an incident near Sector 41 bus depot/);
  await expect(script).toContainText('Number of people affected: 5.');
  await expect(script).not.toContainText(/\bthree\b/i);
  await expectAccessible(page);
});
