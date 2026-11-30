// Dashboard Enrichment: Check all 4 role dashboards for "Bilinmiyor"/null values
const pw = require('C:/Users/trana/OneDrive/Desktop/aspnet-core/mediflow-frontend/node_modules/playwright/index.js');
const { chromium } = pw;
const BASE = 'http://localhost:5173';
const OUT = 'C:/Users/trana/.local/bin/e2e-screens';
const fs = require('node:fs');
fs.mkdirSync(OUT, { recursive: true });

const ROLES = [
  { user: 'admin_mehmet', pass: 'Admin123!', role: 'admin', path: '/admin/dashboard', file: '04-dashboard-admin.png' },
  { user: 'eczane_ahmet', pass: 'Pharmacy123!', role: 'pharmacy', path: '/pharmacy', file: '04-dashboard-pharmacy.png' },
  { user: 'depo_ayse', pass: 'Warehouse123!', role: 'warehouse', path: '/warehouse', file: '04-dashboard-warehouse.png' },
  { user: 'tedarikci_mustafa', pass: 'Supplier123!', role: 'supplier', path: '/supplier', file: '04-dashboard-supplier.png' }
];

(async () => {
  const browser = await chromium.launch({ headless: true });

  const results = [];
  for (const r of ROLES) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    // Login
    await page.goto(BASE + '/login');
    await page.waitForLoadState('networkidle');
    await page.fill('input[autocomplete="username"]', r.user);
    await page.fill('input[autocomplete="current-password"]', r.pass);
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/${r.role}`, { timeout: 8000 });

    // Navigate to dashboard
    await page.goto(BASE + r.path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Extract all visible text to check for "Bilinmiyor"/null
    const visibleText = await page.evaluate(() => {
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (node) => {
            const t = node.textContent.trim();
            if (t.length === 0) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            const style = window.getComputedStyle(parent);
            if (style.display === 'none' || style.visibility === 'hidden') return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );
      const texts = [];
      let node;
      while ((node = walker.nextNode())) texts.push(node.textContent.trim());
      return texts.join(' | ');
    });

    // Check for "Bilinmiyor", "null", "undefined", "N/A", "-"
    const bilinmiyor = visibleText.includes('Bilinmiyor');
    const nullVal = /\bnull\b/i.test(visibleText);
    const undefinedVal = /\bundefined\b/i.test(visibleText);
    const naVal = visibleText.includes('N/A');
    const dashVal = visibleText.includes('-');

    // Take screenshot with required naming
    await page.screenshot({ path: `${OUT}/${r.file}`, fullPage: true });

    results.push({
      role: r.role,
      user: r.user,
      url: page.url(),
      bilinmiyor,
      null: nullVal,
      undefined: undefinedVal,
      nA: naVal,
      dash: dashVal,
      screenshot: r.file,
      textSample: visibleText.slice(0, 500)
    });

    console.log(`${r.role}: bilinmiyor=${bilinmiyor} null=${nullVal} undefined=${undefinedVal} N/A=${naVal} "-"=${dashVal}`);
    console.log(`  screenshot: ${r.file}`);
    console.log(`  text sample: ${visibleText.slice(0, 300)}...`);

    await ctx.close();
  }

  await browser.close();

  console.log('\n=== DASHBOARD BILINMIYOR/NULL CHECK SUMMARY ===');
  for (const r of results) {
    const issues = [];
    if (r.bilinmiyor) issues.push('Bilinmiyor');
    if (r.null) issues.push('null');
    if (r.undefined) issues.push('undefined');
    if (r.nA) issues.push('N/A');
    console.log(`${r.role}: ${issues.length > 0 ? issues.join(', ') : 'TEMIZ (no null/Bilinmiyor values)'}`);
  }
})();