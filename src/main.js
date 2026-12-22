import './style.css';
import { getCurrentUser, hydrateSession, isHydrated, isStaff, logout, subscribeAuth } from './auth.js';
import { currentPath, navigate, startRouter } from './router.js';
import { escapeHtml } from './ui.js';
import { renderPublicView } from './views/public.js';
import { renderLoginView, renderPerfilView, renderRegisterView } from './views/auth.js';
import { PANEL_SECTION_IDS, renderPanel } from './views/panel/index.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="br-app-shell">
    <header class="br-navbar">
      <a href="/" data-link class="br-navbar-brand">
        <span aria-hidden="true">🚌</span>
        <span>BarinasRoute</span>
      </a>
      <nav class="br-navbar-links" id="nav-links" aria-label="Navegación principal"></nav>
    </header>
    <main id="route-view"></main>
    <footer class="br-footer">BarinasRoute &copy; Sistema de Gestión de Movilidad Urbana</footer>
  </div>
`;

const view = app.querySelector('#route-view');
const navLinks = app.querySelector('#nav-links');

let cleanupRoute = null;
let renderSeq = 0;

function isActive(path, prefix) {
  return prefix === '/' ? path === '/' : path === prefix || path.startsWith(`${prefix}/`);
}

function renderNavbar(user) {
  const path = currentPath();
  const links = [
    `<a href="/" data-link class="br-nav-link${isActive(path, '/') ? ' active' : ''}">Mapa</a>`,
  ];

  if (user) {
    if (user.is_staff === true) {
      links.push(
        `<a href="/panel" data-link class="br-nav-link${isActive(path, '/panel') ? ' active' : ''}">Panel</a>`
      );
    }
    links.push(
      `<a href="/perfil" data-link class="br-nav-link${isActive(path, '/perfil') ? ' active' : ''}">${escapeHtml(
        user.username
      )}</a>`
    );
    links.push('<button type="button" class="br-nav-link br-nav-logout" id="btn-logout">Salir</button>');
  } else {
    links.push(
      `<a href="/login" data-link class="br-nav-link${isActive(path, '/login') ? ' active' : ''}">Iniciar sesión</a>`
    );
    links.push('<a href="/registro" data-link class="br-nav-register">Registrarse</a>');
  }

  navLinks.innerHTML = links.join('');

  const btnLogout = navLinks.querySelector('#btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      navigate('/');
      logout();
    });
  }
}

function renderForbidden() {
  view.innerHTML = `
    <div class="br-container">
      <section class="br-card-section" style="margin-top: 0; max-width: 640px; margin-inline: auto;">
        <h2>Acceso denegado</h2>
        <p>El Panel de Gestión requiere un usuario con permisos de staff.</p>
        <a href="/" data-link class="br-link">Volver al mapa</a>
      </section>
    </div>
  `;
}

function renderNotFound() {
  view.innerHTML = `
    <div class="br-container">
      <section class="br-card-section" style="margin-top: 0; max-width: 640px; margin-inline: auto;">
        <h2>Página no encontrada</h2>
        <p class="br-muted">La ruta solicitada no existe.</p>
        <a href="/" data-link class="br-link">Volver al mapa</a>
      </section>
    </div>
  `;
}

async function renderRoute() {
  const seq = ++renderSeq;

  if (cleanupRoute) {
    try {
      cleanupRoute();
    } catch (error) {
      console.warn('Error al limpiar la vista anterior:', error);
    }
    cleanupRoute = null;
  }

  const path = currentPath();

  if (!isHydrated()) {
    await hydrateSession();
    if (seq !== renderSeq) return;
  }

  if (path === '/') {
    cleanupRoute = renderPublicView(view);
    return;
  }

  if (path === '/login') {
    if (getCurrentUser()) {
      navigate('/', { replace: true });
      return;
    }
    cleanupRoute = renderLoginView(view);
    return;
  }

  if (path === '/registro') {
    if (getCurrentUser()) {
      navigate('/', { replace: true });
      return;
    }
    cleanupRoute = renderRegisterView(view);
    return;
  }

  if (path === '/perfil') {
    if (!getCurrentUser()) {
      navigate('/login?next=%2Fperfil', { replace: true });
      return;
    }
    cleanupRoute = renderPerfilView(view);
    return;
  }

  if (path === '/panel' || path.startsWith('/panel/')) {
    if (!getCurrentUser()) {
      navigate(`/login?next=${encodeURIComponent(path)}`, { replace: true });
      return;
    }
    if (!isStaff()) {
      renderForbidden();
      return;
    }
    const section = path.startsWith('/panel/') ? path.slice('/panel/'.length) : 'incidentes';
    if (!PANEL_SECTION_IDS.includes(section)) {
      navigate('/panel/incidentes', { replace: true });
      return;
    }
    cleanupRoute = renderPanel(view, { section });
    return;
  }

  renderNotFound();
}

subscribeAuth((user) => {
  renderNavbar(user);
  const path = currentPath();
  const isProtected = path === '/perfil' || path === '/panel' || path.startsWith('/panel/');
  if (!user && isProtected) {
    const next = encodeURIComponent(`${path}${window.location.search}`);
    navigate(`/login?next=${next}`, { replace: true });
  }
});

renderNavbar(getCurrentUser());
startRouter(renderRoute);
