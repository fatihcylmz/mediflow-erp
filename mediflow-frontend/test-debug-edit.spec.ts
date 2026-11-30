import { test, expect } from '@playwright/test';

test('Debug Edit Button', async ({ page }) => {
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
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-edit.png', fullPage: true });

  // Get all buttons in the table
  const buttons = await page.locator('.ant-table-tbody tr').nth(1).locator('button').all();
  console.log(`Buttons in row: ${buttons.length}`);

  for (let i = 0; i < buttons.length; i++) {
    const text = await buttons[i].textContent();
    const ariaLabel = await buttons[i].getAttribute('aria-label');
    const title = await buttons[i].getAttribute('title');
    console.log(`Button ${i}: text="${text}", aria-label="${ariaLabel}", title="${title}"`);

    // Check inner HTML
    const html = await buttons[i].innerHTML();
    console.log(`  HTML: ${html}`);
  }

  // Check for Popconfirm specifically
  const popconfirm = await page.locator('.ant-popover').all();
  console.log(`Popconfirm count: ${popconfirm.length}`);

  // Try the edit button by finding the one with aria-label="edit"
  const editButtonByLabel = page.locator('.ant-table-tbody tr').nth(1).locator('button[aria-label="edit"]');
  console.log(`Edit button by aria-label count: ${await editButtonByLabel.count()}`);

  // Try the button with text "Düzenle"
  const editButtonByText = page.locator('.ant-table-tbody tr').nth(1).locator('button:has-text("Düzenle")');
  console.log(`Edit button by text count: ${await editButtonByText.count()}`);

  // Try the button with edit icon
  const editButtonByIcon = page.locator('.ant-table-tbody tr').nth(1).locator('button:has(.anticon-edit)');
  console.log(`Edit button by icon count: ${await editButtonByIcon.count()}`);

  // Try clicking the first button to see if it opens Popconfirm
  if (buttons.length > 0) {
    console.log('Clicking first button...');
    await buttons[0].click();
    await page.waitForTimeout(2000);
    const popconfirmAfterClick = await page.locator('.ant-popover').all();
    console.log(`Popconfirm after click count: ${popconfirmAfterClick.length}`);

    // Check for "Evet, Düzenle" text
    const evetButtons = await page.locator('text=Evet, Düzenle').all();
    console.log(`Evet buttons: ${evetButtons.length}`);
    for (let i = 0; i < evetButtons.length; i++) {
      const text = await evetButtons[i].textContent();
      console.log(`Evet button ${i}: "${text}"`);
    }
  }
});