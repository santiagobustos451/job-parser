import { api } from '../api.js';
import { fill, errorNotice, formatDateTime, h, tabStrip, toast } from '../dom.js';

const PARTS = [
  ['title', 'Job title'],
  ['keywords', 'Preferred keywords'],
  ['skills', 'Your CV skills'],
  ['recency', 'How new'],
  ['location', 'Location'],
];

const OUTCOMES = [
  ['digested', 'In a digest'],
  ['interested', 'Interested'],
  ['applied', 'Applied'],
  ['skipped', 'Skipped'],
  ['goodMatch', 'Good match'],
  ['poorMatch', 'Poor match'],
];
const NO_OUTCOMES = { saved: 0, digested: 0, interested: 0, applied: 0, skipped: 0, goodMatch: 0, poorMatch: 0 };

const WORD_COLUMNS = [
  ['runs', 'Searches'],
  ['fetched', 'Returned'],
  ['kept', 'Kept'],
  ['rate', 'Kept %'],
  ['new', 'New'],
  ['interested', 'Interested'],
  ['applied', 'Applied'],
  ['skipped', 'Skipped'],
  ['goodMatch', 'Good'],
  ['poorMatch', 'Poor'],
  ['avgScore', 'Avg score'],
];

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const percent = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);

/** A figure in a table. A zero is there, but does not draw the eye. */
const num = (value, text = String(value)) => h('td', { class: value ? 'num' : 'num zero' }, text);

/** A figure beside a bar that compares it with the largest in its column. */
const barCell = (value, max) =>
  h(
    'td',
    { class: value ? 'num withbar' : 'num withbar zero' },
    h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${percent(value, max)}%` })),
    String(value),
  );

const table = (head, rows) =>
  h('div', { class: 'tablewrap' }, h('table', null, h('thead', null, h('tr', null, head)), h('tbody', null, rows)));

const liked = (w) => w.interested + w.applied + w.goodMatch;
const turnedDown = (w) => w.skipped + w.poorMatch;

/** What a search word's numbers say about it: ['drop' | 'keep', a few words], or null. */
function verdict(w) {
  // A feed has no word to drop.
  if (!w.query) return null;
  if (w.runs >= 2 && w.fetched === 0) return ['drop', 'Returns nothing'];
  if (w.runs >= 2 && w.kept === 0) return ['drop', 'Nothing kept'];
  if (turnedDown(w) >= 3 && turnedDown(w) > 2 * liked(w)) return ['drop', 'Mostly turned down'];
  if (liked(w) > 0) return ['keep', 'Brought jobs you liked'];
  return null;
}

/** How a board's last searches went: a bar split by result, and the same in words. */
function healthCell(b) {
  if (!b) return h('td', { class: 'health zero' }, 'Not searched lately');
  const trouble = [
    b.blocked ? `${b.blocked} blocked` : null,
    b.failed ? `${b.failed} failed` : null,
    b.empty ? `${b.empty} without jobs` : null,
  ].filter(Boolean);
  return h(
    'td',
    { class: 'health' },
    h(
      'span',
      { class: 'split', 'aria-hidden': 'true' },
      ['ok', 'empty', 'blocked', 'failed'].map((kind) =>
        b[kind] ? h('i', { class: kind, style: `flex:${b[kind]}` }) : null,
      ),
    ),
    b.ok === b.runs ? `All ${b.runs} worked` : [`${b.ok} of ${b.runs} worked`, ...trouble].join(', '),
  );
}

/** Every search word on every board, with ways to find the ones that are not worth a search. */
function wordsPanel(words, boardName, state) {
  const body = h('div', { class: 'paneinner full fixed' });
  const boards = [...new Set(words.map((w) => w.source))].sort((a, b) => boardName(a).localeCompare(boardName(b)));
  const find = h('input', {
    type: 'search',
    placeholder: 'Find a word',
    'aria-label': 'Find a word',
    value: state.text,
    oninput: () => {
      state.text = find.value;
      draw();
    },
  });
  const board = h(
    'select',
    { 'aria-label': 'Board', value: state.board, onchange: () => ((state.board = board.value), draw()) },
    h('option', { value: '' }, 'All boards'),
    boards.map((b) => h('option', { value: b }, boardName(b))),
  );
  const show = h(
    'select',
    { 'aria-label': 'Which words', value: state.show, onchange: () => ((state.show = show.value), draw()) },
    h('option', { value: '' }, 'All words'),
    h('option', { value: 'drop' }, 'Candidates to drop'),
    h('option', { value: 'keep' }, 'Brought jobs you liked'),
  );
  const shown = h('span', { class: 'help', role: 'status' });
  const host = h('div', { class: 'tablehost' });

  const value = {
    query: (w) => (w.query || '￿').toLowerCase(),
    source: (w) => boardName(w.source).toLowerCase(),
    rate: (w) => (w.fetched ? w.kept / w.fetched : 0),
    avgScore: (w) => w.avgScore ?? -1,
  };
  const valueOf = (w, key) => (value[key] ? value[key](w) : w[key]);
  function sortBy(key) {
    const text = key === 'query' || key === 'source';
    state.dir = state.sort === key ? -state.dir : text ? 1 : -1;
    state.sort = key;
    draw();
  }
  const heading = (key, label, numeric = true) =>
    h(
      'th',
      {
        class: numeric ? 'num' : null,
        'aria-sort': state.sort === key ? (state.dir > 0 ? 'ascending' : 'descending') : null,
      },
      h(
        'button',
        {
          type: 'button',
          class: 'sort',
          title: `Order by ${{ goodMatch: 'good match', poorMatch: 'poor match' }[key] ?? label.toLowerCase()}`,
          onclick: () => sortBy(key),
        },
        label,
      ),
    );

  function draw() {
    const words_ = find.value.trim().toLowerCase();
    const rows = words
      .filter((w) => !state.board || w.source === state.board)
      .filter((w) => !words_ || w.query.toLowerCase().includes(words_))
      .filter((w) => !state.show || verdict(w)?.[0] === state.show)
      .sort((a, b) => {
        const [x, y] = [valueOf(a, state.sort), valueOf(b, state.sort)];
        // Ties: the word that costs the most searches first.
        return (x < y ? -1 : x > y ? 1 : 0) * state.dir || b.fetched - a.fetched;
      });
    shown.textContent =
      rows.length === words.length ? plural(words.length, 'row') : `${rows.length} of ${words.length}`;
    if (rows.length === 0) {
      fill(
        host,
        h(
          'p',
          { class: 'help' },
          words.length
            ? 'No word matches. Change what is chosen above.'
            : 'No searches recorded per word yet. They are counted from the next search.',
        ),
      );
      return;
    }
    fill(
      host,
      table(
        [
          heading('query', 'Search word', false),
          heading('source', 'Board', false),
          WORD_COLUMNS.map(([key, label]) => heading(key, label)),
        ],
        rows.map((w) => {
          const says = verdict(w);
          return h(
            'tr',
            null,
            h(
              'td',
              { class: 'word' },
              w.query || h('span', { class: 'zero' }, 'Whole feed, no word'),
              says ? h('span', { class: `says ${says[0]}` }, says[1]) : null,
            ),
            h('td', null, boardName(w.source)),
            WORD_COLUMNS.map(([key]) =>
              key === 'rate'
                ? num(w.fetched && w.kept, w.fetched ? `${percent(w.kept, w.fetched)}%` : '–')
                : key === 'avgScore'
                  ? num(w.avgScore, w.avgScore === null ? '–' : String(w.avgScore))
                  : num(w[key]),
            ),
          );
        }),
      ),
    );
  }
  draw();
  fill(
    body,
    h(
      'p',
      { class: 'lead' },
      'Returned is what the board answered, and Kept what one of your targets matched. A word searched many times with nothing kept, or with mostly Skipped and Poor match, is a candidate to drop.',
    ),
    h('div', { class: 'row panetools' }, find, board, show, shown),
    host,
  );
  return body;
}

export async function render(root) {
  const page = h('div', { class: 'page wide' });
  root.append(page);
  /** What is open and chosen, kept when the numbers are read again. */
  let open = 'overview';
  const wordState = { text: '', board: '', show: '', sort: 'rate', dir: 1 };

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
    const words = stats.words ?? [];
    const outcomes = (id) => stats.sources[id] ?? NO_OUTCOMES;
    const boardIds = [...new Set([...Object.keys(stats.sources), ...Object.keys(runs.boards)])].sort(
      (a, b) => outcomes(b).saved - outcomes(a).saved || (runs.boards[b]?.jobs ?? 0) - (runs.boards[a]?.jobs ?? 0),
    );
    const targetIds = Object.keys(stats.targets).sort((a, b) => stats.targets[b].saved - stats.targets[a].saved);
    const total = { ...NO_OUTCOMES };
    for (const id of Object.keys(stats.sources)) {
      for (const key of Object.keys(total)) total[key] += stats.sources[id][key];
    }

    // ---- Learning ----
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
    const widest = Math.max(...PARTS.flatMap(([key]) => [s.defaults[key], current[key]]), 1);
    const need = (label, have) =>
      h(
        'div',
        { class: have >= s.minEach ? 'need met' : 'need' },
        h('span', null, label),
        h(
          'span',
          { class: 'meter', 'aria-hidden': 'true' },
          h('i', { style: `width:${Math.min(100, percent(have, s.minEach))}%` }),
        ),
        h('span', { class: 'help' }, `${have} of ${s.minEach} needed`),
      );
    const learning = h(
      'section',
      { class: 'workpane' },
      h(
        'div',
        { class: 'paneinner' },
        h(
          'p',
          { class: 'lead' },
          'The keyword score is built from five parts. Learning shifts their weights toward the parts that separate the jobs you liked (rated a good match, or marked interested or applied) from the ones you turned down (poor match, or skipped).',
        ),
        h('div', { class: 'needs' }, need('Jobs you liked', s.positives), need('Jobs you turned down', s.negatives)),
        h(
          'div',
          { class: 'weights' },
          h(
            'div',
            { class: 'weight head' },
            h('span', null, 'Part of the score'),
            h('span'),
            h('span', { class: 'num' }, 'Default'),
            h('span', { class: 'num' }, 'In use'),
          ),
          PARTS.map(([key, label]) =>
            h(
              'div',
              { class: 'weight' },
              h('span', null, label),
              h(
                'span',
                { class: 'meter wide', 'aria-hidden': 'true' },
                h('i', { style: `width:${percent(current[key], widest)}%` }),
                h('b', { style: `left:${percent(s.defaults[key], widest)}%` }),
              ),
              h('span', { class: 'num zero' }, String(s.defaults[key])),
              h('span', { class: 'num' }, String(current[key])),
            ),
          ),
        ),
        h(
          'p',
          { class: 'help' },
          s.learned
            ? `Learned ${formatDateTime(s.learned.learnedAt)} from ${s.learned.positives} liked and ${s.learned.negatives} turned-down jobs. The mark on each bar is the default.`
            : 'The default weights are in use.',
        ),
        h('div', { class: 'row' }, learn, s.learned ? reset : null),
      ),
    );

    // ---- Boards and targets ----
    const mostKept = (rows) => Math.max(...Object.values(rows).map((r) => r.saved), 0);
    const outcomeCells = (r, max) => [barCell(r.saved, max), OUTCOMES.map(([key]) => num(r[key]))];
    const outcomeHead = () => [
      h('th', { class: 'num' }, 'Kept'),
      OUTCOMES.map(([, label]) => h('th', { class: 'num' }, label)),
    ];
    const boardsPanel = h(
      'section',
      { class: 'workpane' },
      h(
        'div',
        { class: 'paneinner full' },
        h(
          'p',
          { class: 'lead' },
          `How each board’s last ${plural(runs.runs, 'search', 'searches')} went and what they found, then every job a target kept from it and what you did with it. A board that never brings an Interested may be worth switching off in Settings.`,
        ),
        boardIds.length === 0
          ? h('p', { class: 'help' }, 'No finished searches yet.')
          : table(
              [
                h('th', null, 'Board'),
                h('th', null, 'Last searches'),
                h('th', { class: 'num' }, 'Found'),
                outcomeHead(),
              ],
              boardIds.map((id) =>
                h(
                  'tr',
                  null,
                  h('td', null, boardName(id)),
                  healthCell(runs.boards[id]),
                  num(runs.boards[id]?.jobs ?? 0),
                  outcomeCells(outcomes(id), mostKept(stats.sources)),
                ),
              ),
            ),
      ),
    );
    const targetsPanel = h(
      'section',
      { class: 'workpane' },
      h(
        'div',
        { class: 'paneinner full' },
        h(
          'p',
          { class: 'lead' },
          'The jobs each target kept, and what you did with them. A job kept by two targets counts for both.',
        ),
        targetIds.length === 0
          ? h('p', { class: 'help' }, 'Nothing kept yet.')
          : table(
              [h('th', null, 'Target'), outcomeHead()],
              targetIds.map((id) =>
                h('tr', null, h('td', null, targetName(id)), outcomeCells(stats.targets[id], mostKept(stats.targets))),
              ),
            ),
      ),
    );

    // ---- Overview ----
    const undecided = Math.max(0, total.saved - total.applied - total.interested - total.skipped);
    const fates = [
      ['applied', 'Applied', total.applied],
      ['interested', 'On your shortlist', total.interested],
      ['skipped', 'Skipped', total.skipped],
      ['undecided', 'Not decided yet', undecided],
    ];
    const go = (id, label, before) =>
      h(
        'button',
        {
          type: 'button',
          class: 'quiet',
          onclick: () => {
            before?.();
            strip.show(id);
          },
        },
        label,
      );
    const findings = [];
    const top = boardIds[0];
    if (top && total.saved) {
      const mine = outcomes(top);
      findings.push([
        `${boardName(top)} brought ${mine.saved} of the ${plural(total.saved, 'job')} kept${total.applied ? `, and ${mine.applied} of your ${plural(total.applied, 'application')}` : ''}.`,
        go('boards', 'See boards'),
      ]);
    }
    const idle = boardIds.filter((id) => outcomes(id).saved >= 10 && liked(outcomes(id)) === 0);
    if (idle.length) {
      findings.push([
        `${idle.map(boardName).join(', ')} kept ${plural(
          idle.reduce((sum, id) => sum + outcomes(id).saved, 0),
          'job',
        )} and none made your shortlist.`,
        go('boards', 'See boards'),
      ]);
    }
    for (const id of boardIds) {
      const b = runs.boards[id];
      if (!b || b.blocked + b.failed === 0) continue;
      findings.push([
        `${boardName(id)} was blocked or failed in ${b.blocked + b.failed} of its last ${plural(b.runs, 'search', 'searches')}.`,
        go('boards', 'See boards'),
      ]);
    }
    const droppable = words.filter((w) => verdict(w)?.[0] === 'drop').length;
    if (droppable) {
      findings.push([
        `${plural(droppable, 'search word')} ${droppable === 1 ? 'is a candidate' : 'are candidates'} to drop: nothing kept, or mostly jobs you turned down.`,
        go('words', 'See them', () => Object.assign(wordState, { text: '', board: '', show: 'drop' })),
      ]);
    }
    const missing = [
      s.positives < s.minEach ? `${s.minEach - s.positives} more liked` : null,
      s.negatives < s.minEach ? `${s.minEach - s.negatives} more turned-down` : null,
    ].filter(Boolean);
    findings.push([
      s.learned
        ? `The keyword score uses weights learned from your ratings on ${formatDateTime(s.learned.learnedAt)}.`
        : ready
          ? 'You have rated enough jobs for the app to learn what you like.'
          : `Learning from your ratings needs ${missing.join(' and ')} ${missing.length > 1 || !/^1 /.test(missing[0]) ? 'jobs' : 'job'}.`,
      go('learning', s.learned || !ready ? 'See learning' : 'Learn now'),
    ]);

    const overview = h(
      'section',
      { class: 'workpane' },
      total.saved === 0
        ? h(
            'div',
            { class: 'empty' },
            h('h2', null, 'Nothing to count yet'),
            h('p', null, 'Run a search. The jobs your targets keep, and what you do with them, are counted here.'),
            h('a', { class: 'btn primary', href: '#/search' }, 'Go to search'),
          )
        : h(
            'div',
            { class: 'paneinner' },
            h(
              'div',
              { class: 'fate' },
              h('h2', null, `${plural(total.saved, 'job')} kept so far`),
              h(
                'div',
                { class: 'split tall', 'aria-hidden': 'true' },
                fates.map(([kind, , n]) => (n ? h('i', { class: kind, style: `flex:${n}` }) : null)),
              ),
              h(
                'dl',
                { class: 'legend' },
                fates.map(([kind, label, n]) =>
                  h(
                    'div',
                    { class: n ? null : 'zero' },
                    h('dt', null, h('i', { class: kind, 'aria-hidden': 'true' }), label),
                    h('dd', null, String(n)),
                  ),
                ),
              ),
            ),
            h(
              'div',
              { class: 'stack' },
              h('h3', null, 'Worth a look'),
              h(
                'ul',
                { class: 'findings' },
                findings.map(([text, action]) => h('li', null, h('span', null, text), action)),
              ),
            ),
          ),
    );

    const panels = { overview, boards: boardsPanel, targets: targetsPanel, learning };
    let strip = null;
    const body = h('div', { class: 'workbody' });
    /** The search words are drawn when opened, so a link from the overview can choose what they show. */
    const wordsHost = h('section', { class: 'workpane fixed' });
    strip = tabStrip(
      [
        { id: 'overview', label: 'Overview', panel: overview },
        { id: 'boards', label: 'Boards', panel: boardsPanel },
        { id: 'targets', label: 'Targets', panel: targetsPanel },
        { id: 'words', label: 'Search words', panel: wordsHost },
        { id: 'learning', label: 'Learning', panel: learning },
      ],
      {
        label: 'Views',
        start: open,
        onShow: (id) => {
          open = id;
          if (id === 'words') fill(wordsHost, wordsPanel(words, boardName, wordState));
        },
      },
    );
    strip.setCount('boards', String(boardIds.length));
    strip.setCount('targets', String(targetIds.length));
    strip.setCount('words', String(words.filter((w) => w.query).length));
    fill(body, strip.bar, Object.values(panels).slice(0, 3), wordsHost, learning);
    fill(
      page,
      h(
        'div',
        { class: 'workspace' },
        h(
          'header',
          { class: 'panehead' },
          h('h2', null, 'Stats'),
          h('span', { class: 'grow' }),
          h(
            'span',
            { class: 'help' },
            runs.runs ? `Board results cover the last ${plural(runs.runs, 'search', 'searches')}` : '',
          ),
        ),
        body,
      ),
    );
  }

  await draw();
}
