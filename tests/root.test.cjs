const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const fs = require('node:fs');
const webpack = require('../webpack.config.js');

test('local maps the public catalog to the separate Angular microfrontend', () => {
  const config = webpack({ local: true }, { mode: 'development' });
  const env = webpack.readEnvironment('local');
  assert.equal(config.entry, './src/catalogo-root-config.ts');
  assert.equal(config.devServer.port, 4200);
  assert.equal(env.parcels['@udistrital/catalogo-mf'], 'http://localhost:4201/main.js');
  assert.equal(env.TOKEN.RESPONSE_TYPE, 'id_token token');
  assert.equal(config.devServer.proxy[0].target, env.CHAT_API_BASE_URL);
  assert.equal(config.devServer.proxy[0].context('/api/v1/catalogo/chat'), true);
  assert.equal(config.devServer.proxy[0].context('/api/v1/catalogo/chat/other'), false);
  assert.ok(!config.plugins[0].userOptions.templateParameters.csp.includes('unsafe-eval'));
  assert.ok(!env.parcels['@udistrital/core-mf']);
  assert.deepEqual(fs.readdirSync(path.resolve(__dirname, '../src/environments')).filter((name) => name.endsWith('.json')), []);
});

test('test imports the deployed single-spa entrypoint, production remains unconfigured', () => {
  for (const target of ['test', 'prod']) {
    const config = webpack({ [target]: true }, { mode: 'production' });
    const env = webpack.readEnvironment(target);
    if (target === 'test') {
      assert.equal(env.parcels['@udistrital/catalogo-mf'],
        'https://pruebascatalogochatbot.portaloas.udistrital.edu.co/main.js');
      assert.equal(env.CHAT_API_BASE_URL, '');
      assert.ok(config.plugins[0].userOptions.templateParameters.csp.includes(
        'connect-src \'self\' https://pruebascatalogochatbot.portaloas.udistrital.edu.co https://autenticacion.portaloas.udistrital.edu.co',
      ));
      assert.ok(env.TOKEN.CLIENTE_ID);
    } else {
      assert.equal(env.parcels['@udistrital/catalogo-mf'], '');
      assert.equal(env.CHAT_API_BASE_URL, '');
      assert.equal(env.TOKEN.CLIENTE_ID, '');
    }
    assert.equal(env.TOKEN.RESPONSE_TYPE, 'id_token token');
    assert.equal(config.devServer.proxy, undefined);
    assert.equal(config.resolve.alias['@catalogo/environment'],
      path.resolve(__dirname, `../src/environments/environment.${target === 'test' ? 'development' : 'production'}.ts`));
  }
});
