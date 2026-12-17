// A checklist for trying the app by hand. Marks and notes stay in this browser.
import { fill, h } from '../js/dom.js';
import { MANUAL } from './manual.js';

const SECTIONS = [
  {
    title: 'Starting the app',
    about: 'Windows. The Linux Mint steps are at the end.',
    steps: [
      {
        id: 'launch',
        do: 'Start the app with "Job matches.exe".',
        expect: 'App, Pages and AI models all say Running, and Open the app shows your matches.',
      },
      {
        id: 'log',
        do: 'Ask the AI for a cover letter and watch the log while it writes.',
        expect: 'The log says "Writing a cover letter for" that job, and later that it is ready.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'stop',
        do: 'Close the launcher window, click its icon beside the clock, then press Quit and open it again.',
        expect:
          'Closing leaves the app working and the icon brings the window back. After Quit the app page stops working, until you open the launcher again.',
      },
    ],
  },
  {
    title: 'The app',
    about: 'About 10 minutes, on your computer.',
    steps: [
      {
        id: 'matches',
        do: 'Open a job in Matches and read why it ranks there.',
        expect: 'The reason makes sense for you, and the link opens the original posting.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'addlink',
        do: 'Add a job you found yourself by pasting its link.',
        expect: 'The details are right, and after saving it opens with a score and the Interested mark.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'rate',
        do: 'Mark one job Good match and another Poor match, then reload the page.',
        expect: 'Both marks are still there. Rate for real: the app learns after 10 of each.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'draft',
        do: 'Have the AI write a CV and a cover letter for a job you like.',
        expect: 'Both appear below the button in under a minute and say nothing untrue about you.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'download',
        do: 'Download both as PDF files and open them.',
        expect: 'They are in your Downloads folder, named after you and the company, and look ready to send.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'targets',
        do: 'Check your four active targets: job titles, words to skip, and regions.',
        expect: 'They describe jobs you would take. Europe and Brazil are in the regions.',
        link: ['Open Target jobs', '/#/targets'],
      },
      {
        id: 'profile',
        do: 'Add something new to your CV with AI: paste a few lines about a course or a project, answer one question, and check the result.',
        expect:
          'Only what you gave it was added, your other entries are unchanged, and your email and phone are still right. Press Undo changes if you were only trying it.',
        link: ['Open Your CV', '/#/profile'],
      },
      {
        id: 'settings',
        do: 'Check your models and job boards.',
        expect: 'Both models answer when you press Test, and the boards you want are ticked.',
        link: ['Open Settings', '/#/settings'],
      },
      {
        id: 'answers',
        do: 'Read your saved form answers once and correct any that are wrong.',
        expect: 'Every answer is true. Claude filled in several from your CV.',
        link: ['Open Form answers', '/#/answers'],
      },
    ],
  },
  {
    title: 'A real search',
    about: 'About half an hour, mostly waiting. A browser window opens by itself; leave it alone.',
    steps: [
      {
        id: 'search',
        do: 'Press Search for new jobs and wait until it finishes.',
        expect: 'Every board shows a result, and new jobs appear in Matches.',
        link: ['Open Search', '/#/search'],
      },
      {
        id: 'place',
        do: 'Check that no job in Matches needs you in another Argentine city.',
        expect:
          'Every job is remote, in Córdoba, or marked as needing a move abroad. If one is not, note its title here.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'away',
        do: 'Find jobs marked "Requires moving" or "May require living there" in Matches.',
        expect:
          'They are in Europe or Brazil, score 75 or more, and need only Spanish or English. There may be none on some days.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'passport',
        do: 'Have the AI write a cover letter for one of the European jobs.',
        expect: 'It says you are an EU citizen with an Italian passport, and does not say you live in Europe.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'learn',
        do: 'Once you have rated 10 jobs you like and 10 you do not, let the app learn from them.',
        expect: 'The jobs you would take move up. Skip this until you have enough ratings.',
        link: ['Open Stats', '/#/stats'],
      },
    ],
  },
  {
    title: 'Telegram',
    about: 'On your phone, with the app running on the computer.',
    steps: [
      {
        id: 'digest',
        do: 'Send yourself a digest, the Telegram message with your best new jobs. Run this in the backend folder.',
        code: 'npm run search:daily -- --no-search',
        expect: 'A title with the date, up to 5 jobs, and a last message with how many more are waiting.',
      },
      {
        id: 'skip',
        do: 'Press Skip on one job, then "Skipped. Undo".',
        expect: 'The buttons change each time, and the job ends up not skipped.',
      },
      {
        id: 'queue',
        do: 'Press Prepare application on two jobs, one right after the other.',
        expect: 'A pinned message shows what is being written and what waits. It disappears when both are done.',
      },
      {
        id: 'pdf',
        do: 'Open the CV and the cover letter PDFs that arrive.',
        expect: 'They look professional and fit the job.',
      },
      {
        id: 'change',
        do: 'Press Change…, pick another language, and wait for the new version.',
        expect: 'New PDFs arrive in that language.',
      },
      {
        id: 'approve',
        do: 'Press Approve.',
        expect:
          'It shows where to apply. Nothing is sent to the company. Press "I sent it" only if you really applied.',
      },
    ],
  },
  {
    title: 'Extension: practice forms',
    about:
      'In Firefox. Open about:debugging#/runtime/this-firefox, press "Load Temporary Add-on…" and pick extension/manifest.json. Firefox forgets it when it closes.',
    steps: [
      {
        id: 'connected',
        do: 'Press the extension button.',
        expect: 'It says "Connected to the app." Reload it first if you loaded it before today.',
      },
      {
        id: 'spanish',
        do: 'On the Spanish practice form, press Alt+Shift+F.',
        expect: 'Your DNI is filled and orange. Pay is a monthly amount in pesos.',
        link: ['Open the Spanish form', '/practice/spanish.html'],
      },
      {
        id: 'english',
        do: 'On the English practice form, pick a job in the extension and press Fill in this form.',
        expect: 'Green and orange fields are right, and red ones say why they were left to you.',
        link: ['Open the English form', '/practice/english.html'],
      },
      {
        id: 'drafts',
        do: 'Have the AI answer the open questions on the English form.',
        expect: 'Questions such as "Why do you want to work here?" get short answers that are true and sound like you.',
        link: ['Open the English form', '/practice/english.html'],
      },
      {
        id: 'tricky2',
        do: 'Fill in the tricky form, without choosing a job.',
        expect:
          '"Needs you" lists only Username and LinkedIn. City is picked from its list, guesses have a dashed outline and a ⚠, and nothing is submitted.',
        link: ['Open the tricky form', '/practice/tricky.html'],
      },
      {
        id: 'again',
        do: 'Change one field by hand, then press Fill again.',
        expect: 'What you wrote stays.',
        link: ['Open the tricky form', '/practice/tricky.html'],
      },
      {
        id: 'onefield',
        do: 'Click into the box under "Level", press "Answer one field…" in the panel, and give it the question "What is your English level?".',
        expect:
          'The box gets your English level. With an empty question it asks you for one, and it never fills in Password.',
        link: ['Open the tricky form', '/practice/tricky.html'],
      },
      {
        id: 'blocks',
        do: 'Fill in the form about past jobs, then correct its dates and rewrite its text.',
        expect:
          'Company, dates and lists fill in from your CV. The text that was already there changes only when you press Rewrite.',
        link: ['Open the past jobs form', '/practice/blocks.html'],
      },
    ],
  },
  {
    title: 'Extension: real sites',
    about: 'In Firefox, with your own accounts.',
    steps: [
      {
        id: 'capture',
        do: 'Open a search from the Launch pad and scroll through the results.',
        expect: 'Jobs get a badge such as "New" or "Saved" with a score, and the new ones appear in Matches.',
        link: ['Open Launch pad', '/#/launchpad'],
      },
      {
        id: 'advance',
        do: 'On a results page, press Alt+Shift+A and keep your hands off.',
        expect: 'It opens each new job, then goes to the next page. Any key or click pauses it.',
        link: ['Open Launch pad', '/#/launchpad'],
      },
    ],
  },
  {
    title: 'One real application',
    about: 'In Firefox, with a job you really want. Nothing is sent until you press the company’s own button.',
    steps: [
      {
        id: 'real-choose',
        do: 'Choose a job that says "On the company’s site" and mark it Interested.',
        expect: 'It stays marked. This is what puts the job in the extension’s list.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'real-write',
        do: 'Have the AI write your CV and cover letter for that job, and read both.',
        expect: 'Everything in them is true, and they are in the language of the posting.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'real-open',
        do: 'Open the posting and press its Apply button to reach the company’s form.',
        expect: 'The form opens in its own tab. Sign in or create an account yourself if it asks.',
      },
      {
        id: 'real-fill',
        do: 'Press the extension button, choose the job, and press Fill in this form.',
        expect: 'Most fields fill in. "Needs you" has only things the app could not know.',
      },
      {
        id: 'real-check',
        do: 'Check every orange and ⚠ field, above all pay, visas, and dropdowns.',
        expect: 'The answers are right. Note here any that are wrong, with the exact question.',
      },
      {
        id: 'real-drafts',
        do: 'If the form asks open questions, such as "Why do you want to work here?", have the AI answer them.',
        expect: 'The answers are true and sound like you.',
      },
      {
        id: 'real-attach',
        do: 'Press Attach CV, and Attach cover letter if it is offered.',
        expect: 'The form shows the files. If it fills fields from your CV, check that they are still right.',
      },
      {
        id: 'real-steps',
        do: 'If the form has more pages, go to the next one and press Alt+Shift+F.',
        expect: 'It fills each page in turn.',
      },
      {
        id: 'real-send',
        do: 'Read it all once more and send it yourself. Then press I sent it in the extension.',
        expect: 'The job appears in the Applied list of Matches, marked "Applied today".',
        link: ['Open the Applied list', '/#/matches?tab=applied'],
      },
      {
        id: 'stages',
        do: 'Change the stage of an application, then change it back.',
        expect: 'The new stage shows beside the job in the list, and is still there after you reload the page.',
        link: ['Open the Applied list', '/#/matches?tab=applied'],
      },
    ],
  },
  {
    title: 'Linux Mint',
    about: 'On your main computer.',
    steps: [
      {
        id: 'setup',
        do: 'Run the setup, choosing when the daily search should start.',
        code: './setup.sh --daily 09:00',
        expect: 'It finishes without errors.',
      },
      {
        id: 'start',
        do: 'Start the app with "Job matches" in the menu.',
        expect:
          'A window with a log opens, App and Pages say Running, and Open the app works. A new computer starts empty until you set it up.',
      },
      {
        id: 'daily',
        do: 'Wait for the next daily search. Run the app on one computer only.',
        expect: 'The digest arrives in Telegram without you doing anything.',
      },
    ],
  },
];

/** Words the app uses in its own way. */
const WORDS = [
  ['Target job', 'A kind of job you want, such as IT support, with its titles, search words and places.'],
  ['Match', 'A job the app found that fits one of your target jobs. Its score goes from 0 to 100.'],
  [
    'Documents, or drafts',
    'A CV (the app calls it Resume) and a cover letter the AI writes for one job, from your own CV. They are saved with that job, and nobody receives them until you send them.',
  ],
  [
    'Write with API',
    'The button that makes the AI write those documents. It is in Matches, under "Apply", once you open a job.',
  ],
  [
    'Everyday model and writing model',
    'the two AIs. The everyday one rates jobs; the writing one writes to companies.',
  ],
  ['Digest', 'The daily Telegram message with your best new jobs.'],
  ['Launch pad', 'Ready-made LinkedIn and Indeed searches for when you browse yourself.'],
  ['Panel', 'The box the extension shows at the bottom right of a form, saying what it filled and what is left.'],
  ['Open question', 'One that needs sentences, such as "Why do you want to work here?" Write drafts answers these.'],
];

const KEY = 'job-matches-checklist';
const MARKS = [
  ['ok', 'Works'],
  ['bad', 'Problem'],
  ['later', 'Skip'],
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
  $('count').textContent =
    `${done} of ${steps.length} done` + (problems ? `, ${problems} ${problems === 1 ? 'problem' : 'problems'}` : '');
  $('progress').max = steps.length;
  $('progress').value = done;
}

function manualOf(step) {
  const { how, tip } = MANUAL[step.id];
  const details = h(
    'details',
    { class: 'how' },
    h('summary', null, 'How to use it'),
    h(
      'ol',
      null,
      how.map((line) => h('li', null, line)),
    ),
    tip ? h('p', null, h('strong', null, 'Good to know: '), tip) : null,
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
      placeholder: 'What did you see?',
      'aria-label': `What went wrong: ${step.do}`,
      oninput: (event) => {
        state[step.id].note = event.target.value;
        save();
      },
    });
    note.value = state[step.id]?.note ?? '';
    fill(
      item,
      h('h3', null, step.do),
      step.code ? h('code', null, step.code) : null,
      manualOf(step),
      h('p', { class: 'expect' }, h('strong', null, 'It works if: '), step.expect),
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
            label,
          ),
        ),
        step.link ? h('a', { href: step.link[1], target: '_blank' }, step.link[0]) : null,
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
          h('section', null, h('h2', null, s.title), h('p', null, s.about), h('ol', null, s.steps.map(stepItem))),
        )
      : h('section', null, h('h2', null, 'Everything is checked'), h('p', null, 'Copy the report to share problems.')),
  );
  drawCount();
}

function report() {
  const lines = [`Test checklist: ${$('count').textContent}`];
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
    $('copy').textContent = 'Copied';
  } catch {
    $('copy').textContent = 'Could not copy';
  }
  setTimeout(() => ($('copy').textContent = 'Copy report'), 2000);
});
$('todo').addEventListener('change', drawAll);
$('manual').addEventListener('change', () => {
  open.clear();
  if ($('manual').checked) for (const step of steps) open.add(step.id);
  drawAll();
});
$('reset').addEventListener('click', () => {
  if (!confirm('Clear all marks and notes?')) return;
  state = {};
  save();
  drawAll();
});
drawAll();

fill(
  $('words'),
  WORDS.flatMap(([word, meaning]) => [h('dt', null, word), h('dd', null, meaning)]),
);
