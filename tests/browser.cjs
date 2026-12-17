const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const origin = process.env.CATALOGO_E2E_URL || 'http://localhost:4200';
    for (const [width, height] of [[320, 700], [375, 812], [390, 844], [768, 900], [1280, 800], [1920, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('#catalogo-home .app-image').count(), 25);
      assert.equal(await page.locator('#catalogo-home .app-image').first().evaluate((img) => img.complete && img.naturalWidth > 0), true);
      assert.equal(await page.locator('.catalogo-header').count(), 1);
      const logo = await page.locator('.catalogo-brand img').boundingBox();
      assert.ok(logo && logo.width >= (width <= 360 ? 70 : width <= 600 ? 85 : 105));
      assert.equal(await page.locator('.catalogo-footer').count(), 1);
      assert.deepEqual(await page.locator('body > header, body > main, body > footer').evaluateAll(
        (nodes) => nodes.map((node) => node.tagName.toLowerCase()),
      ), ['header', 'main', 'footer']);
      assert.equal(await page.locator('#catalogo-root-main').isHidden(), true);
      await page.locator('.catalogo-actions a[href="/chat"]').click();
      assert.equal(new URL(page.url()).pathname, '/chat');
      assert.equal(await page.locator('#catalogo-home').isHidden(), true);
      assert.equal(await page.locator('.auth-gate').count(), 1);
      assert.equal(await page.locator('textarea').count(), 0);
      assert.equal(await page.locator('.chat-header button').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordamiento horizontal');
      const panel = await page.locator('.chat-panel').boundingBox();
      const main = await page.locator('#catalogo-root-main').boundingBox();
      assert.ok(panel && main && panel.width <= Math.min(main.width, 1002) && panel.width >= Math.min(main.width - 60, 950) - 2,
        'la conversación ocupa una columna de lectura cómoda');
      assert.ok(panel.y >= main.y && panel.y + panel.height <= main.y + main.height + 2);
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/chat');
      assert.equal(await page.locator('.auth-gate').count(), 1);
      await page.locator('.catalogo-actions a[href="/"]').click();
      assert.equal(await page.locator('#catalogo-home .app-image').count(), 25);
      await page.goBack({ waitUntil: 'networkidle' });
      assert.equal(new URL(page.url()).pathname, '/chat');
      assert.equal(await page.locator('.auth-gate').count(), 1);
      assert.deepEqual(errors, []);
      if (width === 1280) {
        await page.locator('.catalogo-language').selectOption('en');
        assert.equal(await page.locator('.catalogo-actions a[href="/chat"]').innerText(), 'Assistant');
        await page.locator('.auth-gate h3').getByText('Sign in with your institutional account').waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'), 'en');
        await page.locator('.catalogo-language').selectOption('es');
        let authorizeUrl;
        await page.route('https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize**', (route) => {
          authorizeUrl = new URL(route.request().url());
          return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>WSO2 interceptado</title>' });
        });
        await page.locator('.catalogo-login').click();
        await page.waitForURL('https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize**');
        assert.equal(authorizeUrl.searchParams.get('response_type'), 'id_token token');
        assert.equal(authorizeUrl.searchParams.get('redirect_uri'), 'http://localhost:4200/');
        assert.ok(authorizeUrl.searchParams.get('state'));
        assert.ok(authorizeUrl.searchParams.get('nonce'));
      }
      console.log(`Catálogo root ${width}×${height}: tarjetas públicas, ruta /chat, logo y chat sin desbordamiento`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
