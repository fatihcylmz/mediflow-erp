import { test, expect } from '@playwright/test';

test('Debug Login Flow', async ({ page }) => {
  // Listen for console errors
  page.on('console', msg => console.log(`CONSOLE [${msg.type()}]: ${msg.text()}`));
  page.on('pageerror', error => console.log(`PAGE ERROR: ${error.message}`));

  await page.goto('http://localhost:5173');
  await page.waitForTimeout(5000);

  // Login
  await page.fill('input[placeholder*="Orn:"]', 'admin_mehmet');
  await page.fill('input[placeholder*="••••"]', 'Admin123!');
  await page.click('button:has-text("Giris Yap")');

  // Wait for navigation
  await page.waitForURL('**/admin', { timeout: 15000 });
  await page.waitForTimeout(3000);

  // Take screenshot of dashboard
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-dashboard.png', fullPage: true });

  // Get page content
  const content = await page.content();
  console.log('=== DASHBOARD CONTENT ===');
  console.log(content.substring(0, 8000));

  // Check for elements
  const texts = await page.locator('text=MediFlow ERP').all();
  console.log(`MediFlow ERP elements: ${texts.length}`);

  const welcomeTexts = await page.locator('text=Hoş Geldiniz').all();
  console.log(`Hoş Geldiniz elements: ${welcomeTexts.length}`);

  // Check what's in the dashboard
  const allText = await page.locator('body').textContent();
  console.log('=== ALL TEXT ===');
  console.log(allText?.substring(0, 2000));
});