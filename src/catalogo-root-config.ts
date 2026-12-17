import { registerApplication, start } from 'single-spa';
import { constructApplications, constructLayoutEngine, constructRoutes } from 'single-spa-layout';
import layout from './microfrontend-layout.html';
import { environment } from '@catalogo/environment';
import { createCatalogoShell } from './catalogo-shell';

const finishShell = createCatalogoShell();
const url = environment.parcels['@udistrital/catalogo-mf'];
if (!url) {
  const message = document.getElementById('catalogo-config-error');
  if (message) {
    message.hidden = false;
    message.textContent = 'El asistente no está configurado en este entorno; el catálogo público sigue disponible.';
  }
  finishShell();
} else {
  // In local dev, send the chat through webpack's same-origin proxy. The
  // backend remains at the configured URL; the browser never calls it directly.
  const clientEnvironment = {
    ...environment,
    ...(environment.entorno === 'local' && environment.CHAT_API_BASE_URL
      ? { CHAT_API_BASE_URL: new URL(environment.TOKEN.REDIRECT_URL).origin }
      : {}),
    assetBaseUrl: new URL('.', url).href,
  };
  const routes = constructRoutes(layout, { props: { environment: clientEnvironment }, loaders: {} });
  const applications = constructApplications({
    routes,
    loadApp: ({ name }) => System.import(name),
  });
  const layoutEngine = constructLayoutEngine({ routes, applications });
  applications.forEach(registerApplication);
  layoutEngine.activate();
  start();
  finishShell();
}
