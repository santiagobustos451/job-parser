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

export async function copyText(text) {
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
  if (!value) return 'Date unknown';
  // A date without a time is a calendar day, not midnight UTC.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A day and a time, for things that happen more than once a day. */
export function formatDateTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return 'Date unknown';
  return `${formatDate(date.toISOString())}, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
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
