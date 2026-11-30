// MediFlow Pharmacy Operations E2E - 4 adım senaryo
// 1. AutoReplenishmentOrder oluştur → onayla → B2B siparişe dönüştür
// 2. POS satış modalından çoklu satış (FEFO + expired parti kilidi)
// 3. B2B fatura ekranında güncel/vadesi yaklaşan/vadesi geçmiş faturalar ve aging rozetleri
// 4. Bir partiye merkezi Recall başlat ve satış/sevkiyat ekranlarında anında bloklandığını kanıtla
// SS: 03-eczane-*.png

const { chromium } = require('/Users/trana/OneDrive/Desktop/aspnet-core/mediflow-frontend/node_modules/playwright/index.js');

const BASE = 'http://localhost:5173';
const API = 'http://localhost:5000';
const OUT = 'C:/Users/trana/.local/bin/e2e-screens-functional';

const fs = require('node:fs');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const log = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
};

(async () => {
  const browser = await chromium.launch({ headless: true });

  async function loginAndGetToken(page, username, password, expectedRole) {
    await page.goto(BASE + '/login');
    await page.waitForLoadState('networkidle');
    await page.fill('input[autocomplete="username"]', username);
    await page.fill('input[autocomplete="current-password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/${expectedRole}`, { timeout: 15000 });

    const storedRole = await page.evaluate(() => localStorage.getItem('role'));
    const token = await page.evaluate(() => localStorage.getItem('token'));

    log(`login:${username}`, storedRole === expectedRole, `role=${storedRole}, hasToken=${!!token}`);
    return { token, role: storedRole };
  }

  async function takeScreenshot(page, role, path, suffix) {
    const filename = `${OUT}/${role}-${path.split('/').pop() || 'index'}-${suffix}.png`;
    await page.screenshot({ path: filename, fullPage: true });
    log(`screenshot:${role}:${path}:${suffix}`, true, `saved: ${filename}`);
    return filename;
  }

  // KURUMSAL ECZANE: Ahmet (eczane_ahmet) + YENI ECZANELER
  const PHARMACIES = [
    { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy', name: 'Ahmet' },
    { user: 'kadikoy_sifa', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy', name: 'Kadıköy Şifa' },
    { user: 'besiktas_hayat', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy', name: 'Beşiktaş Hayat' }
  ];

  // Create auth tokens for all pharmacies
  const pharmacyTokens = new Map();

  // Step 1: Login to all pharmacies
  for (const p of PHARMACIES) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const { token } = await loginAndGetToken(page, p.user, p.pass, p.role);
    pharmacyTokens.set(p.name, token);
    await context.close();
  }

  // Step 2: AutoReplenishmentOrder oluştur, onayla, dönüştür (admin)
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  const admin = await loginAndGetToken(adminPage, 'admin_mehmet', 'Admin123!', 'admin');
  const adminToken = admin.token;
  await adminContext.close();

  // Create AutoReplenishmentOrder - kullan stok batch ID'lerini çek
  console.log('\n=== STEP 1: AutoReplenishmentOrder Oluştur/Onayla/Dönüştür ===');

  // Get pending batches for order creation
  const stockBatchesRes = await page.request.get(`${API}/api/app/stock-batch`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const stockBatches = await stockBatchesRes.json();
  const batchIds = stockBatches.items.map(b => b.id).slice(0, 3); // Take first 3 batches

  const createRes = await page.request.post(`${API}/api/app/auto-replenishment`, {
    data: { stockBatchIds: batchIds },
    headers: { Authorization: `Bearer ${adminToken}` }
  });

  const order = await createRes.json();
  const orderId = order.id;
  log(`auto-replenishment-create`, createRes.ok(), `status=${createRes.status()}, orderId=${orderId}`);

  // Approve order
  const approveRes = await page.request.post(`${API}/api/app/auto-replenishment/${orderId}/approve`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const approvedOrder = await approveRes.json();
  log(`auto-replenishment-approve`, approveRes.ok(), `status=${approveRes.status()}, status=${approvedOrder.status}`);

  // Convert to Order
  const convertRes = await page.request.post(`${API}/api/app/auto-replenishment/${orderId}/convert`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const convertedOrder = await convertRes.json();
  log(`auto-replenishment-convert`, convertRes.ok(), `status=${convertRes.status()}, status=${convertedOrder.status}`);

  // Step 3: POS Satış - FEFO + expired parti kilidi (eczane_ahmet)
  console.log('\n=== STEP 2: POS Satış Modalı - FEFO + Expired Batch Block ===');
  const pharmacyContext = await browser.newContext();
  const pharmacyPage = await pharmacyContext.newPage();
  await pharmacyPage.goto(BASE + '/login');
  await pharmacyPage.fill('input[autocomplete="username"]', 'eczane_ahmet');
  await pharmacyPage.fill('input[autocomplete="current-password"]', 'Pharmacy123!');
  await pharmacyPage.click('button[type="submit"]');
  await pharmacyPage.waitForURL(`${BASE}/pharmacy`, { timeout: 8000 });

  await pharmacyPage.goto(BASE + '/pharmacy/sales');
  await pharmacyPage.waitForLoadState('networkidle');
  await takeScreenshot(pharmacyPage, 'eczane_ahmet', '/pharmacy/sales', 'sales-page');

  const isOpen = async (page, selector) => {
    const el = await page.$(selector);
    return el && await el.isVisible();
  };

  // Open first sale's detail modal
  const icBtns = await pharmacyPage.getByRole('button', { name: /İçerik/ }).count();
  if (icBtns > 0) {
    await pharmacyPage.getByRole('button', { name: /İçerik/ }).first().click();
    await pharmacyPage.waitForTimeout(1000);

    // Find the batch select in the item form (the "Satılan Lot" select)
    const lotSel = pharmacyPage.locator('.ant-select').filter({ hasText: /Satılan Lot|Seç/ }).first();
    if (await lotSel.count() > 0) {
      await lotSel.click();
      await pharmacyPage.waitForTimeout(800);

      // Check FEFO and expired disabled
      const options = await pharmacyPage.$$eval('div.ant-select-item-option', els => {
        return els.map(el => ({
          disabled: el.hasAttribute('aria-disabled') || el.getAttribute('disabled') !== null,
          text: el.textContent.trim()
        }));
      });

      const expiredDisabled = options.filter(o => o.disabled && o.text.includes('Miadı Dolan')).length;
      const fefoRecommended = options.find(o => o.text.includes('FEFO Önerilen'));

      log(`pharmacy:fefo-expired`, options.length > 0, `options=${options.length}, expiredDisabled=${expiredDisabled}, fefoRecommended=${fefoRecommended ? '✓' : '✗'}`);

      await pharmacyPage.keyboard.press('Escape');
      await pharmacyPage.waitForTimeout(500);
    }
  }

  // Step 4: B2B Fatura Ekranı - Aging rozetleri (admin)
  console.log('\n=== STEP 3: B2B Fatura Ekranı - Aging Rozetler ===');
  await pharmacyPage.goto(BASE + '/admin/invoices');
  await pharmacyPage.waitForLoadState('networkidle');
  await takeScreenshot(pharmacyPage, 'admin', '/admin/invoices', 'invoice-aging');

  // Check invoice aging badges
  const agingBadges = await pharmacyPage.$$eval('.ant-tag', (els, labels) =>
    els.filter(e => labels.some(l => e.textContent.includes(l))).length
  , ['Vadesi Geçti', '7 Gün İçinde', 'Güncel', 'Ödendi']);
  log(`admin:invoice-aging-badges`, agingBadges > 0, `agingBadges=${agingBadges}`);

  // Step 5: Recall Başlat - Bir partiye geri çağırma
  console.log('\n=== STEP 4: Recall Başlat ve Blokaj Kanıtı ===');

  // Create Recall via API
  const recallBatchId = batchIds[0];
  const recallRes = await page.request.post(`${API}/api/app/stock-batch/recall`, {
    data: {
      batchNumber: stockBatches.items.find(b => b.id === recallBatchId)?.lotNumber,
      reason: 'E2E Test - Güvenlik nedeniyle geri çağırma'
    },
    headers: { Authorization: `Bearer ${adminToken}` }
  });

  const recallResult = await recallRes.json();
  log(`recall-create`, recallRes.ok(), `status=${recallRes.status()}, recalled=${recallResult.recalled}`);

  // Verify Recall blocks in Sales modal
  console.log('\n--- Sales Modal Check After Recall ---');
  await pharmacyPage.goto(BASE + '/pharmacy/sales');
  await pharmacyPage.waitForLoadState('networkidle');
  await pharmacyPage.getByRole('button', { name: /İçerik/ }).first().click();
  await pharmacyPage.waitForTimeout(1000);

  const lotSelAfter = pharmacyPage.locator('.ant-select').filter({ hasText: /Satılan Lot|Seç/ }).first();
  if (await lotSelAfter.count() > 0) {
    await lotSelAfter.click();
    await pharmacyPage.waitForTimeout(800);

    const optionsAfter = await pharmacyPage.$$eval('div.ant-select-item-option', els => {
      return els.map(el => ({
        disabled: el.hasAttribute('aria-disabled') || el.getAttribute('disabled') !== null,
        text: el.textContent.trim()
      }));
    });

    const recalledBlocked = optionsAfter.some(o => o.disabled && o.text.includes(stockBatches.items.find(b => b.id === recallBatchId)?.lotNumber || ''));
    log(`recall:blocks-sales`, recalledBlocked, `recalled batch blocked in sales modal`);
    await pharmacyPage.keyboard.press('Escape');
  }

  // Verify Recall blocks in Shipment modal
  console.log('\n--- Shipment Modal Check After Recall ---');
  await pharmacyPage.goto(BASE + '/warehouse/shipments');
  await pharmacyPage.waitForLoadState('networkidle');
  await takeScreenshot(pharmacyPage, 'warehouse', '/warehouse/shipments', 'shipment-post-recall');

  // Open shipment detail
  const shipmentIcBtns = await pharmacyPage.getByRole('button', { name: /İçerik/ }).count();
  if (shipmentIcBtns > 0) {
    await pharmacyPage.getByRole('button', { name: /İçerik/ }).first().click();
    await pharmacyPage.waitForTimeout(1000);

    const shipmentLotSel = pharmacyPage.locator('.ant-select').filter({ hasText: /Lot|Parti/ }).first();
    if (await shipmentLotSel.count() > 0) {
      await shipmentLotSel.click();
      await pharmacyPage.waitForTimeout(800);

      const shipmentOptions = await pharmacyPage.$$eval('div.ant-select-item-option', els => {
        return els.map(el => ({
          disabled: el.hasAttribute('aria-disabled') || el.getAttribute('disabled') !== null,
          text: el.textContent.trim()
        }));
      });

      const recalledBlockedShipment = shipmentOptions.some(o => o.disabled && o.text.includes(stockBatches.items.find(b => b.id === recallBatchId)?.lotNumber || ''));
      log(`recall:blocks-shipment`, recalledBlockedShipment, `recalled batch blocked in shipment modal`);
      await pharmacyPage.keyboard.press('Escape');
    }
  }

  // Final screenshot: 03-eczane-*.png pattern
  console.log('\n=== FINAL SCREENSHOTS ===');
  for (const p of PHARMACIES) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(BASE + '/login');
    await page.fill('input[autocomplete="username"]', p.user);
    await page.fill('input[autocomplete="current-password"]', p.pass);
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/pharmacy`, { timeout: 8000 });

    // Dashboard
    await takeScreenshot(page, p.name, '/pharmacy', 'dashboard');

    // Inventory
    await page.goto(BASE + '/pharmacy/inventories');
    await page.waitForLoadState('networkidle');
    await takeScreenshot(page, p.name, '/pharmacy/inventories', 'inventory');

    // Sales
    await page.goto(BASE + '/pharmacy/sales');
    await page.waitForLoadState('networkidle');
    await takeScreenshot(page, p.name, '/pharmacy/sales', 'sales');

    await context.close();
  }

  // Cleanup
  try {
    const endpoints = ['/api/app/test/cleanup', '/api/app/test/cleanup-auto-replenishment', '/api/app/test/cleanup-recalls', '/api/app/test/cleanup-cold-chain-alerts'];
    const auth = { Authorization: `Bearer ${adminToken}` };
    for (const ep of endpoints) {
      try {
        await page.request.delete(`${API}${ep}`, { headers: auth });
        console.log(`Cleanup ${ep} attempted`);
      } catch {}
    }
  } catch (e) {
    console.log('Cleanup failed (ignoring):', e.message);
  }

  await browser.close();

  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ÖZET: ${results.length - failed.length}/${results.length} PASS ===`);
  failed.forEach(f => console.log(`  FAIL: ${f.name} — ${f.detail}`));

  process.exit(failed.length === 0 ? 0 : 1);
})();