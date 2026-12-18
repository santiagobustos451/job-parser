import { locale, t } from './i18n.js';

const PROPERTY_KEYS = new Set(['value', 'checked', 'selected', 'disabled']);

/** Tiny element builder. Text is always inserted as text, never as HTML. */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  const late = [];
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (PROPERTY_KEYS.has(key)) late.push([key, value]);
    else if (value === true) el.setAttribute(key, '');
    else if (value !== false) el.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  // Properties like select.value only work once the options exist.
  for (const [key, value] of late) el[key] = value;
  return el;
}

/** Replaces an element's children, flattening arrays and skipping null/false (unlike replaceChildren). */
export function fill(el, ...children) {
  el.replaceChildren();
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * A row of tabs over panels that show one at a time. `items` is a list of
 * `{ id, label, panel }`; `onShow(id)` runs after a panel is shown.
 * `setCount(id, text, done)` writes the small figure beside a label.
 */
export function tabStrip(items, { label, start, onShow } = {}) {
  let current = null;
  const counts = new Map();
  const buttons = items.map(({ id, label: text }) => {
    const count = h('span', { class: 'count' });
    counts.set(id, count);
    return h('button', { type: 'button', role: 'tab', id: `tab-${id}`, onclick: () => show(id) }, text, count);
  });
  items.forEach(({ id, panel }) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `tab-${id}`);
  });
  function show(id, focus = false) {
    current = items.some((item) => item.id === id) ? id : items[0].id;
    items.forEach((item, i) => {
      const on = item.id === current;
      item.panel.hidden = !on;
      buttons[i].setAttribute('aria-selected', String(on));
      buttons[i].tabIndex = on ? 0 : -1;
      if (on && focus) buttons[i].focus();
      if (on) buttons[i].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
    onShow?.(current);
  }
  const bar = h(
    'div',
    {
      class: 'tabs',
      role: 'tablist',
      'aria-label': label,
      onkeydown: (event) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!by) return;
        event.preventDefault();
        const at = items.findIndex((item) => item.id === current);
        show(items[(at + by + items.length) % items.length].id, true);
      },
    },
    buttons,
  );
  show(start);
  return {
    bar,
    show,
    current: () => current,
    setCount(id, text, done = false) {
      const count = counts.get(id);
      count.textContent = text;
      count.classList.toggle('done', done);
    },
  };
}

/** A short message in the corner. `action` ({ label, run }) adds a button, such as Undo, and keeps it longer. */
export function toast(message, kind = 'info', action = null) {
  const el = h(
    'div',
    { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' },
    message,
    action
      ? h(
          'button',
          {
            onclick: () => {
              el.remove();
              action.run();
            },
          },
          action.label,
        )
      : null,
  );
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), kind === 'error' || action ? 7000 : 3000);
}

/**
 * Copies text. `text` may be a promise: Firefox and Safari only copy during the click itself,
 * so the text still being fetched is handed to the clipboard as a promise.
 */
export async function copyText(text) {
  if (typeof text !== 'string' && window.ClipboardItem && navigator.clipboard?.write) {
    const blob = Promise.resolve(text).then((value) => new Blob([value], { type: 'text/plain' }));
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return true;
    } catch {
      // Not allowed this way: the plain ways below are tried with the text itself.
    }
  }
  text = await text;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = h('textarea', { value: text, style: 'position:fixed;opacity:0' });
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export const downloadText = (filename, text) => download(filename, new Blob([text], { type: 'text/plain' }));

export function downloadPdf(filename, base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  download(filename, new Blob([bytes], { type: 'application/pdf' }));
}

function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  // Later, so the browser has time to start saving it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function listFromText(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function formatDate(value) {
  if (!value) return t('Date unknown');
  // A date without a time is a calendar day, not midnight UTC.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A day and a time, for things that happen more than once a day. */
export function formatDateTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return t('Date unknown');
  return `${formatDate(date.toISOString())}, ${date.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
}

export function errorNotice(error) {
  const details = Array.isArray(error.details)
    ? h(
        'ul',
        null,
        error.details.map((d) => h('li', null, `${d.path}: ${d.message}`)),
      )
    : null;
  return h('div', { class: 'notice error', role: 'alert' }, error.message, details);
}
