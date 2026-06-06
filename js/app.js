import { initDarkMode } from './views/settings.js';

// ─── ROUTER ──────────────────────────────────────────────────────────────────

const routes = {
  '/':            () => import('./views/dashboard.js').then(m => m.render(main)),
  '/workout':     () => import('./views/workout.js').then(m => m.render(main)),
  '/history':     () => import('./views/history.js').then(m => m.render(main)),
  '/analytics':   () => import('./views/analytics.js').then(m => m.render(main)),
  '/search':      () => import('./views/searchView.js').then(m => m.render(main)),
  '/settings':    () => import('./views/settings.js').then(m => m.render(main)),
  '/race':        () => import('./views/raceCalendar.js').then(m => m.render(main)),
};

const main = document.getElementById('main');

function navigate() {
  const hash = window.location.hash.replace('#', '') || '/';

  // Dynamic routes
  const historyMatch = hash.match(/^\/history\/(\d+)$/);
  if (historyMatch) {
    import('./views/history.js').then(m => m.renderSession(main, historyMatch[1]));
    _setActiveNav(hash);
    return;
  }

  const exerciseMatch = hash.match(/^\/exercise\/(.+)$/);
  if (exerciseMatch) {
    import('./views/exerciseDetail.js').then(m => m.render(main, exerciseMatch[1]));
    _setActiveNav('/');
    return;
  }

  const handler = routes[hash] || routes['/'];
  main.innerHTML = '<div class="loading">Loading…</div>';
  handler().catch(err => {
    main.innerHTML = `<p class="error">Failed to load view: ${err.message}</p>`;
    console.error(err);
  });
  _setActiveNav(hash);
}

function _setActiveNav(hash) {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('nav-item--active', el.dataset.route === hash);
  });
}

window.addEventListener('hashchange', navigate);
window.addEventListener('load', navigate);

// ─── INIT ─────────────────────────────────────────────────────────────────────

async function init() {
  await initDarkMode();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(console.warn);
  }

  // Build nav
  const nav = document.getElementById('bottomNav');
  const navItems = [
    { route: '/',          icon: '⊞', label: 'Home'     },
    { route: '/workout',   icon: '🏋', label: 'Workout'  },
    { route: '/history',   icon: '📋', label: 'History'  },
    { route: '/analytics', icon: '📈', label: 'Progress' },
    { route: '/search',    icon: '🔍', label: 'Search'   },
    { route: '/settings',  icon: '⚙', label: 'Settings' },
  ];

  nav.innerHTML = navItems.map(item => `
    <a href="#${item.route}" class="nav-item" data-route="${item.route}">
      <span class="nav-item__icon">${item.icon}</span>
      <span class="nav-item__label">${item.label}</span>
    </a>
  `).join('');
}

init();
