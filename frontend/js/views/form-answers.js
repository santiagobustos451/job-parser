import { api } from '../api.js';
import { errorNotice, fill, h, tabStrip, toast } from '../dom.js';

/** The fixed answers: name, label, help, and the section they show in. */
const FIELDS = [
  ['firstName', 'First name', 'Only needed when your full name has more than two words', 'you'],
  ['lastName', 'Last name', '', 'you'],
  ['github', 'GitHub link', '', 'you'],
  ['portfolio', 'Portfolio or website', '', 'you'],
  ['englishLevel', 'English level', 'For example: C2. Empty: taken from your CV', 'you'],
  [
    'salaryUsd',
    'Expected monthly pay in US dollars',
    'Digits only, for example 1500. Questions about pay count as monthly unless they say otherwise',
    'pay',
  ],
  [
    'salaryArs',
    'Expected monthly pay in Argentine pesos',
    'Gross (en bruto), digits only. Used when a form in Spanish names no currency',
    'pay',
  ],
  ['noticePeriod', 'When you can start', 'For example: Immediately', 'pay'],
  [
    'euCitizenship',
    'EU citizenship',
    'For example: Italian. Mentioned in CVs and cover letters for jobs in Europe only',
    'where',
  ],
];

/** The fixed answers come in three groups, side by side when there is room. */
const GROUPS = [
  ['you', 'About you'],
  ['pay', 'Pay and start'],
  ['where', 'Where you can work'],
];

const SECTIONS = [
  [
    'details',
    'Your details',
    'The browser extension fills application forms with your CV’s contact details and these answers. Anything left empty here is left for you to fill in.',
  ],
  [
    'questions',
    'Your questions',
    'Includes the ones you save from a form. The everyday model recognizes other wordings of the same question.',
  ],
  [
    'suggested',
    'Suggested questions',
    'The ones that came up most in real application forms. Answer what you can; empty ones are ignored, and short answers work in both languages. Answered ones move to Your questions when you save.',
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

/** A text box as tall as what is written in it. */
function fit(area) {
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight + 2}px`;
}

/**
 * The answers the extension uses in application forms: one section at a time,
 * with how much of each is filled in, and one Save for all of them.
 */
export async function render(root) {
  const page = h('div', { class: 'page wide' });
  root.append(page);
  let saved;
  try {
    saved = await api.getFormAnswers();
  } catch (error) {
    fill(page, h('h1', null, 'Form answers'), errorNotice(error));
    return;
  }

  let open = 'details';
  let dirty = false;
  /** Set by draw(): sends what is on the screen. */
  let save = async () => {};
  const status = h('span', { class: 'help savestate', role: 'status' });
  const saveButton = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Save answers');
  const feedback = h('div', { class: 'workalert' });
  const body = h('div', { class: 'workbody' });

  function setDirty(value) {
    dirty = value;
    status.textContent = dirty ? 'Not saved' : 'Saved';
    status.classList.toggle('unsaved', dirty);
    saveButton.disabled = !dirty;
  }

  /** Builds every section from the saved answers. */
  function draw() {
    const inputs = new Map();
    /** A label and its help on the left, the box to write in on the right. */
    const line = (label, help, control) =>
      h(
        'div',
        { class: 'qa' },
        h('div', { class: 'q' }, h('label', { for: control.id }, label), help ? h('p', { class: 'help' }, help) : null),
        control,
      );
    const field = (label, help, input) =>
      h('label', { class: 'field' }, h('span', null, label), input, help ? h('p', { class: 'help' }, help) : null);
    const text = ([name, label, help]) => {
      const input = h('input', { type: 'text', value: saved[name] });
      inputs.set(name, input);
      return field(label, help, input);
    };
    const countries = h('input', { type: 'text', value: saved.workCountries.join(', ') });
    /** The boxes of each group, to count the filled ones. */
    const boxes = {};
    const filled = {};
    const group = ([id, title]) => {
      const fields = FIELDS.filter((entry) => entry[3] === id).map(text);
      boxes[id] = FIELDS.filter((entry) => entry[3] === id).map(([name]) => inputs.get(name));
      if (id === 'where') {
        fields.unshift(field('Countries where you can work without a visa', 'Separated by commas', countries));
        boxes[id].unshift(countries);
      }
      filled[id] = h('span', { class: 'count' });
      return h(
        'section',
        { class: 'group' },
        h('div', { class: 'grouphead' }, h('h3', null, title), filled[id]),
        fields,
      );
    };

    // ---- Your questions ----
    const list = h('div', { class: 'qalist' });
    const none = h(
      'p',
      { class: 'help' },
      'No saved questions yet. Add one, answer a suggested one, or save one from a form with the extension.',
    );
    const rows = [];
    function addRow(question = '', answer = '', at = rows.length) {
      const row = {
        question: h('textarea', {
          rows: 1,
          class: 'asked',
          placeholder: 'Question, as a form asks it',
          'aria-label': 'Question',
          // A question is one line: Enter goes on to its answer.
          onkeydown: (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            row.answer.focus();
          },
        }),
        answer: h('textarea', { rows: 1, placeholder: 'Your answer', 'aria-label': 'Answer' }),
      };
      row.question.value = question;
      row.answer.value = answer;
      row.box = h(
        'div',
        { class: 'qa own' },
        row.question,
        row.answer,
        h(
          'button',
          {
            type: 'button',
            class: 'x',
            'aria-label': 'Remove this question',
            title: 'Remove this question',
            onclick: () => {
              const was = rows.indexOf(row);
              rows.splice(was, 1);
              row.box.remove();
              changed();
              if (!row.question.value.trim() && !row.answer.value.trim()) return;
              toast('Question removed', 'info', {
                label: 'Undo',
                run: () => {
                  const back = addRow(row.question.value, row.answer.value, Math.min(was, rows.length));
                  changed();
                  fit(back.question);
                  fit(back.answer);
                },
              });
            },
          },
          '×',
        ),
      );
      list.insertBefore(row.box, rows[at]?.box ?? null);
      rows.splice(at, 0, row);
      return row;
    }
    const find = h('input', {
      type: 'search',
      placeholder: 'Find a question',
      'aria-label': 'Find a question',
      // Narrows the list; nothing here is an answer.
      oninput: (event) => {
        event.stopPropagation();
        filter();
      },
    });
    function filter() {
      const words = plain(find.value);
      for (const row of rows) {
        row.box.hidden = Boolean(words) && !plain(`${row.question.value} ${row.answer.value}`).includes(words);
      }
    }

    // ---- Suggested questions ----
    const known = new Set(saved.custom.map((c) => plain(c.question)));
    const common = COMMON.filter(([question]) => !known.has(plain(question))).map(([question, placeholder], i) => ({
      question,
      input: h('textarea', { rows: 1, placeholder, id: `suggested-${i}` }),
    }));
    for (const { question, answer } of saved.custom) addRow(question, answer);
    const suggestedIn = (spanish, title) => {
      const some = common.filter(({ question }) => question.startsWith('¿') === spanish);
      return some.length ? [h('h3', null, title), some.map(({ question, input }) => line(question, '', input))] : null;
    };

    save = async function save() {
      const body = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      body.workCountries = countries.value.split(',').map((c) => c.trim());
      const written = common.map(({ question, input }) => ({ question, answer: input.value.trim() }));
      body.custom = rows
        .map((row) => ({ question: row.question.value.trim(), answer: row.answer.value.trim() }))
        .filter((row) => row.question || row.answer)
        .concat(written.filter((row) => row.answer));
      saveButton.disabled = true;
      try {
        // Keep answers saved from a form while this page was open.
        const listed = new Set([...saved.custom, ...body.custom].map((c) => plain(c.question)));
        const { custom } = await api.getFormAnswers();
        body.custom.push(...custom.filter((c) => !listed.has(plain(c.question))));
        saved = await api.putFormAnswers(body);
        fill(feedback);
        toast('Answers saved');
        // Answered suggestions are saved questions now.
        draw();
      } catch (error) {
        fill(feedback, errorNotice(error));
        setDirty(true);
      }
    };

    // ---- How much is filled in ----
    function tally() {
      let done = 0;
      let all = 0;
      for (const [id] of GROUPS) {
        const count = boxes[id].filter((box) => box.value.trim()).length;
        filled[id].textContent = `${count} of ${boxes[id].length}`;
        filled[id].classList.toggle('done', count === boxes[id].length);
        done += count;
        all += boxes[id].length;
      }
      strip.setCount('details', `${done}/${all}`, done === all);
      strip.setCount('questions', String(rows.filter((row) => row.question.value.trim()).length));
      const answered = common.filter(({ input }) => input.value.trim()).length;
      strip.setCount('suggested', common.length ? `${answered}/${common.length}` : '', false);
      none.hidden = rows.length > 0;
      find.hidden = rows.length < 7;
    }
    function changed() {
      setDirty(true);
      tally();
    }

    const panel = (id, tools, ...content) =>
      h(
        'section',
        { class: 'workpane' },
        h(
          'div',
          { class: id === 'details' ? 'paneinner full' : 'paneinner' },
          h(
            'div',
            { class: 'panetop' },
            h('p', { class: 'lead' }, SECTIONS.find(([key]) => key === id)[2]),
            tools ? h('div', { class: 'row panetools' }, tools) : null,
          ),
          content,
        ),
      );
    const panels = {
      details: panel('details', null, h('div', { class: 'groups' }, GROUPS.map(group))),
      questions: panel(
        'questions',
        [
          find,
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                find.value = '';
                filter();
                const row = addRow('', '', 0);
                tally();
                row.question.focus();
              },
            },
            'Add a question',
          ),
        ],
        none,
        list,
      ),
      suggested: panel(
        'suggested',
        null,
        common.length
          ? h(
              'div',
              { class: 'qalist' },
              suggestedIn(false, 'From forms in English'),
              suggestedIn(true, 'From forms in Spanish'),
            )
          : h('p', { class: 'help' }, 'You have answered every suggested question. They are under Your questions.'),
      ),
    };
    const strip = tabStrip(
      SECTIONS.map(([id, label]) => ({ id, label, panel: panels[id] })),
      {
        label: 'Sections',
        start: open,
        onShow: (id) => {
          open = id;
          // Hidden boxes have no height to measure until they show.
          for (const area of panels[id].querySelectorAll('textarea')) fit(area);
        },
      },
    );
    fill(body, strip.bar, feedback, Object.values(panels));
    for (const area of panels[open].querySelectorAll('textarea')) fit(area);
    body.oninput = (event) => {
      if (event.target.tagName === 'TEXTAREA') fit(event.target);
      changed();
    };
    tally();
    setDirty(false);
  }

  const workspace = h(
    'div',
    {
      class: 'workspace',
      onkeydown: (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          if (dirty) save();
        }
      },
    },
    h('header', { class: 'panehead' }, h('h2', null, 'Form answers'), h('span', { class: 'grow' }), status, saveButton),
    body,
    h(
      'p',
      { class: 'workfoot help' },
      'Try them on a practice form: ',
      h('a', { href: '/practice/english.html', target: '_blank' }, 'English'),
      ', ',
      h('a', { href: '/practice/spanish.html', target: '_blank' }, 'Spanish'),
      ' or ',
      h('a', { href: '/practice/tricky.html', target: '_blank' }, 'tricky cases'),
      '. ',
      h('a', { href: '/practice/checklist.html', target: '_blank' }, 'Manual and checklist'),
      '.',
    ),
  );
  draw();
  fill(page, workspace);
  // Measured again now that the boxes are on the page.
  for (const area of workspace.querySelectorAll('.workpane:not([hidden]) textarea')) fit(area);
}
