import { api } from './api.js';
import { fill, errorNotice, h } from './dom.js';
import * as launchpad from './views/launchpad.js';
import * as matches from './views/matches.js';
import * as profile from './views/profile.js';
import * as search from './views/search.js';
import * as settings from './views/settings.js';
import * as setup from './views/setup.js';
import * as stats from './views/stats.js';
import * as targets from './views/targets.js';

const ROUTES = {
  matches: { label: 'Matches', view: matches },
  search: { label: 'Search', view: search },
  targets: { label: 'Target jobs', view: targets },
  stats: { label: 'Stats', view: stats },
  launchpad: { label: 'Launch pad', view: launchpad },
  profile: { label: 'Your CV', view: profile },
  settings: { label: 'Settings', view: settings },
  setup: { label: 'Setup', view: setup },
};

const nav = document.getElementById('nav');
const main = document.getElementById('main');
let cleanup = null;
let renderId = 0;

function setupDone(health) {
  const s = health.setup;
  return s.llmCheapConfigured && s.profileLoaded && s.targetCount > 0;
}

function renderNav(current, health) {
  const links = ['matches', 'search', 'launchpad', 'targets', 'stats', 'profile', 'settings'].map((key) =>
    h('a', { href: `#/${key}`, 'aria-current': key === current ? 'page' : null }, ROUTES[key].label),
  );
  const incomplete = health && !setupDone(health);
  fill(
    nav,
    h('div', { class: 'brand' }, 'Job matches'),
    ...links,
    h('div', { class: 'spacer' }),
    incomplete
      ? h('a', { href: '#/setup', 'aria-current': current === 'setup' ? 'page' : null }, 'Finish setup')
      : null,
    health ? null : h('p', { class: 'hint' }, 'Backend offline'),
  );
}

async function route() {
  const id = ++renderId;
  if (cleanup) {
    cleanup();
    cleanup = null;
  }

  let key = location.hash.replace(/^#\//, '').split('?')[0];
  let health = null;
  try {
    health = await api.health();
  } catch (error) {
    renderNav(key, null);
    fill(main, h('div', { class: 'page' }, h('h1', null, 'Backend not reachable'), errorNotice(error)));
    return;
  }
  if (id !== renderId) return;

  // Applications are a list of Matches now; old links still work.
  if (key === 'applications') {
    key = 'matches';
    history.replaceState(null, '', '#/matches?tab=applied');
  }
  if (!ROUTES[key]) {
    key = setupDone(health) ? 'matches' : 'setup';
    history.replaceState(null, '', `#/${key}`);
  }

  renderNav(key, health);
  fill(main);
  const result = await ROUTES[key].view.render(main, { health });
  if (id !== renderId) {
    if (typeof result === 'function') result();
    return;
  }
  cleanup = typeof result === 'function' ? result : null;
}

addEventListener('hashchange', route);
route();
