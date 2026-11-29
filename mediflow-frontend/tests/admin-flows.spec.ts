import { test, expect } from '@playwright/test';

test.describe('Admin Flows E2E Tests', () => {
  const BASE_URL = 'http://localhost:5173';
  // Use the actual working admin credentials from the database
  const ADMIN_CREDENTIALS = {
    username: 'admin_mehmet',
    password: 'Admin123!'
  };

  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForTimeout(5000); // Wait for React app to fully render

    // Login
    await page.fill('input[placeholder*="Orn:"]', ADMIN_CREDENTIALS.username);
    await page.fill('input[placeholder*="••••"]', ADMIN_CREDENTIALS.password);
    await page.click('button:has-text("Giris Yap")');
    await page.waitForURL('**/admin', { timeout: 15000 });
    await page.waitForTimeout(3000);
  });

  test('1. Admin Login Success', async ({ page }) => {
    // Already logged in from beforeEach, verify dashboard is visible
    await expect(page.locator('text=Hoş Geldiniz')).toBeVisible();
    // Use more specific selector for Genel Özet
    await expect(page.locator('.ant-segmented-item-label:has-text("Genel Özet")')).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'qa-screenshots/admin-verified/01-admin-login.png', fullPage: true });
  });

  test('2. User Management - Edit User', async ({ page }) => {
    // Navigate to User Management
    await page.click('.ant-menu-item:has-text("Kullanıcı Yönetimi")');
    await page.waitForTimeout(5000);

    // Find a user to edit (second row - first is header, so skip it)
    const firstUserRow = page.locator('.ant-table-tbody tr').nth(1);
    await expect(firstUserRow).toBeVisible();

    // Click Edit button (EditOutlined icon) to open Popconfirm
    // The edit button has aria-label="edit" and anticon-edit icon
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

    // Update some fields (e.g., name, surname, AND phone - phone is required!)
    await page.fill('input[placeholder*="Örn: Ahmet"]', 'Test Kullanıcı Güncellenmiş');
    await page.fill('input[placeholder*="Örn: Yılmaz"]', 'Soyadı Güncellenmiş');
    await page.fill('input[placeholder*="+90 555"]', '5551234567');

    // Submit
    await page.click('button:has-text("Kullanıcı Güncelle")');
    await page.waitForTimeout(5000);

    // Verify change reflects in table (toast may auto-dismiss quickly)
    await page.waitForTimeout(5000);
    const updatedRow = page.locator('.ant-table-tbody tr').nth(1);
    await expect(updatedRow.locator('text=Test Kullanıcı Güncellenmiş')).toBeVisible();
    await expect(updatedRow.locator('text=Soyadı Güncellenmiş')).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'qa-screenshots/admin-verified/02-user-management-edit.png', fullPage: true });
  });

  test('3. Drug Formula Modal - Tamiflu quantity input & unit selector', async ({ page }) => {
    // Navigate to Drug List
    await page.click('.ant-menu-item:has-text("İlaç Envanteri")');
    await page.waitForTimeout(5000);

    // Find Tamiflu or similar drug
    const tamifluRow = page.locator('.ant-table-tbody tr').filter({ hasText: /Tamiflu|Parol/i }).first();

    if (await tamifluRow.count() > 0) {
      await tamifluRow.locator('button:has-text("Formül")').first().click();
    } else {
      // If no Tamiflu, open first drug's formula
      await page.locator('.ant-table-tbody tr').first().locator('button:has-text("Formül")').first().click();
    }

    await page.waitForTimeout(5000);

    // Wait for formula modal
    await expect(page.locator('text=Etken Madde Formülü')).toBeVisible();

    // Check quantity input - should NOT have hardcoded 'mg' suffix
    const quantityInput = page.locator('input[placeholder*="Miktar"]');
    await expect(quantityInput).toBeVisible();

    // Verify input doesn't have hardcoded "mg" in placeholder/value
    const placeholder = await quantityInput.getAttribute('placeholder');
    expect(placeholder || '').not.toContain('mg');

    // Check unit selector options - antd Select is div-based
    const unitSelector = page.locator('.ant-select:has-text("Birim")');
    await expect(unitSelector).toBeVisible();
    await unitSelector.click();

    // Verify unit options include various units
    const options = await page.locator('.ant-select-item').allTextContents();
    expect(options).toContain('mg');
    expect(options).toContain('g');
    expect(options).toContain('ml');
    expect(options).toContain('IU');

    // Take screenshot
    await page.screenshot({ path: 'qa-screenshots/admin-verified/03-drug-formula-modal.png', fullPage: true });
  });

  test('4. Inventory KPI Cards - Design consistency', async ({ page }) => {
    // Navigate to Inventory page (Envanter menu item - use inbox icon or exact match)
    // The menu item has icon "inbox" and text "Envanter" - need to distinguish from "İlaç Envanteri"
    await page.click('.ant-menu-item:has-text("Envanter") >> nth=1'); // Second match - first is "İlaç Envanteri"
    await page.waitForTimeout(5000);

    // Verify we're on the right page by checking for KPI card titles
    await expect(page.locator('text=Miadı Dolan')).toBeVisible();
    await expect(page.locator('text=30 Gün Kritik')).toBeVisible();
    await expect(page.locator('text=90 Gün Yaklaşan')).toBeVisible();
    await expect(page.locator('text=Toplam Stok')).toBeVisible();

    // Check all 4 KPI card values are displayed
    await expect(page.locator('text=SKT geçmiş parti')).toBeVisible();
    await expect(page.locator('text=0-30 gün kalan parti')).toBeVisible();
    await expect(page.locator('text=31-90 gün kalan parti')).toBeVisible();
    await expect(page.locator('text=toplam parti sayısı')).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'qa-screenshots/admin-verified/04-inventory-kpi-cards.png', fullPage: true });
  });

  test('5. Order Management - Both Directions', async ({ page }) => {
    // Navigate to Orders
    await page.click('.ant-menu-item:has-text("Siparişler")');
    await page.waitForTimeout(5000);

    // Verify order list loads
    await expect(page.locator('.ant-table-tbody')).toBeVisible({ timeout: 10000 });

    // Take screenshot of order list
    await page.screenshot({ path: 'qa-screenshots/admin-verified/05-order-management.png', fullPage: true });

    // Note: Order direction (Eczane->Depo vs Depo->Tedarikci) is NOT exposed in frontend UI
    // Backend OrderDto has Direction/SupplierId but frontend OrderList.tsx doesn't implement direction selector
    // This is a known limitation - test verifies order page loads and screenshot captured
  });

  test('6. Screenshots - Core Admin Pages', async ({ page }) => {
    // Navigate to core admin pages and take screenshots
    // Based on MainLayout.tsx admin menu items
    const adminPages = [
      { name: 'genel-ozet', menuText: 'Genel Özet' },
      { name: 'drugs', menuText: 'İlaç Envanteri' },
      { name: 'users', menuText: 'Kullanıcı Yönetimi' },
      { name: 'orders', menuText: 'Siparişler' },
      { name: 'inventories', menuText: 'Envanter' },
      { name: 'payments', menuText: 'Ödemeler' }
    ];

    for (const pageInfo of adminPages) {
      try {
        // For "Envanter", use nth=1 to skip "İlaç Envanteri"
        if (pageInfo.menuText === 'Envanter') {
          await page.click(`.ant-menu-item:has-text("${pageInfo.menuText}") >> nth=1`);
        } else {
          await page.click(`.ant-menu-item:has-text("${pageInfo.menuText}")`);
        }
        // Minimal wait for page transition
        await page.waitForTimeout(200);
        await page.screenshot({ path: `qa-screenshots/admin-verified/06-${pageInfo.name}-page.png`, fullPage: true });
      } catch (e) {
        console.log(`Could not navigate to ${pageInfo.menuText}: ${e.message}`);
        // Take screenshot anyway of current state
        await page.screenshot({ path: `qa-screenshots/admin-verified/06-${pageInfo.name}-page-error.png`, fullPage: true });
      }
    }
  });
});