// Captures README screenshots of each screen at phone and desktop widths.
// Usage: node scripts/screenshots.mjs <baseUrl> [outDir]
// Runs the real contradiction example against the live API (no mocks).
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4173';
const out = process.argv[3] ?? 'docs/screenshots';
const sizes = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

const browser = await chromium.launch();
for (const size of sizes) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  await page.goto(base);
  await page.addStyleTag({ content: 'header{position:static!important}' });
  await page.screenshot({
    path: `${out}/${size.name}-1-describe.png`,
    fullPage: size.name === 'desktop',
  });
  await page.getByRole('button', { name: 'Mixed-up location (Hinglish + screenshot)' }).click();
  await page.getByRole('img', { name: 'Photo you added' }).waitFor();
  await page.getByRole('button', { name: 'Get my next step' }).click();
  await page.getByRole('heading', { name: 'Do this now' }).waitFor({ timeout: 40_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${size.name}-2-act.png`, fullPage: true });
  const use = page.getByRole('button', { name: 'Use this' });
  if ((await use.count()) > 1) {
    await use.nth(1).click();
    await page.getByRole('button', { name: 'Update my plan' }).click();
    await page.getByText('Updating your plan').waitFor({ state: 'detached', timeout: 40_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${size.name}-3-corrected.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Prepare a message for responders' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${size.name}-4-handoff.png`, fullPage: true });
  await page.getByRole('button', { name: 'Review before sharing' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${size.name}-5-share.png` });
  await page.close();
}
await browser.close();
