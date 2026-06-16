const routes = {
  '/inicio': './frontend/src/views/inicio.html',
  '/inventario': './frontend/src/views/inventario.html',
  '/progreso': './frontend/src/views/progreso.html',
};

const featureModules = {
  '/inicio': () => import('./features/inicio.js'),
  '/inventario': () => import('./features/inventario.js'),
  '/progreso': () => import('./features/progreso.js'),
};

const cache = {};
const loadedFeatures = new Set();
const app = document.getElementById('app');
let currentController = null;

function getCurrentRoute() {
  const hash = window.location.hash.replace('#', '') || '/inicio';
  return routes[hash] ? hash : '/inicio';
}

async function loadView(route) {
  const file = routes[route];
  if (!file) {
    app.innerHTML = '<section class="view-message"><h1>404</h1><p>Sección no encontrada. <a href="#/inicio">Volver al inicio</a></p></section>';
    return;
  }

  if (cache[route]) {
    app.innerHTML = cache[route];
    await initFeature(route);
    return;
  }

  if (currentController) currentController.abort();
  currentController = new AbortController();
  const signal = currentController.signal;

  app.innerHTML = '<section class="view-message"><h1>Cargando...</h1><p>Obteniendo contenido.</p></section>';

  try {
    const res = await fetch(file, { signal });
    if (!res.ok) throw new Error();
    const html = await res.text();
    cache[route] = html;
    app.innerHTML = html;
    await initFeature(route);
  } catch (err) {
    if (err.name === 'AbortError') return;
    app.innerHTML = '<section class="view-message"><h1>Error de conexión</h1><p>No se pudo cargar la sección. <a href="#/inicio">Volver al inicio</a></p></section>';
  }
}

async function initFeature(route) {
  const loader = featureModules[route];
  if (!loader) return;

  try {
    const module = await loader();
    if (module.init) {
      module.init();
    }
  } catch (err) {
    console.warn(`Feature init failed for ${route}:`, err);
  }
}

function updateActiveNav(route) {
  document.querySelectorAll('[data-link]').forEach(el => {
    el.classList.toggle('nav__item--active', el.getAttribute('data-route') === route);
  });
}

function handleRouteChange() {
  const route = getCurrentRoute();
  loadView(route);
  updateActiveNav(route);
}

document.addEventListener('DOMContentLoaded', () => {
  const route = getCurrentRoute();
  if (window.location.hash !== `#${route}`) {
    window.location.hash = route;
  }
  handleRouteChange();
  window.addEventListener('hashchange', handleRouteChange);
});