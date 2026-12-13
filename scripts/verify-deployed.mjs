// End-to-end check of the DEPLOYED app with real Gemini: voice (fake mic), photo upload, text.
// Usage: node scripts/verify-deployed.mjs <baseUrl> <voice.wav> <photo.png>
import { chromium } from '@playwright/test';

const [base, wav, photo] = process.argv.slice(2);
const browser = await chromium.launch({
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
  ],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.grantPermissions(['microphone'], { origin: base });
const page = await context.newPage();

async function analyse(label) {
  const started = Date.now();
  await page.getByRole('button', { name: 'Get my next step' }).click();
  await page.getByRole('heading', { name: 'Do this now' }).waitFor({ timeout: 40_000 });
  const step = await page
    .locator('section[aria-labelledby="do-now-title"] p')
    .first()
    .textContent();
  const urgency = await page
    .getByText(/^Urgency:/)
    .first()
    .textContent();
  console.log(`[${label}] ${Date.now() - started}ms | ${urgency} | step 1: ${step}`);
}

// 1. Voice
await page.goto(base);
await page.getByRole('button', { name: 'Tap to record' }).click();
await page.getByText(/Recording \d/).waitFor();
await page.waitForTimeout(11_000);
await page.getByRole('button', { name: 'Tap to stop' }).click();
await page.getByText('Voice note ready').waitFor();
await analyse('voice');
const heard = await page.getByText('What we heard in your voice note').locator('..').textContent();
console.log(`[voice] ${heard}`);

// 2. Photo upload + Hindi text
await page.goto(base);
await page.getByLabel('Add photo or screenshot').setInputFiles(photo);
await page.getByRole('img', { name: 'Photo you added' }).waitFor();
await page.getByLabel('Describe the situation').fill('इस फ़ोटो वाली जगह पर कोई मदद माँग रहा है');
await analyse('photo+hindi');
const tags = await page.getByText('From a forwarded message').count();
console.log(`[photo] forwarded-message tags: ${tags}`);
await browser.close();
