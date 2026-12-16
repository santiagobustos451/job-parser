import { api } from '../api.js';
import { errorNotice, fill, h, toast } from '../dom.js';

const FIELDS = [
  ['firstName', 'First name', 'Only needed when your full name has more than two words'],
  ['lastName', 'Last name', ''],
  ['github', 'GitHub link', ''],
  ['portfolio', 'Portfolio or website', ''],
  ['salaryUsd', 'Expected monthly pay in US dollars', 'Digits only, for example 1500'],
  ['salaryArs', 'Expected monthly pay in Argentine pesos', 'Digits only'],
  ['noticePeriod', 'When you can start', 'For example: Immediately'],
  ['englishLevel', 'English level', 'For example: C2. Empty: taken from your CV'],
];

/** Editor for the answers the extension uses in application forms. */
export async function formAnswers() {
  const section = h('section', { class: 'block' });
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
  for (const { question, answer } of saved.custom) addRow(question, answer);

  const feedback = h('div');
  async function save() {
    const body = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
    body.workCountries = countries.value.split(',').map((c) => c.trim());
    body.custom = rows
      .map((row) => ({ question: row.question.value.trim(), answer: row.answer.value.trim() }))
      .filter((row) => row.question || row.answer);
    try {
      await api.putFormAnswers(body);
      fill(feedback);
      toast('Answers saved');
    } catch (error) {
      fill(feedback, errorNotice(error));
    }
  }

  section.append(
    h('h2', null, 'Answers for application forms'),
    h(
      'p',
      { class: 'help' },
      "The browser extension fills forms with your CV's contact details and these answers. Anything left empty here is left for you to fill in. Try it on a practice form: ",
      h('a', { href: '/practice/english.html', target: '_blank' }, 'English'),
      ', ',
      h('a', { href: '/practice/spanish.html', target: '_blank' }, 'Spanish'),
      ' or ',
      h('a', { href: '/practice/tricky.html', target: '_blank' }, 'tricky cases'),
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
    h('h3', null, 'Other questions'),
    h(
      'p',
      { class: 'help' },
      'Questions that come up often, such as "Are you comfortable working US hours?". The everyday model recognizes other wordings of the same question.',
    ),
    list,
    h(
      'div',
      { class: 'row' },
      h('button', { onclick: () => addRow() }, 'Add a question'),
      h('button', { class: 'primary', onclick: save }, 'Save answers'),
    ),
    feedback,
  );
  return section;
}
