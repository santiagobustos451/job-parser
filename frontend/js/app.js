import { api } from './api.js';
import { fill, errorNotice, h, toast } from './dom.js';
import { mark, t, tParts } from './i18n.js';
import { startPressLight } from './press-light.js';
import { menuText, resultText } from './search-status.js';
import { startSelectMenus } from './select-menu.js';
import { setupProgress } from './setup-steps.js';
import { startSlideKeys } from './slide-keys.js';
import * as answers from './views/form-answers.js';
import * as interview from './views/interview.js';
import * as launchpad from './views/launchpad.js';
import * as matches from './views/matches.js';
import * as pair from './views/pair.js';
import * as profile from './views/profile.js';
import * as search from './views/search.js';
import * as settings from './views/settings.js';
import * as setup from './views/setup.js';
import * as stats from './views/stats.js';
import * as targets from './views/targets.js';

const ROUTES = {
  matches: { label: mark('Matches'), view: matches },
  search: { label: mark('Search'), view: search },
  targets: { label: mark('Target jobs'), view: targets },
  stats: { label: mark('Stats'), view: stats },
  launchpad: { label: mark('Launch pad'), view: launchpad },
  profile: { label: mark('Your CV'), view: profile },
  answers: { label: mark('Form answers'), view: answers },
  settings: { label: mark('Settings'), view: settings },
  setup: { label: mark('Setup'), view: setup },
  interview: { label: mark('Interview practice'), view: interview },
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
        toast(t('Search finished. {result}', { result: resultText(run) }), run.state === 'failed' ? 'error' : 'info', {
          label: t('See matches'),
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

/** The first steps stay in the menu until the first search is started. */
const setupComplete = (health) => setupProgress(health).complete;

// While the first steps are open: notice when one is finished on its page, and offer the next.
let setupTimer = null;
let setupSeen = null;

function watchSetup(health) {
  clearTimeout(setupTimer);
  const before = setupProgress(health);
  setupSeen = before.done;
  if (before.complete) return;
  setupTimer = setTimeout(async () => {
    let now = health;
    try {
      now = await api.health();
    } catch {
      // Checked again on the next round.
    }
    const after = setupProgress(now);
    if (after.complete) {
      // The first search started: the steps leave the menu.
      renderNav(location.hash.replace(/^#\//, '').split('?')[0], now);
    } else if (after.done > setupSeen) {
      const finished = after.steps.find((step, i) => step.done && !before.steps[i].done);
      const next = after.next;
      const page = location.hash.replace(/^#\//, '').split('?')[0];
      // The Setup page shows the steps themselves: draw it again rather than tell it in a toast.
      if (page === 'setup') route();
      else {
        renderNav(page, now);
        toast(t('{finished} Next: {step}.', { finished: finished.finished, step: next.what }), 'info', {
          label: next.cta,
          run: () => (location.hash = next.href),
        });
      }
    }
    watchSetup(now);
  }, 4000);
}

/** `offline`: say the backend is not answering (not so when it answers but wants the pairing code). */
function renderNav(current, health, offline = !health) {
  // Practice belongs to a job, so it has no entry of its own in the menu.
  if (current === 'interview') current = 'matches';
  const link = (key) =>
    h(
      'a',
      { href: `#/${key}`, 'data-nav': key, 'aria-current': key === current ? 'page' : null },
      t(ROUTES[key].label),
    );
  // What you do every day first, then finding jobs, then what you set up once.
  const links = [
    link('matches'),
    h('div', { class: 'group' }, t('Find jobs')),
    ...['search', 'launchpad'].map(link),
    h('div', { class: 'group' }, t('Set up')),
    ...['targets', 'profile', 'answers', 'settings', 'stats'].map(link),
  ];
  const incomplete = health && !setupComplete(health);
  nav.setAttribute('aria-label', t('Main'));
  document.getElementById('skip').textContent = t('Skip to content');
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
          tParts('{updated} Press Restart in its window to finish.', {
            updated: h('strong', null, t('The app was updated.')),
          }),
        )
      : null,
    health ? searchStatus : null,
    incomplete ? setupLink(current, health) : null,
    offline ? h('p', { class: 'hint' }, t('Backend offline')) : null,
    tabBar(current),
  );
  nav.classList.remove('open', 'mini');
}

// Narrow screens: the four everyday pages sit in a bar at the bottom, and "More" opens the rest of the menu above it.
const TAB_BAR = ['matches', 'search', 'targets', 'profile'];
// Shorter names there, for the languages whose page names do not fit.
const TAB_LABEL = { matches: mark('Matches##bottom bar'), targets: mark('Target jobs##bottom bar') };

function tabBar(current) {
  const elsewhere = !TAB_BAR.includes(current) && ROUTES[current];
  const more = h(
    'button',
    {
      type: 'button',
      class: elsewhere ? 'more here' : 'more',
      'aria-expanded': 'false',
      onclick: () => more.setAttribute('aria-expanded', String(nav.classList.toggle('open'))),
    },
    h('span', null, t('More')),
  );
  const tab = (key) =>
    h(
      'a',
      { href: `#/${key}`, 'data-nav': key, 'aria-current': key === current ? 'page' : null },
      h('span', null, t(TAB_LABEL[key] ?? ROUTES[key].label)),
    );
  return h('div', { class: 'tabbar' }, TAB_BAR.map(tab), more);
}

function closeMenu(event) {
  if (!nav.classList.contains('open')) return;
  if (event.type === 'keydown' ? event.key !== 'Escape' : nav.contains(event.target)) return;
  nav.classList.remove('open');
  nav.querySelector('.more')?.setAttribute('aria-expanded', 'false');
}
document.addEventListener('pointerdown', closeMenu);
document.addEventListener('keydown', closeMenu);

// Phones: scrolling down shrinks the bar to the tab you are on (.mini, drawn in the Liquid look by glass.css);
// scrolling up, getting back to the top or touching the bar brings it back.
const phone = matchMedia('(max-width: 800px)');
const lastTop = new WeakMap();
document.addEventListener(
  'scroll',
  (event) => {
    const { look, fx } = document.documentElement.dataset;
    if (!phone.matches || look !== 'liquid' || fx === 'off' || nav.classList.contains('open')) return;
    const box = event.target === document ? document.scrollingElement : event.target;
    if (!(box instanceof Element) || box.closest('.selectmenu, .rail')) return;
    const top = box.scrollTop;
    const moved = top - (lastTop.get(box) ?? top);
    lastTop.set(box, top);
    if (top < 24 || moved < -6) nav.classList.remove('mini');
    else if (moved > 6) nav.classList.add('mini');
  },
  { capture: true, passive: true },
);
nav.addEventListener(
  'click',
  (event) => {
    if (!nav.classList.contains('mini') || document.documentElement.dataset.look !== 'liquid') return;
    event.preventDefault();
    event.stopPropagation();
    nav.classList.remove('mini');
  },
  true,
);
startSelectMenus();
startSlideKeys();
startPressLight();

function setupLink(current, health) {
  const { done, total, next } = setupProgress(health);
  return h(
    'a',
    { class: 'searchstatus setupstatus', href: '#/setup', 'aria-current': current === 'setup' ? 'page' : null },
    h('strong', null, t('Setup: {done} of {total} done', { done, total })),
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
    renderNav(key, null, error.code !== 'network_sign_in');
    // Another device on the network, not paired yet: the code first.
    if (error.code === 'network_sign_in') pair.render(main);
    else fill(main, h('div', { class: 'page' }, h('h1', null, t('Backend not reachable')), errorNotice(error)));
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
// A new language: the page and the menu are drawn again in it.
addEventListener('language-changed', () => {
  route();
  watchSearch();
});
route();
watchSearch();
