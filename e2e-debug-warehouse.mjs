import { chromium } from 'playwright';

const BASE = 'http://localhost:5175';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const network403s = [];
page.on('response', res => {
  if (res.status() === 403) network403s.push(res.url());
});

await page.goto(BASE + '/login');
await page.waitForLoadState('networkidle');
await page.fill('input[autocomplete="username"]', 'depo_ayse');
await page.fill('input[autocomplete="current-password"]', 'Warehouse123!');
await page.click('button[type="submit"]');
await page.waitForTimeout(2000);

await page.goto(BASE + '/warehouse/returns');
await page.waitForLoadState('networkidle');
await page.waitForTimeout(2000);

console.log('403 URLs:', network403s);
await browser.close();
