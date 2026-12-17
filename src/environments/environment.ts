import type { CatalogoEnvironment } from './catalogo-environment';

export const environment: CatalogoEnvironment = {
  production: false,
  entorno: 'local',
  autenticacion: true,
  notificaciones: false,
  menuApps: false,
  appname: 'catalogo',
  appMenu: 'CATALOGO_MF',
  TOKEN: {
    AUTORIZATION_URL: 'https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize',
    CLIENTE_ID: 'e36v1MPQk2jbz9KM4SmKhk8Cyw0a',
    RESPONSE_TYPE: 'id_token token',
    SCOPE: 'openid email role documento',
    REDIRECT_URL: 'http://localhost:4200/',
    SIGN_OUT_URL: 'https://autenticacion.portaloas.udistrital.edu.co/oidc/logout',
    SIGN_OUT_REDIRECT_URL: 'http://localhost:4200/',
    AUTENTICACION_MID: 'https://autenticacion.portaloas.udistrital.edu.co/apioas/autenticacion_mid/v1/token/userRol',
  },
  parcels: {
    '@udistrital/catalogo-root-config': '/udistrital-catalogo-root-config.js',
    '@udistrital/catalogo-mf': 'http://localhost:4201/main.js',
  },
  CHAT_API_BASE_URL: 'http://127.0.0.1:8081',
};
