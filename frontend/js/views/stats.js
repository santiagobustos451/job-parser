import { api } from '../api.js';
import { fill, errorNotice, formatDateTime, h, tabStrip, toast } from '../dom.js';
import { formatList, t, tn, mark } from '../i18n.js';

const PARTS = [
  ['title', mark('Job title')],
  ['keywords', mark('Preferred keywords')],
  ['skills', mark('Your CV skills')],
  ['recency', mark('How new')],
  ['location', mark('Location')],
];

/**
 * The weights after one is set to `value`: the others keep their proportions and all are whole numbers that add up to
 * 100. `from` is how they stood before this one was touched, so dragging there and back changes nothing.
 */
function rebalance(from, key, value) {
  const rest = PARTS.map(([part]) => part).filter((part) => part !== key);
  const sum = rest.reduce((total, part) => total + from[part], 0);
  const exact = rest.map((part) => (sum ? (from[part] / sum) * (100 - value) : (100 - value) / rest.length));
  const next = { [key]: value };
  rest.forEach((part, i) => (next[part] = Math.floor(exact[i])));
  let left = 100 - Object.values(next).reduce((a, b) => a + b, 0);
  const byRemainder = rest.map((part, i) => [part, exact[i] % 1]).sort((a, b) => b[1] - a[1]);
  for (const [part] of byRemainder) if (left-- > 0) next[part] += 1;
  return next;
}

const OUTCOMES = [
  ['digested', mark('In a digest')],
  ['interested', mark('Interested')],
  ['applied', mark('Applied')],
  ['skipped', mark('Skipped')],
  ['goodMatch', mark('Good match')],
  ['poorMatch', mark('Poor match')],
];
const NO_OUTCOMES = { saved: 0, digested: 0, interested: 0, applied: 0, skipped: 0, goodMatch: 0, poorMatch: 0 };

/** A column of the search words: what it holds, its heading, and what its heading does when pressed. */
const WORD_COLUMNS = [
  ['runs', mark('Searches'), mark('Order by searches')],
  ['fetched', mark('Returned'), mark('Order by returned')],
  ['kept', mark('Kept'), mark('Order by kept')],
  ['rate', mark('Kept %'), mark('Order by kept %')],
  ['new', mark('New'), mark('Order by new')],
  ['interested', mark('Interested'), mark('Order by interested')],
  ['applied', mark('Applied'), mark('Order by applied')],
  ['skipped', mark('Skipped'), mark('Order by skipped')],
  ['goodMatch', mark('Good'), mark('Order by good match')],
  ['poorMatch', mark('Poor'), mark('Order by poor match')],
  ['avgScore', mark('Avg score'), mark('Order by avg score')],
];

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
  if (w.runs >= 2 && w.fetched === 0) return ['drop', t('Returns nothing')];
  if (w.runs >= 2 && w.kept === 0) return ['drop', t('Nothing kept')];
  if (turnedDown(w) >= 3 && turnedDown(w) > 2 * liked(w)) return ['drop', t('Mostly turned down')];
  if (liked(w) > 0) return ['keep', t('Brought jobs you liked')];
  return null;
}

/** How a board's last searches went: a bar split by result, and the same in words. */
function healthCell(b) {
  if (!b) return h('td', { class: 'health zero' }, t('Not searched lately'));
  const trouble = [
    b.blocked ? tn(b.blocked, '{n} blocked', '{n} blocked##searches') : null,
    b.failed ? tn(b.failed, '{n} failed', '{n} failed##searches') : null,
    b.empty ? tn(b.empty, '{n} without jobs', '{n} without jobs##searches') : null,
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
    b.ok === b.runs
      ? tn(b.runs, 'All {n} worked', 'All {n} worked##searches')
      : [t('{ok} of {runs} worked', { ok: b.ok, runs: b.runs }), ...trouble].join(', '),
  );
}

/** Every search word on every board, with ways to find the ones that are not worth a search. */
function wordsPanel(words, boardName, state) {
  const body = h('div', { class: 'paneinner full fixed' });
  const boards = [...new Set(words.map((w) => w.source))].sort((a, b) => boardName(a).localeCompare(boardName(b)));
  const find = h('input', {
    type: 'search',
    placeholder: t('Find a word'),
    'aria-label': t('Find a word'),
    value: state.text,
    oninput: () => {
      state.text = find.value;
      draw();
    },
  });
  const board = h(
    'select',
    { 'aria-label': t('Board'), value: state.board, onchange: () => ((state.board = board.value), draw()) },
    h('option', { value: '' }, t('All boards')),
    boards.map((b) => h('option', { value: b }, boardName(b))),
  );
  const show = h(
    'select',
    { 'aria-label': t('Which words'), value: state.show, onchange: () => ((state.show = show.value), draw()) },
    h('option', { value: '' }, t('All words')),
    h('option', { value: 'drop' }, t('Candidates to drop')),
    h('option', { value: 'keep' }, t('Brought jobs you liked')),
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
  const heading = (key, label, title, numeric = true) =>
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
          title: t(title),
          onclick: () => sortBy(key),
        },
        t(label),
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
      rows.length === words.length
        ? tn(words.length, '{n} row', '{n} rows')
        : t('{n} of {most}', { n: rows.length, most: words.length });
    if (rows.length === 0) {
      fill(
        host,
        h(
          'p',
          { class: 'help' },
          words.length
            ? t('No word matches. Change what is chosen above.')
            : t('No searches recorded per word yet. They are counted from the next search.'),
        ),
      );
      return;
    }
    fill(
      host,
      table(
        [
          heading('query', mark('Search word'), mark('Order by search word'), false),
          heading('source', mark('Board'), mark('Order by board'), false),
          WORD_COLUMNS.map(([key, label, title]) => heading(key, label, title)),
        ],
        rows.map((w) => {
          const says = verdict(w);
          return h(
            'tr',
            null,
            h(
              'td',
              { class: 'word' },
              w.query || h('span', { class: 'zero' }, t('Whole feed, no word')),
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
      t(
        'Returned is what the board answered, and Kept what one of your targets matched. A word searched many times with nothing kept, or with mostly Skipped and Poor match, is a candidate to drop.',
      ),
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
      fill(page, h('h1', null, t('Stats')), errorNotice(error));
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
    const learn = h('button', { disabled: ready ? null : '' }, t('Learn from my ratings'));
    const reset = h('button', { class: 'quiet' }, t('Back to the default weights'));
    learn.onclick = async () => {
      learn.disabled = true;
      try {
        await api.learnWeights();
        toast(t('Weights updated and jobs re-scored'));
        await draw();
      } catch (error) {
        toast(error.message);
        learn.disabled = false;
      }
    };
    reset.onclick = async () => {
      try {
        await api.resetWeights();
        toast(t('Default weights restored'));
        await draw();
      } catch (error) {
        toast(error.message);
      }
    };

    // One slider per part. Moving one shares the rest of the 100 among the others.
    const reach = Math.max(60, ...PARTS.map(([key]) => Math.ceil(current[key])));
    let weights = { ...current };
    let held = null; // the slider being moved, and the weights before it was touched
    const sliders = {};
    const figures = {};
    const save = h('button', { class: 'primary' }, t('Save weights'));
    const undo = h('button', { class: 'quiet' }, t('Undo changes'));
    const drawWeights = () => {
      for (const [key] of PARTS) {
        if (held?.key !== key) sliders[key].value = weights[key];
        sliders[key].style.setProperty('--at', weights[key] / reach);
        figures[key].textContent = weights[key];
      }
      const changed = PARTS.some(([key]) => weights[key] !== current[key]);
      save.disabled = !changed;
      undo.hidden = !changed;
      reset.hidden = changed || !s.learned;
    };
    for (const [key, label] of PARTS) {
      sliders[key] = h('input', {
        type: 'range',
        min: 0,
        max: reach,
        step: 1,
        'aria-label': t(label),
        oninput: () => {
          if (held?.key !== key) held = { key, from: weights };
          weights = rebalance(held.from, key, Number(sliders[key].value));
          drawWeights();
        },
      });
      figures[key] = h('span', { class: 'num' });
    }
    undo.onclick = () => {
      held = null;
      weights = { ...current };
      drawWeights();
    };
    save.onclick = async () => {
      save.disabled = true;
      try {
        await api.setWeights(weights);
        toast(t('Weights updated and jobs re-scored'));
        await draw();
      } catch (error) {
        toast(error.message);
        save.disabled = false;
      }
    };
    drawWeights();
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
        h('span', { class: 'help' }, t('{have} of {needed} needed', { have, needed: s.minEach })),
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
          t(
            'The keyword score is built from five parts that share 100 points. Drag a bar to make a part count more or less; the others make room.',
          ),
        ),
        h(
          'div',
          { class: 'weights' },
          h(
            'div',
            { class: 'weight head' },
            h('span', null, t('Part of the score')),
            h('span'),
            h('span', { class: 'num' }, t('Default')),
            h('span', { class: 'num' }, t('In use')),
          ),
          PARTS.map(([key, label]) =>
            h(
              'div',
              { class: 'weight' },
              h('span', null, t(label)),
              h(
                'span',
                { class: 'slider', style: `--default:${s.defaults[key] / reach}` },
                sliders[key],
                h('b', { 'aria-hidden': 'true' }),
              ),
              h('span', { class: 'num zero' }, String(s.defaults[key])),
              figures[key],
            ),
          ),
        ),
        h(
          'p',
          { class: 'help' },
          s.learned?.manual
            ? t('You set these weights on {date}. The mark on each bar is the default.', {
                date: formatDateTime(s.learned.learnedAt),
              })
            : s.learned
              ? t(
                  'Learned {date} from {liked} liked and {turnedDown} turned-down jobs. The mark on each bar is the default.',
                  {
                    date: formatDateTime(s.learned.learnedAt),
                    liked: s.learned.positives,
                    turnedDown: s.learned.negatives,
                  },
                )
              : t('The default weights are in use.'),
        ),
        h('div', { class: 'row' }, save, undo, reset),
        h('h3', null, t('Learn them from your ratings')),
        h(
          'p',
          { class: 'help' },
          t(
            'The app can set the weights for you, from what sets apart the jobs you liked (rated a good match, or marked interested or applied) and the ones you turned down (poor match, or skipped). This replaces the weights above.',
          ),
        ),
        h(
          'div',
          { class: 'needs' },
          need(t('Jobs you liked'), s.positives),
          need(t('Jobs you turned down'), s.negatives),
        ),
        h('div', { class: 'row' }, learn),
      ),
    );

    // ---- Boards and targets ----
    const mostKept = (rows) => Math.max(...Object.values(rows).map((r) => r.saved), 0);
    const outcomeCells = (r, max) => [barCell(r.saved, max), OUTCOMES.map(([key]) => num(r[key]))];
    const outcomeHead = () => [
      h('th', { class: 'num' }, t('Kept')),
      OUTCOMES.map(([, label]) => h('th', { class: 'num' }, t(label))),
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
          tn(
            runs.runs,
            'How each board’s last {n} search went and what they found, then every job a target kept from it and what you did with it.',
            'How each board’s last {n} searches went and what they found, then every job a target kept from it and what you did with it.',
          ),
          ' ',
          t('A board that never brings an Interested may be worth switching off in Settings.'),
        ),
        boardIds.length === 0
          ? h('p', { class: 'help' }, t('No finished searches yet.'))
          : table(
              [
                h('th', null, t('Board')),
                h('th', null, t('Last searches')),
                h('th', { class: 'num' }, t('Found')),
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
          t('The jobs each target kept, and what you did with them. A job kept by two targets counts for both.'),
        ),
        targetIds.length === 0
          ? h('p', { class: 'help' }, t('Nothing kept yet.'))
          : table(
              [h('th', null, t('Target')), outcomeHead()],
              targetIds.map((id) =>
                h('tr', null, h('td', null, targetName(id)), outcomeCells(stats.targets[id], mostKept(stats.targets))),
              ),
            ),
      ),
    );

    // ---- Overview ----
    const undecided = Math.max(0, total.saved - total.applied - total.interested - total.skipped);
    const fates = [
      ['applied', t('Applied'), total.applied],
      ['interested', t('On your shortlist'), total.interested],
      ['skipped', t('Skipped'), total.skipped],
      ['undecided', t('Not decided yet'), undecided],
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
        total.applied
          ? tn(
              total.saved,
              '{board} brought {kept} of the {n} job kept, and {applied} of your {applications}.',
              '{board} brought {kept} of the {n} jobs kept, and {applied} of your {applications}.',
              {
                board: boardName(top),
                kept: mine.saved,
                applied: mine.applied,
                applications: tn(total.applied, '{n} application', '{n} applications'),
              },
            )
          : tn(
              total.saved,
              '{board} brought {kept} of the {n} job kept.',
              '{board} brought {kept} of the {n} jobs kept.',
              { board: boardName(top), kept: mine.saved },
            ),
        go('boards', t('See boards')),
      ]);
    }
    const idle = boardIds.filter((id) => outcomes(id).saved >= 10 && liked(outcomes(id)) === 0);
    if (idle.length) {
      findings.push([
        tn(
          idle.reduce((sum, id) => sum + outcomes(id).saved, 0),
          '{boards} kept {n} job and none made your shortlist.',
          '{boards} kept {n} jobs and none made your shortlist.',
          { boards: formatList(idle.map(boardName)) },
        ),
        go('boards', t('See boards')),
      ]);
    }
    for (const id of boardIds) {
      const b = runs.boards[id];
      if (!b || b.blocked + b.failed === 0) continue;
      findings.push([
        tn(
          b.runs,
          '{board} was blocked or failed in {bad} of its last {n} search.',
          '{board} was blocked or failed in {bad} of its last {n} searches.',
          { board: boardName(id), bad: b.blocked + b.failed },
        ),
        go('boards', t('See boards')),
      ]);
    }
    const droppable = words.filter((w) => verdict(w)?.[0] === 'drop').length;
    if (droppable) {
      findings.push([
        tn(
          droppable,
          '{n} search word is a candidate to drop: nothing kept, or mostly jobs you turned down.',
          '{n} search words are candidates to drop: nothing kept, or mostly jobs you turned down.',
        ),
        go('words', t('See them'), () => Object.assign(wordState, { text: '', board: '', show: 'drop' })),
      ]);
    }
    const moreLiked = Math.max(0, s.minEach - s.positives);
    const moreTurnedDown = Math.max(0, s.minEach - s.negatives);
    findings.push([
      s.learned?.manual
        ? t('The keyword score uses the weights you set on {date}.', { date: formatDateTime(s.learned.learnedAt) })
        : s.learned
          ? t('The keyword score uses weights learned from your ratings on {date}.', {
              date: formatDateTime(s.learned.learnedAt),
            })
          : ready
            ? t('You have rated enough jobs for the app to learn what you like.')
            : moreLiked && moreTurnedDown
              ? t('Learning from your ratings needs {liked} more liked and {turnedDown} more turned-down jobs.', {
                  liked: moreLiked,
                  turnedDown: moreTurnedDown,
                })
              : moreLiked
                ? tn(
                    moreLiked,
                    'Learning from your ratings needs {n} more liked job.',
                    'Learning from your ratings needs {n} more liked jobs.',
                  )
                : tn(
                    moreTurnedDown,
                    'Learning from your ratings needs {n} more turned-down job.',
                    'Learning from your ratings needs {n} more turned-down jobs.',
                  ),
      go('learning', s.learned || !ready ? t('See learning') : t('Learn now')),
    ]);

    const overview = h(
      'section',
      { class: 'workpane' },
      total.saved === 0
        ? h(
            'div',
            { class: 'empty' },
            h('h2', null, t('Nothing to count yet')),
            h('p', null, t('Run a search. The jobs your targets keep, and what you do with them, are counted here.')),
            h('a', { class: 'btn primary', href: '#/search' }, t('Go to search')),
          )
        : h(
            'div',
            { class: 'paneinner' },
            h(
              'div',
              { class: 'fate' },
              h('h2', null, tn(total.saved, '{n} job kept so far', '{n} jobs kept so far')),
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
              h('h3', null, t('Worth a look')),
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
        { id: 'overview', label: t('Overview'), panel: overview },
        { id: 'boards', label: t('Boards'), panel: boardsPanel },
        { id: 'targets', label: t('Targets'), panel: targetsPanel },
        { id: 'words', label: t('Search words'), panel: wordsHost },
        { id: 'learning', label: t('Learning'), panel: learning },
      ],
      {
        label: t('Views'),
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
          h('h2', null, t('Stats')),
          h('span', { class: 'grow' }),
          h(
            'span',
            { class: 'help' },
            runs.runs
              ? tn(runs.runs, 'Board results cover the last {n} search', 'Board results cover the last {n} searches')
              : '',
          ),
        ),
        body,
      ),
    );
  }

  await draw();
}
