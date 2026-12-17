// One search drawn as its stages in order: the job boards, then each target, then how it ended.
import { h } from './dom.js';
import { resultText, whenText } from './search-status.js';

const BOARD_WORDS = {
  ok: 'Done',
  empty: 'Nothing found',
  blocked: 'Blocked by the site',
  failed: 'Failed',
  unavailable: 'Not available',
  reading: 'Reading now',
  waiting: 'Waiting for the browser window',
  stopped: 'Not read',
};
const SOURCE_RANK = { empty: 0, ok: 1, unavailable: 2, failed: 3, blocked: 4 };
const STAGE_WORDS = { done: 'Done', now: 'Now', todo: 'Not started', failed: 'Stopped here' };

const count = (n) => Number(n ?? 0).toLocaleString();
const plural = (n, one, many) => `${count(n)} ${n === 1 ? one : many}`;
const dateOf = (text) => new Date(`${text.replace(' ', 'T')}Z`);

/** "40 s", "3 min" or "1 h 5 min". */
function duration(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** The run's boards in the order they are read, each with what it is doing or did. */
function boardRows(run) {
  const p = run.progress;
  const reports = new Map();
  // Searches made before boards were searched once per run kept the reports on each target.
  for (const list of [p.sources ?? [], ...Object.values(p.targets ?? {}).map((t) => t.sources ?? [])]) {
    for (const sr of list) {
      const b = reports.get(sr.id) ?? { id: sr.id, label: sr.label, state: 'empty', jobs: 0, requests: null, ms: 0 };
      b.jobs += sr.jobs;
      b.ms = Math.max(b.ms, sr.ms ?? 0);
      if (sr.requests !== null && sr.requests !== undefined) b.requests = (b.requests ?? 0) + sr.requests;
      if (SOURCE_RANK[sr.status] > SOURCE_RANK[b.state]) b.state = sr.status;
      reports.set(sr.id, b);
    }
  }
  const list = p.boards?.list;
  if (!list) return [...reports.values()];
  // Boards read in the browser window take turns: the first one without an answer has the window.
  let windowTaken = false;
  return list.map((board) => {
    const report = reports.get(board.id);
    if (report) return report;
    let state = 'stopped';
    if (run.state === 'running') {
      state = board.browser && windowTaken ? 'waiting' : 'reading';
      if (board.browser) windowTaken = true;
    }
    return { id: board.id, label: board.label, state, jobs: null, requests: null, ms: null };
  });
}

function boardItem(b) {
  const side = [b.requests !== null ? plural(b.requests, 'request', 'requests') : null, b.ms ? duration(b.ms) : null]
    .filter(Boolean)
    .join(', ');
  return h(
    'li',
    { class: `board ${b.state}` },
    h('i', { class: 'dot', 'aria-hidden': 'true' }),
    h('strong', null, b.label),
    h('span', { class: 'what' }, BOARD_WORDS[b.state] ?? b.state),
    h('span', { class: 'figure' }, b.jobs === null ? '' : plural(b.jobs, 'job', 'jobs')),
    h('span', { class: 'side' }, side),
  );
}

function step(label, value, title) {
  return h('div', { title }, h('dt', null, label), h('dd', null, value));
}

function targetItem(name, t, p, run) {
  const waiting = t.state === 'pending';
  const rating = t.llmQueued !== undefined;
  const tried = t.llmScored + t.llmFailed;
  const state =
    t.state === 'running' && run.state !== 'running'
      ? 'stopped'
      : t.state === 'pending' && run.state !== 'running'
        ? 'skipped'
        : t.state;
  const words = {
    pending: 'Waiting',
    skipped: 'Not reached',
    stopped: 'Stopped here',
    running: rating && tried < t.llmQueued ? 'Rating now' : p.scrape ? 'Sorting and saving' : 'Scoring',
    done: 'Done',
    failed: 'Failed',
  };
  const n = (value) => (waiting ? '–' : count(value));
  const rated = waiting ? '–' : rating ? `${count(t.llmScored)} of ${count(t.llmQueued)}` : count(t.llmScored);
  const left = [
    t.rejectedTitle ? `${count(t.rejectedTitle)} by title` : null,
    t.rejectedLocation ? `${count(t.rejectedLocation)} by place` : null,
  ].filter(Boolean);
  return h(
    'li',
    { class: `targetrun ${state}` },
    h(
      'div',
      { class: 'targethead' },
      h('i', { class: 'dot', 'aria-hidden': 'true' }),
      h('strong', null, name),
      h('span', { class: 'what' }, words[state]),
    ),
    h(
      'dl',
      { class: 'funnel' },
      p.scrape
        ? [
            step('Found', n(t.fetched), 'Everything the job boards returned'),
            step('Fit', n(t.kept), 'Jobs with a title and place this target wants'),
            step('New', n(t.inserted), 'Saved for the first time'),
            step('Seen before', n(t.existing), 'Found again, already saved'),
          ]
        : step('Scored', n(t.scored), 'Saved jobs scored by keywords'),
      p.llm === 'not_configured' ? null : step('Rated', rated, 'Jobs rated by the AI model in this search'),
    ),
    rating && t.llmQueued > 0
      ? h(
          'span',
          { class: 'ratebar', 'aria-hidden': 'true' },
          h('i', { style: `width:${Math.round((100 * tried) / t.llmQueued)}%` }),
        )
      : null,
    left.length || t.llmFailed
      ? h(
          'p',
          { class: 'help' },
          left.length ? `Left out: ${left.join(', ')}.` : null,
          left.length && t.llmFailed ? ' ' : null,
          t.llmFailed ? `${plural(t.llmFailed, 'job', 'jobs')} could not be rated.` : null,
        )
      : null,
  );
}

function stage(state, title, note, body, tag = true) {
  return h(
    'li',
    { class: `stage ${state}`, 'aria-current': state === 'now' ? 'step' : null },
    h('span', { class: 'mark', 'aria-hidden': 'true' }, state === 'done' ? '✓' : state === 'failed' ? '!' : ''),
    h(
      'div',
      { class: 'stagehead' },
      h('h3', null, title),
      tag ? h('span', { class: 'tag' }, STAGE_WORDS[state]) : null,
      note ? h('span', { class: 'help' }, note) : null,
    ),
    body,
  );
}

/** When the search started and how long it has taken. */
export function timingText(run) {
  const start = dateOf(run.startedAt);
  const started = `Started ${whenText(start)}`;
  if (run.state === 'running') return `${started}, running for ${duration(Date.now() - start)}.`;
  if (!run.finishedAt) return `${started}.`;
  return `${started}, ${run.state === 'failed' ? 'stopped after' : 'took'} ${duration(dateOf(run.finishedAt) - start)}.`;
}

/** The stages of a search as a list. `names` maps target ids to names. */
export function stagesView(run, names) {
  const p = run.progress;
  const running = run.state === 'running';
  const targets = Object.entries(p.targets ?? {});
  const boards = p.scrape ? boardRows(run) : [];
  const answered = boards.filter((b) => b.jobs !== null);
  const boardsDone = p.boards ? p.boards.done >= p.boards.total : answered.length > 0;
  const finished = targets.filter(([, t]) => t.state === 'done' || t.state === 'failed').length;
  const targetsDone = finished === targets.length;
  // A stage that was not finished when the search ended is where it stopped.
  const stateOf = (done, reached) => (done ? 'done' : !reached ? 'todo' : running ? 'now' : 'failed');
  const boardsReached = p.scrape === true;
  const targetsReached = !p.scrape || boardsDone;

  const found = answered.reduce((sum, b) => sum + b.jobs, 0);
  const total = p.boards?.total ?? boards.length;
  return h(
    'ol',
    { class: 'stages' },
    p.scrape
      ? stage(
          stateOf(boardsDone, boardsReached),
          'Reading the job boards',
          total
            ? `${answered.length} of ${total} done, ${plural(found, 'job', 'jobs')}${running && !boardsDone ? ' so far' : ''}`
            : null,
          boards.length ? h('ul', { class: 'runlist' }, boards.map(boardItem)) : null,
        )
      : null,
    stage(
      stateOf(targetsDone, targetsReached),
      p.scrape ? 'Keeping what fits each target and rating it' : 'Scoring and rating your saved jobs',
      `${finished} of ${plural(targets.length, 'target', 'targets')} done`,
      h(
        'ul',
        { class: 'runlist' },
        targets.map(([id, t]) => targetItem(names[id] ?? id, t, p, run)),
      ),
    ),
    stage(
      running ? 'todo' : run.state === 'done' ? 'done' : 'failed',
      running ? 'Finish' : run.state === 'done' ? 'Finished' : 'The search failed',
      running ? null : run.state === 'done' ? resultText(run) : (run.error ?? null),
      null,
      running,
    ),
  );
}
