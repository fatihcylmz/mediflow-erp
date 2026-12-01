import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const SCREENSHOT_DIR = path.join(process.cwd(), 'qa-screenshots', 'warehouse-verified');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function verifyWarehouse() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const network403s = [];
  const errors = [];

  page.on('response', res => {
    if (res.status() === 403) network403s.push(res.url());
    if (res.status() >= 500) errors.push(res.status() + ' ' + res.url());
  });

  // depo_ayse - Demo depo kullanıcısı (Ana Lojistik Dağıtım Merkezi)
  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  await page.fill('input[autocomplete="username"]', process.env.DEMO_WAREHOUSE_USER || 'depo_ayse');
  await page.fill('input[autocomplete="current-password"]', process.env.DEMO_WAREHOUSE_PASS || 'Warehouse123!');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(3000);

  // Warehouse Dashboard
  await page.goto(BASE + '/warehouse/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depo_ayse_dashboard.png'), fullPage: true });

  // Warehouse Inventories
  await page.goto(BASE + '/warehouse/inventories');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depo_ayse_inventories.png'), fullPage: true });

  // Warehouse Shipments
  await page.goto(BASE + '/warehouse/shipments');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depo_ayse_shipments.png'), fullPage: true });

  // Warehouse Returns
  await page.goto(BASE + '/warehouse/returns');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depo_ayse_returns.png'), fullPage: true });

  // depocu_mehmet - İstanbul Anadolu Soğuk Zincir Deposu (if exists)
  await page.goto(BASE + '/login');
  await page.waitForLoadState('networkidle');
  try {
    await page.fill('input[autocomplete="username"]', process.env.DEMO_MEHMET_USER || 'depocu_mehmet');
    await page.fill('input[autocomplete="current-password"]', process.env.DEMO_MEHMET_PASS || 'Mediflow123!');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);

    await page.goto(BASE + '/warehouse/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depocu_mehmet_dashboard.png'), fullPage: true });

    await page.goto(BASE + '/warehouse/inventories');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depocu_mehmet_inventories.png'), fullPage: true });

    await page.goto(BASE + '/warehouse/shipments');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depocu_mehmet_shipments.png'), fullPage: true });

    await page.goto(BASE + '/warehouse/returns');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'depocu_mehmet_returns.png'), fullPage: true });
  } catch (e) {
    console.log('depocu_mehmet girişi başarısız (kullanıcı olmayabilir):', e.message);
  }

  await browser.close();

  console.log('=== DEPO DOĞRULAMA SONUÇLARI ===');
  console.log('403 Hataları:', network403s.length > 0 ? network403s : 'Yok');
  console.log('5xx Hataları:', errors.length > 0 ? errors : 'Yok');
  console.log('Ekran görüntüleri kaydedildi:', SCREENSHOT_DIR);
}

verifyWarehouse().catch(console.error);