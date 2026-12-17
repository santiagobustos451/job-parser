import { api } from '../api.js';
import { fill, errorNotice, formatDateTime, h, toast } from '../dom.js';

const PARTS = [
  ['title', 'Job title'],
  ['keywords', 'Preferred keywords'],
  ['skills', 'Your CV skills'],
  ['recency', 'How new'],
  ['location', 'Location'],
];

const COLUMNS = [
  ['saved', 'Saved'],
  ['digested', 'In a digest'],
  ['interested', 'Interested'],
  ['applied', 'Applied'],
  ['skipped', 'Skipped'],
  ['goodMatch', 'Good match'],
  ['poorMatch', 'Poor match'],
];

function outcomeTable(rows, nameOf) {
  const keys = Object.keys(rows).sort((a, b) => rows[b].saved - rows[a].saved);
  if (keys.length === 0) return h('p', { class: 'help' }, 'Nothing saved yet.');
  return h(
    'table',
    null,
    h(
      'thead',
      null,
      h(
        'tr',
        null,
        h('th', null, ''),
        COLUMNS.map(([, label]) => h('th', { class: 'num' }, label)),
      ),
    ),
    h(
      'tbody',
      null,
      keys.map((key) =>
        h(
          'tr',
          null,
          h('td', null, nameOf(key)),
          COLUMNS.map(([field]) => h('td', { class: 'num' }, String(rows[key][field]))),
        ),
      ),
    ),
  );
}

const WORD_COLUMNS = [
  ['runs', 'Searches'],
  ['fetched', 'Returned'],
  ['kept', 'Kept'],
  ['new', 'New'],
  ['interested', 'Interested'],
  ['applied', 'Applied'],
  ['skipped', 'Skipped'],
  ['goodMatch', 'Good match'],
  ['poorMatch', 'Poor match'],
];

/** One row per board and search word; a select narrows it to one board. */
function wordSection(words, boardName) {
  const body = h('div');
  const boards = [...new Set(words.map((w) => w.source))].sort();
  const select = h(
    'select',
    { 'aria-label': 'Board' },
    h('option', { value: '' }, 'All boards'),
    boards.map((b) => h('option', { value: b }, boardName(b))),
  );
  const draw = () => {
    const rows = words.filter((w) => !select.value || w.source === select.value);
    if (rows.length === 0) {
      fill(
        body,
        h('p', { class: 'help' }, 'No searches recorded per word yet. They are counted from the next search.'),
      );
      return;
    }
    fill(
      body,
      h(
        'table',
        null,
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('th', null, 'Board'),
            h('th', null, 'Search word'),
            WORD_COLUMNS.map(([, label]) => h('th', { class: 'num' }, label)),
            h('th', { class: 'num' }, 'Kept %'),
            h('th', { class: 'num' }, 'Avg score'),
          ),
        ),
        h(
          'tbody',
          null,
          rows.map((w) =>
            h(
              'tr',
              null,
              h('td', null, boardName(w.source)),
              h('td', null, w.query || '(feed, no word)'),
              WORD_COLUMNS.map(([field]) => h('td', { class: 'num' }, String(w[field]))),
              h('td', { class: 'num' }, w.fetched ? `${Math.round((100 * w.kept) / w.fetched)}%` : '–'),
              h('td', { class: 'num' }, w.avgScore === null ? '–' : String(w.avgScore)),
            ),
          ),
        ),
      ),
    );
  };
  select.onchange = draw;
  draw();
  return h(
    'section',
    { class: 'stack' },
    h('h2', null, 'By search word'),
    h(
      'p',
      { class: 'help' },
      'What each search word brings back on each board. "Returned" is what the board answered, "Kept" what one of your targets matched, "Kept %" how much of it was relevant. A word with many searches and nothing kept, or with mostly "Skipped" and "Poor match", is a candidate to drop.',
    ),
    select,
    body,
  );
}

export async function render(root) {
  const page = h('div', { class: 'page' });
  root.append(page);

  async function draw() {
    let stats;
    let targets;
    try {
      [stats, targets] = await Promise.all([api.stats(), api.targets()]);
    } catch (error) {
      fill(page, h('h1', null, 'Stats'), errorNotice(error));
      return;
    }
    const targetName = (id) => targets.find((t) => t.id === id)?.name ?? id;
    const boardName = (id) => stats.labels[id] ?? id;
    const runs = stats.boardRuns;
    const boardIds = Object.keys(runs.boards).sort((a, b) => runs.boards[b].jobs - runs.boards[a].jobs);

    const s = stats.scoring;
    const current = s.learned?.weights ?? s.defaults;
    const ready = s.positives >= s.minEach && s.negatives >= s.minEach;
    const learn = h('button', { class: 'primary', disabled: ready ? null : '' }, 'Learn from my ratings');
    const reset = h('button', { class: 'quiet' }, 'Back to the default weights');
    learn.onclick = async () => {
      learn.disabled = true;
      try {
        await api.learnWeights();
        toast('Weights updated and jobs re-scored');
        await draw();
      } catch (error) {
        toast(error.message);
        learn.disabled = false;
      }
    };
    reset.onclick = async () => {
      try {
        await api.resetWeights();
        toast('Default weights restored');
        await draw();
      } catch (error) {
        toast(error.message);
      }
    };

    fill(
      page,
      h('h1', null, 'Stats'),
      h(
        'section',
        { class: 'stack' },
        h('h2', null, 'By job board'),
        h(
          'p',
          { class: 'help' },
          'Jobs some target kept, and what you did with them. A board that never brings an "Interested" may be worth switching off in Settings.',
        ),
        outcomeTable(stats.sources, boardName),
      ),
      h('section', { class: 'stack' }, h('h2', null, 'By target'), outcomeTable(stats.targets, targetName)),
      wordSection(stats.words ?? [], boardName),
      h(
        'section',
        { class: 'stack' },
        h('h2', null, `Board health over the last ${runs.runs} searches`),
        boardIds.length === 0
          ? h('p', { class: 'help' }, 'No finished searches yet.')
          : h(
              'table',
              null,
              h(
                'thead',
                null,
                h(
                  'tr',
                  null,
                  h('th', null, ''),
                  ['Searches', 'Working', 'No jobs', 'Blocked', 'Failed', 'Jobs found'].map((l) =>
                    h('th', { class: 'num' }, l),
                  ),
                ),
              ),
              h(
                'tbody',
                null,
                boardIds.map((id) => {
                  const b = runs.boards[id];
                  return h(
                    'tr',
                    null,
                    h('td', null, boardName(id)),
                    [b.runs, b.ok, b.empty, b.blocked, b.failed, b.jobs].map((n) =>
                      h('td', { class: 'num' }, String(n)),
                    ),
                  );
                }),
              ),
            ),
      ),
      h(
        'section',
        { class: 'stack' },
        h('h2', null, 'Learning from your ratings'),
        h(
          'p',
          { class: 'help' },
          `The keyword score is built from five parts. Learning shifts their weights toward the parts that separate the jobs you liked (rated a good match, or marked interested or applied) from the ones you turned down (poor match, or skipped). It needs ${s.minEach} of each; you have ${s.positives} liked and ${s.negatives} turned down.`,
        ),
        h(
          'table',
          null,
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', null, 'Part'),
              h('th', { class: 'num' }, 'Default'),
              h('th', { class: 'num' }, 'In use'),
            ),
          ),
          h(
            'tbody',
            null,
            PARTS.map(([key, label]) =>
              h(
                'tr',
                null,
                h('td', null, label),
                h('td', { class: 'num' }, String(s.defaults[key])),
                h('td', { class: 'num' }, String(current[key])),
              ),
            ),
          ),
        ),
        s.learned
          ? h(
              'p',
              { class: 'help' },
              `Learned ${formatDateTime(s.learned.learnedAt)} from ${s.learned.positives} liked and ${s.learned.negatives} turned-down jobs.`,
            )
          : null,
        h('div', { class: 'row' }, learn, s.learned ? reset : null),
      ),
    );
  }

  await draw();
}
