import { test, expect } from '@playwright/test';

test('Debug User Management', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.waitForTimeout(5000);

  // Login
  await page.fill('input[placeholder*="Orn:"]', 'admin_mehmet');
  await page.fill('input[placeholder*="••••"]', 'Admin123!');
  await page.click('button:has-text("Giris Yap")');
  await page.waitForURL('**/admin', { timeout: 15000 });
  await page.waitForTimeout(3000);

  // Navigate to User Management
  await page.click('.ant-menu-item:has-text("Kullanıcı Yönetimi")');
  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-user-mgmt.png', fullPage: true });

  // Check table content
  const tableRows = await page.locator('.ant-table-tbody tr').all();
  console.log(`Table rows found: ${tableRows.length}`);

  for (let i = 0; i < tableRows.length; i++) {
    const text = await tableRows[i].textContent();
    console.log(`Row ${i}: ${text}`);
  }

  // Check for loading states
  const loading = await page.locator('.ant-spin').count();
  console.log(`Loading spinners: ${loading}`);

  // Check for error messages
  const alert = await page.locator('.ant-alert').all();
  for (const a of alert) {
    const text = await a.textContent();
    console.log(`Alert: ${text}`);
  }

  // Check buttons
  const buttons = await page.locator('button').all();
  for (const b of buttons) {
    const text = await b.textContent();
    console.log(`Button: ${text}`);
  }
});