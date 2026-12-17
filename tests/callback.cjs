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
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: '/tmp/opencode/catalogo-redesign-welcome-1280.png' });
    assert.equal(await page.evaluate(() => Boolean(localStorage.getItem('access_token'))), true);
    const otherTab = await context.newPage();
    await otherTab.goto('http://localhost:4200/chat', { waitUntil: 'networkidle' });
    assert.equal(await otherTab.locator('.catalogo-login').innerText(), 'Iniciar sesión');
    assert.equal(await page.evaluate(() => localStorage.getItem('access_token')), accessToken);
    await otherTab.close();
    const chatRequests = [];
    await page.route('http://localhost:4200/api/v1/catalogo/chat', (route) => {
      const chatRequest = {
        url: route.request().url(),
        bearer: route.request().headers().authorization,
        body: route.request().postDataJSON(),
      };
      chatRequests.push(chatRequest);
      const { session_id } = chatRequest.body;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
        respuesta: `Respuesta ficticia ${chatRequests.length}`, session_id,
        fuentes: chatRequests.length === 1 ? [{ titulo: 'Universidad', url: 'https://www.udistrital.edu.co/info' }] : [],
      }) });
    });
    for (let index = 1; index <= 2; index++) {
      await page.locator('textarea').fill(`Consulta ficticia ${index}`);
      await page.locator('.send-button').click();
      await page.locator('.assistant-message p').getByText(`Respuesta ficticia ${index}`, { exact: true }).waitFor();
    }
    const savedSessionId = chatRequests[0].body.session_id;
    assert.equal(chatRequests.length, 2);
    assert.ok(chatRequests.every(({ url, bearer, body }) => url === 'http://localhost:4200/api/v1/catalogo/chat'
      && bearer === `Bearer ${accessToken}` && body.session_id === savedSessionId));
    await page.locator('.catalogo-actions a[href="/"]').click();
    await page.locator('.catalogo-actions a[href="/chat"]').click();
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(new URL(page.url()).pathname, '/chat');
    assert.deepEqual(await page.locator('.message-row:not(.typing-row) .message-bubble p').allTextContents(), [
      'Consulta ficticia 1', 'Respuesta ficticia 1', 'Consulta ficticia 2', 'Respuesta ficticia 2',
    ]);
    assert.equal(await page.locator('.source-list a[href="https://www.udistrital.edu.co/info"]').count(), 1);
    assert.equal(JSON.parse(await page.evaluate(() => sessionStorage.getItem('catalogo_chat_conversation:v1'))).sessionId, savedSessionId);
    assert.equal(chatRequests.length, 2, 'F5 no reenvía mensajes');
    await page.screenshot({ path: '/tmp/opencode/catalogo-redesign-conversation-1280.png' });
    for (const [width, height] of [[320, 700], [375, 812], [390, 844], [768, 900], [1280, 800], [1920, 1080], [640, 400], [390, 520]]) {
      await page.setViewportSize({ width, height });
      const bounds = await page.locator('.chat-composer').boundingBox();
      assert.ok(bounds && bounds.height > 50 && bounds.y >= 0 && bounds.y + bounds.height <= height + 2,
        `compositor visible en ${width}×${height}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `sin scroll horizontal en ${width}×${height}`);
      if (width === 390 && height === 844) {
        await page.screenshot({ path: '/tmp/opencode/catalogo-redesign-conversation-390.png' });
      }
    }
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('.new-conversation-button').click();
    assert.equal(await page.locator('.welcome-state').count(), 1);
    assert.notEqual(JSON.parse(await page.evaluate(() => sessionStorage.getItem('catalogo_chat_conversation:v1'))).sessionId, savedSessionId);
    await page.locator('.catalogo-actions a[href="/"]').click();
    assert.equal(await page.locator('#catalogo-home .app-image').count(), 25);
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
    assert.equal(await page.evaluate(() => sessionStorage.getItem('catalogo_chat_conversation:v1')), null);
    assert.deepEqual(await page.evaluate(() =>
      ['access_token', 'expires_at', 'expires_in', 'id_token', 'state'].map((key) => localStorage.getItem(key))),
    [null, null, null, null, null]);

    await page.locator('.catalogo-login').click();
    await page.waitForURL('https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize**');
    const secondRequest = new URL(page.url());
    const otherAccessToken = 'test-only-other-access-token';
    const otherPayload = base64url(JSON.stringify({
      iss: 'https://autenticacion.portaloas.udistrital.edu.co/oauth2/token',
      aud: secondRequest.searchParams.get('client_id'),
      nonce: secondRequest.searchParams.get('nonce'),
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 300,
      sub: 'synthetic-other-user',
      at_hash: createHash('sha256').update(otherAccessToken).digest().subarray(0, 16).toString('base64url'),
    }));
    const secondBody = `${header}.${otherPayload}`;
    const otherIdToken = `${secondBody}.${sign('RSA-SHA256', Buffer.from(secondBody), privateKey).toString('base64url')}`;
    await page.goto(`http://localhost:4200/#${new URLSearchParams({
      access_token: otherAccessToken, token_type: 'Bearer', expires_in: '300',
      id_token: otherIdToken, state: secondRequest.searchParams.get('state'),
    })}`, { waitUntil: 'networkidle' });
    await page.waitForURL('http://localhost:4200/chat');
    assert.equal(await page.locator('.message-row:not(.typing-row)').count(), 0, 'otra identidad no ve mensajes previos');
    assert.equal(chatRequests.length, 2, 'cambiar de cuenta no reenvía consultas');

    // A callback without the original state/nonce must not unlock the chat.
    const invalidPage = await browser.newPage();
    const invalidHash = new URLSearchParams({ access_token: accessToken, id_token: idToken, state: 'invalid-state' });
    await invalidPage.goto(`http://localhost:4200/#${invalidHash}`, { waitUntil: 'networkidle' });
    assert.equal(invalidPage.url().includes('access_token='), false);
    await invalidPage.locator('.catalogo-actions a[href="/chat"]').click();
    assert.equal(await invalidPage.locator('.catalogo-login').innerText(), 'Iniciar sesión');
    assert.equal(await invalidPage.locator('textarea').count(), 0);
    await invalidPage.close();
    console.log('Callback sintético: F5 conserva dos mensajes y UUID; logout y otra identidad no ven el historial');
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
