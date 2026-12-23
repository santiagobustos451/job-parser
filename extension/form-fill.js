// Fills an application form with the user's saved details. Injected only when the
// user asks for it. It never ticks boxes, never changes a field that already has
// something in it, and presses none of the form's own buttons but "Add position" /
// "Add education", to make room for each past job and study in the CV.
(() => {
  if (window.__jobMatchesForm) return window.__jobMatchesForm.survey();

  const SKIP_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'range', 'color', 'search', 'password']);
  const TYPE_KIND = { email: 'email', tel: 'tel', url: 'url', number: 'number', date: 'date', month: 'date' };
  const PLACEHOLDER_OPTION = /^\W*(select|choose|please|pick|seleccion|eleg|elij|ninguna?$|none$|$)/i;
  /** What a list says when the page chose for a user who has not. */
  const NOT_SAID = /^\W*(no especificad[oa]|sin especificar|not specified|unspecified)\W*$/i;
  /** Forms that limit or forbid AI-written answers say so in a question or a note. */
  const AI_RULE =
    /\b(use of|using|usage of) (ai|artificial intelligence|chatgpt)\b(?=[^.?!]*\b(answers?|responses?|(this|your|my|the) application|disqualif\w+|prohibit\w+|not (allowed|permitted|accepted)|assessment|interview)\b)|\b(prohibit\w*|not allow\w*|forbid\w*|don't|do not|without|avoid|refrain from)\b[^.?!]{0,60}\b(use of|using|usage of|use) (ai|artificial intelligence|chatgpt)\b|\bai[\w -]{0,20}(usage|use|policy|attestation)\b|\bai[- ]generated\b|\bonly my own words\b|\buso de (la )?(ia|inteligencia artificial)\b/i;
  const COLORS = { filled: '#12805c', check: '#c77700', needs: '#b3261e', none: '#5e6878' };

  /** key -> { kind, label, elements, options: Map(text -> element), required } */
  const fields = new Map();
  const keys = new WeakMap();
  /** key -> which past job or degree a field is about; kept when the page is read again. */
  const notes = new Map();
  /** key -> the question the user gave a field the page labels badly or not at all. */
  const labels = new Map();
  /** The field the user last clicked into, for "Answer one field". */
  let lastField = null;
  let nextKey = 1;
  let state = null;
  /** Lists someone chose from, so their first option is a choice and not just the default. */
  const chosen = new WeakSet();
  /** Search lists the filler answered: many leave their text box empty. */
  const pickedLists = new WeakSet();
  document.addEventListener('change', (event) => event.isTrusted && chosen.add(event.composedPath()[0]), true);
  document.addEventListener(
    'focusin',
    (event) => {
      const el = event.composedPath()[0];
      // Not the focus the filler itself moves around while it works, nor the panel's own boxes.
      if (!event.isTrusted || state?.busy || !(el instanceof Element) || event.composedPath().includes(host)) return;
      if (!el.matches('input, select, textarea, [role="combobox"]')) return;
      lastField = el;
      // An open "Answer one field" box follows the field the user clicks into.
      const key = state?.one && keyAt(el);
      if (key && key !== state.one) {
        state.one = key;
        state.oneNote = '';
        draw();
      }
    },
    true,
  );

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

  const isList = (el) =>
    el.getAttribute('role') === 'combobox' || ['list', 'both'].includes(el.getAttribute('aria-autocomplete'));

  /** The visible frame of a styled list, whose real text box is only as wide as what is typed. */
  const frameOf = (el) =>
    el.getAttribute('role') === 'combobox'
      ? el.parentElement?.closest('[class*="control" i]')
      : isList(el)
        ? // Older styled lists only say they suggest values.
          el.parentElement?.closest('[class*="__control" i], [class*="-control" i]:not([class*="form-control" i])')
        : null;

  function textOf(el) {
    if (!el) return '';
    return cleanText(el.cloneNode(true));
  }

  /** Without its controls, nor the invisible characters some pages put in empty labels. */
  function cleanText(copy) {
    for (const inner of copy.querySelectorAll('input, select, textarea, button, script, style, svg, [aria-live]'))
      inner.remove();
    return copy.textContent
      .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** What `block` says before the field: its question, and not the help or errors under it. */
  function textBefore(block, el) {
    const range = document.createRange();
    range.setStart(block, 0);
    range.setEndBefore(el);
    return cleanText(range.cloneContents());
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
    // Above a styled list's own box, whose text is its placeholder or its choice.
    let block = frameOf(el)?.parentElement?.parentElement ?? el.parentElement;
    let below = '';
    for (let i = 0; block && i < 7; i++, block = block.parentElement) {
      const inside = [...block.querySelectorAll('input:not([type="hidden"]), select, textarea')];
      // Growing text boxes keep a hidden copy of themselves.
      if (inside.some((other) => !own.includes(other) && other.getAttribute('aria-hidden') !== 'true'))
        return sharedLabel(el, block, inside) || below;
      const label = [...block.querySelectorAll('label, legend, [class*="label" i], [class*="question" i]')].find(
        (l) => !own.some((o) => l.contains(o)) && textOf(l),
      );
      if (label) return textOf(label);
      // Not a counter such as "0/1000".
      const before = textBefore(block, frameOf(el) ?? el);
      if (before && el.type !== 'checkbox') return before;
      below ||= textOf(block).replace(/^\d+ ?\/ ?\d+$/, '');
      if (below && el.type === 'checkbox') return below;
    }
    return below;
  }

  /** "Start date" over a list for the month and another for the year. */
  function sharedLabel(el, block, inside) {
    const labels = [...block.querySelectorAll('label, legend')].filter((l) => textOf(l));
    return labels.length === 1 && inside.length <= 3 && inside.every(isList)
      ? `${textOf(labels[0])} ${placeholderOf(el)}`.trim()
      : '';
  }

  /**
   * A short title just before a field that shares its box with others, such as a heading over each
   * field of a section, or "Start date" over a date box whose placeholder says something else.
   */
  function headingBefore(el) {
    for (let at = el, up = 0; at && up < 3; up++, at = at.parentElement) {
      // Only from the field's own wrapper, while it holds nothing else to fill.
      if (up > 0 && at.querySelectorAll('input:not([type="hidden"]), select, textarea').length > 1) return '';
      let before = at.previousElementSibling;
      // Past empty dividers.
      for (let skip = 0; before && skip < 2 && !textOf(before); skip++) before = before.previousElementSibling;
      // Not a whole section's title, nor another field.
      if (
        !before ||
        before.matches('h1, h2, input, select, textarea') ||
        before.querySelector('input, select, textarea')
      )
        continue;
      const text = textOf(before).replace(/\s*\*$/, '');
      if (text && text.length <= 120) return text;
    }
    return '';
  }

  /** The text around a field, unless it is a whole section's worth and a heading sits right before the field. */
  function nearbyOrHeading(el) {
    const nearby = nearbyLabel(el, [el]);
    return (nearby.length > 120 && headingBefore(el)) || nearby || headingBefore(el);
  }

  const placeholderOf = (el) => el.placeholder || textOf(frameOf(el)?.querySelector('[class*="placeholder" i]'));

  /** "posts.0": the repeated block a field's name puts it in, or null. */
  const blockOf = (name) => /^(.*?[a-z])[.[\]_-]+\d{1,2}(?=[.[\]_-])/i.exec(name)?.[0] ?? null;

  /**
   * "work_history.0.company_name" for a field of a block that Angular repeats (Breezy's past jobs and
   * studies), which pages leave without a name: the list, which block, and the value it holds.
   */
  function repeatName(el) {
    const model = el.getAttribute('ng-model');
    const item = model && el.closest('[ng-repeat]');
    const [, variable, list] = /^\s*(\w+)\s+in\s+([\w.]+)/.exec(item?.getAttribute('ng-repeat') ?? '') ?? [];
    if (!variable || !model.startsWith(`${variable}.`)) return '';
    const repeat = item.getAttribute('ng-repeat');
    const index = [...item.parentElement.children].filter((c) => c.getAttribute('ng-repeat') === repeat).indexOf(item);
    return `${list.split('.').at(-1)}.${index}.${model.slice(variable.length + 1)}`;
  }

  /** The field's name, or the id some pages use as one. A nameless field takes its block's. */
  function nameOf(el) {
    if (el.name) return el.name;
    const repeated = repeatName(el);
    if (repeated) return repeated;
    if (/[a-z][.[]/i.test(el.id) || blockOf(el.id)) return /^react-select/.test(el.id) ? '' : el.id;
    for (let box = el.parentElement, i = 0; box && i < 8; i++, box = box.parentElement) {
      const others = [...box.querySelectorAll('input, select, textarea')]
        .map((o) => blockOf(o.name || o.id))
        .filter(Boolean);
      if (others.length > 0) return new Set(others).size === 1 ? `${others[0]}.text` : '';
    }
    return '';
  }

  function labelOf(el) {
    return (
      byIds(el, 'aria-labelledby') ||
      [...(el.labels ?? [])].map(textOf).filter(Boolean).join(' ') ||
      (GENERIC_NAME.test(el.getAttribute('aria-label') ?? '') ? '' : el.getAttribute('aria-label')) ||
      nearbyOrHeading(el) ||
      el.placeholder ||
      el.title ||
      ''
    ).slice(0, 600);
  }

  /** A list that takes several choices. */
  const ALL_THAT_APPLY =
    /\b(all that apply|(select|choose|check) (all|one or more|multiple)|todas las que|uno o mas|una o mas|varias opciones)\b/i;

  /** What some pages call every box. */
  const GENERIC_NAME = /^(checkbox|input|select|text|field|textarea)$/i;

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

  const choiceOf = (el) =>
    textOf(frameOf(el)?.querySelector('[class*="single-value" i], [class*="singleValue" i], [class*="multi-value" i]'));

  function isEmpty(field) {
    const [el] = field.elements;
    if (field.kind === 'radio') return field.elements.every((r) => !r.checked);
    if (field.kind === 'checkbox') return !el.checked;
    if (el instanceof HTMLSelectElement) return selectIsEmpty(el);
    if (field.kind === 'combobox') {
      if (pickedLists.has(el)) return false;
      // A choice shown beside the box, as many styled lists do.
      const choice = choiceOf(el);
      if (choice) return NOT_SAID.test(choice);
      if (!(el instanceof HTMLInputElement)) return !textOf(el) || PLACEHOLDER_OPTION.test(textOf(el));
    }
    return !(el.value ?? el.textContent ?? '').trim();
  }

  function readFields() {
    fields.clear();
    const radios = new Map();
    for (const el of findAll('input, select, textarea, [role="combobox"]:not(input):not(select)')) {
      // Lists that cannot be typed in have a read-only box.
      if (el.disabled || (el.readOnly && !(isList(el) && frameOf(el))) || SKIP_TYPES.has(el.type) || el.type === 'file')
        continue;
      if (el.type === 'radio' || el.type === 'checkbox') {
        // Styled choices hide the real input, so its label counts as well.
        if (!isShown(el) && ![...(el.labels ?? [])].some(isShown)) continue;
      } else if (!isShown(el)) {
        const frame = frameOf(el);
        if (!frame || !isShown(frame) || el.closest('[aria-hidden="true"], [inert]')) continue;
      }

      if (el.type === 'radio') {
        const owner = el.form ?? el.getRootNode();
        const groups = radios.get(owner) ?? radios.set(owner, new Map()).get(owner);
        const name = el.name || keyOf(el);
        groups.set(name, [...(groups.get(name) ?? []), el]);
        continue;
      }
      const kind =
        el instanceof HTMLSelectElement
          ? el.multiple
            ? 'combobox'
            : 'select'
          : isList(el)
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
    for (const [key, field] of fields) {
      Object.assign(field, notes.get(key), labels.has(key) ? { label: labels.get(key) } : null);
    }
    return fields;
  }

  /** Help text, placeholder and section title: what a person would read to understand the field. */
  function contextOf(el) {
    const section = el.closest('fieldset, section, [role="group"]');
    const title = section && [...section.querySelectorAll('legend, h1, h2, h3, h4')].find((t) => isShown(t));
    const parts = [byIds(el, 'aria-describedby'), el.placeholder, el.title, textOf(title)];
    return [...new Set(parts.filter((part) => part && !/^(select|seleccion\w*)\W*$/i.test(part)))]
      .join(' | ')
      .slice(0, 300);
  }

  /** The most characters a field takes: its own limit, or a counter beside it such as "0/1000". */
  function limitOf(el) {
    if (el.maxLength > 0) return el.maxLength;
    if (!(el instanceof HTMLTextAreaElement)) return null;
    const counter = /(?:^|\s)\d+ ?\/ ?(\d{2,5})(?:\s|$)/.exec(textOf(el.parentElement));
    return counter ? Number(counter[1]) : null;
  }

  function describe(key, field) {
    const [el] = field.elements;
    return {
      key,
      kind: field.kind,
      label: field.label,
      name: nameOf(el),
      autocomplete: el.getAttribute('autocomplete') ?? '',
      options: [...field.options.keys()].slice(0, 400),
      multiple: field.kind === 'combobox' && (el.multiple || field.multiple || ALL_THAT_APPLY.test(field.label)),
      maxLength: limitOf(el),
      context: [field.note, contextOf(el)].filter(Boolean).join(' | ').slice(0, 300),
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

  // --- Lists that open or search as you type ---

  const plain = (text) =>
    String(text)
      .normalize('NFD')
      .replace(/\p{M}+/gu, '')
      .replace(/[^\p{L}\p{N}+]+/gu, ' ')
      .toLowerCase()
      .trim();

  const press = (el, types) => {
    for (const type of types) {
      const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent;
      el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, button: 0 }));
    }
  };
  const pressKey = (el, key) => {
    for (const type of ['keydown', 'keyup']) {
      el.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true, composed: true }));
    }
  };

  /** The choices a list shows now: its own when it names them, else the only list that is open. */
  function shownOptions(el) {
    const root = el.getRootNode();
    const ids = `${el.getAttribute('aria-controls') ?? ''} ${el.getAttribute('aria-owns') ?? ''}`.split(/\s+/);
    const own = ids.map((id) => id && root.getElementById?.(id)).filter(Boolean);
    const boxes = own.length > 0 ? own : findAll('[role="listbox"]').filter(isShown);
    if (boxes.length !== 1) {
      // Older styled lists do not name their parts: the menu opens beside the box.
      const menu = frameOf(el)?.parentElement ?? null;
      return [...(menu?.querySelectorAll('[class*="__option"], [id^="react-select-"][id*="-option-"]') ?? [])].filter(
        (o) => isShown(o) && textOf(o) && !/--is-disabled/.test(String(o.className)),
      );
    }
    return [...boxes[0].querySelectorAll('[role="option"]')].filter(
      (o) => isShown(o) && textOf(o) && o.getAttribute('aria-disabled') !== 'true',
    );
  }

  async function waitForOptions(el, ms, accept = (options) => options.length > 0) {
    for (let waited = 0; ; waited += 60) {
      const options = shownOptions(el);
      if (accept(options) || waited >= ms) return options;
      await pause(60);
    }
  }

  function typeInto(el, text) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, text);
    el.dispatchEvent(new InputEvent('input', { data: text, inputType: 'insertText', bubbles: true, composed: true }));
  }

  function closeList(el) {
    pressKey(el, 'Escape');
    el.blur();
  }

  async function openList(el, ms) {
    el.focus({ preventScroll: true });
    press(el, ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
    let options = await waitForOptions(el, ms);
    if (options.length === 0) {
      pressKey(el, 'ArrowDown');
      options = await waitForOptions(el, 150);
    }
    return options;
  }

  /** What a closed list offers, so the app can choose. Empty for lists that only search. */
  async function peek(el) {
    const texts = (await openList(el, 250)).map(textOf);
    closeList(el);
    await pause(30);
    return texts.length <= 250 ? texts : [];
  }

  /** The option that says all of `value` ("Córdoba, Argentina"); the shortest when several do. */
  function bestOption(options, value) {
    const exact = options.find((o) => plain(textOf(o)) === plain(value));
    if (exact) return exact;
    const parts = value.split(',').map(plain).filter(Boolean);
    return options
      .filter((o) => parts.every((p) => ` ${plain(textOf(o))} `.includes(` ${p} `)))
      .sort((a, b) => textOf(a).length - textOf(b).length)[0];
  }

  /** The only option that is just the city of "Córdoba, Argentina", for lists that name no country. */
  function firstPartOption(options, value) {
    const part = plain(value.split(',')[0]);
    const same = options.filter((o) => plain(textOf(o)) === part);
    return same.length === 1 ? same[0] : undefined;
  }

  /** Opens the list, searches for the value and presses its option. False, and left empty, when it is not there. */
  async function choose(el, value) {
    let option = bestOption(await openList(el, 250), value);
    const canType = el instanceof HTMLInputElement && !el.readOnly;
    if (!option && canType) {
      typeInto(el, value.split(',')[0].trim());
      // Searches answer after a moment; old results may show until then.
      const find = (options) => bestOption(options, value) ?? firstPartOption(options, value);
      option = find(await waitForOptions(el, 3000, (options) => !!find(options)));
    }
    if (option) {
      // Lists that take new values offer them as 'Create "…"'.
      const wanted = plain(textOf(option)).replace(/^(create|crear|add|agregar|anadir) (?=.)/, '');
      press(option, ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
      await pause(150);
      // Some lists show the choice in the box, others beside it.
      const around = frameOf(el) ?? el.parentElement;
      const shows = [el.value ?? '', textOf(el), textOf(around)].map(plain);
      if (shows.some((text) => text && (text.includes(wanted) || wanted.startsWith(text)))) {
        pickedLists.add(el);
        el.blur();
        return true;
      }
    }
    if (canType && el.value) typeInto(el, '');
    closeList(el);
    return false;
  }

  /** Writes one value. Returns false when the field was taken, gone, or refused it. */
  async function write(field, value, replace = false) {
    const [el] = field.elements;
    // The user may have typed while the app was thinking.
    if (!el.isConnected || (!replace && !isEmpty(field))) return false;
    if (field.kind === 'radio') {
      const radio = field.options.get(value);
      radio?.click();
      await pause(30);
      return !!radio?.checked;
    }
    if (field.kind === 'combobox' && el instanceof HTMLSelectElement) {
      const wanted = [value].flat().map(plain);
      for (const o of el.options) if (wanted.includes(plain(o.text))) o.selected = true;
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      return el.selectedOptions.length > 0;
    }
    if (field.kind === 'combobox') {
      let done = false;
      for (const one of [value].flat()) done = (await choose(el, one)) || done;
      return done;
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
      field.kind === 'radio'
        ? [field.elements[0].closest('fieldset') ?? field.elements[0]]
        : field.elements.map((el) => frameOf(el) ?? el);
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

  /** What a field shows, lists included. */
  const shownIn = (field) =>
    (field.kind === 'combobox' && choiceOf(field.elements[0])) || (field.kind === 'checkbox' ? '' : answerOf(field));

  /** Its label, and which past job it is about when several blocks ask the same. */
  const titleOf = (field) => (field.short ? `${field.label} · ${field.short}` : field.label);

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
      // Typing in the panel's own boxes must not redraw it and empty them.
      if (!event.isTrusted || event.composedPath().includes(host)) return;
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
    state.left.set(key, { label: titleOf(field) || 'Field without a label', reason, hint });
    outline(field, COLORS.needs);
  }

  async function apply(fills, replace = false) {
    const written = [];
    for (const [i, { key, value, check, source, unsure, about }] of fills.entries()) {
      const field = fields.get(key);
      if (!field) continue;
      if (fills.length > 10 && i % 5 === 0) {
        state.busy = `Filling ${i + 1} of ${fills.length}…`;
        draw();
      }
      if (await write(field, value, replace)) {
        written.push({ key, field, value });
        state.left.delete(key);
        state.open.delete(key);
        state.wrong.delete(key);
        state.written.delete(key);
        const reason = unsure && (about ? `It seems to ask for: ${about}` : 'The meaning is not clear');
        (unsure ? state.unsure : check ? state.check : state.filled).set(key, {
          label: titleOf(field),
          source,
          reason,
        });
        outline(field, check ? COLORS.check : COLORS.filled, unsure ? 'dashed' : 'solid');
      } else if (isEmpty(field)) {
        leave(
          key,
          field.kind === 'combobox' ? 'not found in this list' : 'the page did not accept the value',
          String(value).length <= 120 ? String(value) : undefined,
        );
      } else if (source !== 'draft') {
        state.check.set(key, { label: titleOf(field), source });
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
      if (['radio', 'select', 'combobox'].includes(field.kind) || comparable(el.value) === comparable(value)) continue;
      // Boxes with their own country code want the number without it.
      const local = /^\+\d{1,3} (.+)$/.exec(value)?.[1];
      if (local) {
        setValue(el, local);
        await pause(300);
        if (comparable(el.value).endsWith(comparable(local))) {
          state.filled.delete(key);
          state.check.delete(key);
          state.unsure.set(key, {
            label: field.label,
            reason: 'Written without the country code: check the code beside it',
          });
          outline(field, COLORS.check, 'dashed');
          continue;
        }
      }
      state.filled.delete(key);
      state.check.delete(key);
      state.unsure.delete(key);
      leave(key, 'the page changed what was filled in', value.length <= 120 ? value : undefined);
    }
  }

  /** One round for these fields: what code alone can place, then what the everyday model works out. */
  async function work(empty, replace = false) {
    const asking = new Set(empty.map(([key]) => key));
    for (const [, field] of empty.slice(0, 100)) {
      const [el] = field.elements;
      if (field.kind !== 'combobox' || el instanceof HTMLSelectElement) continue;
      field.options = new Map((await peek(el)).map((text) => [text, el]));
    }
    const filled = [...fields]
      .filter(([key, field]) => blockOf(nameOf(field.elements[0])) && !isEmpty(field) && !asking.has(key))
      .map(([key, field]) => ({
        key,
        name: nameOf(field.elements[0]),
        label: field.label,
        value: shownIn(field).slice(0, 300),
      }))
      .filter((f) => f.value)
      .slice(0, 200);
    const match = await ask({
      type: 'form-match',
      jobId: state.jobId,
      fields: empty.map(([key, field]) => describe(key, field)),
      filled,
    });
    if (!match.notes) {
      state.error =
        'The app is an older version than this extension. Press Stop, then Start in its window, and fill again';
    }
    for (const { key, short, note } of match.notes ?? []) {
      const field = fields.get(key);
      if (!field) continue;
      notes.set(key, { short, note });
      Object.assign(field, { short, note });
      if (state.written.has(key)) state.written.get(key).label = titleOf(field);
    }
    for (const { key, value } of match.wrong ?? []) {
      const field = fields.get(key);
      state.wrong.set(key, { label: titleOf(field), reason: `${shownIn(field)}; your CV says ${value}`, value });
      outline(field, COLORS.needs, 'dashed');
    }
    for (const { key, reason, hint } of match.left) leave(key, reason, hint);
    for (const key of match.reusable ?? []) state.reusable.add(key);
    for (const key of match.open) state.open.set(key, { label: titleOf(fields.get(key)) });
    for (const key of match.unknown) leave(key, 'not a question the app knows');
    await apply(match.fills, replace);

    // A past job's description is for the writing model, not a question to work out.
    const asked = empty
      .filter(([key, f]) => match.unknown.includes(key) || (match.open.includes(key) && !f.note))
      .map(([key, field]) => describe(key, field));
    if (asked.length > 0) {
      state.busy = 'Working out the other fields…';
      draw();
      const { fills, about } = await ask({ type: 'form-recognize', fields: asked });
      await apply(fills, replace);
      for (const item of about ?? []) {
        const field = fields.get(item.key);
        if (state.left.has(item.key) && field && isEmpty(field)) {
          if (item.someoneElse) {
            state.left.delete(item.key);
            state.others.set(item.key, { label: field.label });
            outline(field, COLORS.none);
            continue;
          }
          leave(item.key, `seems to ask for: ${item.about}`, item.hint);
        }
      }
    }
    return match;
  }

  // --- Room for every past job and study ---

  const GROUP_WORDS = {
    experience:
      /\b(experienc\w*|employment|work\w*|jobs?|positions?|posici[oó]n\w*|puestos?|empleos?|trabajos?|laboral\w*)\b/i,
    education: /\b(educa\w*|stud\w*|estudios?|schools?|escuelas?|degrees?|formaci[oó]n|acad[eé]mic\w*)\b/i,
  };
  /** Buttons that only add an empty block to fill: "Add position", "+ Añadir educación". */
  const ADD = /^\W*(\+\s*)?(add|añadir|anadir|agregar|sumar)\b/i;

  /** Which group a list's name belongs to ("work_history" -> experience), or null. */
  function groupOfBlock(block) {
    const list = block.replace(/[._-]?\d+$/, '').replace(/[_.-]+/g, ' ');
    if (/\blanguages?|idiomas?\b/i.test(list)) return null;
    return Object.keys(GROUP_WORDS).find((group) => GROUP_WORDS[group].test(list)) ?? null;
  }

  /** The form's own "add another" buttons, by group. Never a button that sends the form. */
  function addButtons() {
    const found = { experience: [], education: [] };
    for (const el of findAll('a, button, [role="button"]')) {
      if (host?.contains(el) || !isShown(el) || el.disabled || el.closest('[aria-disabled="true"]')) continue;
      if (el.matches('button') && (el.type === 'submit' || (!el.getAttribute('type') && el.form))) continue;
      const text = textOf(el) || el.getAttribute('aria-label') || '';
      if (!ADD.test(text) || text.length > 60) continue;
      // The button's words, else the title of the part of the form it sits in.
      let about = text;
      for (let box = el.parentElement, i = 0; box && i < 3 && !groupOf(about); i++, box = box.parentElement) {
        about = textOf(box.querySelector('h2, h3, h4, legend, label')) || about;
      }
      const group = groupOf(about);
      if (group) found[group].push(el);
    }
    return found;
  }
  const groupOf = (text) => Object.keys(GROUP_WORDS).find((group) => GROUP_WORDS[group].test(text)) ?? null;

  /** Presses each group's add button until the form has a block for every entry in the CV. */
  async function addEntries(entries) {
    let added = 0;
    for (const [group, buttons] of Object.entries(addButtons())) {
      // Two add buttons for one group: unclear which to press, so neither.
      if (buttons.length !== 1) continue;
      const blocks = () =>
        new Set(
          [...readFields().values()]
            .map((field) => blockOf(nameOf(field.elements[0])))
            .filter((block) => block && groupOfBlock(block) === group),
        ).size;
      const wanted = Math.min(entries?.[group] ?? 0, 8);
      for (let have = blocks(), tries = 0; have < wanted && tries < wanted; tries++) {
        buttons[0].click();
        await pause(250);
        const now = blocks();
        // The button did not add a block this extension can tell apart: stop pressing it.
        if (now <= have) break;
        added += now - have;
        have = now;
      }
    }
    return added;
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
      others: new Map(),
      open: new Map(),
      /** Dates that differ from the CV, with the right value; changed only when the user asks. */
      wrong: new Map(),
      /** Texts that were already there, for instance from the site's own CV import. */
      written: new Map(),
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
      state.kept = [...fields.values()].filter((field) => !isEmpty(field)).length;
      state.aiRule = AI_RULE.test(document.body.innerText) || [...fields.values()].some((f) => AI_RULE.test(f.label));
      draw();
      for (const [key, field] of fields) {
        const text = field.kind === 'textarea' ? answerOf(field) : '';
        if (text) state.written.set(key, { label: field.label, reason: `${text.slice(0, 70)}…` });
      }
      // Some lists open only once another is answered, such as a city after its province.
      const seen = new Set();
      for (let pass = 0; pass < 3; pass++) {
        if (pass > 0) readFields();
        const empty = [...fields].filter(([key, field]) => !seen.has(key) && isEmpty(field)).slice(0, 200);
        if (empty.length === 0 && (pass > 0 || fields.size === 0)) break;
        for (const [key] of empty) seen.add(key);
        const match = await work(empty);
        // Forms that add a block per past job or study: one for each in the CV, filled on the next pass.
        if (pass === 0 && match?.entries) {
          state.busy = 'Adding room for your past jobs and studies…';
          draw();
          state.added = await addEntries(match.entries);
        }
      }
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  async function correctDates() {
    const fills = [...state.wrong].map(([key, { value }]) => ({ key, value, source: 'profile', check: false }));
    state.busy = 'Correcting the dates…';
    state.error = '';
    draw();
    try {
      await apply(fills, true);
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  /** Drafts for empty questions, or new texts in place of the ones in `chosenKeys`. */
  async function writeDrafts(chosenKeys = null, pointer = '') {
    const questions = [...(chosenKeys ?? state.open.keys())]
      .filter((key) => fields.has(key))
      .slice(0, 10)
      .map((key) => {
        const field = fields.get(key);
        return {
          ...describe(key, field),
          about: field.note,
          // A rewrite the user asked for: what to change, and the text it is about.
          ...(pointer ? { instruction: pointer, current: answerOf(field).slice(0, 6000) } : {}),
        };
      });
    state.redo = null;
    typed.redo = '';
    state.busy = 'Writing your answers. This can take a minute…';
    state.error = '';
    draw();
    try {
      const { answers } = await ask({
        type: 'form-draft',
        jobId: state.jobId,
        questions,
        language: document.documentElement.lang,
      });
      const drafts = [];
      for (const { key } of questions) {
        if (answers[key]) drafts.push({ key, value: answers[key], check: true, source: 'draft' });
        else if (!chosenKeys) {
          state.open.delete(key);
          leave(key, 'your CV does not answer this');
        }
      }
      await apply(drafts, !!chosenKeys);
      if (chosenKeys && drafts.length < questions.length) {
        state.error = pointer
          ? 'The text was left as it was: your CV does not cover what you asked for'
          : questions.every(({ key }) => isEmpty(fields.get(key)))
            ? 'Nothing was written: your CV does not answer this'
            : 'Some texts were left as they were: your CV does not cover them';
      }
      // Anything still open was answered by the user meanwhile.
      for (const { key } of drafts) state.open.delete(key);
    } catch (error) {
      state.error = String(error?.message ?? error);
    }
    state.busy = '';
    draw();
  }

  // --- One field, with the question the user gives ---

  /** The key of the field this element belongs to, if the filler knows it. */
  const keyAt = (el) => [...fields].find(([, f]) => f.elements.includes(el))?.[0] ?? null;

  /** Opens the box for the field the user last clicked into. */
  function pickField() {
    readFields();
    const key = lastField?.isConnected ? keyAt(lastField) : null;
    state.one = key;
    state.oneNote = '';
    state.redo = null;
    typed.one = '';
    refocus = 'one';
    state.error = key ? '' : 'Click into the answer box on the page first, then press "Answer one field…"';
    draw();
  }

  /** Fills one field as if the page had asked `label`: same steps as the whole form, then a draft. */
  async function answerOne(key, label) {
    const field = fields.get(key);
    const groups = [state.filled, state.check, state.unsure, state.left, state.others, state.open, state.written];
    state.one = null;
    typed.one = '';
    state.error = '';
    state.busy = 'Answering that field…';
    draw();
    try {
      labels.set(key, label);
      field.label = label;
      for (const group of [...groups, state.wrong, state.saved, state.reusable]) group.delete(key);
      for (const el of field.elements) (frameOf(el) ?? el).style.outline = '';
      const match = await work([[key, field]], true);
      const done = [state.filled, state.check, state.unsure].some((group) => group.has(key));
      // A question no rule or saved answer covers still gets a draft: the user asked for one.
      const toWrite =
        !done &&
        ['text', 'textarea'].includes(field.kind) &&
        (state.open.has(key) || (match.unknown.includes(key) && state.left.has(key)));
      if (toWrite && !state.jobId) {
        state.error = 'A written answer needs a job: choose it in the extension, fill again and try once more';
      } else if (toWrite) {
        await writeDrafts([key]);
      } else if (!done) {
        const why = state.others.has(key) ? "it asks for someone else's details" : state.left.get(key)?.reason;
        state.error = `Nothing was filled in: ${why ?? 'the app has no answer for this'}`;
      }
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
    // Boxes that only take pictures are for a photo.
    const inputs = findAll('input[type="file"]').filter(
      (el) =>
        !el.disabled && !(el.accept && el.accept.split(',').every((t) => /image\/|\.(jpe?g|png|webp|gif)/i.test(t))),
    );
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
  /** What Ctrl+Enter does in the panel's text box that has the cursor. */
  let sendBox = null;
  /** What is typed in the panel's text boxes, kept while the panel is drawn again. */
  const typed = { one: '', redo: '' };
  /** The text box that gets the cursor at the next drawing. */
  let refocus = null;

  // Keys and mouse presses in the panel never reach the page. From outside the panel does not
  // look like a text box, so pages take the letters as shortcuts, or cancel the press that
  // would put the cursor in it. Clicks go on: the panel's buttons listen to them.
  const SHIELDED = ['keydown', 'keypress', 'keyup', 'pointerdown', 'mousedown', 'pointerup', 'mouseup'];
  for (const type of [...SHIELDED, 'selectstart', 'touchstart', 'touchend', 'focusin']) {
    window.addEventListener(
      type,
      (event) => {
        if (!host || !event.composedPath().includes(host)) return;
        event.stopPropagation();
        if (type === 'keydown' && event.key === 'Enter' && (event.ctrlKey || event.metaKey) && event.isTrusted) {
          sendBox?.();
        }
      },
      true,
    );
  }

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

  /** A text box of the panel. It keeps its text, and the cursor if it had it, when the panel is drawn again. */
  function textBox(id, label, props, send) {
    const box = make('textarea', { rows: 3, ...props, value: typed[id] });
    box.setAttribute('aria-label', label);
    box.dataset.box = id;
    box.addEventListener('input', () => (typed[id] = box.value));
    box.addEventListener('focus', () => (sendBox = send));
    if (refocus === id) setTimeout(() => box.focus(), 0);
    return box;
  }

  /** The box where the user says what a written answer should change. */
  function redoBox(key) {
    const send = () => {
      const text = typed.redo.trim();
      if (text) writeDrafts([key], text);
      else pointer.focus();
    };
    const pointer = textBox(
      'redo',
      'What should change in this answer',
      { maxLength: 500, placeholder: 'For example: talk about my other project instead' },
      send,
    );
    return make(
      'div',
      { className: 'redo' },
      pointer,
      make(
        'div',
        { className: 'row' },
        button('Write it again', send, 'main'),
        button('Cancel', () => {
          state.redo = null;
          typed.redo = '';
          draw();
        }),
      ),
    );
  }

  /** The box where the user gives the question of the field they clicked into. */
  function oneBox(key) {
    const field = fields.get(key);
    const send = () => {
      const text = typed.one.replace(/\s+/g, ' ').trim();
      if (text) return answerOne(key, text);
      // Said in the box itself: the top of the panel may be out of sight.
      state.oneNote = 'Paste or type the question first';
      refocus = 'one';
      draw();
    };
    const question = textBox(
      'one',
      'The question this field answers',
      { maxLength: 600, placeholder: 'Paste or type the question, for example: Why do you want this job?' },
      send,
    );
    const name = titleOf(field);
    return make(
      'section',
      { className: 'redo' },
      make('h2', { textContent: 'Answer one field' }),
      make('small', {
        textContent: name
          ? `${labels.has(key) ? 'You called it' : 'The page calls it'}: ${name.length > 90 ? `${name.slice(0, 88)}…` : name}`
          : 'The page gives this field no label.',
      }),
      isEmpty(field) ? null : make('small', { textContent: 'What is in the field now will be replaced.' }),
      question,
      state.oneNote ? make('small', { className: 'err', textContent: state.oneNote }) : null,
      make(
        'div',
        { className: 'row' },
        button('Answer it', send, 'main'),
        button('Cancel', () => {
          state.one = null;
          draw();
        }),
      ),
    );
  }

  function list(title, color, entries, savable = false) {
    if (entries.size === 0) return null;
    const rows = [...entries].map(([key, { label, reason, hint, source }]) => {
      // Texts the model wrote, or that it may rewrite, can be changed with a pointer.
      const redoable =
        !!state.jobId &&
        (source === 'draft' || entries === state.written) &&
        fields.has(key) &&
        !!answerOf(fields.get(key));
      const short = label.length > 90 ? `${label.slice(0, 88)}…` : label || 'Field without a label';
      return make(
        'li',
        {},
        button(short, () => goTo(key), 'link'),
        reason ? make('small', { textContent: hint ? `${reason} (${hint})` : reason }) : null,
        hint ? button('Copy', () => navigator.clipboard.writeText(hint), 'save') : null,
        state.saved.has(key)
          ? make('small', { textContent: 'Saved for next time' })
          : savable && state.reusable.has(key) && answerOf(fields.get(key))
            ? button('Save this answer', () => saveAnswer(key), 'save')
            : null,
        state.redo === key
          ? redoBox(key)
          : redoable
            ? button(
                'Change it…',
                () => {
                  state.redo = key;
                  typed.redo = '';
                  refocus = 'redo';
                  draw();
                },
                'save',
              )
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
    textarea { font: inherit; color: inherit; width: 100%; box-sizing: border-box; margin-top: 4px; padding: 5px 7px;
      border: 1px solid #c4cad3; border-radius: 6px; background: #fff; resize: vertical; }
    .redo .row { margin: 4px 0 8px; }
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
    sendBox = null;
    // Drawing again, for instance while the user types in the page, keeps the place and the cursor.
    refocus ??= panel.activeElement?.dataset.box ?? null;
    const top = state.one || state.redo ? (panel.querySelector('.box')?.scrollTop ?? 0) : 0;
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
        state.added && !state.busy
          ? make('p', {
              textContent: `Added ${state.added} ${state.added === 1 ? 'block' : 'blocks'} for your past jobs and studies, with the form's own Add buttons.`,
            })
          : null,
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
                ? button('Write drafts', () => writeDrafts(), 'main')
                : make('small', { textContent: 'Choose the job in the extension to get drafts.' }),
            )
          : null,
        list('Different from your CV', COLORS.needs, state.wrong),
        state.wrong.size > 0
          ? make('div', { className: 'row' }, button("Use my CV's dates", correctDates, 'main'))
          : null,
        list('Already written here', COLORS.check, state.written),
        state.written.size > 0 && state.jobId
          ? make(
              'div',
              { className: 'row' },
              button(`Rewrite ${state.written.size === 1 ? 'it' : 'them'} for this job`, () =>
                writeDrafts([...state.written.keys()]),
              ),
            )
          : null,
        list('Needs you', COLORS.needs, state.left, true),
        list("Other people's details, left empty", COLORS.none, state.others),
        state.one && fields.has(state.one) ? oneBox(state.one) : null,
        make(
          'div',
          { className: 'row' },
          state.jobId ? attachButton('resume', 'Attach CV') : null,
          state.jobId ? attachButton('coverLetter', 'Attach cover letter') : null,
          button('Fill again', () => start({ jobId: state.jobId, jobTitle: state.jobTitle })),
          state.one ? null : button('Answer one field…', pickField),
        ),
      ),
    );
    panel.querySelector('.box').scrollTop = top;
    refocus = null;
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type !== 'form-start') return;
    start(message);
    reply({ ok: true });
  });

  window.__jobMatchesForm = { survey };
  return survey();
})();
