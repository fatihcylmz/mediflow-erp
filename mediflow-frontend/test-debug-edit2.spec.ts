import { test, expect } from '@playwright/test';

test('Debug Edit Flow', async ({ page }) => {
  // Listen for console errors
  page.on('console', msg => console.log(`CONSOLE [${msg.type()}]: ${msg.text()}`));
  page.on('pageerror', error => console.log(`PAGE ERROR: ${error.message}`));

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
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-edit-start.png', fullPage: true });

  // Find a user to edit (second row - first is header, so skip it)
  const firstUserRow = page.locator('.ant-table-tbody tr').nth(1);
  await expect(firstUserRow).toBeVisible();

  // Click Edit button (EditOutlined icon) to open Popconfirm
  const editIcon = firstUserRow.locator('button:has(.anticon-edit)');
  await expect(editIcon).toBeVisible();
  await editIcon.click();

  // Wait for Popconfirm modal
  await expect(page.locator('.ant-popover')).toBeVisible();
  await page.waitForTimeout(1000);

  // Click "Evet, Düzenle" in Popconfirm
  await page.click('text=Evet, Düzenle');

  // Wait for edit modal
  await expect(page.locator('text=Kullanıcı Düzenle')).toBeVisible();
  await page.waitForTimeout(1000);

  // Update some field (e.g., name)
  await page.fill('input[placeholder*="Örn: Ahmet"]', 'Test Kullanıcı Güncellenmiş');

  // Submit
  await page.click('button:has-text("Kullanıcı Güncelle")');
  await page.waitForTimeout(8000);

  // Take screenshot after submit
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-edit-after-submit.png', fullPage: true });

  // Check for toast messages
  const toastMessages = await page.locator('.ant-message').all();
  console.log(`Toast messages found: ${toastMessages.length}`);
  for (let i = 0; i < toastMessages.length; i++) {
    const text = await toastMessages[i].textContent();
    console.log(`Toast ${i}: "${text}"`);
  }

  // Check for any alert messages
  const alerts = await page.locator('.ant-alert').all();
  console.log(`Alert messages found: ${alerts.length}`);
  for (let i = 0; i < alerts.length; i++) {
    const text = await alerts[i].textContent();
    console.log(`Alert ${i}: "${text}"`);
  }

  // Check the table to see if the change persisted
  await page.waitForTimeout(3000);
  const updatedRow = page.locator('.ant-table-tbody tr').nth(1);
  await expect(updatedRow).toBeVisible();
  const updatedText = await updatedRow.textContent();
  console.log(`Updated row text: "${updatedText}"`);
});