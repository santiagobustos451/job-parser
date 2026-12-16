// A checklist for trying the app by hand. Marks and notes stay in this browser.
import { fill, h } from '../js/dom.js';

const SECTIONS = [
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
        id: 'rate',
        do: 'Mark one job Good match and another Poor match, then reload the page.',
        expect: 'Both marks are still there. Rate for real: the app learns after 10 of each.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'draft',
        do: 'On a job you like, choose "Resume and cover letter" and press Write with API.',
        expect: 'Both appear in under a minute and say nothing untrue about you.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'targets',
        do: 'Check your four active targets: job titles, words to skip, and regions.',
        expect: 'They describe jobs you would take. Europe and Brazil are in the regions.',
        link: ['Open Target jobs', '/#/targets'],
      },
      {
        id: 'answers',
        do: 'Read your saved form answers once and correct any that are wrong.',
        expect: 'Every answer is true. Claude filled in several from your CV.',
        link: ['Open Your CV', '/#/profile'],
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
        id: 'away',
        do: 'Find jobs marked "May require living there" in Matches.',
        expect: 'They are in Europe or Brazil, and none needs Portuguese, German or another language you do not speak.',
        link: ['Open Matches', '/#/matches'],
      },
      {
        id: 'passport',
        do: 'Write a cover letter for one of the European jobs.',
        expect: 'It says you are an EU citizen with an Italian passport, and does not say you live in Europe.',
        link: ['Open Matches', '/#/matches'],
      },
    ],
  },
  {
    title: 'Telegram',
    about: 'On your phone, with the app running on the computer.',
    steps: [
      {
        id: 'digest',
        do: 'Run this in the backend folder to send yourself a digest.',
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
        expect: 'It says "Connected to the app."',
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
        do: 'Press Write drafts on the English form.',
        expect: 'Open questions get short answers that are true and sound like you.',
        link: ['Open the English form', '/practice/english.html'],
      },
      {
        id: 'tricky',
        do: 'Fill in the tricky form.',
        expect:
          'Nothing you typed is replaced, no box is ticked, and nothing is submitted. Guesses have a dashed outline and a ⚠ in the panel.',
        link: ['Open the tricky form', '/practice/tricky.html'],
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
        expect: 'Jobs get a badge with a score or "seen", and the new ones appear in Matches.',
        link: ['Open Launch pad', '/#/launchpad'],
      },
      {
        id: 'advance',
        do: 'On a results page, press Alt+Shift+A and keep your hands off.',
        expect: 'It opens each new job, then goes to the next page. Any key or click pauses it.',
        link: ['Open Launch pad', '/#/launchpad'],
      },
      {
        id: 'realform',
        do: 'Fill in a real application form for a job you want.',
        expect: 'The fields are right and Attach CV adds the PDF. Read everything before you send it.',
      },
      {
        id: 'sent',
        do: 'After sending a real application, press I sent it in the extension.',
        expect: 'It appears in Applications with today’s date.',
        link: ['Open Applications', '/#/applications'],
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
        do: 'Start the app and open it.',
        code: './start.sh',
        expect: 'The app opens at http://localhost:5173. A new computer starts empty until you set it up.',
      },
      {
        id: 'daily',
        do: 'Wait for the next daily search. Run the app on one computer only.',
        expect: 'The digest arrives in Telegram without you doing anything.',
      },
    ],
  },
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
      h('p', { class: 'expect' }, step.expect),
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
$('reset').addEventListener('click', () => {
  if (!confirm('Clear all marks and notes?')) return;
  state = {};
  save();
  drawAll();
});
drawAll();
