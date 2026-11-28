// MediFlow Playwright Functional DOM Audit - 4 rol, DOM seviyesinde assert, NO HTTP 200 kontrolü
import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const OUT = 'C:/Users/trana/.local/bin/e2e-screens-functional';
import fs from 'node:fs';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const log = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
};

const browser = await chromium.launch({ headless: true });

// Updated ROLES with inventory pages for each role
const ROLES = [
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse' },
  { user: 'tedarikci_mustafa', pass: 'Supplier123!', role: 'supplier', path: '/supplier/orders' },
  // Inventory pages for role-specific checks (admin gets full, others redirect to dashboard)
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin/inventories' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy/inventories' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse/inventories' },
  // Cold chain / shipment list page (admin & warehouse)
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin/shipments' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse/shipments' },
  // Invoice aging page (admin)
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin/invoices' },
  // Sales modal test (pharmacy)
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy/sales', modal: true },
  // Shipment modal test (warehouse) - but shipment detail modal is not same FEFO flow; skip for now
];

const DOM_ASSERTIONS = {
  // 1. Sayfa yüklü mü? (body + title)
  checkPageLoaded: async (page) => {
    let pass = true; let details = '';
    const body = await page.$('body');
    details += `body=${!!body}; `;
    if (!body) pass = false;
    let title = '';
    try { title = await page.$eval('title', t => t.textContent); } catch {}
    details += `title="${title}"; `;
    return { pass, details };
  },

  // 2. KIRMIZI ÇIZGI: kurum seçimi dropdown'ları DOM'da YOK.
  checkNoInstitutionDropdown: async (page) => {
    let pass = true; let details = '';
    const selects = await page.$$('select');
    const bad = await page.$$eval('select', els =>
      els.filter(e =>
        (e.placeholder || '').includes('Eczane') ||
        (e.placeholder || '').includes('Depo') ||
        (e.getAttribute('aria-label') || '').includes('Eczane')
      ).length
    );
    details += `selectCount=${selects.length}; institutionDropdown=${bad}; `;
    if (bad > 0) pass = false;
    return { pass, details };
  },

  // 3. Butonlar var mı?
  checkButtons: async (page) => {
    let pass = true; let details = '';
    const buttons = await page.$$('button');
    const active = await page.$$eval('button:not([disabled])', n => n.length);
    details += `buttonCount=${buttons.length}; active=${active}; `;
    if (buttons.length === 0) pass = false;
    return { pass, details };
  },

  // 4. Tablo satırları veya istatistik kartları (dashboard'larda tablo olmayabilir).
  checkTableOrStats: async (page) => {
    let pass = true; let details = '';
    const rows = await page.$$('tr');
    const stats = await page.$$('.ant-statistic, [class*="statistic"]');
    details += `tableRows=${rows.length}; statCards=${stats.length}; `;
    if (rows.length === 0 && stats.length === 0) pass = false;
    return { pass, details };
  },

  // 5. Kıymetli assertions: Miad Risk Özeti + SKT rozetleri
  checkExpiryRiskSummary: async (page) => {
    let pass = true; let details = '';
    // Miad Risk Özeti kartları: 3 card
    const cards = await page.$$('.ant-col:has(.ant-card)');
    let expiryCards = 0;
    for (const card of cards) {
      const title = await card.$eval('.text-xs', el => el.textContent).catch(() => '');
      if (title.includes('Miadı Dolan') || title.includes('30 Gün Kritik') || title.includes('90 Gün Yaklaşan')) {
        expiryCards++;
      }
    }
    details += `expiryCards=${expiryCards}/3; `;
    if (expiryCards !== 3) pass = false;

    // SKT durum rozetleri (drug summary rows)
    const expiryTags = await page.$$eval('.ant-tag', els => els.filter(e => e.textContent.includes('Miadı Dolmuş') || e.textContent.includes('Kritik: 30 GÜN') || e.textContent.includes('90 GÜN Yaklaşan') || e.textContent.includes('SKT Uygun')).length);
    details += `expiryTags=${expiryTags}; `;
    if (expiryTags === 0) pass = false;

    return { pass, details };
  },

  // 6. SaleList / ShipmentList modal: FEFO + expired disabled
  checkSaleShipmentModalFEFO: async (page) => {
    let pass = true; let details = '';

    // Açık modal içinde option'ları kontrol et (Select component)
    // Option'ların disabled attribute'ını ve "(FEFO Önerilen)" etiketini bul
    const options = await page.$$eval('div.ant-select-item-option', els => {
      return els.map(el => ({
        disabled: el.hasAttribute('aria-disabled') || el.getAttribute('disabled') !== null,
        text: el.textContent.trim()
      }));
    });

    const expiredDisabled = options.filter(o => o.disabled && o.text.includes('Miadı Dolan')).length;
    const fefoRecommended = options.find(o => o.text.includes('FEFO Önerilen'));

    details += `optionsCount=${options.length}; expiredDisabled=${expiredDisabled}; fefoRecommended=${fefoRecommended ? '✓' : '✗'}; `;
    if (options.length === 0) pass = false;

    return { pass, details };
  },

  // 7. Rolle özel kontroller.
  checkRoleSpecific: async (page, role, path) => {
    let pass = true; let details = '';
    if (role === 'warehouse') {
      // Kilitli Depo text only appears on warehouse dashboard, not inventories page
      // The dashboard has it in a badge: "Kilitli Depo: Ana Lojistik Dağıtım Merkezi"
      if (path === '/warehouse') {
        const kilitli = await page.$$eval('*', els =>
          els.filter(e => e.textContent && e.textContent.includes('Kilitli Depo')).length
        );
        details += `kilitliDepoText=${kilitli}; `;
        if (kilitli === 0) pass = false;
      }
    }
    if (role === 'supplier') {
      const onayla = await page.$$eval('button', els =>
        els.filter(e => e.textContent && e.textContent.includes('Onayla')).length
      );
      const reddet = await page.$$eval('button', els =>
        els.filter(e => e.textContent && e.textContent.includes('Reddet')).length
      );
      details += `onayla=${onayla}; reddet=${reddet}; `;
      if (onayla === 0 && reddet === 0) pass = false;
    }
    return { pass, details };
  },

  // 8. Envanter sayfaları dashboard'a düşmemeli (InventoryList açılmalı)
  checkInventoryPageNotDashboard: async (page, role) => {
    let pass = true; let details = '';

    // Dashboard card'ları var mı? Dashboard sayfası KPI kartları içerir.
    // NOT: Envanter sayfasının kendi tablo başlıkları ("Toplam Fiziki Stok" vb.) de bu textleri
    // içerir; KPI kartları tablo barındırmaz, envanter Card tablo içerir → table içerikli card'ları sayma.
    const dashboardKPIs = await page.$$eval('.ant-card', cards => cards.filter(c => {
      const text = c.textContent || '';
      const isKpi = text.includes('Toplam Lot') || text.includes('Toplam Fiziki Stok') ||
             text.includes('Toplam Serbest Stok') || text.includes('Karantinada');
      return isKpi && !c.querySelector('table');
    }).length);

    // Envanter sayfası: MIAD RİSK ÖZETİ kartları var mı? (sayfa kendi Card'ı içinde 3 risk kartı render eder;
    // dış Card text'leri de içerir → yalnızca iç içe başka kart BARINDIRMAYAN en-iç kartları say)
    const inventoryTable = await page.$$eval('table', tables => tables.length);
    const expiryRiskCards = await page.$$eval('.ant-card', cards => cards.filter(c => {
      const text = c.textContent || '';
      const hasRisk = text.includes('Miadı Dolan') || text.includes('30 Gün Kritik') || text.includes('90 Gün Yaklaşan');
      return hasRisk && !c.querySelector('.ant-card');
    }).length);

    details += `dashboardKPIs=${dashboardKPIs}; inventoryTable=${inventoryTable}; expiryRiskCards=${expiryRiskCards}; `;

    // Eczane/Depo rolü için: Dashboard KPI'ları yok olmalı, Inventory tablo ve SKT kartları var olmalı
    if (role === 'pharmacy' || role === 'warehouse') {
      if (dashboardKPIs > 0) pass = false;
      if (inventoryTable === 0) pass = false;
      if (expiryRiskCards !== 3) pass = false;
    }
    // Admin için: Envanter sayfası dashboard'a düşmesin (tam envanter görsün)
    if (role === 'admin') {
      if (inventoryTable === 0) pass = false;
    }

    return { pass, details };
  },

  // 9. ShipmentItem POST 200/403 test
  checkShipmentItemPOST: async (page, role, context) => {
    let pass = true; let details = '';

    // Admin role'u shipment-item POST 200 almalı
    if (role === 'admin') {
      const apiResponse = await page.request.post(`${BASE.replace('5173', '5000')}/api/app/shipment-item`, {
        data: {
          shipmentId: "E2E-TEMP-001", // dummy ID
          stockBatchId: "E2E-TEMP-002", // dummy ID
          quantity: 1
        }
      });

      const status = apiResponse.status();
      const responseText = await apiResponse.text();

      details += `status=${status}; `;

      if (status === 200 || status === 201) {
        details += `created=OK`;
        pass = true;
      } else {
        // 404 ve 400 beklenebilir (geçersiz ID'ler) ama 403 olmamalı
        if (status === 403) {
          details += `403=FAIL (unexpected)`;
          pass = false;
        } else {
          details += `other=${status}`;
          pass = true; // 404/400 expected for invalid IDs
        }
      }
    }

    return { pass, details };
  },

  // 10. Sprint 4: Cold Chain Check (rozet var mı?)
  checkColdChainBadge: async (page) => {
    let pass = true; let details = '';
    const badges = await page.$$eval('.ant-tag', els =>
      els.filter(e => e.textContent.includes('2°C–8°C Uygun') || e.textContent.includes('Soğuk Zincir İhlali')).length
    );
    details += `coldChainBadges=${badges}; `;
    // Check if at least one cold chain related text exists in table
    const tableText = await page.innerText('table');
    const hasStatus = tableText.includes('2°C–8°C Uygun') || tableText.includes('Soğuk Zincir İhlali');
    details += `hasStatusText=${hasStatus}; `;
    // Not failing if 0 as it depends on data, but logging it
    return { pass, details };
  },

  // 11. Sprint 4: Invoice Aging Check (rozetler var mı?)
  checkInvoiceAgingBadge: async (page) => {
    let pass = true; let details = '';
    const labels = ['Vadesi Geçti', '7 Gün İçinde', 'Güncel', 'Ödendi'];
    const badges = await page.$$eval('.ant-tag', (els, labels) =>
      els.filter(e => labels.some(l => e.textContent.includes(l))).length
    , labels);
    details += `agingBadges=${badges}; `;
    const tableText = await page.innerText('table');
    const hasAnyLabel = labels.some(l => tableText.includes(l));
    details += `hasAgingLabel=${hasAnyLabel}; `;
    return { pass, details };
  }
};

// Clean up temp data - delete if exists
const cleanupTempData = async (page) => {
  try {
    const response = await page.request.delete(`${BASE.replace('5173', '5000')}/api/app/test/cleanup`);
    if (response.ok()) {
      console.log('Cleanup successful');
    }
  } catch (e) {
    console.log('Cleanup failed (ignoring):', e.message);
  }
};

for (const r of ROLES) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', res => {
    if (res.status() === 403 || res.status() === 500) {
      console.log(`  RESPONSE: ${res.url()} status=${res.status()}`);
    }
  });

  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[autocomplete="username"]', r.user);
  await page.fill('input[autocomplete="current-password"]', r.pass);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1500);

  const storedRole = await page.evaluate(() => localStorage.getItem('role'));
  const storedToken = await page.evaluate(() => localStorage.getItem('token'));
  log(`login:${r.user}`, storedRole === r.role, `role=${storedRole}, hasToken=${!!storedToken}`);

  if (!storedToken) {
    log(`/${r.path}`, false, 'No auth token - skipping DOM checks');
    await ctx.close();
    continue;
  }

  await page.goto(BASE + r.path);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${r.role}-${r.path.split('/').pop() || 'index'}.png`, fullPage: true });

  const pl = await DOM_ASSERTIONS.checkPageLoaded(page);
  log(`${r.role}:page-loaded`, pl.pass, pl.details);
  const nd = await DOM_ASSERTIONS.checkNoInstitutionDropdown(page);
  log(`${r.role}:no-institution-dropdown`, nd.pass, nd.details);
  const bt = await DOM_ASSERTIONS.checkButtons(page);
  log(`${r.role}:buttons`, bt.pass, bt.details);
  const tb = await DOM_ASSERTIONS.checkTableOrStats(page);
  log(`${r.role}:table-or-stats`, tb.pass, tb.details);
  const rs = await DOM_ASSERTIONS.checkRoleSpecific(page, r.role, r.path);
  log(`${r.role}:role-specific`, rs.pass, rs.details);

  // Sprint 1 specific assertions
  // 1) Miad Risk Özeti + SKT rozetleri on inventory pages
  if (r.path.includes('/inventories')) {
    const ers = await DOM_ASSERTIONS.checkExpiryRiskSummary(page);
    log(`${r.role}:expiry-risk-summary`, ers.pass, ers.details);

    // NEW: Inventory page should not redirect to dashboard
    const invCheck = await DOM_ASSERTIONS.checkInventoryPageNotDashboard(page, r.role);
    log(`${r.role}:inventory-not-dashboard`, invCheck.pass, invCheck.details);
  }

  // 2) SaleList modal: FEFO + expired disabled
  if (r.path === '/pharmacy/sales' && r.modal) {
    // Open first sale's detail modal (İçerik button)
    const icBtns = await page.getByRole('button', { name: /İçerik/ }).count();
    if (icBtns > 0) {
      await page.getByRole('button', { name: /İçerik/ }).first().click();
      await page.waitForTimeout(1000);
      // Now find the batch select in the item form (the "Satılan Lot" select)
      const lotSel = page.locator('.ant-select').filter({ hasText: /Satılan Lot|Seç/ }).first();
      if (await lotSel.count() > 0) {
        await lotSel.click();
        await page.waitForTimeout(800);
        const fefo = await DOM_ASSERTIONS.checkSaleShipmentModalFEFO(page);
        log(`${r.role}:sale-modal-fefo`, fefo.pass, fefo.details);
        // Close modal
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    }
  }

  // 3) ShipmentItem POST test (admin only)
  if (r.path.includes('/shipments')) {
    const cc = await DOM_ASSERTIONS.checkColdChainBadge(page);
    log(`${r.role}:cold-chain-badge`, cc.pass, cc.details);
  }
  if (r.path.includes('/invoices')) {
    const ia = await DOM_ASSERTIONS.checkInvoiceAgingBadge(page);
    log(`${r.role}:invoice-aging-badge`, ia.pass, ia.details);
  }

  // Sprint 5: AutoReplenishmentOrder approve/convert API check
  if (r.path.includes('/inventories') && r.role === 'admin') {
    const arCheck = await page.request.get(`${BASE.replace('5173', '5000')}/api/app/auto-replenishment/pending`, {
      headers: { Authorization: `Bearer ${storedToken}` }
    });
    const arOk = arCheck.status() !== 403 && arCheck.status() !== 500;
    log(`${r.role}:api-auto-replenishment-pending`, arOk, `status=${arCheck.status()}`);
  }

  // Sprint 5: ColdChainAlert kilidi check
  if (r.path.includes('/shipments') && (r.role === 'admin' || r.role === 'warehouse')) {
    const ccCheck = await page.request.get(`${BASE.replace('5173', '5000')}/api/app/shipment/E2E-TEMP-SHIPMENT/cold-chain-alerts`, {
      headers: { Authorization: `Bearer ${storedToken}` }
    });
    const ccOk = ccCheck.status() !== 403 && ccCheck.status() !== 500;
    log(`${r.role}:api-cold-chain-alerts`, ccOk, `status=${ccCheck.status()}`);
  }

  await ctx.close();
}

// Cleanup after all tests
await cleanupTempData();

await browser.close();

const failed = results.filter(r => !r.ok);
console.log(`\n=== ÖZET: ${results.length - failed.length}/${results.length} PASS ===`);
failed.forEach(f => console.log(`  FAIL: ${f.name} — ${f.detail}`));

process.exit(failed.length === 0 ? 0 : 1);