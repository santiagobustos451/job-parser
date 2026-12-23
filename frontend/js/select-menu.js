/*
 * The list a <select> opens. The browser draws its own list and no style reaches it, so this one takes its place:
 * the <select> stays as it is (its value, label and change event), and only the list it opens is ours.
 * On a touch screen the system's own picker opens instead; it is better there.
 */
import { h } from './dom.js';

let menu = null; // { select, list, items, at }
let typed = '';
let typedAt = 0;
let lastPointer = 'mouse';

const ours = (target) =>
  target instanceof HTMLSelectElement && !target.multiple && target.size <= 1 && !target.disabled ? target : null;

// Liquid look with full motion: the list grows out of its select and shrinks back into it (glass.css).
const morphs = () =>
  document.documentElement.dataset.look === 'liquid' &&
  document.documentElement.dataset.fx === 'full' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

function close({ focus = false } = {}) {
  if (!menu) return;
  const { select, list } = menu;
  menu = null;
  if (morphs()) {
    list.classList.add('closing');
    list.setAttribute('aria-hidden', 'true');
    list.addEventListener('animationend', () => list.remove(), { once: true });
    setTimeout(() => list.remove(), 400);
  } else list.remove();
  select.removeAttribute('data-open');
  if (focus) select.focus();
}

function highlight(at, { scroll = true } = {}) {
  const item = menu.items[at];
  if (!item) return;
  menu.items[menu.at]?.el.classList.remove('at');
  menu.at = at;
  item.el.classList.add('at');
  menu.list.setAttribute('aria-activedescendant', item.el.id);
  if (scroll) item.el.scrollIntoView({ block: 'nearest' });
}

function choose(at) {
  const item = menu?.items[at];
  if (!item) return;
  const { select } = menu;
  const changed = select.selectedIndex !== item.option.index;
  close({ focus: true });
  if (!changed) return;
  select.selectedIndex = item.option.index;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

// Under the select, or above it when there is more room there.
function place() {
  const { select, list } = menu;
  const box = select.getBoundingClientRect();
  menu.top = box.top;
  const below = innerHeight - box.bottom - 14;
  const above = box.top - 14;
  const up = below < Math.min(list.scrollHeight, 240) && above > below;
  list.classList.toggle('up', up);
  list.style.maxHeight = `${Math.min(360, up ? above : below)}px`;
  list.style.minWidth = `${box.width}px`;
  list.style.maxWidth = `${innerWidth - 16}px`;
  list.style.left = `${Math.max(8, Math.min(box.left, innerWidth - list.offsetWidth - 8))}px`;
  list.style.top = up ? 'auto' : `${box.bottom + 6}px`;
  list.style.bottom = up ? `${innerHeight - box.top + 6}px` : 'auto';
  // The list opens out of the select: it starts as a strip the select's size at its near edge, moved onto the select,
  // and grows from there; closing runs the same way back (glass.css).
  const own = list.getBoundingClientRect();
  const px = (value) => `${Math.max(0, Math.round(value))}px`;
  const rest = own.height - box.height;
  list.style.setProperty('--from-top', px(up ? rest : 0));
  list.style.setProperty('--from-bottom', px(up ? 0 : rest));
  list.style.setProperty('--from-left', px(box.left - own.left));
  list.style.setProperty('--from-right', px(own.right - box.right));
  list.style.setProperty(
    '--from-shift',
    `${Math.round(up ? box.top - (own.bottom - box.height) : box.top - own.top)}px`,
  );
}

function open(select) {
  close();
  const items = [...select.options]
    .filter((option) => !option.hidden)
    .map((option, i) => ({
      option,
      el: h(
        'div',
        {
          role: 'option',
          id: `select-option-${i}`,
          class: 'choice',
          'aria-selected': String(option.selected),
          'aria-disabled': option.disabled ? 'true' : null,
        },
        option.label,
      ),
    }));
  const usable = items.filter((item) => !item.option.disabled);
  if (usable.length === 0) return;
  const list = h(
    'div',
    {
      class: 'selectmenu',
      role: 'listbox',
      tabindex: '-1',
      'aria-label': select.getAttribute('aria-label') ?? select.labels?.[0]?.textContent.trim() ?? null,
      onkeydown: onListKey,
      onfocusout: () => close(),
    },
    items.map((item) => item.el),
  );
  // Pressing a choice must not take the focus out of the list, which would close it first.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  usable.forEach((item, i) => {
    item.el.addEventListener('click', () => choose(i));
    item.el.addEventListener('pointermove', () => menu && menu.at !== i && highlight(i, { scroll: false }));
  });
  document.body.append(list);
  menu = { select, list, items: usable, at: -1 };
  select.setAttribute('data-open', '');
  place();
  list.focus({ preventScroll: true });
  highlight(
    Math.max(
      0,
      usable.findIndex((item) => item.option.selected),
    ),
  );
}

function onListKey(event) {
  // The page's own shortcuts (J, K, arrows) stay out of it while a list is open.
  event.stopPropagation();
  const last = menu.items.length - 1;
  const moves = {
    ArrowDown: Math.min(last, menu.at + 1),
    ArrowUp: Math.max(0, menu.at - 1),
    PageDown: Math.min(last, menu.at + 8),
    PageUp: Math.max(0, menu.at - 8),
    Home: 0,
    End: last,
  };
  if (event.key in moves) highlight(moves[event.key]);
  else if (event.key === 'Enter' || (event.key === ' ' && !typed)) choose(menu.at);
  else if (event.key === 'Escape') close({ focus: true });
  else if (event.key === 'Tab') {
    // Moves on from the select, as the browser's own list does.
    close({ focus: true });
    return;
  } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) find(event.key);
  else return;
  event.preventDefault();
}

// Typing jumps to the choice that starts with those letters.
function find(key) {
  const now = Date.now();
  typed = now - typedAt > 700 ? key : typed + key;
  typedAt = now;
  setTimeout(() => Date.now() - typedAt >= 700 && (typed = ''), 750);
  const at = menu.items.findIndex((item) => item.option.label.trim().toLowerCase().startsWith(typed.toLowerCase()));
  if (at >= 0) highlight(at);
}

export function startSelectMenus() {
  document.addEventListener('pointerdown', (event) => (lastPointer = event.pointerType), true);
  document.addEventListener(
    'mousedown',
    (event) => {
      const select = ours(event.target);
      if (!select || event.button !== 0 || lastPointer === 'touch') return;
      event.preventDefault();
      if (menu?.select === select) close({ focus: true });
      else open(select);
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (event) => {
      const select = ours(event.target);
      if (!select || event.ctrlKey || event.metaKey) return;
      if (!['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      open(select);
    },
    true,
  );
  // The list is fixed on the screen, so it goes when what is under it moves.
  const moved = () => menu && Math.abs(menu.select.getBoundingClientRect().top - menu.top) > 1;
  addEventListener('scroll', () => moved() && close(), true);
  addEventListener('resize', () => close());
  addEventListener('hashchange', () => close());
}
