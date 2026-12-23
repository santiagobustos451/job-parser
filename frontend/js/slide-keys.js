/*
 * Wherever one thing out of several is chosen (a choice of one, a tab, the page in the menu, a kind of interview), the
 * chosen part is drawn as one key that travels to the new choice, the way a Liquid Glass control does. This file only
 * measures where the chosen element is and says when the key moves; glass.css draws the key, its spring and its lift,
 * merges its two halves like drops of water in the Liquid look, and turns the motion off when Appearance says so.
 */
import { h } from './dom.js';

// [group, its chosen element: a selector, or a function of the group]
const GROUPS = [
  ['.seg', ':scope > button[aria-pressed="true"]'],
  ['.kinds', ':scope > button[aria-pressed="true"]'],
  ['.tabs', ':scope > [role="tab"][aria-selected="true"], :scope > select.on'],
  ['.rail', ':scope > a[aria-current="page"]:not(.searchstatus)'],
  // The phone bar: with the menu open, the lit tab is More.
  [
    '.tabbar',
    (bar) =>
      bar.closest('.rail.open')
        ? bar.querySelector(':scope > .more')
        : bar.querySelector(':scope > a[aria-current="page"], :scope > .more.here'),
  ],
];
const ANY_GROUP = GROUPS.map(([group]) => group).join(', ');
// A group drawn again (a new job, a new page) starts its key where the last one with the same name left off.
const REMEMBER_MS = 4000;

const watched = new Set();
const memory = new Map(); // name -> { x, y, w, h, at }
// A label that grows or shrinks moves the ones after it, so the key is measured again when any part changes size.
const sizes = new ResizeObserver((entries) => {
  const groups = new Set(entries.map((entry) => entry.target.closest(ANY_GROUP)).filter(Boolean));
  groups.forEach((group) => place(group, { quiet: true }));
});

const chosenIn = (group) => {
  const chosen = GROUPS.find(([selector]) => group.matches(selector))[1];
  return typeof chosen === 'function' ? chosen(group) : group.querySelector(chosen);
};
const nameOf = (group) => {
  const parts = [...group.children].filter((child) => !child.classList.contains('drops')).length;
  return `${group.className.split(' ')[0]}:${group.getAttribute('aria-label') ?? group.id}:${parts}`;
};

function setKey(group, { x, y, w, h: height }) {
  group.style.setProperty('--pick-x', `${x}px`);
  group.style.setProperty('--pick-y', `${y}px`);
  group.style.setProperty('--pick-w', `${w}px`);
  group.style.setProperty('--pick-h', `${height}px`);
}

// The key's layer, first in the group so the labels stay on top. Drawing a group again with fill() removes it.
function layer(group) {
  let drops = group.querySelector(':scope > .drops');
  if (drops) return false;
  drops = h('div', { class: 'drops', 'aria-hidden': 'true' }, h('i', { class: 'lead' }), h('i', { class: 'trail' }));
  group.prepend(drops);
  void drops.offsetWidth; // the key exists where it last was, so the change that follows travels
  return true;
}

function place(group, { quiet = false } = {}) {
  const on = chosenIn(group);
  if (!on || !on.offsetWidth) {
    group.dataset.slide = 'none';
    return;
  }
  if (getComputedStyle(group).position === 'static') group.style.position = 'relative';
  const at = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
  const name = nameOf(group);
  const was = group.style.getPropertyValue('--pick-x')
    ? {
        x: parseFloat(group.style.getPropertyValue('--pick-x')),
        y: parseFloat(group.style.getPropertyValue('--pick-y')),
      }
    : null;

  if (!was) {
    const last = memory.get(name);
    if (last && Date.now() - last.at < REMEMBER_MS && (last.x !== at.x || last.y !== at.y)) {
      // Drawn again with another choice: start from the old place and travel.
      setKey(group, last);
      group.dataset.slide = 'ready';
      layer(group);
      setKey(group, at);
      move(group);
    } else {
      setKey(group, at);
      group.dataset.slide = 'still';
      layer(group);
      requestAnimationFrame(() => requestAnimationFrame(() => (group.dataset.slide = 'ready')));
    }
  } else {
    if (group.dataset.slide === 'none') group.dataset.slide = 'ready';
    layer(group);
    setKey(group, at);
    if (!quiet && (was.x !== at.x || was.y !== at.y)) move(group);
  }
  memory.set(name, { ...at, at: Date.now() });
}

function move(group) {
  group.classList.remove('moving');
  void group.offsetWidth; // start the lift again when the choice changes while it is still moving
  group.classList.add('moving');
}

function watch(group) {
  if (watched.has(group)) return place(group);
  watched.add(group);
  group.addEventListener('animationend', (event) => {
    if (event.target.classList?.contains('lead')) group.classList.remove('moving');
  });
  sizes.observe(group);
  for (const child of group.children) if (!child.classList.contains('drops')) sizes.observe(child);
  place(group);
}

const groupOf = (node) => (node instanceof Element ? node.closest(ANY_GROUP) : null);

export function startSlideKeys() {
  // Another look or amount of motion reshapes every control: measure them all again.
  new MutationObserver(() => {
    for (const group of watched) group.isConnected ? place(group, { quiet: true }) : watched.delete(group);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-fx', 'lang'] });
  document.querySelectorAll(ANY_GROUP).forEach(watch);
  new MutationObserver((changes) => {
    const touched = new Set();
    for (const change of changes) {
      if (change.type === 'attributes') {
        const group = change.target.parentElement;
        if (group?.matches(ANY_GROUP)) touched.add(group);
        // The phone menu opening or closing moves the bar's key to More and back.
        if (change.target.matches?.('.rail'))
          change.target.querySelectorAll('.tabbar').forEach((bar) => touched.add(bar));
        continue;
      }
      // Children replaced (the menu drawn again): the group itself may be one, or hold some.
      if (change.target instanceof Element && change.target.matches(ANY_GROUP)) touched.add(change.target);
      for (const node of change.addedNodes) {
        if (!(node instanceof Element) || node.classList.contains('drops')) continue;
        if (node.matches(ANY_GROUP)) touched.add(node);
        node.querySelectorAll(ANY_GROUP).forEach((group) => touched.add(group));
      }
    }
    touched.forEach((group) => group.isConnected && watch(group));
    touched.forEach((group) => {
      for (const child of group.children) if (!child.classList.contains('drops')) sizes.observe(child);
    });
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current', 'class'],
  });
}
