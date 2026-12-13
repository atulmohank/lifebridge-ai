// Renders the fictional forwarded-message screenshot used by the contradiction example.
import { chromium } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 420, height: 300 },
  deviceScaleFactor: 1.5,
});
await page.goto(pathToFileURL(path.join(here, 'forwarded-message.html')).href);
await page
  .locator('body')
  .screenshot({ path: path.join(here, '../public/examples/forwarded-message.png') });
await browser.close();
