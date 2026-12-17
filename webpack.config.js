const path = require('path');
const fs = require('fs');
const vm = require('vm');
const ts = require('typescript');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

function readEnvironment(target) {
  const filename = path.resolve(__dirname, `src/environments/environment${target === 'local' ? '' : target === 'test' ? '.development' : '.production'}.ts`);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports }, { filename });
  return exports.environment;
}

module.exports = (flags = {}, argv = {}) => {
  const target = flags.prod ? 'prod' : flags.test ? 'test' : 'local';
  const env = readEnvironment(target);
  const mfUrl = env.parcels['@udistrital/catalogo-mf'];
  const token = env.TOKEN;
  const origin = (value) => value ? new URL(value).origin : '';
  const origins = (values) => [...new Set(values.filter(Boolean))].join(' ');
  const mfOrigin = origin(mfUrl);
  const oidcOrigin = origin(token.AUTORIZATION_URL);
  const scriptOrigins = origins([mfOrigin]);
  const connectOrigins = origins([mfOrigin, origin(env.CHAT_API_BASE_URL), oidcOrigin,
    ...(target === 'local' ? ['ws://localhost:4200'] : [])]);
  // Angular 19/style-loader inject styles into the DOM. Do not permit inline scripts or unsafe-eval.
  const csp = `default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' ${oidcOrigin}; script-src 'self' ${scriptOrigins}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: ${scriptOrigins} https://pruebasassets.portaloas.udistrital.edu.co; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' ${connectOrigins}`;
  return {
    mode: argv.mode || 'development',
    entry: './src/catalogo-root-config.ts',
    devtool: argv.mode === 'production' ? false : 'source-map',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: 'udistrital-catalogo-root-config.js',
      library: { type: 'system' },
      clean: true,
    },
    resolve: {
      extensions: ['.ts', '.js'],
      alias: { '@catalogo/environment': path.resolve(__dirname, `src/environments/environment${target === 'local' ? '' : target === 'test' ? '.development' : '.production'}.ts`) },
    },
    module: { rules: [
      { test: /\.ts$/, use: 'ts-loader', exclude: /node_modules/ },
      { test: /\.html$/, type: 'asset/source' },
    ] },
    plugins: [
      new HtmlWebpackPlugin({ template: 'src/index.ejs', inject: false, templateParameters: { csp } }),
      new CopyWebpackPlugin({ patterns: [
        { from: 'src/bootstrap.js', to: 'bootstrap.js' },
        { from: 'src/styles.css', to: 'styles.css' },
        { from: 'src/assets/images', to: 'assets/images' },
        { from: 'src/assets/i18n', to: 'assets/i18n' },
        { from: 'node_modules/systemjs/dist/system.min.js', to: 'vendor/system.min.js' },
        { from: 'node_modules/zone.js/bundles/zone.umd.min.js', to: 'vendor/zone.umd.min.js' },
        { from: 'src/microfrontend-layout.html', to: 'importmap.json', transform: () => JSON.stringify({ imports: {
          '@udistrital/catalogo-root-config': '/udistrital-catalogo-root-config.js',
          ...(mfUrl ? { '@udistrital/catalogo-mf': mfUrl } : {}),
        } }) },
      ] }),
    ],
    devServer: {
      port: 4200,
      historyApiFallback: true,
      ...(target === 'local' && env.CHAT_API_BASE_URL ? {
        proxy: [{
          context: (pathname) => pathname === '/api/v1/catalogo/chat',
          target: env.CHAT_API_BASE_URL,
          changeOrigin: true,
        }],
      } : {}),
      headers: { 'Content-Security-Policy': `${csp}; frame-ancestors 'none'` },
    },
  };
};

module.exports.readEnvironment = readEnvironment;
