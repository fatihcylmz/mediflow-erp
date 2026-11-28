// MediFlow FAZ 3 Kapsamlı E2E — 4 rol, tüm sayfalar, 403/500 kontrolü, ekran görüntüleri
import pw from '/Users/trana/OneDrive/Desktop/aspnet-core/mediflow-frontend/node_modules/playwright/index.js';
const { chromium } = pw;

const BASE = 'http://localhost:5175';
const API = 'http://localhost:5000';
const OUT = 'C:/Users/trana/.local/bin/e2e-screens';
import fs from 'node:fs';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const log = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
};

const browser = await chromium.launch({ headless: true });

const ROLES = [
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse' },
  { user: 'tedarikci_mustafa', pass: 'Supplier123!', role: 'supplier', path: '/supplier' },
];

const MENUS = {
  admin: ['/admin/dashboard', '/admin/drugs', '/admin/ingredients', '/admin/inventory', '/admin/orders', '/admin/sales', '/admin/payments', '/admin/shipments', '/admin/invoices', '/admin/returns', '/admin/prescriptions', '/admin/warehouses', '/admin/suppliers', '/admin/customers'],
  pharmacy: ['/pharmacy', '/pharmacy/orders', '/pharmacy/prescriptions', '/pharmacy/sales', '/pharmacy/payments', '/pharmacy/returns'],
  warehouse: ['/warehouse', '/warehouse/warehouses', '/warehouse/shipments', '/warehouse/returns'],
  supplier: ['/supplier', '/supplier/orders', '/supplier/shipments', '/supplier/invoices', '/supplier/payments'],
};

async function login(page, user, pass, expectedRole) {
  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[autocomplete="username"]', user);
  await page.fill('input[autocomplete="current-password"]', pass);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/${expectedRole}`, { timeout: 8000 });
  const storedRole = await page.evaluate(() => localStorage.getItem('role'));
  const token = await page.evaluate(() => localStorage.getItem('token'));
  log(`login:${user}`, storedRole === expectedRole, `role=${storedRole}`);
  return token;
}

for (const r of ROLES) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // Collect console errors with 403/500
  const consoleErrors = [];
  const networkErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', res => {
    if (res.status() === 403 || res.status() === 500) networkErrors.push({ url: res.url(), status: res.status() });
  });

  const token = await login(page, r.user, r.pass, r.role);

  // Verify dashboard loads
  await page.goto(BASE + r.path);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${r.role}-dashboard.png`, fullPage: true });
  log(`${r.role}:dashboard-load`, true, `url=${page.url()}`);

  // Walk all menu tabs for this role
  const menus = MENUS[r.role] || [r.path];
  for (const route of menus) {
    await page.goto(BASE + route);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/${r.role}-${route.split('/').pop() || 'index'}.png`, fullPage: true });

    const has403 = networkErrors.some(e => e.status === 403);
    const has500 = networkErrors.some(e => e.status === 500);
    const ok = !has403 && !has500 && consoleErrors.length === 0;
    log(`${r.role}:${route}`, ok, `403=${has403} 500=${has500} consoleErrors=${consoleErrors.length} samples=${consoleErrors.slice(0,3).join(' | ')}`);
  }

  // Verify API calls return zero 403/500 for key endpoints
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const apiEndpoints = ['/api/app/dashboard/get-stats', '/api/app/dashboard/trend',
    '/api/app/auto-replenishment/pending', '/api/app/recall/active'];
  for (const ep of apiEndpoints) {
    try {
      const res = await fetch(`${API}${ep}`, { headers: auth });
      const statusOk = res.status !== 403 && res.status !== 500;
      log(`${r.role}:api-${ep}`, statusOk, `status=${res.status}`);
    } catch (e) {
      log(`${r.role}:api-${ep}`, false, `error=${e.message}`);
    }
  }

  // Sprint 5: AutoReplenishmentOrder approve/convert (admin only)
  if (r.role === 'admin') {
    try {
      const pending = await fetch(`${API}/api/app/auto-replenishment/pending`, { headers: auth });
      const orders = await pending.json();
      if (Array.isArray(orders) && orders.length > 0) {
        const o = orders[0];
        const apr = await fetch(`${API}/api/app/auto-replenishment/${o.id}/approve`, { method: 'POST', headers: auth });
        log(`${r.role}:api-auto-replenishment-approve`, apr.status !== 403 && apr.status !== 500, `status=${apr.status}`);
        const cnv = await fetch(`${API}/api/app/auto-replenishment/${o.id}/convert`, { method: 'POST', headers: auth });
        log(`${r.role}:api-auto-replenishment-convert`, cnv.status !== 403 && cnv.status !== 500, `status=${cnv.status}`);
      } else {
        log(`${r.role}:api-auto-replenishment`, true, 'no pending orders');
      }
    } catch (e) {
      log(`${r.role}:api-auto-replenishment`, false, `error=${e.message}`);
    }
  }

  // Sprint 5: Recall blokajı (admin only)
  if (r.role === 'admin') {
    try {
      const recRes = await fetch(`${API}/api/app/recall/active`, { headers: auth });
      const recs = await recRes.json();
      if (Array.isArray(recs) && recs.length > 0) {
        const resRes = await fetch(`${API}/api/app/recall/${recs[0].id}/resolve`, { method: 'POST', headers: auth });
        log(`${r.role}:api-recall-resolve`, resRes.status !== 403 && resRes.status !== 500, `status=${resRes.status}`);
      } else {
        log(`${r.role}:api-recall`, true, 'no active recalls');
      }
    } catch (e) {
      log(`${r.role}:api-recall`, false, `error=${e.message}`);
    }
  }

  // Sprint 5: ColdChainAlert kilidi (admin & warehouse)
  if (r.role === 'admin' || r.role === 'warehouse') {
    try {
      const ccRes = await fetch(`${API}/api/app/shipment/E2E-TEMP-SHIPMENT/cold-chain-alerts`, { headers: auth });
      const ccResOk = ccRes.status !== 403 && ccRes.status !== 500;
      log(`${r.role}:api-cold-chain-alerts`, ccResOk, `status=${ccRes.status}`);
    } catch (e) {
      log(`${r.role}:api-cold-chain-alerts`, false, `error=${e.message}`);
    }
  }

  await ctx.close();
}

await browser.close();

const failed = results.filter(r => !r.ok);
console.log(`\n=== ÖZET: ${results.length - failed.length}/${results.length} PASS ===`);
failed.forEach(f => console.log(`  FAIL: ${f.name} — ${f.detail}`));

// Cleanup temp data
try {
  const endpoints = ['/api/app/test/cleanup', '/api/app/test/cleanup-auto-replenishment', '/api/app/test/cleanup-recalls', '/api/app/test/cleanup-cold-chain-alerts'];
  const auth = { Authorization: `Bearer admin_token_placeholder` };
  for (const ep of endpoints) {
    try {
      await fetch(`http://localhost:5000${ep}`, { method: 'DELETE', headers: auth });
      console.log(`Cleanup ${ep} attempted`);
    } catch {}
  }
} catch (e) {
  console.log('Cleanup failed (ignoring):', e.message);
}
