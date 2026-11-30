import { test, expect } from '@playwright/test';

test('Debug Formula Modal', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.waitForTimeout(5000);

  // Login
  await page.fill('input[placeholder*="Orn:"]', 'admin_mehmet');
  await page.fill('input[placeholder*="••••"]', 'Admin123!');
  await page.click('button:has-text("Giris Yap")');
  await page.waitForURL('**/admin', { timeout: 15000 });
  await page.waitForTimeout(3000);

  // Navigate to Drug List
  await page.click('.ant-menu-item:has-text("İlaç Envanteri")');
  await page.waitForTimeout(5000);

  // Click Tamiflu Formül
  const tamifluRow = page.locator('.ant-table-tbody tr').filter({ hasText: /Tamiflu/i }).first();
  if (await tamifluRow.count() > 0) {
    await tamifluRow.locator('button:has-text("Formül")').first().click();
  } else {
    await page.locator('.ant-table-tbody tr').first().locator('button:has-text("Formül")').first().click();
  }

  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({ path: 'qa-screenshots/admin-verified/debug-formula.png', fullPage: true });

  // Check the modal content
  const modal = page.locator('.ant-modal');
  if (await modal.count() > 0) {
    console.log('Modal found');
    const modalContent = await modal.innerHTML();
    console.log('Modal content length:', modalContent.length);
    // Look for unit selector
    const unitInputs = await page.locator('input[placeholder*="Miktar"]').all();
    console.log(`Quantity inputs found: ${unitInputs.length}`);

    const unitSelectors = await page.locator('.ant-select-selector').all();
    console.log(`Selectors found: ${unitSelectors.length}`);

    for (let i = 0; i < unitSelectors.length; i++) {
      const text = await unitSelectors[i].textContent();
      console.log(`Selector ${i}: "${text}"`);
    }

    // Check for antd select
    const antdSelectDivs = await page.locator('.ant-select').all();
    console.log(`Antd select divs found: ${antdSelectDivs.length}`);

    // Look for the unit selector with antd select structure
    const unitSelectDivs = await page.locator('.ant-select:has-text("Birim")').all();
    console.log(`Unit select divs: ${unitSelectDivs.length}`);

    // Check for the options in the dropdown
    const options = await page.locator('.ant-select-item-option-content').allTextContents();
    console.log(`Options found: ${options}`);

    // Check for input with placeholder "Miktar"
    const miktarInputs = await page.locator('input[placeholder*="Miktar"]').all();
    console.log(`Miktar inputs: ${miktarInputs.length}`);
    for (let i = 0; i < miktarInputs.length; i++) {
      const placeholder = await miktarInputs[i].getAttribute('placeholder');
      console.log(`Miktar input ${i} placeholder: ${placeholder}`);
    }

    // Try clicking the ant-select
    const selectContainer = page.locator('.ant-select:has-text("Birim")');
    if (await selectContainer.count() > 0) {
      await selectContainer.click();
      await page.waitForTimeout(1000);
      const dropdownOptions = await page.locator('.ant-select-item').allTextContents();
      console.log(`Dropdown options: ${dropdownOptions}`);
    }
  }
});