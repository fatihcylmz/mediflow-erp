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

const ROLES = [
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse' },
  { user: 'tedarikci_mustafa', pass: 'Supplier123!', role: 'supplier', path: '/supplier/orders' },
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

  // 5. Rolle özel kontroller.
  checkRoleSpecific: async (page, role) => {
    let pass = true; let details = '';
    if (role === 'warehouse') {
      const kilitli = await page.$$eval('*', els =>
        els.filter(e => e.textContent && e.textContent.includes('Kilitli Depo')).length
      );
      details += `kilitliDepoText=${kilitli}; `;
      if (kilitli === 0) pass = false;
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
  const rs = await DOM_ASSERTIONS.checkRoleSpecific(page, r.role);
  log(`${r.role}:role-specific`, rs.pass, rs.details);

  await ctx.close();
}

await browser.close();

const failed = results.filter(r => !r.ok);
console.log(`\n=== ÖZET: ${results.length - failed.length}/${results.length} PASS ===`);
failed.forEach(f => console.log(`  FAIL: ${f.name} — ${f.detail}`));

process.exit(failed.length === 0 ? 0 : 1);
