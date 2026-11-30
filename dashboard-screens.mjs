import pw from './mediflow-frontend/node_modules/playwright/index.js';
const { chromium } = pw;
const BASE = 'http://localhost:5173';
const OUT = 'C:/Users/trana/.local/bin/e2e-screens';
import fs from 'node:fs';
fs.mkdirSync(OUT, { recursive: true });

const ROLES = [
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse' },
  { user: 'tedarikci_mustafa', pass: 'Supplier123!', role: 'supplier', path: '/supplier' },
];

const browser = await chromium.launch({ headless: true });
for (const r of ROLES) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[autocomplete="username"]', r.user);
  await page.fill('input[autocomplete="current-password"]', r.pass);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/${r.role}`, { timeout: 8000 });
  await page.goto(BASE + r.path);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/04-dashboard-${r.role}.png`, fullPage: true });
  console.log(`Dashboard screenshot saved: 04-dashboard-${r.role}.png`);
  await ctx.close();
}
await browser.close();
console.log('All 4 dashboard screenshots completed');
