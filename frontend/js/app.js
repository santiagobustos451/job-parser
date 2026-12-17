import { api } from './api.js';
import { fill, errorNotice, h, toast } from './dom.js';
import { menuText, resultText } from './search-status.js';
import { setupProgress } from './setup-steps.js';
import * as answers from './views/form-answers.js';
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
  answers: { label: 'Form answers', view: answers },
  settings: { label: 'Settings', view: settings },
  setup: { label: 'Setup', view: setup },
};

const nav = document.getElementById('nav');
const main = document.getElementById('main');
let cleanup = null;
let renderId = 0;

// How the latest search is going, on every page.
const searchStatus = h('a', { class: 'searchstatus', href: '#/search', hidden: true });
let statusTimer = null;
let watchedRun = null;

async function watchSearch() {
  clearTimeout(statusTimer);
  let running = false;
  try {
    const [run] = await api.searches(1);
    if (run) {
      running = run.state === 'running';
      const [title, text] = menuText(run);
      fill(searchStatus, h('strong', null, title), h('span', null, text));
      searchStatus.hidden = false;
      searchStatus.classList.toggle('running', running);
      // A search seen running here has finished: say so wherever the user is.
      if (watchedRun === run.id && !running && !location.hash.startsWith('#/search')) {
        toast(`Search finished. ${resultText(run)}`, run.state === 'failed' ? 'error' : 'info', {
          label: 'See matches',
          run: () => {
            const same = location.hash === '#/matches?tab=new';
            location.hash = '#/matches?tab=new';
            if (same) route();
          },
        });
      }
      watchedRun = running ? run.id : null;
    }
  } catch {
    // The menu keeps what it last showed.
  }
  statusTimer = setTimeout(watchSearch, running ? 4000 : 60000);
}
// The Search page says when it starts or ends one.
addEventListener('search-changed', watchSearch);

function setupDone(health) {
  return setupProgress(health).ready;
}

// While the first steps are open: notice when one is finished on its page, and offer the next.
let setupTimer = null;
let setupSeen = null;

function watchSetup(health) {
  clearTimeout(setupTimer);
  const before = setupProgress(health);
  setupSeen = before.done;
  if (before.ready) return;
  setupTimer = setTimeout(async () => {
    let now = health;
    try {
      now = await api.health();
    } catch {
      // Checked again on the next round.
    }
    const after = setupProgress(now);
    if (after.done > setupSeen) {
      const finished = after.steps.find((step, i) => step.done && !before.steps[i].done);
      const next = after.next;
      renderNav(location.hash.replace(/^#\//, '').split('?')[0], now);
      toast(`${finished.finished} Next: ${next.what.toLowerCase()}.`, 'info', {
        label: next.cta,
        run: () => (location.hash = next.href),
      });
    }
    watchSetup(now);
  }, 4000);
}

function renderNav(current, health) {
  const link = (key) =>
    h('a', { href: `#/${key}`, 'aria-current': key === current ? 'page' : null }, ROUTES[key].label);
  // What you do every day first, then finding jobs, then what you set up once.
  const links = [
    link('matches'),
    h('div', { class: 'group' }, 'Find jobs'),
    ...['search', 'launchpad'].map(link),
    h('div', { class: 'group' }, 'Set up'),
    ...['targets', 'profile', 'answers', 'settings', 'stats'].map(link),
  ];
  const incomplete = health && !setupDone(health);
  fill(
    nav,
    h(
      'div',
      { class: 'brand' },
      h('img', { src: 'logo.svg', alt: '', width: 22, height: 22, style: 'vertical-align:-4px;margin-right:8px' }),
      'Job matches',
    ),
    ...links,
    h('div', { class: 'spacer' }),
    health?.restartNeeded
      ? h(
          'p',
          { class: 'restart', role: 'status' },
          h('strong', null, 'The app was updated.'),
          ' Press Restart in its window to finish.',
        )
      : null,
    health ? searchStatus : null,
    incomplete ? setupLink(current, health) : null,
    health ? null : h('p', { class: 'hint' }, 'Backend offline'),
  );
}

function setupLink(current, health) {
  const { done, total, next } = setupProgress(health);
  return h(
    'a',
    { class: 'searchstatus setupstatus', href: '#/setup', 'aria-current': current === 'setup' ? 'page' : null },
    h('strong', null, `Setup: ${done} of ${total} done`),
    h('span', null, next.what),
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
  watchSetup(health);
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
watchSearch();
