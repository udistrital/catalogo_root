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
    for (const width of [320, 375, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('#catalogo-home .app-image').count(), 25);
      assert.equal(await page.locator('#catalogo-home .app-image').first().evaluate((img) => img.complete && img.naturalWidth > 0), true);
      assert.equal(await page.locator('.catalogo-header').count(), 1);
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
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordamiento horizontal');
      const panel = await page.locator('.chat-panel').boundingBox();
      const main = await page.locator('#catalogo-root-main').boundingBox();
      assert.ok(panel && main && panel.width >= main.width - 2, 'el chat debe ocupar todo el ancho del main');
      assert.deepEqual(errors, []);
      if (width === 1280) {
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
      console.log(`Catálogo root ${width}px: tarjetas públicas, chat de página completa y login en header`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
