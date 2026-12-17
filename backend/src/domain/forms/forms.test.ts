import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeJob } from '../../fixtures.ts';
import type { StoredJob } from '../../jobs/types.ts';
import type { LLMProvider } from '../../llm/provider.ts';
import type { MasterProfile } from '../../types/master-profile.ts';
import { draftAnswers, fitSentences } from './draft.ts';
import { EMPTY_ANSWERS, isReusable, matchForm, pickOption } from './match.ts';
import type { FieldKind, FormField } from './match.ts';
import { recognizeFields } from './recognize.ts';

const cv: MasterProfile = {
  identity: {
    name: 'Ana Example',
    location: 'Testville, Argentina',
    headline: 'Developer',
    email: 'ana@example.com',
    phone: '+54 000 000',
    linkedin: 'https://linkedin.com/in/ana-example',
  },
  experience: [],
  education: [],
  skills: [],
  languages: [{ language: 'English', level: 'C2' }],
};
const answers = {
  ...EMPTY_ANSWERS,
  salaryUsd: '2000',
  noticePeriod: '2 weeks',
  workCountries: ['Argentina'],
  custom: [
    { id: 'a1', question: 'Can you work US hours?', answer: 'Yes' },
    { id: 'a2', question: 'How did you hear about us?', answer: 'LinkedIn' },
  ],
};

const field = (
  label: string,
  kind: FieldKind = 'text',
  more: Partial<FormField> = {},
): FormField => ({
  key: 'f',
  kind,
  label,
  name: '',
  autocomplete: '',
  options: [],
  maxLength: null,
  ...more,
});

/** The value filled, or "open" / "unknown" / "left: reason". */
function outcome(f: FormField, who = cv, saved = answers, letter = 'Letter.') {
  const r = matchForm([f], who, saved, letter);
  if (r.fills[0]) return String(r.fills[0].value);
  if (r.open.length) return 'open';
  if (r.unknown.length) return 'unknown';
  return `left: ${r.left[0]!.reason}`;
}

test('forms: contact details by label, attribute or type, in both languages', () => {
  const cases: [FormField, string][] = [
    [field('First Name *'), 'Ana'],
    [field('Apellidos'), 'Example'],
    [field('Nombre y apellido'), 'Ana Example'],
    [field('First and last name'), 'Ana Example'],
    [field('Name'), 'Ana Example'],
    [field('', 'text', { autocomplete: 'section-a given-name' }), 'Ana'],
    [field('Correo electrónico'), 'ana@example.com'],
    [field('E-mail', 'email'), 'ana@example.com'],
    [field('Celular'), '+54 000 000'],
    [field('LinkedIn URL', 'url'), 'https://linkedin.com/in/ana-example'],
    [field('Ciudad'), 'Testville'],
    [field('País', 'select', { options: ['Chile', 'Argentina'] }), 'Argentina'],
    [field('', 'text', { name: 'email' }), 'ana@example.com'],
  ];
  for (const [f, expected] of cases) {
    assert.equal(outcome(f), expected, f.label || f.autocomplete || f.name);
  }
});

test("forms: other people's details and private questions stay empty", () => {
  for (const label of [
    "Reference's email",
    'Emergency contact phone',
    'Company name',
    'Manager name',
    'Username',
    'Preferred name',
    'Email de tu referido',
  ]) {
    assert.equal(outcome(field(label)), 'unknown', label);
  }
  for (const label of [
    'DNI',
    'CUIL',
    'Date of birth',
    'Género',
    'Do you have a disability?',
    'Edad',
    'Passport number',
  ]) {
    assert.match(outcome(field(label)), /^left: personal/, label);
  }
  assert.match(outcome(field('Password')), /^left: private/);
  assert.match(
    outcome(field('I agree to the terms', 'checkbox')),
    /tick it yourself/,
  );
});

test('forms: names that cannot be split safely are left, unless saved', () => {
  const who = {
    ...cv,
    identity: { ...cv.identity, name: 'Ana María Example' },
  };
  assert.match(outcome(field('First name'), who), /unsure/);
  assert.equal(
    outcome(field('First name'), who, { ...answers, firstName: 'Ana María' }),
    'Ana María',
  );
  assert.equal(outcome(field('Full name'), who), 'Ana María Example');
});

test('forms: pay is filled only when currency and period are clear', () => {
  const cases: [FormField, string | RegExp][] = [
    [field('Expected monthly salary in USD', 'number'), '2000'],
    [field('Expected salary (USD)'), 'USD 2000 per month'],
    [field('Expected annual salary, USD', 'number'), '24000'],
    [field('Expected salary (USD)', 'number'), '2000'],
    [field('What are your salary expectations?'), 'USD 2000 per month'],
    [field('Salary expectations', 'number'), /currency/],
    [field('Remuneración pretendida en pesos'), /in that currency/],
    [field('Expected salary in EUR'), /another currency/],
    [field('Current salary USD'), /current pay/],
    [field('Hourly rate expectation: expected rate in USD'), /hourly/],
    [
      field('Expected salary USD monthly', 'select', { options: ['1-2k'] }),
      /range/,
    ],
  ];
  for (const [f, expected] of cases) {
    if (typeof expected === 'string') assert.equal(outcome(f), expected);
    else assert.match(outcome(f), expected, f.label);
  }
});

test('forms: pay in Spanish is monthly gross pesos unless it says otherwise', () => {
  const both = { ...answers, salaryLocal: '900000' };
  const cases: [FormField, string | RegExp][] = [
    [field('Remuneración pretendida en bruto', 'number'), '900000'],
    [field('Sueldo pretendido'), 'ARS 900000 por mes'],
    [field('Pretensión salarial mensual en pesos'), '900000'],
    [field('Expectativa salarial en dólares'), 'USD 2000 per month'],
    [field('2. ¿Cuál es tu sueldo de bolsillo pretendido?'), /take-home/],
    [field('Renta líquida mensual esperada en CLP'), /another currency/],
    [field('Expectativas salariales mensuales (en PEN)'), /another currency/],
    [field('Pretensión salarial anual en pesos'), /yearly/],
    [field('Remuneración actual'), /current pay/],
  ];
  for (const [f, expected] of cases) {
    const got = outcome(f, cv, both);
    if (typeof expected === 'string') assert.equal(got, expected, f.label);
    else assert.match(got, expected, f.label);
  }
});

test('forms: fields found in Argentine forms', () => {
  const named = (label: string, name: string, kind: FieldKind = 'text') =>
    outcome(field(label, kind, { name }));
  assert.equal(named('Nombre', 'firstname'), 'Ana');
  assert.equal(named('Confirmar email', 'emailConfirm'), 'ana@example.com');
  assert.equal(named('País de residencia', 'location.country'), 'Argentina');
  assert.match(named('N° de documento', 'dni'), /personal/);
  // The number box shows only a sample; its country code is in a box beside it.
  assert.equal(named('XX XXX XXX', 'phone', 'number'), '000000');
  for (const [label, name] of [
    ['Nombre y apellido de la persona conocida', 'known.name'],
    ['País', 'educations.0.locality'],
    ['País', 'posts.0.locality'],
    ['Provincia', 'location.province'],
    ['Domicilio actual', 'permanent_address'],
    ['Nombre del puesto / Título', 'posts.0.job'],
  ] as const) {
    assert.equal(named(label, name), 'unknown', label);
  }
  assert.equal(
    outcome(field('1. ¿Cuántos años tenés de experiencia?', 'textarea')),
    'open',
  );
});

test('forms: work permits and visas are answered from the saved countries', () => {
  const yesNo = { options: ['Yes', 'No'] };
  const ask = (label: string) => outcome(field(label, 'radio', yesNo));
  assert.equal(ask('Are you authorized to work in Argentina?'), 'Yes');
  for (const [label, expected] of [
    ['Are you legally authorized to work in the US?', 'No'],
    ['Are you legally authorized to work in the United States?', 'No'],
    ['Are you authorized to work in Argentina without sponsorship?', 'Yes'],
    ['Can you work in Canada without visa sponsorship?', 'No'],
    ['Do you need a visa to work in Argentina?', 'No'],
    [
      'Will you now or in the future require visa sponsorship to work in Argentina?',
      'No',
    ],
    ['Will you require sponsorship to work in the UK?', 'Yes'],
    ['¿Necesitás visa para trabajar en Estados Unidos?', 'Yes'],
  ] as const) {
    assert.equal(ask(label), expected, label);
  }
  // No country, two that differ, or two questions at once.
  for (const label of [
    'Are you legally authorized to work here?',
    'Will you require visa sponsorship?',
    'Are you authorized to work in Argentina or the United States?',
    'Are you authorized to work in Argentina, and will you require sponsorship?',
    'What visa do you hold in Argentina?',
  ]) {
    assert.match(ask(label), /^left/, label);
  }
  const at = (label: string, place: string) =>
    matchForm([field(label, 'radio', yesNo)], cv, answers, null, place).fills[0]
      ?.value;
  assert.equal(
    at('Do you require visa sponsorship?', 'Córdoba, Argentina'),
    'No',
  );
  assert.equal(
    at('Do you require visa sponsorship?', 'Remote (Canada)'),
    'Yes',
  );
  assert.equal(at('Do you require visa sponsorship?', 'Remote'), undefined);
  assert.equal(at('Can you legally work in Canada?', 'Argentina'), 'No');
  assert.equal(
    ask('Will you require a visa to remain in your current location?'),
    'No',
  );
  const eu = { ...answers, workCountries: ['Argentina', 'European Union'] };
  const inEu = field(
    'Do you have the right to work in the EU?',
    'radio',
    yesNo,
  );
  assert.equal(outcome(inEu, cv, eu), 'Yes');
  assert.match(outcome(inEu, cv, { ...answers, workCountries: [] }), /^left/);
});

test('forms: real questions that were answered wrongly before', () => {
  assert.match(
    outcome(field('If located in the US, in what city do you reside?')),
    /only if it applies/,
  );
  assert.match(
    outcome(field('If yes, please describe:', 'textarea')),
    /only if it applies/,
  );
  assert.equal(
    outcome(field('What country and city do you reside in?')),
    'Testville, Argentina',
  );
  assert.notEqual(
    outcome(field('What country and time zone are you based in?')),
    'Argentina',
  );
  const ask = (label: string) =>
    outcome(field(label, 'radio', { options: ['Yes', 'No'] }));
  const label = 'Are you legally authorized to work in the country you reside?';
  assert.equal(ask(label), 'Yes');
  assert.match(
    ask('Are you legally authorized to work in the country of this job?'),
    /^left/,
  );
});

test('forms: only answers that fit other companies are offered for saving', () => {
  for (const label of [
    'How did you hear about this job?',
    'How did you hear about Acme?',
    'Are you comfortable working US hours?',
    'DNI',
  ]) {
    assert.equal(isReusable(label, 'Acme'), true, label);
  }
  for (const label of [
    'Why do you want to work here?',
    'What excites you most about this opportunity?',
    'Have you used Acme before?',
    'If yes, who?',
    'Password',
    '',
  ]) {
    assert.equal(isReusable(label, 'Acme'), false, label);
  }
});

test('forms: options must fit exactly one choice', () => {
  assert.equal(pickOption(['Yes', 'No'], 'sí'), 'Yes');
  assert.equal(
    pickOption(['Argentina (+54)', 'Chile'], 'Argentina'),
    'Argentina (+54)',
  );
  assert.equal(pickOption(['Córdoba, AR', 'Córdoba, ES'], 'Cordoba'), null);
  assert.equal(pickOption(['Yes, with a visa', 'No'], 'Yes'), null);
  assert.equal(
    outcome(
      field('English level', 'select', {
        options: ['Basic', 'Advanced', 'Fluent'],
      }),
    ),
    'Fluent',
  );
});

test('forms: limits, letters, open and optional questions', () => {
  assert.equal(outcome(field('Cover letter', 'textarea')), 'Letter.');
  // None that fits: the writing model can write one for this field.
  assert.equal(
    outcome(field('Cover letter', 'textarea', { maxLength: 3 })),
    'open',
  );
  const none = matchForm(
    [field('Cover letter', 'textarea')],
    cv,
    answers,
    null,
  );
  assert.deepEqual(none.open, ['f']);
  assert.equal(outcome(field('Why this company?', 'textarea')), 'open');
  assert.equal(
    outcome(field('Why do you want to work with our team?')),
    'open',
  );
  assert.match(outcome(field('Additional comments', 'textarea')), /optional/);
  assert.equal(outcome(field('How did you hear about us?')), 'LinkedIn');
  assert.equal(outcome(field('City', 'combobox')), 'Testville, Argentina');
  assert.equal(
    outcome(field('City', 'combobox', { options: ['Other', 'Testville'] })),
    'Testville',
  );
  assert.match(outcome(field('Notice period', 'number')), /pick it yourself/);
});

const model = (content: string) => {
  const asked: string[] = [];
  const llm = {
    label: 'fake',
    complete: async (m: { content: string }[]) => {
      asked.push(m.map((x) => x.content).join('\n'));
      return { content };
    },
  } as unknown as LLMProvider;
  return { llm, asked };
};

test('forms: the everyday model sees questions only and cannot invent answers', async () => {
  const shift = field('Are you comfortable with US hours?', 'select', {
    key: 'x',
    options: ['Yes', 'No'],
  });
  const other = field('Favourite colour', 'text', { key: 'y' });
  const { llm, asked } = model(
    '{"fields":{"f1":{"about":"working US hours","use":"a1","answer":null,"sure":true},"f2":{"about":"a colour","use":"made-up","answer":null,"sure":false},"f9":{"use":"a1"}}}',
  );
  assert.deepEqual(await recognizeFields(llm, [shift, other], answers, cv), {
    fills: [
      {
        key: 'x',
        value: 'Yes',
        source: 'recognized',
        check: true,
        about: 'working US hours',
      },
    ],
    about: [{ key: 'y', about: 'a colour' }],
  });
  for (const secret of [cv.identity.email, cv.identity.phone, 'Ana Example']) {
    assert.ok(!asked[0]!.includes(secret), secret);
  }
  assert.ok(!asked[0]!.includes('2 weeks'));
  assert.deepEqual(
    await recognizeFields(model('not json').llm, [shift], answers, cv),
    { fills: [], about: [] },
  );
});

test('forms: unclear fields get a detail or a CV answer, with a warning when unsure', async () => {
  const read = async (f: FormField, reply: Record<string, unknown>) => {
    const { llm } = model(JSON.stringify({ fields: { f1: reply } }));
    const r = await recognizeFields(llm, [f], answers, cv);
    const fill = r.fills[0];
    return fill
      ? `${fill.unsure ? '? ' : ''}${fill.value}`
      : `left: ${r.about[0]?.about}`;
  };
  const reach = field('What is the best number to reach you on?');
  const phone = { about: 'phone number', use: 'phone', sure: true };
  assert.equal(await read(reach, phone), '+54 000 000');
  assert.equal(await read(reach, { ...phone, sure: false }), '? +54 000 000');
  // Anything but a plain true counts as unsure.
  assert.equal(await read(reach, { ...phone, sure: 'yes' }), '? +54 000 000');
  assert.equal(
    await read(field('Level', 'select', { options: ['Basic', 'Fluent'] }), {
      about: 'English level',
      use: 'english_level',
      sure: true,
    }),
    'Fluent',
  );
  assert.equal(
    await read(field('Main tool'), {
      about: 'main tool',
      use: null,
      answer: 'SQL',
      sure: false,
    }),
    '? SQL',
  );
  // Not the user's details, not in the options, too long, or only for the user.
  for (const [f, reply] of [
    [field('Email of your referrer'), { about: 'referrer', use: 'email' }],
    [
      field('Tool', 'select', { options: ['Excel', 'R'] }),
      { about: 'a tool', answer: 'SQL' },
    ],
    [field('Story', 'textarea'), { about: 'a story', answer: 'I did.' }],
    [field('Amount'), { about: 'expected salary', answer: '5000' }],
    [field('Number'), { about: 'DNI number', use: 'phone', sure: true }],
    [field('Status'), { about: 'visa status', answer: 'Citizen' }],
  ] as [FormField, Record<string, unknown>][]) {
    assert.match(await read(f, reply), /^left: /, f.label);
  }
  assert.equal(outcome(field('Código postal')), 'unknown');
  // A field without a label can still be read from the text around it.
  assert.match(outcome(field('')), /no label/);
  assert.equal(outcome(field('', 'text', { context: 'Your town' })), 'unknown');
});

test('forms: drafts go without contact details and respect the limit', async () => {
  const { llm, asked } = model(
    '{"answers":{"q1":"I built an app. Then I grew it a lot more.","q2":null}}',
  );
  const job = { ...fakeJob(), id: 1, createdAt: '' } as StoredJob;
  const drafts = await draftAnswers(llm, cv, job, null, [
    { key: 'a', label: 'What did you build?', maxLength: 20 },
    { key: 'b', label: 'Your salary?', maxLength: null },
  ]);
  assert.deepEqual(drafts, { a: 'I built an app.', b: null });
  for (const secret of [cv.identity.email, cv.identity.phone, 'Ana Example']) {
    assert.ok(!asked[0]!.includes(secret), secret);
  }
  // A rewrite carries the user's pointer and the text it is about.
  const again = model('{"answers":{"q1":"I built a bot."}}');
  await draftAnswers(again.llm, cv, job, null, [
    {
      key: 'a',
      label: 'What did you build?',
      maxLength: null,
      instruction: 'Talk about the bot instead',
      current: 'I built an app.',
    },
  ]);
  assert.match(
    again.asked[0]!,
    /"instruction":"Talk about the bot instead","current":"I built an app\."/,
  );
  assert.equal(fitSentences('One long sentence without an end', 10), null);
  await assert.rejects(
    draftAnswers(model('sorry').llm, cv, job, null, [
      { key: 'a', label: 'x', maxLength: null },
    ]),
    /usable answers/,
  );
});

test('forms: saved personal answers are used, in other wordings too', () => {
  const saved = {
    ...answers,
    custom: [
      { id: 'p1', question: 'DNI', answer: '11222333' },
      { id: 'p2', question: 'Gender', answer: 'Male' },
      { id: 'p3', question: 'Bank account', answer: '999' },
    ],
  };
  const ask = (label: string, options: string[] = [], name = '') =>
    outcome(
      field(label, options.length ? 'select' : 'text', { options, name }),
      cv,
      saved,
    );
  for (const label of [
    'DNI *',
    'N° de documento',
    'Número de documento',
    'Número de DNI',
    'Documento de identidad',
    'DNI (sin puntos)',
  ]) {
    assert.equal(ask(label), '11222333', label);
  }
  assert.equal(ask('Gender', ['Female', 'Male', 'Other']), 'Male');
  assert.equal(ask('Gender identity', ['Woman', 'Man']), 'Man');
  assert.equal(ask('Género', ['Femenino', 'Masculino']), 'Masculino');
  assert.equal(ask('Sexo', ['Mujer', 'Hombre']), 'Hombre');
  assert.equal(ask('Sexo'), 'Masculino');
  // Another id, someone else's, or the kind of id is not the saved one.
  for (const label of [
    'CUIL',
    'Passport number',
    'Tipo de documento',
    'DNI del cónyuge',
    'Sexual orientation',
  ]) {
    assert.match(ask(label), /^left: personal/, label);
  }
  assert.match(ask('Bank account'), /^left: private/);
});

test('forms: personal answers are never offered to the model', async () => {
  let sent = '';
  const llm = {
    label: 'fake',
    complete: async (messages: { content: string }[]) => {
      sent = messages.map((m) => m.content).join();
      return {
        content: '{"fields":{"f1":{"about":"a code","use":"p1","sure":true}}}',
      };
    },
  } as unknown as LLMProvider;
  const saved = {
    ...answers,
    custom: [
      ...answers.custom,
      { id: 'p1', question: 'DNI', answer: '11222333' },
    ],
  };
  const { fills } = await recognizeFields(llm, [field('Código')], saved, cv);
  assert.deepEqual(fills, []);
  assert.ok(!sent.includes('DNI') && !sent.includes('11222333'));
});

const workCv: MasterProfile = {
  ...cv,
  experience: [
    {
      type: 'employment',
      organization: 'First Example',
      role: 'Lead Analyst',
      startDate: '2023-03',
      endDate: null,
      description: ['Led reviews'],
    },
    {
      type: 'employment',
      organization: 'Second Example',
      role: 'Software Tester',
      startDate: '2021-07',
      endDate: '2022-12',
      description: ['Tested apps'],
    },
  ],
  education: [
    {
      institution: 'Example University',
      title: 'Design Degree',
      status: 'paused',
      startDate: '2017',
      endDate: '2019',
    },
  ],
};

test('forms: blocks for past jobs and studies are filled from the right CV entry', () => {
  const ask = (
    name: string,
    label: string,
    kind: FieldKind = 'text',
    options: string[] = [],
  ) => ({ ...field(label, kind, { name, options }), key: name });
  const result = matchForm(
    [
      ask('posts.0.to_month', 'Fecha de fin', 'combobox', [
        'Enero',
        'Diciembre',
      ]),
      ask('posts.0.seniority', 'Jerarquía', 'combobox', ['Junior', 'Senior']),
      ask('posts.0.text', 'Descripción', 'textarea'),
      // Empty, so it gets the entry no other block has.
      ask('posts.1.company', 'Empresa'),
      ask('posts.1.job', 'Puesto'),
      ask('posts.1.from_year', '', 'combobox', ['2022', '2023']),
      ask('posts.1.to_year', '', 'combobox', ['2022', '2023']),
      ask('posts.1.actual_job', '', 'checkbox'),
      ask('educations.0.degree', 'Título'),
      ask('educations.0.study_status', 'Estado', 'select', [
        'En Curso',
        'Abandonado',
      ]),
      ask('educations.0.institution', 'Institución', 'combobox', [
        'Other University of X',
      ]),
    ],
    workCv,
    answers,
    null,
    null,
    [
      {
        key: 'c',
        name: 'posts.0.company',
        label: 'Empresa',
        value: 'Second Example',
      },
      {
        key: 'm',
        name: 'posts.0.from_month',
        label: 'Inicio',
        value: 'Agosto',
      },
      { key: 'y', name: 'posts.0.from_year', label: '', value: '2021' },
    ],
  );
  assert.deepEqual(
    Object.fromEntries(result.fills.map((f) => [f.key, f.value])),
    {
      'posts.0.to_month': 'Diciembre',
      'posts.1.company': 'First Example',
      'posts.1.job': 'Lead Analyst',
      'posts.1.from_year': '2023',
      'educations.0.degree': 'Design Degree',
      'educations.0.institution': 'Example University',
    },
  );
  assert.deepEqual(result.unknown, ['posts.0.seniority']);
  assert.deepEqual(result.open, ['posts.0.text']);
  // "In progress" and "abandoned" are not "paused": the user chooses.
  assert.deepEqual(
    result.left.map((l) => l.key),
    ['posts.1.actual_job', 'educations.0.study_status'],
  );
  assert.deepEqual(result.wrong, [{ key: 'm', value: 'Julio' }]);
  assert.match(
    result.notes.find((n) => n.key === 'posts.0.text')!.note,
    /Software Tester at Second Example/,
  );
  // Names that only look like a block, as in common application systems.
  assert.equal(
    matchForm(
      [ask('job_application[answers_attributes][0][text_value]', 'City')],
      workCv,
      answers,
      null,
    ).fills[0]?.value,
    'Testville',
  );
});

test('forms: a past job is described within its limit and in the form language', async () => {
  const { llm, asked } = model('{"answers":{"q1":"Probé aplicaciones."}}');
  const job = { ...fakeJob(), id: 1, createdAt: '' } as StoredJob;
  const about = 'About this past job only: Software Tester';
  const drafts = await draftAnswers(
    llm,
    workCv,
    job,
    null,
    [{ key: 'a', label: 'Descripción', maxLength: 1000, about }],
    'es',
  );
  assert.deepEqual(drafts, { a: 'Probé aplicaciones.' });
  for (const part of [
    '"maxCharacters":1000',
    '"aimForCharacters":750',
    '"pageLanguage":"es"',
    about,
  ]) {
    assert.ok(asked[0]!.replaceAll('\\"', '"').includes(part), part);
  }
});

test('forms: pay in the local currency, and English on other scales', () => {
  const saved = { ...answers, salaryLocal: '900000', englishLevel: 'C2' };
  assert.equal(
    outcome(
      field('In your LOCAL CURRENCY, what is your desired gross salary?'),
      cv,
      saved,
    ),
    'ARS 900000 per month',
  );
  const options = ['Intermediate', 'Advanced', 'Advanced High', 'Native'];
  assert.equal(
    outcome(
      field('What is your English proficiency level?', 'combobox', { options }),
      cv,
      saved,
    ),
    'Advanced High',
  );
});

test('forms: the model can choose several options, only from the list', async () => {
  const { llm, asked } = model(
    '{"fields":{"f1":{"about":"tools used","use":null,"answer":["Python","Cobol"],"sure":true}}}',
  );
  const tools = field(
    'Which have you used? (select all that apply)',
    'combobox',
    {
      options: ['Python', 'n8n', 'None'],
      multiple: true,
    },
  );
  const { fills } = await recognizeFields(llm, [tools], answers, cv);
  assert.deepEqual(fills[0]?.value, ['Python']);
  assert.ok(asked[0]!.replaceAll('\\"', '"').includes('"multiple":true'));
});
