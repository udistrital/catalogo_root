import es from './assets/i18n/es.json';
import en from './assets/i18n/en.json';

type Card = { nombre: string; descripcion: string; enlace: string; imagen: string };
type Group = { titulo: string; [key: string]: string | Card };

const groups = ['Gaia', 'Urano', 'Nix', 'ATHENEA'] as const;
const catalogs: Record<string, Record<string, Group>> = { es, en } as unknown as Record<string, Record<string, Group>>;
type ShellText = Record<string, string>;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function routeIsChat(): boolean {
  return window.location.pathname === '/chat'
    || /(?:^|&)(?:access_token|id_token|error)=/.test(window.location.hash.slice(1));
}

export function createCatalogoShell() {
  const header = element('header', 'catalogo-header');
  const brand = element('a', 'catalogo-brand');
  brand.href = '/';
  brand.setAttribute('aria-label', 'Ir al catálogo');
  const logo = element('img');
  logo.src = 'https://pruebasassets.portaloas.udistrital.edu.co/logotipos_aplicativos_svg/ud.svg';
  logo.alt = 'Universidad Distrital';
  logo.width = 148;
  logo.height = 74;
  brand.append(logo);
  const title = element('h1', 'catalogo-title', 'Catálogo de Aplicativos');
  const actions = element('nav', 'catalogo-actions');
  actions.setAttribute('aria-label', 'Navegación del catálogo');
  const home = element('a', '', 'Aplicativos');
  home.href = '/';
  const chat = element('a', '', 'Asistente');
  chat.href = '/chat';
  const language = element('select', 'catalogo-language') as HTMLSelectElement;
  language.setAttribute('aria-label', 'Idioma');
  for (const code of ['es', 'en']) {
    const option = element('option', '', code.toUpperCase());
    option.value = code;
    language.append(option);
  }
  const login = element('button', 'catalogo-login', 'Iniciar sesión');
  login.type = 'button';
  actions.append(home, chat, language, login);
  header.append(brand, title, actions);

  const catalog = element('section', 'catalogo-container');
  catalog.id = 'catalogo-home';
  catalog.setAttribute('aria-label', 'Aplicativos institucionales');
  const footer = element('footer', 'catalogo-footer');
  const office = element('div', 'footer-office');
  const officeName = element('strong', '', 'Oficina Asesora de Tecnologías e Información');
  const universityName = element('small', '', 'Universidad Distrital Francisco José de Caldas');
  office.append(officeName, universityName);
  const contacts = element('div', 'footer-contacts');
  const hours = element('span', '', 'Lunes a viernes · 8 a. m. – 5 p. m.');
  const phone = element('span', '', '323 93 00 · Ext. 1112');
  contacts.append(hours, phone);
  const address = element('a', '', 'Cl. 13 #31-75, Bogotá');
  address.href = 'https://maps.app.goo.gl/TwY2dq4BKEwDun3a6';
  const mail = element('a', '', 'computo@udistrital.edu.co');
  mail.href = 'mailto:computo@udistrital.edu.co';
  contacts.append(address, mail);
  footer.append(office, contacts);

  let locale = 'es';
  try { locale = localStorage.getItem('catalogo_locale') === 'en' ? 'en' : 'es'; } catch { /* El catálogo permanece público. */ }
  language.value = locale;
  function renderShellText() {
    const text = (catalogs[locale]['SHELL'] ?? {}) as ShellText;
    title.textContent = text['TITLE'];
    home.textContent = text['HOME'];
    chat.textContent = text['CHAT'];
    login.textContent = text[authenticated ? 'LOGOUT' : 'LOGIN'];
    language.setAttribute('aria-label', text['LANGUAGE']);
    actions.setAttribute('aria-label', text['NAV']);
    brand.setAttribute('aria-label', text['BRAND']);
    officeName.textContent = text['OFFICE'];
    universityName.textContent = text['UNIVERSITY'];
    hours.textContent = text['HOURS'];
    phone.textContent = text['PHONE'];
    address.textContent = text['ADDRESS'];
    document.documentElement.lang = locale;
  }
  function renderCards() {
    catalog.replaceChildren();
    for (const groupName of groups) {
      const data = catalogs[locale][groupName];
      const section = element('section', 'catalogo-programas');
      const heading = element('div', 'catalogo-group-heading');
      const groupText = element('div', 'catalogo-group-text');
      const [name, ...area] = data.titulo.split(' - ');
      const groupTitle = element('h2', '', name);
      groupTitle.id = `catalogo-group-${groupName.toLowerCase()}`;
      groupText.append(groupTitle, element('p', 'catalogo-group-area', area.join(' - ')));
      heading.append(groupText);
      section.setAttribute('aria-labelledby', groupTitle.id);
      section.append(heading);
      const grid = element('div', 'app-grid');
      for (const [key, item] of Object.entries(data)) {
        if (key === 'titulo' || key === 'Apea' || typeof item === 'string') continue;
        const card = item as Card;
        const link = element('a', 'app-card');
        if (card.enlace && /^https:\/\//.test(card.enlace)) {
          link.href = card.enlace;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        } else {
          link.removeAttribute('href');
          link.setAttribute('aria-disabled', 'true');
        }
        const front = element('span', 'card-front');
        const image = element('img', 'app-image');
        image.src = `/${card.imagen.replace(/^\/+/, '')}`;
        image.alt = '';
        image.loading = 'lazy';
        const imageFrame = element('span', 'card-image');
        imageFrame.append(image);
        const copy = element('span', 'card-copy');
        copy.append(element('strong', '', card.nombre), element('span', 'card-description', card.descripcion));
        front.append(imageFrame, copy);
        if (link.hasAttribute('href')) {
          const arrow = element('span', 'card-arrow', '↗');
          arrow.setAttribute('aria-hidden', 'true');
          front.append(arrow);
        }
        link.append(front);
        grid.append(link);
      }
      section.append(grid);
      catalog.append(section);
    }
  }
  let authenticated = false;
  renderShellText();
  renderCards();
  language.addEventListener('change', () => {
    locale = language.value === 'en' ? 'en' : 'es';
    try { localStorage.setItem('catalogo_locale', locale); } catch { /* El cambio de idioma sigue funcionando. */ }
    renderCards();
    renderShellText();
    window.dispatchEvent(new CustomEvent('catalogo-language', { detail: locale }));
  });

  let clientReady = false;
  let pendingLogin = false;
  function showRoute() {
    const chatRoute = routeIsChat();
    catalog.hidden = chatRoute;
    const main = document.getElementById('catalogo-root-main');
    if (main) main.hidden = !chatRoute;
    home.setAttribute('aria-current', chatRoute ? 'false' : 'page');
    chat.setAttribute('aria-current', chatRoute ? 'page' : 'false');
  }
  function navigate(path: string) {
    history.pushState(null, '', path);
    showRoute();
  }
  for (const [link, path] of [[home, '/'], [chat, '/chat']] as const) {
    link.addEventListener('click', (event) => { event.preventDefault(); navigate(path); });
  }
  brand.addEventListener('click', (event) => { event.preventDefault(); navigate('/'); });
  window.addEventListener('popstate', showRoute);
  window.addEventListener('catalogo-chat-home', () => navigate('/'));
  login.addEventListener('click', () => {
    if (authenticated) {
      window.dispatchEvent(new Event('catalogo-chat-logout'));
      return;
    }
    navigate('/chat');
    if (clientReady) window.dispatchEvent(new Event('catalogo-chat-login'));
    else pendingLogin = true;
  });
  window.addEventListener('catalogo-chat-ready', () => {
    clientReady = true;
    if (pendingLogin) {
      pendingLogin = false;
      window.dispatchEvent(new Event('catalogo-chat-login'));
    }
  });
  window.addEventListener('catalogo-chat-state', (event) => {
    authenticated = (event as CustomEvent<{ status: string }>).detail.status === 'authenticated';
    renderShellText();
    if (authenticated) {
      // Let OIDC finish its callback navigation before the shell opens the chat route.
      window.setTimeout(() => { if (window.location.pathname !== '/chat') navigate('/chat'); }, 0);
    }
  });

  document.body.prepend(header, catalog);
  function orderShell() {
    // single-spa-layout may insert its main before the shell during activation.
    // Keep the institutional header above both routes and the footer below them.
    const main = document.getElementById('catalogo-root-main');
    if (document.body.firstElementChild !== header) document.body.prepend(header);
    if (main && catalog.nextElementSibling !== main) document.body.insertBefore(catalog, main);
    if (footer.parentElement !== document.body || footer !== document.body.lastElementChild) document.body.append(footer);
    showRoute();
  }
  return () => {
    orderShell();
    new MutationObserver(orderShell).observe(document.body, { childList: true });
  };
}
