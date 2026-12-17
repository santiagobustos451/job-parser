import { api } from '../api.js';
import { errorNotice, fill, h, toast } from '../dom.js';

const FIELDS = [
  ['firstName', 'First name', 'Only needed when your full name has more than two words'],
  ['lastName', 'Last name', ''],
  ['github', 'GitHub link', ''],
  ['portfolio', 'Portfolio or website', ''],
  [
    'salaryUsd',
    'Expected monthly pay in US dollars',
    'Digits only, for example 1500. Questions about pay count as monthly unless they say otherwise',
  ],
  [
    'salaryArs',
    'Expected monthly pay in Argentine pesos',
    'Gross (en bruto), digits only. Used when a form in Spanish names no currency',
  ],
  ['noticePeriod', 'When you can start', 'For example: Immediately'],
  ['englishLevel', 'English level', 'For example: C2. Empty: taken from your CV'],
  [
    'euCitizenship',
    'EU citizenship',
    'For example: Italian. Mentioned in CVs and cover letters for jobs in Europe only',
  ],
];

/**
 * Questions asked again and again in 130 application forms from 38 companies
 * (Greenhouse, December 2026), most common first; the last ones are usual in
 * postings for Latin America. Those with their own field above are left out.
 */
const COMMON = [
  ['How did you hear about this job?', 'For example: LinkedIn'],
  ['Have you previously worked for this company?', 'Usually: No'],
  ['What is your current or most recent company?', ''],
  ['What is your current or most recent job title?', ''],
  ['How many years of professional experience do you have?', ''],
  ['How many years of experience do you have in software development?', ''],
  ['How many years of experience do you have in customer support?', ''],
  ['Are you willing to relocate?', ''],
  ['How do you use AI tools in your daily work?', 'A few sentences'],
  ['What is your time zone?', 'For example: UTC-3'],
  ['Can you work US business hours?', ''],
  ['Are you willing to work as an independent contractor?', ''],
  ['Are you willing to work from an office some days a week?', ''],
  ['Are you willing to travel for work?', ''],
  ['Do you have relatives or close friends working at this company?', 'Usually: No'],
  ['Do you have a non-compete or other agreement that limits where you can work?', ''],
  ['What is your strongest programming language?', ''],
  ['Which languages do you speak, and at what level?', ''],
  ['Do you have your own computer and a stable internet connection?', ''],
  // From 18 Argentine companies' forms on HiringRoom and from Cabify's.
  ['¿Cuál es tu disponibilidad horaria?', 'Por ejemplo: Full time'],
  ['¿Cuál es tu nivel de estudios?', 'Por ejemplo: Universitario en curso'],
  ['¿Tenés algún conocido o familiar en la empresa?', 'Normalmente: No'],
  ['¿Cuál es tu nacionalidad?', ''],
  ['¿Estás dispuesto/a a mudarte?', ''],
  ['¿Estás de acuerdo con un esquema de trabajo híbrido?', ''],
  ['¿Podés trabajar en turnos rotativos o nocturnos?', ''],
  ['¿Cuál es tu nivel de Excel?', ''],
];
const plain = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Editor for the answers the extension uses in application forms. */
export async function formAnswers() {
  const section = h('div', { class: 'stack' });
  let saved;
  try {
    saved = await api.getFormAnswers();
  } catch (error) {
    section.append(errorNotice(error));
    return section;
  }

  const inputs = new Map();
  const text = (name, label, help) => {
    const input = h('input', { type: 'text', value: saved[name] });
    inputs.set(name, input);
    return h('label', { class: 'field' }, h('span', null, label), input, help ? h('p', { class: 'help' }, help) : null);
  };

  const countries = h('input', { type: 'text', value: saved.workCountries.join(', ') });
  const list = h('div', { class: 'stack' });
  const rows = [];
  function addRow(question = '', answer = '') {
    const row = {
      question: h('input', { type: 'text', value: question, 'aria-label': 'Question' }),
      answer: h('textarea', { rows: 2, 'aria-label': 'Answer' }),
    };
    row.answer.value = answer;
    const box = h(
      'div',
      { class: 'stack' },
      h('label', { class: 'field' }, h('span', null, 'Question'), row.question),
      h('label', { class: 'field' }, h('span', null, 'Answer'), row.answer),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            onclick: () => {
              rows.splice(rows.indexOf(row), 1);
              box.remove();
            },
          },
          'Remove',
        ),
      ),
    );
    rows.push(row);
    list.append(box);
  }
  const known = new Set(saved.custom.map((c) => plain(c.question)));
  const common = COMMON.filter(([question]) => !known.has(plain(question))).map(([question, placeholder]) => ({
    question,
    input: h('textarea', { rows: 1, placeholder }),
  }));
  for (const { question, answer } of saved.custom) addRow(question, answer);

  const feedback = h('div');
  async function save() {
    const body = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
    body.workCountries = countries.value.split(',').map((c) => c.trim());
    const written = common.map(({ question, input }) => ({ question, answer: input.value.trim() }));
    body.custom = rows
      .map((row) => ({ question: row.question.value.trim(), answer: row.answer.value.trim() }))
      .filter((row) => row.question || row.answer)
      .concat(written.filter((row) => row.answer));
    try {
      // Keep answers saved from a form while this page was open.
      const listed = new Set([...saved.custom, ...body.custom].map((c) => plain(c.question)));
      const { custom } = await api.getFormAnswers();
      body.custom.push(...custom.filter((c) => !listed.has(plain(c.question))));
      saved = await api.putFormAnswers(body);
      fill(feedback);
      toast('Answers saved');
    } catch (error) {
      fill(feedback, errorNotice(error));
    }
  }

  fill(
    section,
    h(
      'p',
      { class: 'lead' },
      "The browser extension fills forms with your CV's contact details and these answers. Anything left empty here is left for you to fill in. Try it on a practice form: ",
      h('a', { href: '/practice/english.html', target: '_blank' }, 'English'),
      ', ',
      h('a', { href: '/practice/spanish.html', target: '_blank' }, 'Spanish'),
      ' or ',
      h('a', { href: '/practice/tricky.html', target: '_blank' }, 'tricky cases'),
      '. ',
      h('a', { href: '/practice/checklist.html', target: '_blank' }, 'Manual and checklist'),
      '.',
    ),
    ...FIELDS.map((field) => text(...field)),
    h(
      'label',
      { class: 'field' },
      h('span', null, 'Countries where you can work without a visa'),
      countries,
      h('p', { class: 'help' }, 'Separated by commas'),
    ),
    common.length > 0 ? h('h3', null, 'Common questions') : null,
    common.length > 0
      ? h(
          'p',
          { class: 'help' },
          'The ones that came up most in real application forms, in English and Spanish. Answer what you can; empty ones are ignored. Short answers work in both languages.',
        )
      : null,
    ...common.map(({ question, input }) => h('label', { class: 'field' }, h('span', null, question), input)),
    h('h3', null, 'Your saved questions'),
    h(
      'p',
      { class: 'help' },
      'Includes the ones you save from a form. The everyday model recognizes other wordings of the same question.',
    ),
    list,
    h('div', { class: 'row' }, h('button', { onclick: () => addRow() }, 'Add a question')),
    feedback,
    // Stays in view: the page is long.
    h('div', { class: 'savebar' }, h('button', { class: 'primary', onclick: save }, 'Save answers')),
  );
  return section;
}

export async function render(root) {
  const page = h('div', { class: 'page' }, h('h1', null, 'Form answers'));
  root.append(page);
  page.append(await formAnswers());
}
