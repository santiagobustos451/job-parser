// A form with blocks for past jobs, as built by older versions of a common list component.
const form = document.getElementById('form');
const MONTHS = 'Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split(' ');
const YEARS = Array.from({ length: 12 }, (_, i) => String(2015 + i));
const TOWNS = [...Array.from({ length: 300 }, (_, i) => `Town ${i + 1}`), 'Alta Testville', 'Testville'];
const AREAS = { Sistemas: ['Desarrollo', 'Soporte'], Ventas: ['Comercio'] };

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** Only a 2-pixel box with no role; the menu has no role either. */
function list(
  id,
  options,
  { placeholder = 'Seleccione una opción', value = '', several = false, onPick = () => {} } = {},
) {
  const input = el('input', { id, type: 'text' });
  input.setAttribute('aria-autocomplete', 'list');
  const shown = el('div');
  const container = el(
    'div',
    { className: 'ls-container' },
    el('div', { className: 'ls__control' }, shown, el('div', { className: 'ls__input' }, input)),
  );
  let menu = null;
  const show = (text) => {
    shown.textContent = text || placeholder;
    shown.className = text ? 'ls__single-value' : 'ls__placeholder';
  };
  const close = () => {
    menu?.remove();
    menu = null;
  };
  const open = () => {
    close();
    const words = input.value.toLowerCase();
    const items = options().filter((o) => o.toLowerCase().includes(words));
    menu = el(
      'div',
      { className: 'ls__menu' },
      ...items.map((text) => el('div', { className: 'ls__option', textContent: text })),
    );
    container.append(menu);
  };
  container.addEventListener('mousedown', (event) => event.target.closest('.ls__control') && open());
  container.addEventListener('click', (event) => {
    if (!event.target.matches('.ls__option')) return;
    if (several) {
      const choice = el('span', { className: 'ls__multi-value', textContent: event.target.textContent });
      shown.className = '';
      if (!shown.querySelector('span')) shown.textContent = '';
      shown.append(choice, ' ');
    } else show(event.target.textContent);
    input.value = '';
    close();
    onPick(event.target.textContent);
  });
  input.addEventListener('input', open);
  input.addEventListener('blur', () => {
    input.value = '';
    close();
  });
  show(value);
  return { container, input };
}

const field = (text, id, ...content) => el('div', {}, el('label', { textContent: text, htmlFor: id }), ...content);

function hiddenCopy() {
  const copy = el('textarea', { readOnly: true });
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = 'visibility:hidden;position:absolute;height:0';
  return copy;
}

function job(i, { company = '', title = '', month = '', text = '' } = {}) {
  const id = (part) => `posts.${i}.${part}`;
  const box = (part, value) => el('input', { id: id(part), name: id(part), type: 'text', value });
  const sub = list(id('subarea'), () => AREAS[area.chosen] ?? []);
  sub.input.disabled = true;
  const area = list(id('area'), () => Object.keys(AREAS), {
    onPick: (name) => {
      area.chosen = name;
      sub.input.disabled = false;
    },
  });
  const description = el('textarea', { maxLength: 400, value: text });
  const current = el('input', { type: 'checkbox', id: id('actual_job'), name: id('actual_job') });
  current.setAttribute('aria-label', 'checkbox');
  return el(
    'section',
    {},
    field('Puesto', id('job'), box('job', title)),
    field('Empresa', id('company'), box('company', company)),
    field('Área de trabajo', id('area'), area.container),
    field('Subárea', id('subarea'), sub.container),
    field(
      'Fecha de inicio',
      id('from_month'),
      list(id('from_month'), () => MONTHS, { placeholder: 'Mes', value: month }).container,
      list(id('from_year'), () => YEARS, { placeholder: 'Año' }).container,
    ),
    el('div', {}, current, el('span', { textContent: 'Actualmente trabajo aquí' })),
    el(
      'div',
      {},
      el('label', { textContent: 'Descripción' }),
      el('div', {}, description, el('span', { textContent: '0/400' })),
    ),
  );
}

// The first one is half filled in, as after a site's own CV import.
form.append(
  el('input', { type: 'file', id: 'photo', accept: '.jpg, .png' }),
  el('input', { type: 'file', id: 'cv', accept: '.pdf' }),
  field('Localidad', 'location.city', list('location.city', () => TOWNS).container),
  field(
    'Género',
    'gender',
    list('gender', () => ['Femenino', 'Masculino', 'No especificado'], { value: 'No especificado' }).container,
  ),
  // An empty label with an invisible character, help text below, and a hidden copy of the box.
  el(
    'div',
    {},
    el('p', { textContent: 'Describe a project you built.*' }),
    el(
      'div',
      {},
      el('label', { textContent: '\u200b' }),
      el('textarea', { id: 'project', placeholder: 'Enter' }),
      hiddenCopy(),
      el('small', { textContent: 'Only for some roles' }),
    ),
  ),
  el(
    'div',
    {},
    el('p', { textContent: 'Which tools have you used? (Select all that apply)*' }),
    list('tools', () => ['Hammer', 'Saw', 'Drill'], { several: true }).container,
  ),
  job(0, { company: 'Second Example', title: 'Tester', month: 'Agosto', text: 'Summary: a short text.' }),
  job(1),
);
