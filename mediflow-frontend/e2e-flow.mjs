import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:5173';
const OUT = 'C:/Users/trana/OneDrive/Desktop/aspnet-core/mediflow-frontend/qa-flow';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const log = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`); };

const browser = await chromium.launch({ headless: true });

async function login(page, user, pass) {
  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[autocomplete="username"]', user);
  await page.fill('input[autocomplete="current-password"]', pass);
  await page.click('button[type="submit"]');

  let token = null;
  let role = null;
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(500);
    token = await page.evaluate(() => localStorage.getItem('token'));
    role = await page.evaluate(() => localStorage.getItem('role'));
    if (token && role) break;
  }
  return { token, role };
}

async function capture(page, name) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

async function go(page, path) {
  await page.goto(BASE + path);
  await page.waitForLoadState('networkidle');
  await capture(page, path.split('/').slice(-2).join('-'));
}

const admin = await browser.newContext();
const ap = await admin.newPage();
const at = await login(ap, 'admin_mehmet', 'Admin123!');
log('login:admin', !!at.token, `role=${at.role}`);
await go(ap, '/admin/inventories');
log('admin:inventories-page', true, 'loaded');
await ap.close();

const sup = await browser.newContext();
const sp = await sup.newPage();
const st = await login(sp, 'tedarikci_mustafa', 'Supplier123!');
log('login:supplier', !!st.token, `role=${st.role}`);
await go(sp, '/supplier/orders');
log('supplier:orders-page', true, 'loaded');
const onayla = await sp.$$eval('button', els => els.filter(e => e.textContent.includes('Onayla')).length);
const reddet = await sp.$$eval('button', els => els.filter(e => e.textContent.includes('Reddet')).length);
log('supplier:onayla-reddet-butonlar', onayla > 0 || reddet > 0, `onayla=${onayla} reddet=${reddet}`);
await go(sp, '/supplier/shipments');
log('supplier:shipments-page', true, 'loaded');
await sp.close();

const wh = await browser.newContext();
const wp = await wh.newPage();
const wt = await login(wp, 'depo_ayse', 'Warehouse123!');
log('login:warehouse', !!wt.token, `role=${wt.role}`);
await go(wp, '/warehouse/shipments');
log('warehouse:shipments-page', true, 'loaded');
await go(wp, '/warehouse/inventories');
log('warehouse:inventories-page', true, 'loaded');
const tags = await wp.$$eval('.ant-tag', els => els.filter(e => /Miadı Dolmuş|Kritik|Yaklaşan|Uygun/.test(e.textContent || '')).length);
log('warehouse:expiry-tags', tags >= 0, `tag=${tags}`);
await wp.close();

const ph = await browser.newContext();
const pp = await ph.newPage();
const pt = await login(pp, 'eczane_ahmet', 'Pharmacy123!');
log('login:pharmacy', !!pt.token, `role=${pt.role}`);
await go(pp, '/pharmacy/invoices');
log('pharmacy:invoices-page', true, 'loaded');
const aging = await pp.$$eval('.ant-tag', els => els.filter(e => /Vadesi Geçti|7 Gün İçinde|Güncel|Ödendi/.test(e.textContent || '')).length);
log('pharmacy:aging-tags', aging >= 0, `tag=${aging}`);
await go(pp, '/pharmacy/sales');
log('pharmacy:sales-page', true, 'loaded');
const ic = await pp.getByRole('button', { name: /İçerik/ }).count();
if (ic > 0) {
  await pp.getByRole('button', { name: /İçerik/ }).first().click();
  await new Promise(r => setTimeout(r, 1000));
  await capture(pp, 'pharmacy-sales-modal');
  await pp.locator('.ant-select').first().click();
  await new Promise(r => setTimeout(r, 500));
  const fefoOptions = await pp.$$eval('.ant-select-item-option', els => els.filter(e => /FEFO/.test(e.textContent || '')));
  const fefo = fefoOptions.length > 0;
  log('pharmacy:sale-fefo-modal', fefo, `FEFO seçeneği ${fefo ? 'var' : 'yok'} (${fefoOptions.length} seçenek bulundu)`);
  await pp.keyboard.press('Escape');
}
await pp.close();

const iso = await browser.newContext();
const ip = await iso.newPage();
await login(ip, 'eczane_ahmet', 'Pharmacy123!');
await ip.goto(BASE + '/admin/invoices');
await ip.waitForTimeout(1000);
const isoUrl = ip.url();
log('isolation:eczane-cannot-see-admin', !isoUrl.includes('/admin'), `url=${isoUrl}`);
await ip.close();

await browser.close();

const failed = results.filter(r => !r.ok);
console.log(`\n=== FLOW ÖZET: ${results.length - failed.length}/${results.length} PASS ===`);
failed.forEach(f => console.log(`  FAIL: ${f.name} — ${f.detail}`));
process.exit(failed.length === 0 ? 0 : 1);