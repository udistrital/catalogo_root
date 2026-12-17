export interface CatalogoEnvironment {
  production: boolean;
  entorno: 'local' | 'test' | 'prod';
  autenticacion: boolean;
  notificaciones: boolean;
  menuApps: boolean;
  appname: string;
  appMenu: string;
  TOKEN: {
    AUTORIZATION_URL: string;
    CLIENTE_ID: string;
    RESPONSE_TYPE: 'code' | 'id_token token';
    SCOPE: string;
    REDIRECT_URL: string;
    SIGN_OUT_URL: string;
    SIGN_OUT_REDIRECT_URL: string;
    AUTENTICACION_MID: string;
  };
  parcels: Record<'@udistrital/catalogo-root-config' | '@udistrital/catalogo-mf', string>;
  CHAT_API_BASE_URL: string;
}
