# Catálogo OATI — root Single-SPA

**`http://localhost:4200/`**: el root posee el header (con botón de login arriba a la derecha), las 25 tarjetas y sus logos, y el footer. **`/chat`**: la misma cabecera y pie enmarcan el chatbot Angular `@udistrital/catalogo-mf`, servido desde `http://localhost:4201/main.js`. El catálogo en `/` permanece público; el login se solicita solo al pulsar el botón del header para utilizar el chat. Esta estructura sigue la composición de OIKOS sin montar `core-mf`, que forzaría login global. Las tarjetas, traducciones y logos propios del catálogo están en `src/assets/` del root.

## Ejecutar (Node 20)

Iniciar `catalogo_mf` con `npm start` en otra terminal antes de abrir el root:

```bash
source "$HOME/.nvm/nvm.sh"
nvm use 20
npm ci
npm start                 # http://localhost:4200/
npm test
npm run test:e2e          # ambos servidores y Chrome activos
npm run build             # local
npm run build:test
npm run build:prod
```

El root usa entornos TypeScript y es la fuente de verdad para `TOKEN`, el control de login/logout y `parcels`; el microcliente define su propia URL `CHAT_API_BASE_URL`, como los servicios de los microclientes Oikos. El root conserva la URL del servicio solo para la CSP y el proxy local: ambas deben coincidir con la URL del microcliente en cada despliegue. `webpack.config.js` genera el import map y copia las imágenes e i18n del root. En pruebas el import map apunta a `https://pruebascatalogochatbot.portaloas.udistrital.edu.co/main.js`: debe servir el build **SystemJS single-spa** de `catalogo_mf/dist/main.js`, no su build standalone. Después del despliegue, verificar que comienza con `System.register(` e invalidar la caché de CloudFront si continúa llegando la versión antigua. Producción sigue sin URL de microcliente ni configuración OAuth/API. `CHAT_API_BASE_URL` termina **antes** de `/api/v1/catalogo/chat`; el microcliente agrega el recurso. La URL API de pruebas actualmente usa `http://pruebasapi2.intranetoas.udistrital.edu.co/gestor_vectorial_conocimiento`; desde la página HTTPS será bloqueada como contenido mixto (y podría no ser accesible fuera de intranet). Antes de usar el chat configurar una URL HTTPS de APIM accesible desde el navegador, con CORS y autorización aprobados.

En desarrollo con `npm start`, el root envía las peticiones del chat al mismo origen (`localhost:4200/api/v1/catalogo/chat`) y webpack las reenvía a `CHAT_API_BASE_URL` del **root** (actualmente `127.0.0.1:8081`). Esto evita el bloqueo CORS del backend local, que no devuelve `Access-Control-Allow-Origin` para `POST` con Bearer. No modifica el valor de los entornos ni sustituye la configuración CORS/autoridad de APIM para un despliegue real. Reiniciar `npm start` del root después de modificar `webpack.config.js`; un build estático no incorpora este proxy de desarrollo.

Al pulsar el login del header, el root solicita al microcliente iniciar el flujo implícito WSO2 (`id_token token`) como Polux; al volver de WSO2 a `/`, el microcliente valida `state`, `nonce`, firma y expiración y abre `/chat`. El fragmento se limpia de la barra de direcciones antes de procesar el token. El microcliente guarda el estado OIDC bajo `catalogo_chat_oidc:` en **`sessionStorage`**, no en `localStorage`; tras validar publica únicamente las claves globales `access_token`, `expires_at`, `expires_in`, `id_token` y `state` pedidas para compatibilidad. Las borra al expirar o cerrar sesión. Una pestaña nueva debe autenticar su propio estado OIDC. El root no lee ni recibe tokens; solo el estado público de la UI. **Este flujo no tiene las garantías de Code + PKCE**, y esas claves globales pueden colisionar con otras aplicaciones del mismo origen y son accesibles a su JavaScript. No introducir `client_secret` en el frontend.

El E2E verifica las 25 tarjetas públicas, navegación, las resoluciones detalladas abajo y el callback con JWT sintético firmado, incluyendo recarga, eliminación de credenciales al cerrar sesión y rechazo de un `state` incorrecto. No equivale a probar un login real ni un POST autorizado por APIM: confirmar en WSO2 la URL base de APIM, scopes, suscripción y CORS. Ni `FLOWISE_API_KEY` ni otros secretos deben estar en JavaScript; `session_id` no acredita identidad ni habilita historial compartido sin aislamiento servidor. No se modificaron Python, WSO2 ni repositorios de referencia.

La ruta `/chat` conserva header, footer y una columna conversacional de hasta 1000 px. El microcliente guarda en `sessionStorage` la conversación actual vinculada a una huella de identidad OIDC validada (TTL 8 h, 80 mensajes, 256 KiB) para restaurarla tras F5 en la **misma pestaña** y preservar `session_id`; no hay historial servidor. Las pruebas visuales del root cubren 320×700, 375×812, 390×844, 768×900, 1280×800 y 1920×1080; el E2E con JWT ficticio verifica dos preguntas, F5, fuentes, navegación, nuevo chat y logout. No usar credenciales reales en pruebas automáticas.
