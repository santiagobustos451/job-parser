// A checklist for trying the app by hand. Marks and notes stay in this browser.
import { fill, h } from '../js/dom.js';
import { mark, t, tn } from '../js/i18n.js';
import { MANUAL } from './manual.js';

const SECTIONS = [
  {
    title: mark('Starting the app'),
    about: mark('Windows. The Linux Mint steps are at the end.'),
    steps: [
      {
        id: 'launch',
        do: mark('Start the app with "Job matches.exe".'),
        expect: mark('App, Pages and AI models all say Running, and Open the app shows your matches.'),
      },
      {
        id: 'log',
        do: mark('Ask the AI for a cover letter and watch the log while it writes.'),
        expect: mark('The log says "Writing a cover letter for" that job, and later that it is ready.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'stop',
        do: mark('Close the launcher window, click its icon beside the clock, then press Quit and open it again.'),
        expect: mark(
          'Closing leaves the app working and the icon brings the window back. After Quit the app page stops working, until you open the launcher again.',
        ),
      },
    ],
  },
  {
    title: mark('The app'),
    about: mark('About 10 minutes, on your computer.'),
    steps: [
      {
        id: 'matches',
        do: mark('Open a job in Matches and read why it ranks there.'),
        expect: mark('The reason makes sense for you, and the link opens the original posting.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'addlink',
        do: mark('Add a job you found yourself by pasting its link.'),
        expect: mark('The details are right, and after saving it opens with a score and the Interested mark.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'rate',
        do: mark('Mark one job Good match and another Poor match, then reload the page.'),
        expect: mark('Both marks are still there. Rate for real: the app learns after 10 of each.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'draft',
        do: mark('Have the AI write a CV and a cover letter for a job you like.'),
        expect: mark('Both appear below the button in under a minute and say nothing untrue about you.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'download',
        do: mark('Download both as PDF files and open them.'),
        expect: mark('They are in your Downloads folder, named after you and the company, and look ready to send.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'targets',
        do: mark('Check your four active targets: job titles, words to skip, and regions.'),
        expect: mark('They describe jobs you would take, and the regions are the ones you can work from.'),
        link: [mark('Open Target jobs'), '/#/targets'],
      },
      {
        id: 'profile',
        do: mark(
          'Add something new to your CV with AI: paste a few lines about a course or a project, answer one question, and check the result.',
        ),
        expect: mark(
          'Only what you gave it was added, your other entries are unchanged, and your email and phone are still right. Press Undo changes if you were only trying it.',
        ),
        link: [mark('Open Your CV'), '/#/profile'],
      },
      {
        id: 'settings',
        do: mark('Check your models and job boards.'),
        expect: mark('Both models answer when you press Test, and the boards you want are ticked.'),
        link: [mark('Open Settings'), '/#/settings'],
      },
      {
        id: 'answers',
        do: mark('Read your saved form answers once and correct any that are wrong.'),
        expect: mark('Every answer is true. Claude filled in several from your CV.'),
        link: [mark('Open Form answers'), '/#/answers'],
      },
    ],
  },
  {
    title: mark('A real search'),
    about: mark('About half an hour, mostly waiting. A browser window opens by itself; leave it alone.'),
    steps: [
      {
        id: 'search',
        do: mark('Press Search for new jobs and wait until it finishes.'),
        expect: mark('Every board shows a result, and new jobs appear in Matches.'),
        link: [mark('Open Search'), '/#/search'],
      },
      {
        id: 'place',
        do: mark('Check that no job in Matches needs you in a city you did not choose.'),
        expect: mark(
          'Every job is remote, in one of your cities, or marked as needing a move abroad. If one is not, note its title here.',
        ),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'away',
        do: mark('Find jobs marked "Requires moving" or "May require living there" in Matches.'),
        expect: mark(
          'They are in Europe or Brazil, score 75 or more, and need only Spanish or English. There may be none on some days.',
        ),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'passport',
        do: mark('If you are an EU citizen, have the AI write a cover letter for a job in Europe. If not, skip this.'),
        expect: mark('It says you are an EU citizen and need no visa, and does not say you live in Europe.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'learn',
        do: mark('Once you have rated 10 jobs you like and 10 you do not, let the app learn from them.'),
        expect: mark('The jobs you would take move up. Skip this until you have enough ratings.'),
        link: [mark('Open Stats'), '/#/stats'],
      },
    ],
  },
  {
    title: mark('Telegram'),
    about: mark('On your phone, with the app running on the computer.'),
    steps: [
      {
        id: 'digest',
        do: mark(
          'Send yourself a digest, the Telegram message with your best new jobs. Run this in the backend folder.',
        ),
        code: 'npm run search:daily -- --no-search',
        expect: mark('A title with the date, up to 5 jobs, and a last message with how many more are waiting.'),
      },
      {
        id: 'skip',
        do: mark('Press Skip on one job, then "Skipped. Undo".'),
        expect: mark('The buttons change each time, and the job ends up not skipped.'),
      },
      {
        id: 'queue',
        do: mark('Press Prepare application on two jobs, one right after the other.'),
        expect: mark('A pinned message shows what is being written and what waits. It disappears when both are done.'),
      },
      {
        id: 'pdf',
        do: mark('Open the CV and the cover letter PDFs that arrive.'),
        expect: mark('They look professional and fit the job.'),
      },
      {
        id: 'change',
        do: mark('Press Change…, pick another language, and wait for the new version.'),
        expect: mark('New PDFs arrive in that language.'),
      },
      {
        id: 'approve',
        do: mark('Press Approve.'),
        expect: mark(
          'It shows where to apply. Nothing is sent to the company. Press "I sent it" only if you really applied.',
        ),
      },
    ],
  },
  {
    title: mark('Extension: practice forms'),
    about: mark(
      'In Firefox. Open about:debugging#/runtime/this-firefox, press "Load Temporary Add-on…" and pick extension/manifest.json. Firefox forgets it when it closes.',
    ),
    steps: [
      {
        id: 'connected',
        do: mark('Press the extension button.'),
        expect: mark('It says "Connected to the app." Reload it first if you loaded it before today.'),
      },
      {
        id: 'spanish',
        do: mark('On the Spanish practice form, press Alt+Shift+F.'),
        expect: mark('Your DNI is filled and orange. Pay is a monthly amount in pesos.'),
        link: [mark('Open the Spanish form'), '/practice/spanish.html'],
      },
      {
        id: 'english',
        do: mark('On the English practice form, pick a job in the extension and press Fill in this form.'),
        expect: mark('Green and orange fields are right, and red ones say why they were left to you.'),
        link: [mark('Open the English form'), '/practice/english.html'],
      },
      {
        id: 'drafts',
        do: mark('Have the AI answer the open questions on the English form.'),
        expect: mark(
          'Questions such as "Why do you want to work here?" get short answers that are true and sound like you.',
        ),
        link: [mark('Open the English form'), '/practice/english.html'],
      },
      {
        id: 'tricky2',
        do: mark('Fill in the tricky form, without choosing a job.'),
        expect: mark(
          '"Needs you" lists only Username and LinkedIn. City is picked from its list, guesses have a dashed outline and a ⚠, and nothing is submitted.',
        ),
        link: [mark('Open the tricky form'), '/practice/tricky.html'],
      },
      {
        id: 'again',
        do: mark('Change one field by hand, then press Fill again.'),
        expect: mark('What you wrote stays.'),
        link: [mark('Open the tricky form'), '/practice/tricky.html'],
      },
      {
        id: 'onefield',
        do: mark(
          'Click into the box under "Level", press "Answer one field…" in the panel, and give it the question "What is your English level?".',
        ),
        expect: mark(
          'The box gets your English level. With an empty question it asks you for one, and it never fills in Password.',
        ),
        link: [mark('Open the tricky form'), '/practice/tricky.html'],
      },
      {
        id: 'blocks',
        do: mark('Fill in the form about past jobs, then correct its dates and rewrite its text.'),
        expect: mark(
          'Company, dates and lists fill in from your CV. The text that was already there changes only when you press Rewrite.',
        ),
        link: [mark('Open the past jobs form'), '/practice/blocks.html'],
      },
    ],
  },
  {
    title: mark('Extension: real sites'),
    about: mark('In Firefox, with your own accounts.'),
    steps: [
      {
        id: 'capture',
        do: mark('Open a search from the Launch pad and scroll through the results.'),
        expect: mark('Jobs get a badge such as "New" or "Saved" with a score, and the new ones appear in Matches.'),
        link: [mark('Open Launch pad'), '/#/launchpad'],
      },
      {
        id: 'advance',
        do: mark('On a results page, press Alt+Shift+A and keep your hands off.'),
        expect: mark('It opens each new job, then goes to the next page. Any key or click pauses it.'),
        link: [mark('Open Launch pad'), '/#/launchpad'],
      },
    ],
  },
  {
    title: mark('One real application'),
    about: mark('In Firefox, with a job you really want. Nothing is sent until you press the company’s own button.'),
    steps: [
      {
        id: 'real-choose',
        do: mark('Choose a job that says "On the company’s site" and mark it Interested.'),
        expect: mark('It stays marked. This is what puts the job in the extension’s list.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'real-write',
        do: mark('Have the AI write your CV and cover letter for that job, and read both.'),
        expect: mark('Everything in them is true, and they are in the language of the posting.'),
        link: [mark('Open Matches'), '/#/matches'],
      },
      {
        id: 'real-open',
        do: mark('Open the posting and press its Apply button to reach the company’s form.'),
        expect: mark('The form opens in its own tab. Sign in or create an account yourself if it asks.'),
      },
      {
        id: 'real-fill',
        do: mark('Press the extension button, choose the job, and press Fill in this form.'),
        expect: mark('Most fields fill in. "Needs you" has only things the app could not know.'),
      },
      {
        id: 'real-check',
        do: mark('Check every orange and ⚠ field, above all pay, visas, and dropdowns.'),
        expect: mark('The answers are right. Note here any that are wrong, with the exact question.'),
      },
      {
        id: 'real-drafts',
        do: mark('If the form asks open questions, such as "Why do you want to work here?", have the AI answer them.'),
        expect: mark('The answers are true and sound like you.'),
      },
      {
        id: 'real-attach',
        do: mark('Press Attach CV, and Attach cover letter if it is offered.'),
        expect: mark('The form shows the files. If it fills fields from your CV, check that they are still right.'),
      },
      {
        id: 'real-steps',
        do: mark('If the form has more pages, go to the next one and press Alt+Shift+F.'),
        expect: mark('It fills each page in turn.'),
      },
      {
        id: 'real-send',
        do: mark('Read it all once more and send it yourself. Then press I sent it in the extension.'),
        expect: mark('The job appears in the Applied list of Matches, marked "Applied today".'),
        link: [mark('Open the Applied list'), '/#/matches?tab=applied'],
      },
      {
        id: 'stages',
        do: mark('Change the stage of an application, then change it back.'),
        expect: mark('The new stage shows beside the job in the list, and is still there after you reload the page.'),
        link: [mark('Open the Applied list'), '/#/matches?tab=applied'],
      },
    ],
  },
  {
    title: mark('Linux Mint'),
    about: mark('On your main computer.'),
    steps: [
      {
        id: 'setup',
        do: mark('Run the setup, choosing when the daily search should start.'),
        code: './setup.sh --daily 09:00',
        expect: mark('It finishes without errors.'),
      },
      {
        id: 'start',
        do: mark('Start the app with "Job matches" in the menu.'),
        expect: mark(
          'A window with a log opens, App and Pages say Running, and Open the app works. A new computer starts empty until you set it up.',
        ),
      },
      {
        id: 'daily',
        do: mark('Wait for the next daily search. Run the app on one computer only.'),
        expect: mark('The digest arrives in Telegram without you doing anything.'),
      },
    ],
  },
];

/** Words the app uses in its own way. */
const WORDS = [
  [mark('Target job'), mark('A kind of job you want, such as IT support, with its titles, search words and places.')],
  [mark('Match'), mark('A job the app found that fits one of your target jobs. Its score goes from 0 to 100.')],
  [
    mark('Documents, or drafts'),
    mark(
      'A CV (the app calls it Resume) and a cover letter the AI writes for one job, from your own CV. They are saved with that job, and nobody receives them until you send them.',
    ),
  ],
  [
    mark('Write with API'),
    mark('The button that makes the AI write those documents. It is in Matches, under "Apply", once you open a job.'),
  ],
  [
    mark('Everyday model and writing model'),
    mark('the two AIs. The everyday one rates jobs; the writing one writes to companies.'),
  ],
  [mark('Digest'), mark('The daily Telegram message with your best new jobs.')],
  [mark('Launch pad'), mark('Ready-made LinkedIn and Indeed searches for when you browse yourself.')],
  [
    mark('Panel'),
    mark('The box the extension shows at the bottom right of a form, saying what it filled and what is left.'),
  ],
  [
    mark('Open question'),
    mark('One that needs sentences, such as "Why do you want to work here?" Write drafts answers these.'),
  ],
];

const KEY = 'job-matches-checklist';
const MARKS = [
  ['ok', mark('Works')],
  ['bad', mark('Problem')],
  ['later', mark('Skip')],
];
const steps = SECTIONS.flatMap((s) => s.steps);
const $ = (id) => document.getElementById(id);

let state = {};
try {
  state = JSON.parse(localStorage.getItem(KEY)) ?? {};
} catch {
  // Unreadable marks: start again.
}
/** Instructions that are open, so marking a step does not close them. */
const open = new Set();
const markOf = (id) => state[id]?.mark ?? null;
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

function drawCount() {
  const count = (mark) => steps.filter((s) => markOf(s.id) === mark).length;
  const done = steps.filter((s) => markOf(s.id)).length;
  const problems = count('bad');
  const values = { done, total: steps.length };
  $('count').textContent = problems
    ? tn(problems, '{done} of {total} done, {n} problem', '{done} of {total} done, {n} problems', values)
    : t('{done} of {total} done', values);
  $('progress').max = steps.length;
  $('progress').value = done;
}

function manualOf(step) {
  const { how, tip } = MANUAL[step.id];
  const details = h(
    'details',
    { class: 'how' },
    h('summary', null, t('How to use it')),
    h(
      'ol',
      null,
      how.map((line) => h('li', null, t(line))),
    ),
    tip ? h('p', null, h('strong', null, t('Good to know: ')), t(tip)) : null,
  );
  details.open = open.has(step.id);
  details.addEventListener('toggle', () => (details.open ? open.add(step.id) : open.delete(step.id)));
  return details;
}

function stepItem(step) {
  const item = h('li');
  const draw = () => {
    const mark = markOf(step.id);
    item.className = `step ${mark ?? ''}`;
    const note = h('textarea', {
      rows: 2,
      placeholder: t('What did you see?'),
      'aria-label': t('What went wrong: {step}', { step: t(step.do) }),
      oninput: (event) => {
        state[step.id].note = event.target.value;
        save();
      },
    });
    note.value = state[step.id]?.note ?? '';
    fill(
      item,
      h('h3', null, t(step.do)),
      step.code ? h('code', null, step.code) : null,
      manualOf(step),
      h('p', { class: 'expect' }, h('strong', null, t('It works if: ')), t(step.expect)),
      h(
        'div',
        { class: 'marks' },
        MARKS.map(([value, label]) =>
          h(
            'button',
            {
              class: value,
              'aria-pressed': String(mark === value),
              onclick: () => {
                // Pressing the same mark again takes it off; the note is kept.
                state[step.id] = { ...state[step.id], mark: mark === value ? null : value };
                save();
                draw();
                drawCount();
                item.querySelector(`button.${value}`).focus();
                if (value === 'bad' && mark !== 'bad') item.querySelector('textarea').focus();
              },
            },
            t(label),
          ),
        ),
        step.link ? h('a', { href: step.link[1], target: '_blank' }, t(step.link[0])) : null,
      ),
      mark === 'bad' ? note : null,
    );
  };
  draw();
  return item;
}

function drawAll() {
  const onlyLeft = $('todo').checked;
  const sections = SECTIONS.map((s) => ({
    ...s,
    steps: onlyLeft ? s.steps.filter((step) => !markOf(step.id)) : s.steps,
  })).filter((s) => s.steps.length > 0);
  fill(
    $('sections'),
    sections.length
      ? sections.map((s) =>
          h('section', null, h('h2', null, t(s.title)), h('p', null, t(s.about)), h('ol', null, s.steps.map(stepItem))),
        )
      : h(
          'section',
          null,
          h('h2', null, t('Everything is checked')),
          h('p', null, t('Copy the report to share problems.')),
        ),
  );
  drawCount();
}

// The report is read by a developer tool: its wording stays in English whatever the language of the page.
function report() {
  const done = steps.filter((s) => markOf(s.id)).length;
  const problems = steps.filter((s) => markOf(s.id) === 'bad').length;
  const count =
    `${done} of ${steps.length} done` + (problems ? `, ${problems} ${problems === 1 ? 'problem' : 'problems'}` : '');
  const lines = [`Test checklist: ${count}`];
  for (const section of SECTIONS) {
    const of = (mark) => section.steps.filter((s) => markOf(s.id) === mark);
    lines.push('', `${section.title}: ${of('ok').length} of ${section.steps.length} work`);
    for (const s of of('bad')) lines.push(`- PROBLEM: ${s.do} ${state[s.id].note?.trim() || '(no note)'}`);
    for (const s of of('later')) lines.push(`- Skipped: ${s.do}`);
    for (const s of of(null)) lines.push(`- Not done: ${s.do}`);
  }
  return lines.join('\n');
}

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(report());
    $('copy').textContent = t('Copied');
  } catch {
    $('copy').textContent = t('Could not copy');
  }
  setTimeout(() => ($('copy').textContent = t('Copy report')), 2000);
});
$('todo').addEventListener('change', drawAll);
$('manual').addEventListener('change', () => {
  open.clear();
  if ($('manual').checked) for (const step of steps) open.add(step.id);
  drawAll();
});
$('reset').addEventListener('click', () => {
  if (!confirm(t('Clear all marks and notes?'))) return;
  state = {};
  save();
  drawAll();
});
drawAll();

// The fixed text of the page, in the language chosen in the app.
document.title = t('Manual and test checklist');
$('heading').textContent = t('Manual and checklist');
$('copy').textContent = t('Copy report');
$('progress').setAttribute('aria-label', t('Steps done'));
$('lead').textContent = t(
  'Every function of the app, with how to use it and how to tell that it works. Mark each one as you try it. ' +
    'If something breaks, write what you saw, then press Copy report and paste it to Claude. ' +
    'Your marks are saved in this browser.',
);
$('words-title').textContent = t('Words used here');
$('manual-label').textContent = t('Open all instructions');
$('todo-label').textContent = t('Show only what is left');
$('reset').textContent = t('Clear all marks');

fill(
  $('words'),
  WORDS.flatMap(([word, meaning]) => [h('dt', null, t(word)), h('dd', null, t(meaning))]),
);
