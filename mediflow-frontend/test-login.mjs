import { test, expect } from '@playwright/test';

test('Debug Login Page', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.waitForTimeout(2000);
  
  // Take screenshot of login page
  await page.screenshot({ path: 'debug-login.png', fullPage: true });
  
  // Get page content
  const content = await page.content();
  console.log('=== PAGE CONTENT ===');
  console.log(content.substring(0, 5000));
  
  // Check for inputs
  const inputs = await page.locator('input').all();
  for (const input of inputs) {
    const placeholder = await input.getAttribute('placeholder');
    const type = await input.getAttribute('type');
    console.log(`Input: type=${type}, placeholder=${placeholder}`);
  }
  
  // Check for buttons
  const buttons = await page.locator('button').all();
  for (const button of buttons) {
    const text = await button.textContent();
    console.log(`Button: ${text}`);
  }
});
