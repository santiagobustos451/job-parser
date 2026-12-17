// One search drawn as its stages in order: the job boards, then each target, then how it ended.
import { h } from './dom.js';
import { resultText, whenText } from './search-status.js';
import { t, tn, locale, mark } from './i18n.js';

const BOARD_WORDS = {
  ok: mark('Done'),
  empty: mark('Nothing found'),
  blocked: mark('Blocked by the site'),
  failed: mark('Failed'),
  unavailable: mark('Not available'),
  reading: mark('Reading now'),
  waiting: mark('Waiting for the browser window'),
  stopped: mark('Not read'),
};
const SOURCE_RANK = { empty: 0, ok: 1, unavailable: 2, failed: 3, blocked: 4 };
const STAGE_WORDS = { done: mark('Done'), now: mark('Now'), todo: mark('Not started'), failed: mark('Stopped here') };

const count = (n) => Number(n ?? 0).toLocaleString(locale());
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
  const side = [
    b.requests !== null ? tn(b.requests, '{n} request', '{n} requests') : null,
    b.ms ? duration(b.ms) : null,
  ]
    .filter(Boolean)
    .join(', ');
  return h(
    'li',
    { class: `board ${b.state}` },
    h('i', { class: 'dot', 'aria-hidden': 'true' }),
    h('strong', null, b.label),
    h('span', { class: 'what' }, BOARD_WORDS[b.state] ? t(BOARD_WORDS[b.state]) : b.state),
    h('span', { class: 'figure' }, b.jobs === null ? '' : tn(b.jobs, '{n} job', '{n} jobs')),
    h('span', { class: 'side' }, side),
  );
}

function step(label, value, title) {
  return h('div', { title }, h('dt', null, label), h('dd', null, value));
}

function targetItem(name, tp, p, run) {
  const waiting = tp.state === 'pending';
  const rating = tp.llmQueued !== undefined;
  const tried = tp.llmScored + tp.llmFailed;
  const state =
    tp.state === 'running' && run.state !== 'running'
      ? 'stopped'
      : tp.state === 'pending' && run.state !== 'running'
        ? 'skipped'
        : tp.state;
  const words = {
    pending: t('Waiting'),
    skipped: t('Not reached'),
    stopped: t('Stopped here'),
    running: rating && tried < tp.llmQueued ? t('Rating now') : p.scrape ? t('Sorting and saving') : t('Scoring'),
    done: t('Done'),
    failed: t('Failed'),
  };
  const n = (value) => (waiting ? '–' : count(value));
  const rated = waiting
    ? '–'
    : rating
      ? t('{done} of {total}', { done: tp.llmScored, total: tp.llmQueued })
      : count(tp.llmScored);
  const left =
    tp.rejectedTitle && tp.rejectedLocation
      ? t('Left out: {title} by title, {place} by place.', { title: tp.rejectedTitle, place: tp.rejectedLocation })
      : tp.rejectedTitle
        ? t('Left out: {count} by title.', { count: tp.rejectedTitle })
        : tp.rejectedLocation
          ? t('Left out: {count} by place.', { count: tp.rejectedLocation })
          : null;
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
            step(t('Found##jobs'), n(tp.fetched), t('Everything the job boards returned')),
            step(t('Fit##jobs that fit'), n(tp.kept), t('Jobs with a title and place this target wants')),
            step(t('New##jobs'), n(tp.inserted), t('Saved for the first time')),
            step(t('Seen before'), n(tp.existing), t('Found again, already saved')),
          ]
        : step(t('Scored##jobs'), n(tp.scored), t('Saved jobs scored by keywords')),
      p.llm === 'not_configured' ? null : step(t('Rated##jobs'), rated, t('Jobs rated by the AI model in this search')),
    ),
    rating && tp.llmQueued > 0
      ? h(
          'span',
          { class: 'ratebar', 'aria-hidden': 'true' },
          h('i', { style: `width:${Math.round((100 * tried) / tp.llmQueued)}%` }),
        )
      : null,
    left || tp.llmFailed
      ? h(
          'p',
          { class: 'help' },
          left,
          left && tp.llmFailed ? ' ' : null,
          tp.llmFailed ? tn(tp.llmFailed, '{n} job could not be rated.', '{n} jobs could not be rated.') : null,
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
      tag ? h('span', { class: 'tag' }, t(STAGE_WORDS[state])) : null,
      note ? h('span', { class: 'help' }, note) : null,
    ),
    body,
  );
}

/** When the search started and how long it has taken. */
export function timingText(run) {
  const start = dateOf(run.startedAt);
  const when = whenText(start);
  if (run.state === 'running') {
    return t('Started {when}, running for {time}.', { when, time: duration(Date.now() - start) });
  }
  if (!run.finishedAt) return t('Started {when}.', { when });
  const time = duration(dateOf(run.finishedAt) - start);
  return run.state === 'failed'
    ? t('Started {when}, stopped after {time}.', { when, time })
    : t('Started {when}, took {time}.', { when, time });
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
          t('Reading the job boards'),
          !total
            ? null
            : running && !boardsDone
              ? tn(found, '{done} of {total} done, {n} job so far', '{done} of {total} done, {n} jobs so far', {
                  done: answered.length,
                  total,
                })
              : tn(found, '{done} of {total} done, {n} job', '{done} of {total} done, {n} jobs', {
                  done: answered.length,
                  total,
                }),
          boards.length ? h('ul', { class: 'runlist' }, boards.map(boardItem)) : null,
        )
      : null,
    stage(
      stateOf(targetsDone, targetsReached),
      p.scrape ? t('Keeping what fits each target and rating it') : t('Scoring and rating your saved jobs'),
      tn(targets.length, '{done} of {n} target done', '{done} of {n} targets done', { done: finished }),
      h(
        'ul',
        { class: 'runlist' },
        targets.map(([id, t]) => targetItem(names[id] ?? id, t, p, run)),
      ),
    ),
    stage(
      running ? 'todo' : run.state === 'done' ? 'done' : 'failed',
      running ? t('Finish##last stage') : run.state === 'done' ? t('Finished') : t('The search failed'),
      running ? null : run.state === 'done' ? resultText(run) : (run.error ?? null),
      null,
      running,
    ),
  );
}
