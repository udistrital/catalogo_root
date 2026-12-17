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
    CLIENTE_ID: '',
    RESPONSE_TYPE: 'id_token token',
    SCOPE: '',
    REDIRECT_URL: '',
    SIGN_OUT_URL: 'https://autenticacion.portaloas.udistrital.edu.co/oidc/logout',
    SIGN_OUT_REDIRECT_URL: '',
    AUTENTICACION_MID: '',
  },
  parcels: {
    '@udistrital/catalogo-root-config': '/udistrital-catalogo-root-config.js',
    '@udistrital/catalogo-mf': '',
  },
  CHAT_API_BASE_URL: '',
};
