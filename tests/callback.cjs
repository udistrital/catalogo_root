const assert = require('node:assert/strict');
const { createHash, generateKeyPairSync, sign } = require('node:crypto');
const { chromium } = require('playwright-core');

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

async function main() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  jwk.kid = 'test-only-key';
  jwk.use = 'sig';
  jwk.alg = 'RS256';
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    const authNetwork = [];
    page.on('response', (response) => {
      if (response.url().startsWith('https://autenticacion.portaloas.udistrital.edu.co/')) {
        authNetwork.push({ path: new URL(response.url()).pathname, status: response.status() });
      }
    });
    page.on('requestfailed', (request) => {
      if (request.url().startsWith('https://autenticacion.portaloas.udistrital.edu.co/')) {
        authNetwork.push({ path: new URL(request.url()).pathname, failed: true });
      }
    });
    page.on('pageerror', (error) => errors.push(error.name));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push('console error');
    });
    await page.route('https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize**', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Login ficticio</title>' }));
    await page.route('https://autenticacion.portaloas.udistrital.edu.co/oauth2/jwks**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ keys: [jwk] }), headers: { 'access-control-allow-origin': '*' } }));
    await page.goto('http://localhost:4200/', { waitUntil: 'networkidle' });
    await page.locator('.catalogo-login').click();
    await page.waitForURL('https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize**');
    const request = new URL(page.url());
    const now = Math.floor(Date.now() / 1000);
    const accessToken = 'test-only-access-token';
    const header = base64url(JSON.stringify({ alg: 'RS256', kid: jwk.kid, typ: 'JWT' }));
    const payload = base64url(JSON.stringify({
      iss: 'https://autenticacion.portaloas.udistrital.edu.co/oauth2/token',
      aud: request.searchParams.get('client_id'),
      nonce: request.searchParams.get('nonce'),
      iat: now,
      exp: now + 300,
      sub: 'synthetic-user',
      at_hash: createHash('sha256').update(accessToken).digest().subarray(0, 16).toString('base64url'),
    }));
    const body = `${header}.${payload}`;
    const idToken = `${body}.${sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
    const hash = new URLSearchParams({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: '300',
      id_token: idToken,
      state: request.searchParams.get('state'),
      scope: request.searchParams.get('scope'),
    });
    await page.goto(`http://localhost:4200/#${hash}`, { waitUntil: 'networkidle' });
    const urlHasToken = page.url().includes('access_token=');
    const loginVisible = await page.locator('.catalogo-login').innerText();
    const composerVisible = await page.locator('textarea').count();
    const storedToken = await page.evaluate(() => {
      const session = JSON.parse(sessionStorage.getItem('catalogo_chat_oidc:catalogo-chat') || '{}');
      return Boolean(session.authzData && session.access_token_expires_at > Date.now()
        && !localStorage.getItem('catalogo_chat_oidc:catalogo-chat')
        && !localStorage.getItem('catalogo_chat_keys_owner'));
    });
    assert.equal(urlHasToken, false);
    assert.equal(composerVisible, 1);
    assert.equal(loginVisible, 'Cerrar sesión');
    await page.waitForURL('http://localhost:4200/chat');
    assert.equal(new URL(page.url()).pathname, '/chat');
    assert.deepEqual(errors, []);
    assert.equal(storedToken, true);
    assert.deepEqual(await page.evaluate(() => ({
      access: localStorage.getItem('access_token'),
      idToken: Boolean(localStorage.getItem('id_token')),
      state: localStorage.getItem('state'),
      expires: Number(localStorage.getItem('expires_in')) > 0,
    })), { access: accessToken, idToken: true, state: request.searchParams.get('state'), expires: true });
    assert.ok(authNetwork.some(({ path, status }) => path === '/oauth2/jwks' && status === 200));
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('.catalogo-login').innerText(), 'Cerrar sesión');
    assert.equal(await page.locator('textarea').count(), 1);
    assert.equal(page.url().includes('access_token='), false);
    assert.equal(await page.evaluate(() => Boolean(localStorage.getItem('access_token'))), true);
    const otherTab = await context.newPage();
    await otherTab.goto('http://localhost:4200/chat', { waitUntil: 'networkidle' });
    assert.equal(await otherTab.locator('.catalogo-login').innerText(), 'Iniciar sesión');
    assert.equal(await page.evaluate(() => localStorage.getItem('access_token')), accessToken);
    await otherTab.close();
    let chatRequest;
    await page.route('http://localhost:4200/api/v1/catalogo/chat', (route) => {
      chatRequest = {
        url: route.request().url(),
        bearer: route.request().headers().authorization,
      };
      const { session_id } = route.request().postDataJSON();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        respuesta: 'Respuesta ficticia', session_id, fuentes: [],
      }) });
    });
    await page.locator('textarea').fill('Consulta ficticia');
    await page.locator('.send-button').click();
    await page.getByText('Respuesta ficticia').waitFor();
    assert.deepEqual(chatRequest, {
      url: 'http://localhost:4200/api/v1/catalogo/chat',
      bearer: `Bearer ${accessToken}`,
    });
    await page.route('https://autenticacion.portaloas.udistrital.edu.co/oidc/logout**', (route) =>
      route.fulfill({ status: 302, headers: { location: 'http://localhost:4200/' }, body: '' }));
    await page.locator('.catalogo-login').click();
    await page.waitForURL('http://localhost:4200/');
    assert.equal(await page.evaluate(() => {
      const raw = sessionStorage.getItem('catalogo_chat_oidc:catalogo-chat') || '{}';
      const session = JSON.parse(raw);
      return Boolean(session.authzData || session.idToken || session.access_token_expires_at || session.isAuthenticated
        || raw.includes('test-only-access-token') || raw.includes('synthetic-user'));
    }), false);
    assert.equal(await page.evaluate(() =>
      Boolean(localStorage.getItem('catalogo_chat_keys_owner') || localStorage.getItem('catalogo_chat_oidc:catalogo-chat'))), false);
    assert.equal(await page.locator('.catalogo-login').innerText(), 'Iniciar sesión');
    assert.deepEqual(await page.evaluate(() =>
      ['access_token', 'expires_at', 'expires_in', 'id_token', 'state'].map((key) => localStorage.getItem(key))),
    [null, null, null, null, null]);

    // A callback without the original state/nonce must not unlock the chat.
    const invalidPage = await browser.newPage();
    const invalidHash = new URLSearchParams({ access_token: accessToken, id_token: idToken, state: 'invalid-state' });
    await invalidPage.goto(`http://localhost:4200/#${invalidHash}`, { waitUntil: 'networkidle' });
    assert.equal(invalidPage.url().includes('access_token='), false);
    await invalidPage.locator('.catalogo-actions a[href="/chat"]').click();
    assert.equal(await invalidPage.locator('.catalogo-login').innerText(), 'Iniciar sesión');
    assert.equal(await invalidPage.locator('textarea').count(), 0);
    await invalidPage.close();
    console.log('Callback sintético: sesión persistida, logout limpia storage y state incorrecto rechazado');
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
