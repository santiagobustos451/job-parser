// Runs the extension's form filler on the practice forms in a hidden browser,
// with fake data and no network. Skipped when no Chromium/Chrome is installed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { findChromium } from '../../browser/chromium.ts';
import { fakeCv } from '../../fixtures.ts';
import { EMPTY_ANSWERS, matchForm } from './match.ts';
import type { FilledField } from './history.ts';
import type { FormField } from './match.ts';

const ROOT = join(import.meta.dirname, '../../../..');
const FILLER = join(ROOT, 'extension/form-fill.js');
const executablePath = findChromium(null);
const skip = executablePath ? false : 'no Chromium or Chrome installed';

const cv = {
  ...fakeCv,
  identity: {
    ...fakeCv.identity,
    location: 'Testville, Argentina',
    phone: '+54 000 000',
    linkedin: 'https://linkedin.com/in/ana-example',
  },
};
const answers = {
  ...EMPTY_ANSWERS,
  salaryUsd: '2000',
  salaryLocal: '900000',
  noticePeriod: '2 weeks',
  englishLevel: 'C2',
  workCountries: ['Argentina'],
};
const LETTER =
  'Dear team,\n\nThis is a practice cover letter, longer than forty characters.';

type Sent = {
  type: string;
  fields?: FormField[];
  questions?: { key: string; label: string }[];
};

let browser: Browser;
before(async () => {
  if (executablePath) {
    browser = await chromium.launch({ executablePath, headless: true });
  }
});
after(async () => {
  await browser?.close();
});

/** Opens a practice form with the filler injected and the app's answers faked. */
async function open(
  name: string,
  app: (message: Sent) => unknown = () => null,
): Promise<{ page: Page; sent: Sent[]; fill: () => Promise<void> }> {
  const page = await browser.newPage();
  const sent: Sent[] = [];
  await page.route('**/*', (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    return hostname === 'localhost' &&
      /^\/[a-z]+\.(html|css|js)$/.test(pathname)
      ? route.fulfill({ path: join(ROOT, 'frontend/practice', pathname) })
      : route.abort();
  });
  await page.exposeFunction('appAnswer', (message: Sent) => {
    sent.push(message);
    const custom = app(message);
    if (custom) return custom;
    if (message.type === 'form-match') {
      return { ok: true, ...matchForm(message.fields!, cv, answers, LETTER) };
    }
    if (message.type === 'form-recognize') return { ok: true, fills: [] };
    return { ok: false, error: 'The app is not running' };
  });
  await page.addInitScript(`
    const attach = Element.prototype.attachShadow;
    // Open, so the test can read the panel.
    Element.prototype.attachShadow = function () { return attach.call(this, { mode: 'open' }); };
    window.chrome = { runtime: {
      onMessage: { addListener: (f) => (window.startFill = f) },
      sendMessage: (m) => window.appAnswer(m),
    } };
  `);
  await page.goto(`http://localhost/${name}.html`);
  await page.evaluate(readFileSync(FILLER, 'utf8'));
  const fill = async () => {
    await page.evaluate(
      `window.startFill({ type: 'form-start', jobId: 1, jobTitle: 'Test job' }, null, () => {})`,
    );
    await idle(page);
  };
  return { page, sent, fill };
}

const idle = (page: Page) =>
  page.locator('p[role="status"]', { hasText: 'filled in' }).waitFor();
const value = (page: Page, id: string) => page.locator(`#${id}`).inputValue();
const checked = (page: Page, name: string) =>
  page.evaluate(
    `document.querySelector('input[name="${name}"]:checked')?.value ?? null`,
  );
async function expectValues(page: Page, expected: Record<string, string>) {
  for (const [id, text] of Object.entries(expected)) {
    assert.equal(await value(page, id), text, id);
  }
}

test('filler: English form', { skip }, async () => {
  const { page, fill } = await open('english');
  await fill();
  await expectValues(page, {
    first: 'Ana',
    last: 'Example',
    email: 'ana@example.com',
    phone: '+54 000 000',
    where: 'Testville, Argentina',
    li: 'https://linkedin.com/in/ana-example',
    english: '4',
    salary: '2000',
    why: '',
    shift: '',
  });
  assert.equal(await checked(page, 'auth'), '1');
  assert.equal(await page.locator('#consent').isChecked(), false);
  assert.equal(await page.evaluate('document.body.dataset.sent'), undefined);
  await page.close();
});

test('filler: Spanish form with loose labels', { skip }, async () => {
  const { page, fill } = await open('spanish');
  await fill();
  await expectValues(page, {
    nombre: 'Ana Example',
    correo: 'ana@example.com',
    cel: '+54 000 000',
    dni: '',
    nacimiento: '',
    ciudad: 'Testville',
    pais: 'Argentina',
    ars: '900000',
    neto: 'ARS 900000 por mes',
    actual: '',
    ingles: 'Bilingüe',
    inicio: '2 weeks',
    carta: LETTER,
    coment: '',
  });
  assert.equal(await checked(page, 'viajar'), null);
  await page.close();
});

test('filler: traps, private fields and stubborn pages', { skip }, async () => {
  const { page, sent, fill } = await open('tricky');
  await fill();
  await expectValues(page, {
    kept: 'mine@example.org',
    trap1: '',
    trap2: '',
    trap3: '',
    ref: '',
    mgr: '',
    company: '',
    user: '',
    pass: '',
    gender: '',
    pay: '2000',
    yearly: '24000',
    city: 'Testville, Argentina',
    mode: '',
    cut: '000 000',
    country: 'Argentina',
    chosen: 'Chile',
    short: '',
    inject: '',
    strict: 'Ana Example',
    picky: '',
    deep: '+54 000 000',
  });
  assert.equal(
    await page.locator('#strict-state').textContent(),
    'Ana Example',
  );
  assert.deepEqual(
    [
      await checked(page, 'us'),
      await checked(page, 'visa'),
      await checked(page, 'pill'),
    ],
    ['0', '0', '1'],
  );
  assert.equal(await page.locator('#mode-shown').textContent(), 'Fluent');
  await page.getByText('Written without the country code').waitFor();
  await page.getByText('the page did not accept the value').waitFor();
  // The app never hears about traps, passwords or what the user already wrote.
  const described = JSON.stringify(sent);
  for (const secret of ['mine@example.org', 'email2', 'Password']) {
    assert.ok(!described.includes(secret), secret);
  }
  await page.close();
});

test(
  'filler: guesses are filled with a warning, the rest say what they ask for',
  { skip },
  async () => {
    const { page, sent, fill } = await open('tricky', (message) => {
      if (message.type !== 'form-recognize') return null;
      const keyOf = (label: string) =>
        message.fields!.find((f) => f.label === label)!.key;
      return {
        ok: true,
        fills: [
          {
            key: keyOf('Level'),
            value: 'C2',
            source: 'recognized',
            check: true,
            unsure: true,
            about: 'English level',
          },
        ],
        about: [{ key: keyOf('Years using React'), about: 'React experience' }],
      };
    });
    await fill();
    assert.equal(await value(page, 'vague'), 'C2');
    await page.getByText('Not sure about these (2)').waitFor();
    await page.getByText('It seems to ask for: English level').waitFor();
    await page.getByText('seems to ask for: React experience').waitFor();
    const asked = sent.find((m) => m.type === 'form-recognize')!.fields!;
    assert.match(
      asked.find((f) => f.label === 'Level')!.context!,
      /How well do you speak English/,
    );
    await page.close();
  },
);

test(
  'filler: filling again keeps what the user changed',
  { skip },
  async () => {
    const { page, fill } = await open('tricky');
    await page.locator('#country').selectOption('Argentina');
    await page.locator('#country').focus();
    await page.keyboard.press('Home'); // The user picks the first option.
    await fill();
    assert.equal(await value(page, 'country'), 'Afghanistan');
    await page.locator('#strict').fill('Someone Else');
    await fill();
    assert.equal(await value(page, 'strict'), 'Someone Else');
    await page.close();
  },
);

test(
  'filler: drafts only on request and only into empty fields',
  { skip },
  async () => {
    const { page, sent, fill } = await open('english', (message) =>
      message.type === 'form-draft'
        ? {
            ok: true,
            answers: { [message.questions![0]!.key]: 'Because I like it.' },
          }
        : null,
    );
    await fill();
    assert.ok(!sent.some((m) => m.type === 'form-draft'));
    // A click made by the page itself does nothing.
    await page.evaluate(`
    [...document.documentElement.children].at(-1).shadowRoot
      .querySelector('button.main').click()`);
    assert.ok(!sent.some((m) => m.type === 'form-draft'));
    await page.getByRole('button', { name: 'Write drafts' }).click();
    await idle(page);
    assert.equal(await value(page, 'why'), 'Because I like it.');
    assert.deepEqual(
      sent.find((m) => m.type === 'form-draft')!.questions!.map((q) => q.label),
      ['Why do you want to work at Example Corp?'],
    );
    await page.close();
  },
);

test(
  'filler: offers to save an answer once the user wrote it',
  { skip },
  async () => {
    const { page, sent, fill } = await open('english', (message) => {
      if (message.type === 'form-save') return { ok: true };
      if (message.type !== 'form-match') return null;
      const match = matchForm(message.fields!, cv, answers, LETTER);
      return { ok: true, ...match, reusable: match.unknown };
    });
    await fill();
    const save = page.getByRole('button', { name: 'Save this answer' });
    assert.equal(await save.count(), 0);
    await page.locator('#shift').focus();
    await page.keyboard.press('ArrowDown');
    await page.locator('#why').fill('Only for this company');
    await save.waitFor();
    assert.equal(await save.count(), 1);
    await save.click();
    await page.getByText('Saved for next time').waitFor();
    assert.deepEqual(sent.at(-1), {
      type: 'form-save',
      question: 'Are you comfortable working US hours?',
      answer: 'Yes',
    });
    await page.close();
  },
);

test('filler: warns when the form has a rule about AI', { skip }, async () => {
  const { page, fill } = await open('english');
  const warning = page.getByText('has a rule about using AI');
  await fill();
  assert.equal(await warning.count(), 0);
  await page.evaluate(`document.querySelector('.note').textContent =
    'I will use only my own words. The use of AI will disqualify my application.'`);
  await fill();
  await warning.waitFor();
  await page.close();
});

test('filler: attaches the CV to the right box', { skip }, async () => {
  const { page, fill } = await open('english', (message) =>
    message.type === 'form-files'
      ? {
          ok: true,
          resume: { name: 'CV.pdf', base64: btoa('pdf') },
          coverLetter: null,
        }
      : null,
  );
  await fill();
  await page.getByRole('button', { name: 'Attach CV' }).click();
  await page.getByText('Attached: CV.pdf').waitFor();
  const names = `['resume', 'cover'].map((id) => document.getElementById(id).files[0]?.name ?? null)`;
  assert.deepEqual(await page.evaluate(names), ['CV.pdf', null]);
  await page.getByRole('button', { name: 'Attach cover letter' }).click();
  await page.getByText('No cover letter has been written').waitFor();
  await page.close();
});

test('filler: says so when the app is off', { skip }, async () => {
  const { page, fill } = await open('english', () => ({
    ok: false,
    error: 'Failed to fetch',
  }));
  await fill();
  await page.getByText('Failed to fetch').waitFor();
  assert.equal(await value(page, 'email'), '');
  await page.close();
});

test(
  'filler: older lists, past jobs, wrong dates and imported texts',
  { skip },
  async () => {
    const workCv = {
      ...cv,
      experience: [
        {
          ...cv.experience[0]!,
          organization: 'First Example',
          role: 'Lead',
          startDate: '2023-03',
          endDate: null,
        },
        {
          ...cv.experience[0]!,
          organization: 'Second Example',
          role: 'Tester',
          startDate: '2021-07',
          endDate: '2022-12',
        },
      ],
    };
    const { page, sent, fill } = await open('blocks', (message) => {
      const { fields = [], filled } = message as Sent & {
        filled?: FilledField[];
      };
      if (message.type === 'form-match') {
        return {
          ok: true,
          reusable: [],
          ...matchForm(
            fields,
            workCv,
            {
              ...answers,
              custom: [{ id: 'g', question: 'Gender', answer: 'Female' }],
            },
            null,
            null,
            filled,
          ),
        };
      }
      if (message.type === 'form-recognize') {
        return {
          ok: true,
          fills: fields
            .filter((f) => f.options.length)
            .map((f) => ({
              key: f.key,
              value: f.multiple ? [f.options[0], f.options[2]] : f.options[0],
              check: true,
              unsure: true,
              source: 'recognized',
            })),
        };
      }
      if (message.type === 'form-draft') {
        return {
          ok: true,
          answers: Object.fromEntries(
            message.questions!.map((q) => [
              q.key,
              (q as { instruction?: string }).instruction
                ? 'Texto con otro proyecto.'
                : 'Texto nuevo.',
            ]),
          ),
        };
      }
      return null;
    });
    const shown = (id: string) =>
      page.evaluate(
        `document.getElementById('${id}').closest('.ls-container').querySelector('.ls__single-value')?.textContent ?? ''`,
      );
    await fill();
    // The saved place is "Testville, Argentina"; the list only has towns.
    assert.equal(await shown('location.city'), 'Testville');
    assert.equal(await shown('gender'), 'Femenino');
    const asked = sent.find((m) => m.type === 'form-recognize')!.fields!;
    assert.ok(asked.some((f) => f.label === 'Describe a project you built.*'));
    // A list that takes several choices gets each of them.
    assert.deepEqual(
      await page.evaluate(
        `[...document.querySelectorAll('.ls__multi-value')].map((c) => c.textContent)`,
      ),
      ['Hammer', 'Drill'],
    );
    assert.equal(await value(page, 'posts\\.1\\.company'), 'First Example');
    assert.equal(await shown('posts.0.from_year'), '2021');
    assert.equal(await shown('posts.1.from_month'), 'Marzo');
    assert.equal(await shown('posts.0.area'), 'Sistemas');
    // It opened only once the area was chosen.
    assert.equal(await shown('posts.0.subarea'), 'Desarrollo');

    // What was already there changes only when asked.
    assert.equal(await shown('posts.0.from_month'), 'Agosto');
    await page.getByRole('button', { name: "Use my CV's dates" }).click();
    await idle(page);
    assert.equal(await shown('posts.0.from_month'), 'Julio');
    const texts = () =>
      page.evaluate(
        `[...document.querySelectorAll('section textarea')].map((t) => t.value)`,
      );
    assert.deepEqual(await texts(), ['Summary: a short text.', '']);
    await page.getByRole('button', { name: 'Rewrite it for this job' }).click();
    await idle(page);
    assert.deepEqual(await texts(), ['Texto nuevo.', '']);
    const draft = sent.at(-1) as Sent & { language: string };
    assert.equal(draft.language, 'es');
    assert.deepEqual(
      draft.questions!.map((q) => [
        q.label,
        (q as { maxLength?: number }).maxLength,
      ]),
      [['Descripción', 400]],
    );
    // One answer is written again with the user's pointer.
    await page.getByRole('button', { name: 'Change it…' }).click();
    await page
      .getByLabel('What should change in this answer')
      .fill('Habla del otro proyecto');
    await page.getByRole('button', { name: 'Write it again' }).click();
    await idle(page);
    assert.deepEqual(await texts(), ['Texto con otro proyecto.', '']);
    const redo = sent.at(-1)!.questions![0] as {
      instruction?: string;
      current?: string;
    };
    assert.equal(redo.instruction, 'Habla del otro proyecto');
    assert.equal(redo.current, 'Texto nuevo.');
    // The box that only takes pictures is not offered for the CV.
    await page.getByRole('button', { name: 'Attach CV' }).waitFor();
    await page.close();
  },
);

test(
  'filler: one field is answered from a question the user gives',
  { skip },
  async () => {
    let model = true;
    const { page, sent, fill } = await open('tricky', (message) => {
      if (message.type !== 'form-draft') return null;
      return model
        ? {
            ok: true,
            answers: Object.fromEntries(
              message.questions!.map((q) => [q.key, `About: ${q.label}`]),
            ),
          }
        : {
            ok: false,
            error: 'No writing model is set. Add one in settings first.',
          };
    });
    const one = page.getByRole('button', { name: 'Answer one field…' });
    const question = page.getByLabel('The question this field answers');
    const answer = async (id: string, text: string) => {
      await page.locator(`#${id}`).focus();
      await one.click();
      await question.fill(text);
      await page.getByRole('button', { name: 'Answer it' }).click();
      await idle(page);
    };
    await fill();
    // No field was clicked yet: the filler moving around does not count.
    await one.click();
    await page.getByText('Click into the answer box on the page').waitFor();

    await page.locator('#vague').focus();
    await one.click();
    await page.getByText('The page calls it: Level').waitFor();
    await page.getByRole('button', { name: 'Answer it' }).click();
    await page.getByText('Paste or type the question first').waitFor();
    // A question the saved answers cover needs no model.
    await question.fill('What is your English level?');
    await page.getByRole('button', { name: 'Answer it' }).click();
    await idle(page);
    assert.equal(await value(page, 'vague'), 'C2');
    assert.ok(!sent.some((m) => m.type === 'form-draft'));

    // One nothing covers is written by the model, also over what was there.
    await answer('degree', 'Team values');
    assert.equal(await value(page, 'degree'), 'About: Team values');
    await page.locator('#degree').focus();
    await one.click();
    await page.getByText('What is in the field now will be replaced').waitFor();
    await question.fill('Favourite tool');
    await page.getByRole('button', { name: 'Answer it' }).click();
    await idle(page);
    assert.equal(await value(page, 'degree'), 'About: Favourite tool');
    assert.deepEqual(
      sent
        .filter((m) => m.type === 'form-draft')
        .flatMap((m) => m.questions!.map((q) => q.label)),
      ['Team values', 'Favourite tool'],
    );
    // Filling again asks with the user's question, not the page's label.
    await page.locator('#degree').fill('');
    await fill();
    const again = sent.findLast((m) => m.type === 'form-match')!.fields!;
    assert.ok(again.some((f) => f.label === 'Favourite tool'));
    assert.ok(!again.some((f) => f.label === 'Highest qualification obtained'));

    // Private fields stay with the user, whatever the question says.
    const drafts = sent.filter((m) => m.type === 'form-draft').length;
    await answer('user', 'Password');
    await page.getByText('Nothing was filled in: private').waitFor();
    assert.equal(await value(page, 'user'), '');
    assert.equal(sent.filter((m) => m.type === 'form-draft').length, drafts);

    // A request that fails says why.
    model = false;
    await answer('company', 'What do you like most about your work?');
    await page.getByText('No writing model is set').waitFor();
    assert.equal(await value(page, 'company'), '');
    await page.close();
  },
);

test(
  'filler: a written answer for one field needs a job',
  { skip },
  async () => {
    const { page, sent } = await open('english');
    await page.evaluate(
      `window.startFill({ type: 'form-start', jobId: null, jobTitle: '' }, null, () => {})`,
    );
    await idle(page);
    await page.locator('#why').focus();
    await page.getByRole('button', { name: 'Answer one field…' }).click();
    await page
      .getByLabel('The question this field answers')
      .fill('Why this company?');
    await page.getByRole('button', { name: 'Answer it' }).click();
    await page.getByText('A written answer needs a job').waitFor();
    assert.ok(!sent.some((m) => m.type === 'form-draft'));
    await page.close();
  },
);

test(
  'filler: typing in the panel works on pages with their own key shortcuts',
  { skip },
  async () => {
    const { page, sent, fill } = await open('english', (message) =>
      message.type === 'form-draft'
        ? { ok: true, answers: { [message.questions![0]!.key]: 'Written.' } }
        : null,
    );
    // Such pages see the panel as "not a text box" and take the letters.
    await page.evaluate(`for (const type of ['keydown', 'keypress', 'keyup']) {
      for (const capture of [true, false]) {
        document.addEventListener(type, (event) => {
          if (!event.target.matches('input, textarea')) event.preventDefault();
        }, capture);
      }
    }`);
    await fill();
    await page.locator('#why').focus();
    await page.getByRole('button', { name: 'Answer one field…' }).click();
    const question = page.getByLabel('The question this field answers');
    await question.focus();
    await page.keyboard.type('Why us?');
    assert.equal(await question.inputValue(), 'Why us?');
    // Nor may the page stop a click from putting the cursor back in the box.
    await page.evaluate(`for (const type of ['pointerdown', 'mousedown', 'selectstart']) {
      document.addEventListener(type, (event) => {
        if (!event.target.matches('input, textarea, label')) event.preventDefault();
      }, true);
    }`);
    await page.locator('#why').click();
    const at = (await question.boundingBox())!;
    await page.mouse.click(at.x + at.width - 30, at.y + 12);
    await page.keyboard.type(' Yes.');
    assert.equal(await question.inputValue(), 'Why us? Yes.');
    await page.keyboard.press('Control+Enter');
    await idle(page);
    assert.equal(await value(page, 'why'), 'Written.');
    assert.equal(sent.at(-1)!.questions![0]!.label, 'Why us? Yes.');
    await page.close();
  },
);

test(
  'filler: the one-field box keeps its text and follows the clicked field',
  { skip },
  async () => {
    const { page, fill } = await open('tricky');
    await fill();
    await page.locator('#degree').focus();
    await page.getByRole('button', { name: 'Answer one field…' }).click();
    const question = page.getByLabel('The question this field answers');
    await question.fill('What is your English level?');
    // Typing in the page redraws the panel: the box keeps its text and takes no cursor.
    await page.locator('#react').focus();
    await page.getByText('The page calls it: Years using React').waitFor();
    await page.keyboard.type('12', { delay: 50 });
    await page.waitForTimeout(500);
    assert.equal(await value(page, 'react'), '12');
    assert.equal(await page.evaluate('document.activeElement.id'), 'react');
    assert.equal(await question.inputValue(), 'What is your English level?');
    // The field clicked last is the one that gets the answer.
    await page.locator('#vague').focus();
    await page.getByText('The page calls it: Level').waitFor();
    await page.getByRole('button', { name: 'Answer it' }).click();
    await idle(page);
    assert.equal(await value(page, 'vague'), 'C2');
    assert.equal(await value(page, 'degree'), '');
    await page.close();
  },
);

test(
  'filler: adds a block per past job and study with the form’s own buttons, as Breezy’s forms want',
  { skip },
  async () => {
    const blockCv = {
      ...cv,
      experience: [
        {
          ...cv.experience[0]!,
          organization: 'First Example',
          role: 'Lead',
          startDate: '2023-03',
          endDate: null,
        },
        {
          ...cv.experience[0]!,
          organization: 'Second Example',
          role: 'Tester',
          startDate: '2021-07',
          endDate: '2022-12',
        },
      ],
      education: [
        {
          ...cv.education[0]!,
          institution: 'Example U',
          title: 'BSc',
          startDate: '2015-03',
          endDate: '2019-12',
        },
      ],
    };
    const { page, sent, fill } = await open('repeat', (message) => {
      const { fields = [], filled } = message as Sent & {
        filled?: FilledField[];
      };
      if (message.type === 'form-match') {
        return {
          ok: true,
          reusable: [],
          ...matchForm(fields, blockCv, answers, null, null, filled),
        };
      }
      return null;
    });
    await fill();
    const at = (list: string, n: number, model: string) =>
      page
        .locator(`#${list} > li:nth-child(${n}) [ng-model$=".${model}"]`)
        .inputValue();

    assert.equal(await page.locator('#jobs > li').count(), 2);
    assert.equal(await page.locator('#schools > li').count(), 1);
    assert.equal(await at('jobs', 1, 'company_name'), 'First Example');
    assert.equal(await at('jobs', 1, 'title'), 'Lead');
    assert.equal(await at('jobs', 1, 'date_start'), '2023-03-01');
    // Still going on: the end stays empty.
    assert.equal(await at('jobs', 1, 'date_end'), '');
    assert.equal(await at('jobs', 2, 'company_name'), 'Second Example');
    assert.equal(await at('jobs', 2, 'date_start'), '2021-07-01');
    assert.equal(await at('jobs', 2, 'date_end'), '2022-12-01');
    assert.equal(await at('schools', 1, 'school_name'), 'Example U');
    assert.equal(await at('schools', 1, 'field_of_study'), 'BSc');
    assert.equal(await at('schools', 1, 'date_end'), '2019-12-01');

    // Labels come from the heading or text just before each box, not the placeholder "Empresa".
    const asked = sent
      .filter((m) => m.type === 'form-match')
      .flatMap((m) => m.fields ?? []);
    const label = (name: string) => asked.find((f) => f.name === name)?.label;
    assert.equal(label('cName'), 'Nombre completo');
    assert.equal(label('work_history.0.date_start'), 'Fecha de inicio');
    assert.equal(label('education.0.date_end'), 'Fecha de finalización');

    // A job's summary is an open question for the writing model; the trap stays empty; nothing was sent.
    await page.getByText('Resumen · First Example').waitFor();
    assert.equal(await value(page, 'hp_1'), '');
    assert.equal(
      await page.evaluate('document.body.dataset.sent ?? null'),
      null,
    );
    await page
      .getByText('Added 3 blocks for your past jobs and studies')
      .waitFor();
    await page.close();
  },
);
