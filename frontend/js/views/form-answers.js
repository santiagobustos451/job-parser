import { api } from '../api.js';
import { currencyName } from '../countries.js';
import { errorNotice, fill, h, tabStrip, toast } from '../dom.js';
import { mark, t, tn, tParts } from '../i18n.js';

/** The fixed answers: name, label, help, and the section they show in. */
const FIELDS = [
  ['firstName', mark('First name'), mark('Only needed when your full name has more than two words'), 'you'],
  ['lastName', mark('Last name'), '', 'you'],
  ['github', mark('GitHub link'), '', 'you'],
  ['portfolio', mark('Portfolio or website'), '', 'you'],
  ['englishLevel', mark('English level'), mark('For example: C2. Empty: taken from your CV'), 'you'],
  [
    'salaryUsd',
    mark('Expected monthly pay in US dollars'),
    mark('Digits only, for example 1500. Questions about pay count as monthly unless they say otherwise'),
    'pay',
  ],
  [
    'salaryLocal',
    mark('Expected monthly pay in your currency ({currency})'),
    mark('Gross, digits only. Used when a form from your country names no currency'),
    'pay',
  ],
  ['noticePeriod', mark('When you can start'), mark('For example: Immediately'), 'pay'],
  [
    'euCitizenship',
    mark('EU citizenship'),
    mark('For example: Italian. Mentioned in CVs and cover letters for jobs in Europe only'),
    'where',
  ],
];

/** The fixed answers come in three groups, side by side when there is room. */
const GROUPS = [
  ['you', mark('About you')],
  ['pay', mark('Pay and start')],
  ['where', mark('Where you can work')],
];

const SECTIONS = [
  [
    'details',
    mark('Your details'),
    mark(
      'The browser extension fills application forms with your CV’s contact details and these answers. Anything left empty here is left for you to fill in.',
    ),
  ],
  [
    'questions',
    mark('Your questions'),
    mark('Includes the ones you save from a form. The everyday model recognizes other wordings of the same question.'),
  ],
  [
    'suggested',
    mark('Suggested questions'),
    mark(
      'The ones that came up most in real application forms. Answer what you can; empty ones are ignored, and short answers work in both languages. Answered ones move to Your questions when you save.',
    ),
  ],
];

/**
 * Questions asked again and again in 130 application forms from 38 companies
 * (Greenhouse, December 2026), most common first; the last ones are usual in
 * postings for Latin America. Those with their own field above are left out.
 */
const COMMON = [
  ['How did you hear about this job?', mark('For example: LinkedIn')],
  ['Have you previously worked for this company?', mark('Usually: No')],
  ['What is your current or most recent company?', ''],
  ['What is your current or most recent job title?', ''],
  ['How many years of professional experience do you have?', ''],
  ['Are you willing to relocate?', ''],
  ['What is your time zone?', mark('For example: UTC-3')],
  ['Can you work US business hours?', ''],
  ['Are you willing to work as an independent contractor?', ''],
  ['Are you willing to work from an office some days a week?', ''],
  ['Are you willing to travel for work?', ''],
  ['Do you have relatives or close friends working at this company?', mark('Usually: No')],
  ['Do you have a non-compete or other agreement that limits where you can work?', ''],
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
];
/** Questions for the person's own field, last proposed by the model from their profile. */
const FIELD_STORE = 'fieldQuestions';
function fieldQuestions() {
  try {
    const stored = JSON.parse(localStorage.getItem(FIELD_STORE) ?? '[]');
    return Array.isArray(stored) ? stored.filter((q) => typeof q === 'string') : [];
  } catch {
    return [];
  }
}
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
  let currency;
  try {
    const [answers, { countries, search }] = await Promise.all([api.getFormAnswers(), api.getSettings()]);
    saved = answers;
    currency = countries.find((c) => c.name === search.country)?.currency ?? saved.salaryCurrency;
  } catch (error) {
    fill(page, h('h1', null, t('Form answers')), errorNotice(error));
    return;
  }

  let open = 'details';
  let dirty = false;
  /** Set by draw(): sends what is on the screen. */
  let save = async () => {};
  const status = h('span', { class: 'help savestate', role: 'status' });
  const saveButton = h('button', { type: 'button', class: 'primary', onclick: () => save() }, t('Save answers'));
  const feedback = h('div', { class: 'workalert' });
  const body = h('div', { class: 'workbody' });

  function setDirty(value) {
    dirty = value;
    status.textContent = dirty ? t('Not saved') : t('Saved');
    status.classList.toggle('unsaved', dirty);
    saveButton.disabled = !dirty;
  }

  /** Whoever is paid in US dollars has one amount, and an old one in another currency is asked again. */
  const fields = FIELDS.filter(([name]) => name !== 'salaryLocal' || (currency && currency !== 'USD'));
  const before = () =>
    saved.salaryLocal && saved.salaryCurrency && saved.salaryCurrency !== currency
      ? `${saved.salaryCurrency} ${saved.salaryLocal}`
      : '';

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
      const old = name === 'salaryLocal' ? before() : '';
      const input = h('input', { type: 'text', value: old ? '' : saved[name], placeholder: old });
      inputs.set(name, input);
      return field(t(label, { currency: currency && currencyName(currency) }), help && t(help), input);
    };
    const countries = h('input', { type: 'text', value: saved.workCountries.join(', ') });
    /** The boxes of each group, to count the filled ones. */
    const boxes = {};
    const filled = {};
    const group = ([id, title]) => {
      const mine = fields.filter((entry) => entry[3] === id);
      const shown = mine.map(text);
      boxes[id] = mine.map(([name]) => inputs.get(name));
      if (id === 'where') {
        shown.unshift(field(t('Countries where you can work without a visa'), t('Separated by commas'), countries));
        boxes[id].unshift(countries);
      }
      filled[id] = h('span', { class: 'count' });
      return h(
        'section',
        { class: 'group' },
        h('div', { class: 'grouphead' }, h('h3', null, t(title)), filled[id]),
        shown,
      );
    };

    // ---- Your questions ----
    const list = h('div', { class: 'qalist' });
    const none = h(
      'p',
      { class: 'help' },
      t('No saved questions yet. Add one, answer a suggested one, or save one from a form with the extension.'),
    );
    const rows = [];
    function addRow(question = '', answer = '', at = rows.length) {
      const row = {
        question: h('textarea', {
          rows: 1,
          class: 'asked',
          placeholder: t('Question, as a form asks it'),
          'aria-label': t('Question'),
          // A question is one line: Enter goes on to its answer.
          onkeydown: (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            row.answer.focus();
          },
        }),
        answer: h('textarea', { rows: 1, placeholder: t('Your answer'), 'aria-label': t('Answer') }),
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
            'aria-label': t('Remove this question'),
            title: t('Remove this question'),
            onclick: () => {
              const was = rows.indexOf(row);
              rows.splice(was, 1);
              row.box.remove();
              changed();
              if (!row.question.value.trim() && !row.answer.value.trim()) return;
              toast(t('Question removed'), 'info', {
                label: t('Undo'),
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
      placeholder: t('Find a question'),
      'aria-label': t('Find a question'),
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
    let made = 0;
    const suggestion = (question, placeholder, field) => ({
      question,
      field,
      input: h('textarea', { rows: 1, placeholder, id: `suggested-${made++}` }),
    });
    const common = [
      ...fieldQuestions().map((question) => [question, '', true]),
      ...COMMON.map(([question, placeholder]) => [question, placeholder && t(placeholder), false]),
    ]
      .filter(([question]) => !known.has(plain(question)))
      .map((entry) => suggestion(...entry));
    for (const { question, answer } of saved.custom) addRow(question, answer);
    const suggestedIn = (spanish, title) => {
      const some = common.filter(({ question, field }) => !field && question.startsWith('¿') === spanish);
      return some.length ? [h('h3', null, title), some.map(({ question, input }) => line(question, '', input))] : null;
    };
    /** The questions for the person's field, or how to get them. */
    const fieldList = h('div', { class: 'qalist' });
    function showField() {
      const mine = common.filter(({ field }) => field);
      fill(
        fieldList,
        mine.length
          ? [h('h3', null, t('For your field')), mine.map(({ question, input }) => line(question, '', input))]
          : h(
              'p',
              { class: 'notice' },
              t(
                'Fill from my profile also adds the questions forms ask people in your field, answered where your CV can.',
              ),
            ),
      );
    }
    showField();

    save = async function save() {
      const body = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      if (body.salaryLocal) body.salaryCurrency = currency;
      // Nothing typed over an old amount in another currency: it stays.
      else if (before()) delete body.salaryLocal;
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
        toast(t('Answers saved'));
        // Answered suggestions are saved questions now.
        draw();
      } catch (error) {
        fill(feedback, errorNotice(error));
        setDirty(true);
      }
    };

    // ---- Filled in from the profile ----
    /** Every empty answer, suggested or saved, gets one from the profile when it shows there. Nothing is saved. */
    async function prefill(button, suggest = false) {
      const empty = [
        ...common.map(({ question, input }) => ({ question, box: input })),
        ...rows
          .filter((row) => row.question.value.trim())
          .map((row) => ({ question: row.question.value.trim(), box: row.answer })),
      ].filter(({ box }) => !box.value.trim());
      if (!empty.length && !suggest) {
        toast(t('Every question already has an answer.'));
        return;
      }
      button.disabled = true;
      const label = button.textContent;
      button.textContent = t('Reading your profile…');
      fill(feedback);
      try {
        const { answers, extra } = await api.prefillFormAnswers(
          empty.map(({ question }) => question),
          suggest,
        );
        let count = 0;
        for (const { question, answer } of answers) {
          const spot = empty.find((e) => plain(e.question) === plain(question) && !e.box.value.trim());
          if (!spot) continue;
          suggested(spot.box, answer);
          count++;
        }
        // New questions for the person's field join the list; the latest ones are kept for next time.
        const listed = new Set([...common.map((c) => c.question), ...rows.map((r) => r.question.value)].map(plain));
        const added = extra.filter(({ question }) => !listed.has(plain(question)));
        for (const [at, { question, answer }] of added.entries()) {
          const item = suggestion(question, '', true);
          common.splice(at, 0, item);
          if (answer) {
            suggested(item.input, answer);
            count++;
          }
        }
        if (suggest) {
          localStorage.setItem(FIELD_STORE, JSON.stringify(extra.map(({ question }) => question)));
          showField();
          for (const area of fieldList.querySelectorAll('textarea')) fit(area);
        }
        if (count || added.length) changed();
        const said = [
          count
            ? tn(
                count,
                '{n} answer filled in from your profile. Check it and save.',
                '{n} answers filled in from your profile. Check them and save.',
              )
            : '',
          added.length
            ? tn(added.length, '{n} question for your field added.', '{n} questions for your field added.')
            : '',
        ].filter(Boolean);
        toast(
          said.length
            ? said.join(' ')
            : t('Your profile does not answer the empty questions. They are yours to fill in.'),
        );
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
      button.textContent = label;
      button.disabled = false;
    }
    /** Writes an answer that came from the profile, marked until the person edits it. */
    function suggested(box, answer) {
      box.value = answer;
      box.classList.add('prefilled');
      box.addEventListener('input', () => box.classList.remove('prefilled'), { once: true });
      if (box.tagName === 'TEXTAREA') fit(box);
    }
    const prefillButton = (suggest = false) =>
      h(
        'button',
        {
          type: 'button',
          title: t('The everyday model answers what your profile shows. Personal choices, pay and papers stay empty.'),
          onclick: (event) => prefill(event.currentTarget, suggest),
        },
        t('Fill from my profile'),
      );

    /** Your details: what the profile states, read by code. Names, pay, start date and papers stay the person's. */
    async function fillDetails() {
      let cv;
      let country;
      try {
        const [profile, settings] = await Promise.all([api.getProfile(), api.getSettings()]);
        cv = profile.masterCv;
        country = settings.search.country;
      } catch (error) {
        fill(feedback, errorNotice(error));
        return;
      }
      const found = {};
      const english = cv.languages.find((l) => /^(english|ingl)/i.test(l.language.trim()));
      if (english?.level) found.englishLevel = english.level;
      const text = [
        cv.identity.headline,
        ...cv.experience.flatMap((e) => e.description),
        ...cv.skills.flatMap((s) => s.items),
      ].join(' ');
      const links = (text.match(/\b(?:https?:\/\/|www\.)[^\s,;)]+|\bgithub\.com\/[^\s,;)]+/gi) ?? []).map((link) =>
        link.replace(/[.]+$/, ''),
      );
      const github = links.find((link) => /github\.com\//i.test(link));
      if (github) found.github = github;
      const site = links.find((link) => !/github\.com|linkedin\.com/i.test(link));
      if (site) found.portfolio = site;
      let count = 0;
      for (const [name, value] of Object.entries(found)) {
        const input = inputs.get(name);
        if (!input || input.value.trim()) continue;
        suggested(input, value);
        count++;
      }
      if (country && !countries.value.trim()) {
        suggested(countries, country);
        count++;
      }
      if (count) {
        changed();
        toast(
          tn(
            count,
            '{n} answer filled in from your profile. Check it and save.',
            '{n} answers filled in from your profile. Check them and save.',
          ),
        );
      } else {
        toast(t('Your profile has nothing more for these. Pay, start date and papers are yours to fill in.'));
      }
    }

    // ---- How much is filled in ----
    function tally() {
      let done = 0;
      let all = 0;
      for (const [id] of GROUPS) {
        const count = boxes[id].filter((box) => box.value.trim()).length;
        filled[id].textContent = t('{count} of {total}', { count, total: boxes[id].length });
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
            h('p', { class: 'lead' }, t(SECTIONS.find(([key]) => key === id)[2])),
            tools ? h('div', { class: 'row panetools' }, tools) : null,
          ),
          content,
        ),
      );
    const panels = {
      details: panel(
        'details',
        h(
          'button',
          {
            type: 'button',
            title: t(
              'Takes your English level, links and country from your profile. Pay, start date and papers stay yours.',
            ),
            onclick: fillDetails,
          },
          t('Fill from my profile'),
        ),
        h('div', { class: 'groups' }, GROUPS.map(group)),
      ),
      questions: panel(
        'questions',
        [
          find,
          prefillButton(),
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
            t('Add a question'),
          ),
        ],
        none,
        list,
      ),
      suggested: panel(
        'suggested',
        prefillButton(true),
        fieldList,
        common.some(({ field }) => !field)
          ? h(
              'div',
              { class: 'qalist' },
              suggestedIn(false, t('From forms in English')),
              suggestedIn(true, t('From forms in Spanish')),
            )
          : h('p', { class: 'help' }, t('You have answered every suggested question. They are under Your questions.')),
      ),
    };
    const strip = tabStrip(
      SECTIONS.map(([id, label]) => ({ id, label: t(label), panel: panels[id] })),
      {
        label: t('Sections'),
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
    h(
      'header',
      { class: 'panehead' },
      h('h2', null, t('Form answers')),
      h('span', { class: 'grow' }),
      status,
      saveButton,
    ),
    body,
    h(
      'p',
      { class: 'workfoot help' },
      tParts('Try them on a practice form: {english}, {spanish} or {tricky}. {manual}.', {
        english: h('a', { href: '/practice/english.html', target: '_blank' }, t('English##practice form')),
        spanish: h('a', { href: '/practice/spanish.html', target: '_blank' }, t('Spanish##practice form')),
        tricky: h('a', { href: '/practice/tricky.html', target: '_blank' }, t('tricky cases')),
        manual: h('a', { href: '/practice/checklist.html', target: '_blank' }, t('Manual and checklist')),
      }),
    ),
  );
  draw();
  fill(page, workspace);
  // Measured again now that the boxes are on the page.
  for (const area of workspace.querySelectorAll('.workpane:not([hidden]) textarea')) fit(area);
}
