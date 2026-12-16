// Fills an application form with the user's saved details. Injected only when the
// user asks for it. It never presses the form's own buttons, never ticks boxes,
// and never changes a field that already has something in it.
(() => {
  if (window.__jobMatchesForm) return window.__jobMatchesForm.survey();

  const SKIP_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'range', 'color', 'search', 'password']);
  const TYPE_KIND = { email: 'email', tel: 'tel', url: 'url', number: 'number', date: 'date', month: 'date' };
  const PLACEHOLDER_OPTION = /^\W*(select|choose|please|pick|seleccion|eleg|elij|ninguna?$|none$|$)/i;
  /** Forms that limit or forbid AI-written answers say so in a question or a note. */
  const AI_RULE =
    /\b(use of|using|usage of) (ai|artificial intelligence|chatgpt)\b|\bai[\w -]{0,20}(usage|use|policy|attestation)\b|\bai[- ]generated\b|\bonly my own words\b|\buso de (la )?(ia|inteligencia artificial)\b/i;
  const COLORS = { filled: '#12805c', check: '#c77700', needs: '#b3261e' };

  /** key -> { kind, label, elements, options: Map(text -> element), required } */
  const fields = new Map();
  const keys = new WeakMap();
  let nextKey = 1;
  let state = null;
  /** Lists someone chose from, so their first option is a choice and not just the default. */
  const chosen = new WeakSet();
  document.addEventListener('change', (event) => event.isTrusted && chosen.add(event.composedPath()[0]), true);

  // --- Reading the page ---

  /** Every element matching `selector`, including inside open shadow roots. */
  function findAll(selector, root = document) {
    const found = [...root.querySelectorAll(selector)];
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) found.push(...findAll(selector, el.shadowRoot));
    }
    return found;
  }

  /** False for traps meant for bots: hidden, transparent, tiny or off the page. */
  function isShown(el) {
    if (el.closest('[aria-hidden="true"], [inert]')) return false;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = el.getBoundingClientRect();
    if (box.width < 4 || box.height < 4) return false;
    return box.right + scrollX > 0 && box.bottom + scrollY > 0;
  }

  function textOf(el) {
    if (!el) return '';
    const copy = el.cloneNode(true);
    for (const inner of copy.querySelectorAll('input, select, textarea, button, script, style, svg')) inner.remove();
    return copy.textContent.replace(/\s+/g, ' ').trim();
  }

  function byIds(el, attribute) {
    const root = el.getRootNode();
    return (el.getAttribute(attribute) ?? '')
      .split(/\s+/)
      .map((id) => (id ? textOf(root.getElementById?.(id)) : ''))
      .filter(Boolean)
      .join(' ');
  }

  /** The label near a field that has none attached: only from a block holding just that field. */
  function nearbyLabel(el, own) {
    let block = el.parentElement;
    for (let i = 0; block && i < 5; i++, block = block.parentElement) {
      const inside = [...block.querySelectorAll('input:not([type="hidden"]), select, textarea')];
      if (inside.some((other) => !own.includes(other))) return '';
      const label = [...block.querySelectorAll('label, legend, [class*="label" i], [class*="question" i]')].find(
        (l) => !own.some((o) => l.contains(o)) && textOf(l),
      );
      if (label) return textOf(label);
      const before = textOf(block);
      if (before) return before;
    }
    return '';
  }

  function labelOf(el) {
    return (
      byIds(el, 'aria-labelledby') ||
      [...(el.labels ?? [])].map(textOf).filter(Boolean).join(' ') ||
      el.getAttribute('aria-label') ||
      nearbyLabel(el, [el]) ||
      el.placeholder ||
      el.title ||
      ''
    ).slice(0, 600);
  }

  function groupLabel(radios) {
    const group = radios[0].closest('fieldset, [role="radiogroup"], [role="group"]');
    const legend = group?.querySelector('legend');
    return (
      textOf(legend) ||
      (group ? byIds(group, 'aria-labelledby') || group.getAttribute('aria-label') : '') ||
      nearbyGroupLabel(radios)
    ).slice(0, 600);
  }

  function nearbyGroupLabel(radios) {
    let block = radios[0].parentElement;
    while (block && !radios.every((r) => block.contains(r))) block = block.parentElement;
    for (let i = 0; block && i < 4; i++, block = block.parentElement) {
      const others = [...block.querySelectorAll('input:not([type="hidden"]), select, textarea')];
      if (others.some((o) => !radios.includes(o))) return '';
      const copy = block.cloneNode(true);
      for (const l of copy.querySelectorAll('label, input')) {
        if (l.matches('input') || l.querySelector('input') || l.htmlFor) l.remove();
      }
      const text = copy.textContent.replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
    return '';
  }

  const keyOf = (el) => {
    if (!keys.has(el)) keys.set(el, `k${nextKey++}`);
    return keys.get(el);
  };

  function selectIsEmpty(select) {
    const option = select.selectedOptions[0];
    if (!option || !option.value || PLACEHOLDER_OPTION.test(option.text)) return true;
    // The browser shows the first option when nobody chose one.
    return select.selectedIndex === 0 && !option.hasAttribute('selected') && !chosen.has(select);
  }

  function isEmpty(field) {
    const [el] = field.elements;
    if (field.kind === 'radio') return field.elements.every((r) => !r.checked);
    if (field.kind === 'checkbox') return !el.checked;
    if (el instanceof HTMLSelectElement) return selectIsEmpty(el);
    return !(el.value ?? el.textContent ?? '').trim();
  }

  function readFields() {
    fields.clear();
    const radios = new Map();
    for (const el of findAll('input, select, textarea, [role="combobox"]:not(input):not(select)')) {
      if (el.disabled || el.readOnly || SKIP_TYPES.has(el.type) || el.type === 'file') continue;
      if (el.type === 'radio' || el.type === 'checkbox') {
        // Styled choices hide the real input, so its label counts as well.
        if (!isShown(el) && ![...(el.labels ?? [])].some(isShown)) continue;
      } else if (!isShown(el)) continue;

      if (el.type === 'radio') {
        const owner = el.form ?? el.getRootNode();
        const groups = radios.get(owner) ?? radios.set(owner, new Map()).get(owner);
        const name = el.name || keyOf(el);
        groups.set(name, [...(groups.get(name) ?? []), el]);
        continue;
      }
      const isList =
        el.getAttribute('role') === 'combobox' || ['list', 'both'].includes(el.getAttribute('aria-autocomplete'));
      const kind =
        el instanceof HTMLSelectElement
          ? el.multiple
            ? 'combobox'
            : 'select'
          : isList
            ? 'combobox'
            : el instanceof HTMLTextAreaElement
              ? 'textarea'
              : el.type === 'checkbox'
                ? 'checkbox'
                : (TYPE_KIND[el.type] ?? 'text');
      fields.set(keyOf(el), {
        kind,
        label: labelOf(el),
        elements: [el],
        options:
          kind === 'select'
            ? new Map(
                [...el.options]
                  .filter((o) => !o.disabled && o.value && !PLACEHOLDER_OPTION.test(o.text))
                  .map((o) => [o.text.replace(/\s+/g, ' ').trim(), o]),
              )
            : new Map(),
      });
    }
    for (const groups of radios.values()) {
      for (const group of groups.values()) {
        fields.set(keyOf(group[0]), {
          kind: 'radio',
          label: groupLabel(group),
          elements: group,
          options: new Map(group.map((r) => [[...(r.labels ?? [])].map(textOf).join(' ') || r.value, r])),
        });
      }
    }
    return fields;
  }

  /** Help text, placeholder and section title: what a person would read to understand the field. */
  function contextOf(el) {
    const section = el.closest('fieldset, section, [role="group"]');
    const title = section && [...section.querySelectorAll('legend, h1, h2, h3, h4')].find((t) => isShown(t));
    const parts = [byIds(el, 'aria-describedby'), el.placeholder, el.title, textOf(title)];
    return [...new Set(parts.filter(Boolean))].join(' | ').slice(0, 300);
  }

  function describe(key, field) {
    const [el] = field.elements;
    return {
      key,
      kind: field.kind,
      label: field.label,
      name: el.name ?? '',
      autocomplete: el.getAttribute('autocomplete') ?? '',
      options: [...field.options.keys()].slice(0, 400),
      maxLength: el.maxLength > 0 ? el.maxLength : null,
      context: contextOf(el),
    };
  }

  /** What this frame holds, so the background can pick the frame with the form. */
  function survey() {
    const frames = findAll('iframe')
      .filter(isShown)
      .map((f) => f.src)
      .filter((src) => /^https?:/.test(src) && new URL(src).origin !== location.origin);
    return { fields: readFields().size, frames };
  }

  // --- Writing to the page ---

  function setValue(el, value) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
    el.focus({ preventScroll: true });
    // Through the browser's own setter, so React and similar notice the change.
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    el.dispatchEvent(new FocusEvent('blur'));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
  }

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const comparable = (text) =>
    String(text)
      .replace(/[^\p{L}\p{N}@]+/gu, '')
      .toLowerCase();

  /** Writes one value. Returns false when the field was taken, gone, or refused it. */
  async function write(field, value) {
    const [el] = field.elements;
    // The user may have typed while the app was thinking.
    if (!el.isConnected || !isEmpty(field)) return false;
    if (field.kind === 'radio') {
      const radio = field.options.get(value);
      radio?.click();
      await pause(30);
      return !!radio?.checked;
    }
    if (field.kind === 'select') {
      const option = field.options.get(value);
      if (!option) return false;
      setValue(el, option.value);
      chosen.add(el);
      await pause(30);
      return el.value === option.value;
    }
    setValue(el, value);
    await pause(30);
    return comparable(el.value) === comparable(value);
  }

  function outline(field, color, style = 'solid') {
    const targets =
      field.kind === 'radio' ? [field.elements[0].closest('fieldset') ?? field.elements[0]] : field.elements;
    for (const el of targets) {
      el.style.outline = `2px ${style} ${color}`;
      el.style.outlineOffset = '2px';
      const clear = (event) => {
        if (!event.isTrusted) return;
        el.style.outline = '';
        el.removeEventListener('input', clear);
      };
      el.addEventListener('input', clear);
    }
  }

  /** What the user answered, as text, or '' when there is nothing to save. */
  function answerOf(field) {
    const [el] = field.elements;
    if (!el.isConnected || isEmpty(field)) return '';
    if (field.kind === 'radio') return [...field.options].find(([, radio]) => radio.checked)?.[0] ?? '';
    if (field.kind === 'select') return el.selectedOptions[0].text.replace(/\s+/g, ' ').trim();
    return field.kind === 'combobox' ? '' : (el.value ?? '').trim();
  }

  async function saveAnswer(key) {
    const field = fields.get(key);
    state.error = '';
    try {
      await ask({ type: 'form-save', question: field.label, answer: answerOf(field) });
      state.saved.add(key);
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    draw();
  }

  // Offers to save an answer once the user has written it.
  let redraw = 0;
  document.addEventListener(
    'input',
    (event) => {
      if (!event.isTrusted) return;
      clearTimeout(redraw);
      redraw = setTimeout(() => state && !state.busy && host?.isConnected && draw(), 300);
    },
    true,
  );

  // --- Filling ---

  async function ask(message) {
    const answer = await chrome.runtime.sendMessage(message);
    if (!answer?.ok) throw new Error(answer?.error ?? 'The app did not answer');
    return answer;
  }

  function leave(key, reason, hint) {
    const field = fields.get(key);
    if (!field) return;
    state.left.set(key, { label: field.label || 'Field without a label', reason, hint });
    outline(field, COLORS.needs);
  }

  async function apply(fills) {
    const written = [];
    for (const { key, value, check, source, unsure, about } of fills) {
      const field = fields.get(key);
      if (!field) continue;
      if (await write(field, value)) {
        written.push({ key, field, value });
        state.left.delete(key);
        state.open.delete(key);
        const reason = unsure && (about ? `It seems to ask for: ${about}` : 'The meaning is not clear');
        (unsure ? state.unsure : check ? state.check : state.filled).set(key, { label: field.label, source, reason });
        outline(field, check ? COLORS.check : COLORS.filled, unsure ? 'dashed' : 'solid');
      } else if (isEmpty(field)) {
        leave(key, 'the page did not accept the value', value.length <= 120 ? value : undefined);
      } else if (source !== 'draft') {
        state.check.set(key, { label: field.label, source });
        outline(field, COLORS.check);
      }
    }
    await recheck(written);
  }

  /** Some pages reformat or cut a value a moment later, such as phone boxes with a country code. */
  async function recheck(written) {
    await pause(300);
    for (const { key, field, value } of written) {
      const [el] = field.elements;
      if (field.kind === 'radio' || field.kind === 'select' || comparable(el.value) === comparable(value)) continue;
      state.filled.delete(key);
      state.check.delete(key);
      state.unsure.delete(key);
      leave(key, 'the page changed what was filled in', value.length <= 120 ? value : undefined);
    }
  }

  async function start({ jobId, jobTitle }) {
    if (state?.busy) return;
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    state = {
      jobId,
      jobTitle,
      busy: 'Filling…',
      error: '',
      filled: new Map(),
      check: new Map(),
      unsure: new Map(),
      left: new Map(),
      open: new Map(),
      reusable: new Set(),
      saved: new Set(),
      aiRule: false,
      kept: 0,
    };
    try {
      if (location.protocol !== 'https:' && !local) {
        throw new Error('This page is not secure (no https), so nothing was filled in');
      }
      readFields();
      state.aiRule = AI_RULE.test(document.body.innerText) || [...fields.values()].some((f) => AI_RULE.test(f.label));
      draw();
      const empty = [...fields].filter(([, field]) => isEmpty(field)).slice(0, 200);
      state.kept = fields.size - empty.length;
      const described = empty.map(([key, field]) => describe(key, field));
      if (described.length > 0) {
        const match = await ask({ type: 'form-match', jobId, fields: described });
        for (const { key, reason, hint } of match.left) leave(key, reason, hint);
        state.reusable = new Set(match.reusable);
        for (const key of match.open) state.open.set(key, { label: fields.get(key)?.label ?? '' });
        for (const key of match.unknown) leave(key, 'not a question the app knows');
        await apply(match.fills);

        const asked = described.filter((f) => match.open.includes(f.key) || match.unknown.includes(f.key));
        if (asked.length > 0) {
          state.busy = 'Working out the other fields…';
          draw();
          const { fills, about } = await ask({ type: 'form-recognize', fields: asked });
          await apply(fills);
          for (const item of about ?? []) {
            const field = fields.get(item.key);
            if (state.left.has(item.key) && field && isEmpty(field)) {
              leave(item.key, `seems to ask for: ${item.about}`, item.hint);
            }
          }
        }
      }
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  async function writeDrafts() {
    const questions = [...state.open]
      .slice(0, 10)
      .filter(([key]) => fields.has(key))
      .map(([key]) => describe(key, fields.get(key)));
    state.busy = 'Writing your answers. This can take a minute…';
    state.error = '';
    draw();
    try {
      const { answers } = await ask({ type: 'form-draft', jobId: state.jobId, questions });
      const drafts = [];
      for (const { key } of questions) {
        if (answers[key]) drafts.push({ key, value: answers[key], check: true, source: 'draft' });
        else {
          state.open.delete(key);
          leave(key, 'your CV does not answer this');
        }
      }
      await apply(drafts);
      // Anything still open was answered by the user meanwhile.
      for (const { key } of drafts) state.open.delete(key);
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  // --- Files ---

  const FILE_WORDS = {
    coverLetter: /cover|carta|motivation/i,
    resume: /resume|résumé|\bcv\b|curriculum|currículum|hoja de vida/i,
  };

  /** The upload box for a document, or null when it is not clear which one it is. */
  function fileInput(which) {
    const inputs = findAll('input[type="file"]').filter((el) => !el.disabled);
    const hints = (el) => `${labelOf(el)} ${el.name} ${el.id}`;
    const named = inputs.filter((el) => FILE_WORDS[which].test(hints(el)));
    if (named.length > 0) return named[0];
    const other = which === 'resume' ? 'coverLetter' : 'resume';
    return which === 'resume' && inputs.length === 1 && !FILE_WORDS[other].test(hints(inputs[0])) ? inputs[0] : null;
  }

  async function attach(which) {
    const label = which === 'resume' ? 'CV' : 'cover letter';
    state.busy = `Attaching your ${label}…`;
    state.error = '';
    draw();
    try {
      const input = fileInput(which);
      if (!input) throw new Error(`No upload box for the ${label} was found`);
      if (input.files.length > 0) throw new Error(`A file is already attached for the ${label}`);
      const file = (await ask({ type: 'form-files', jobId: state.jobId }))[which];
      if (!file) throw new Error(`No ${label} has been written for this job yet`);
      const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], file.name, { type: 'application/pdf' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      state.attached = { ...state.attached, [which]: file.name };
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  // --- Panel ---

  let host = null;
  let panel = null;

  function make(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    Object.assign(el, props);
    el.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return el;
  }

  /** A button only the user can press: the page cannot click it from a script. */
  function button(label, action, className = '') {
    const el = make('button', { type: 'button', textContent: label, className, disabled: !!state.busy });
    el.addEventListener('click', (event) => event.isTrusted && action());
    return el;
  }

  function goTo(key) {
    const el = fields.get(key)?.elements[0];
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  }

  function list(title, color, entries, savable = false) {
    if (entries.size === 0) return null;
    const rows = [...entries].map(([key, { label, reason, hint }]) => {
      const short = label.length > 90 ? `${label.slice(0, 88)}…` : label || 'Field without a label';
      return make(
        'li',
        {},
        button(short, () => goTo(key), 'link'),
        reason ? make('small', { textContent: hint ? `${reason} (${hint})` : reason }) : null,
        state.saved.has(key)
          ? make('small', { textContent: 'Saved for next time' })
          : savable && state.reusable.has(key) && answerOf(fields.get(key))
            ? button('Save this answer', () => saveAnswer(key), 'save')
            : null,
      );
    });
    const heading = make('h2', { textContent: `${title} (${entries.size})` });
    heading.style.color = color;
    return make('section', {}, heading, make('ul', {}, ...rows));
  }

  const STYLE = `
    :host { all: initial; }
    .box { position: fixed; z-index: 2147483647; right: 16px; bottom: 16px; width: 320px; max-height: 70vh; overflow: auto;
      background: #fff; color: #1a2233; border: 1px solid #c4cad3; border-radius: 10px; padding: 12px 14px;
      font: 14px/1.4 system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0,0,0,.25); box-sizing: border-box; }
    h1 { font-size: 15px; margin: 0; } h2 { font-size: 13px; margin: 10px 0 2px; }
    p { margin: 6px 0; } ul { margin: 0; padding: 0; list-style: none; } li { margin: 3px 0; }
    small { display: block; color: #5e6878; } .err { color: #b3261e; } .top { display: flex; justify-content: space-between; gap: 8px; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
    button { font: inherit; color: inherit; padding: 5px 10px; border: 1px solid #c4cad3; border-radius: 6px; background: #fff; cursor: pointer; }
    button:disabled { opacity: .55; cursor: default; }
    button.main { background: #2b4bd6; border-color: #2b4bd6; color: #fff; }
    button.save { font-size: 12px; padding: 2px 8px; margin: 2px 0; }
    button.link { border: 0; padding: 0; background: none; text-align: left; text-decoration: underline; }
  `;

  function draw() {
    if (!host?.isConnected) {
      host = document.createElement('div');
      panel = host.attachShadow({ mode: 'closed' });
      document.documentElement.append(host);
    }
    const attachButton = (which, label) =>
      state.attached?.[which]
        ? make('small', { textContent: `Attached: ${state.attached[which]}` })
        : fileInput(which)
          ? button(label, () => attach(which))
          : null;
    const done = state.filled.size + state.check.size + state.unsure.size;
    panel.replaceChildren(
      make('style', { textContent: STYLE }),
      make(
        'div',
        { className: 'box' },
        make(
          'div',
          { className: 'top' },
          make('h1', { textContent: 'Job matches' }),
          button('Close', () => host.remove(), 'link'),
        ),
        make('small', { textContent: state.jobTitle ? `For: ${state.jobTitle}` : 'No job chosen' }),
        make('p', {
          role: 'status',
          textContent:
            state.busy ||
            `${done} filled in${state.kept ? `, ${state.kept} already had something` : ''}. Read it all, then send it yourself.`,
        }),
        state.error ? make('p', { className: 'err', textContent: state.error }) : null,
        list('⚠ Not sure about these', COLORS.check, state.unsure, true),
        list('Check these', COLORS.check, state.check),
        list('Open questions', COLORS.check, state.open, true),
        state.aiRule && state.open.size > 0
          ? make('p', {
              className: 'err',
              textContent: 'This page has a rule about using AI in applications. Read it before using drafts.',
            })
          : null,
        state.open.size > 0
          ? make(
              'div',
              { className: 'row' },
              state.jobId
                ? button('Write drafts', writeDrafts, 'main')
                : make('small', { textContent: 'Choose the job in the extension to get drafts.' }),
            )
          : null,
        list('Needs you', COLORS.needs, state.left, true),
        make(
          'div',
          { className: 'row' },
          state.jobId ? attachButton('resume', 'Attach CV') : null,
          state.jobId ? attachButton('coverLetter', 'Attach cover letter') : null,
          button('Fill again', () => start({ jobId: state.jobId, jobTitle: state.jobTitle })),
        ),
      ),
    );
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type !== 'form-start') return;
    start(message);
    reply({ ok: true });
  });

  window.__jobMatchesForm = { survey };
  return survey();
})();
