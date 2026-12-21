import type { CatalogoEnvironment } from './catalogo-environment';

export const environment: CatalogoEnvironment = {
  production: false,
  entorno: 'test',
  autenticacion: true,
  notificaciones: false,
  menuApps: false,
  appname: 'catalogo',
  appMenu: 'CATALOGO_MF',
  TOKEN: {
    AUTORIZATION_URL: 'https://autenticacion.portaloas.udistrital.edu.co/oauth2/authorize',
    CLIENTE_ID: 'Ir0hX14mdWEsWl9CFZefYOn8Xpsa',
    RESPONSE_TYPE: 'id_token token',
    SCOPE: 'openid email role documento',
    REDIRECT_URL: 'https://pruebascatalogo.portaloas.udistrital.edu.co',
    SIGN_OUT_URL: 'https://autenticacion.portaloas.udistrital.edu.co/oidc/logout',
    SIGN_OUT_REDIRECT_URL: 'https://pruebascatalogo.portaloas.udistrital.edu.co',
    AUTENTICACION_MID: 'https://autenticacion.portaloas.udistrital.edu.co/apioas/autenticacion_mid/v1/token/userRol',
  },
  parcels: {
    '@udistrital/catalogo-root-config': '/udistrital-catalogo-root-config.js',
    '@udistrital/catalogo-mf': 'https://pruebascatalogochatbot.portaloas.udistrital.edu.co/main.js',
  },
  // El MF configura la base WSO2; connect-src ya permite su origen por TOKEN.AUTORIZATION_URL.
  CHAT_API_BASE_URL: '',
};
