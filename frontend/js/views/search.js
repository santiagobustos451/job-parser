import { api } from '../api.js';
import { fill, errorNotice, formatDateTime, h, toast } from '../dom.js';
import { progressText, resultText } from '../search-status.js';

const SOURCE_STATUS = {
  ok: 'Working',
  empty: 'No jobs found',
  blocked: 'Blocked by the site',
  failed: 'Failed',
  unavailable: 'Not available',
};
const SOURCE_RANK = { empty: 0, ok: 1, unavailable: 2, failed: 3, blocked: 4 };
const STATE = { pending: 'Waiting', running: 'Searching', done: 'Done', failed: 'Failed' };

export async function render(root) {
  const page = h('div', { class: 'page' });
  root.append(page);
  let timer = null;
  let stopped = false;

  const button = h('button', { class: 'primary' }, 'Search for new jobs');
  const rescore = h('button', null, 'Rate saved jobs');
  const rerate = h('button', null, 'Replace the ratings');
  const status = h('div', { class: 'stack' });
  // Kept between redraws, so that it stays open while the numbers change.
  const numbers = h('div', { class: 'stack' });
  const details = h('details', { class: 'options' }, h('summary', null, 'Details'), numbers);
  const history = h('div', { class: 'stack' });

  let targets = [];
  let browserBoards = [];
  let modelLabel = 'the current model';
  let hasModel = true;
  const picker = h('select', { 'aria-label': 'Target' }, h('option', { value: '' }, 'All active targets'));

  function setBusy(busy) {
    button.disabled = rescore.disabled = busy;
    rerate.disabled = busy || !hasModel;
  }

  async function start(scrape, again = false) {
    setBusy(true);
    try {
      const run = await api.startSearch({
        scrape,
        rerate: again || undefined,
        targetIds: picker.value ? [picker.value] : undefined,
      });
      dispatchEvent(new Event('search-changed'));
      follow(run.id);
    } catch (error) {
      setBusy(false);
      toast(error.message, 'error');
    }
  }
  button.onclick = () => start(true);
  rescore.onclick = () => start(false);
  rerate.onclick = () => {
    if (
      confirm(
        `Rate the best jobs of ${picker.value ? 'this target' : 'every active target'} again with ${modelLabel}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.`,
      )
    )
      start(false, true);
  };

  function drawRun(run) {
    const p = run.progress;
    const names = Object.fromEntries(targets.map((t) => [t.id, t.name]));
    const rows = Object.entries(p.targets ?? {});
    const errors = [...(p.errors ?? []), ...rows.flatMap(([id, t]) => t.errors.map((e) => `${names[id] ?? id}: ${e}`))];
    // One line per board, added up over the targets. The worst status wins.
    const boards = new Map();
    // Searches made before boards were searched once per run kept the reports on each target.
    for (const list of [p.sources ?? [], ...rows.map(([, t]) => t.sources ?? [])]) {
      for (const sr of list) {
        const b = boards.get(sr.id) ?? { label: sr.label, status: 'empty', jobs: 0, requests: null };
        b.jobs += sr.jobs;
        if (sr.requests !== null) b.requests = (b.requests ?? 0) + sr.requests;
        if (SOURCE_RANK[sr.status] > SOURCE_RANK[b.status]) b.status = sr.status;
        boards.set(sr.id, b);
      }
    }
    fill(
      status,
      h(
        'h2',
        null,
        run.state === 'running' ? 'Search in progress' : run.state === 'done' ? 'Search finished' : 'Search failed',
      ),
      run.error ? h('div', { class: 'notice error' }, run.error) : null,
      h('p', { class: 'lead', role: 'status' }, run.state === 'running' ? `${progressText(run)}.` : resultText(run)),
      p.llm === 'not_configured'
        ? h('div', { class: 'notice' }, 'No AI model is set, so jobs are ranked by keywords only.')
        : null,
      run.state === 'done'
        ? h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/matches?tab=new' }, 'See matches'))
        : null,
      details,
    );
    fill(
      numbers,
      rows.length
        ? h(
            'table',
            null,
            h(
              'thead',
              null,
              h(
                'tr',
                null,
                h('th', null, 'Target'),
                h('th', null, 'Status'),
                p.scrape
                  ? [
                      h(
                        'th',
                        { class: 'num', title: 'Jobs that fit this target, out of everything the boards returned' },
                        'Matching',
                      ),
                      h('th', { class: 'num' }, 'New'),
                      h('th', { class: 'num', title: 'Jobs found again that were already saved' }, 'Seen before'),
                    ]
                  : null,
                h('th', { class: 'num' }, 'Rated'),
              ),
            ),
            h(
              'tbody',
              null,
              rows.map(([id, t]) =>
                h(
                  'tr',
                  null,
                  h('td', null, names[id] ?? id),
                  h('td', null, STATE[t.state]),
                  p.scrape
                    ? [
                        h('td', { class: 'num' }, t.kept),
                        h('td', { class: 'num' }, t.inserted),
                        h('td', { class: 'num' }, t.existing),
                      ]
                    : null,
                  h('td', { class: 'num' }, t.llmScored),
                ),
              ),
            ),
          )
        : null,
      boards.size
        ? h(
            'table',
            null,
            h(
              'thead',
              null,
              h(
                'tr',
                null,
                h('th', null, 'Job board'),
                h('th', null, 'Result'),
                h('th', { class: 'num' }, 'Jobs found'),
                h('th', { class: 'num', title: 'Requests sent to the board in this search' }, 'Requests'),
              ),
            ),
            h(
              'tbody',
              null,
              [...boards.values()].map((b) =>
                h(
                  'tr',
                  null,
                  h('td', null, b.label),
                  h('td', null, SOURCE_STATUS[b.status]),
                  h('td', { class: 'num' }, b.jobs),
                  h('td', { class: 'num' }, b.requests ?? ''),
                ),
              ),
            ),
          )
        : null,
      errors.length
        ? [
            h('h3', null, `${errors.length} problem${errors.length === 1 ? '' : 's'}`),
            h(
              'ul',
              null,
              errors.map((e) => h('li', { class: 'help' }, e)),
            ),
          ]
        : null,
    );
  }

  async function follow(id) {
    if (stopped) return;
    try {
      const run = await api.search(id);
      drawRun(run);
      if (run.state === 'running') {
        timer = setTimeout(() => follow(id), 2000);
      } else {
        setBusy(false);
        loadHistory();
        dispatchEvent(new Event('search-changed'));
      }
    } catch (error) {
      fill(status, errorNotice(error));
      setBusy(false);
    }
  }

  async function loadHistory() {
    try {
      const runs = await api.searches(5);
      fill(
        history,
        runs.length ? h('h2', null, 'Recent searches') : null,
        runs.length
          ? h(
              'table',
              null,
              h(
                'tbody',
                null,
                runs.map((r) =>
                  h(
                    'tr',
                    null,
                    h('td', null, formatDateTime(r.startedAt.replace(' ', 'T') + 'Z')),
                    h('td', null, STATE[r.state] ?? r.state),
                    h('td', null, r.progress.scrape === false ? 'Rated saved jobs' : 'Searched job boards'),
                  ),
                ),
              ),
            )
          : null,
      );
    } catch {
      fill(history);
    }
  }

  try {
    targets = await api.targets();
    const settings = await api.getSettings().catch(() => null);
    if (settings) {
      const cheap = settings.llm.models.find((m) => m.id === settings.llm.slots.cheap);
      hasModel = !!cheap;
      if (cheap) modelLabel = cheap.label;
      const chosen = settings.search.platforms;
      browserBoards = settings.supportedPlatforms.filter((p) => p.needsBrowser && chosen.includes(p.id));
    }
    for (const t of targets) picker.append(h('option', { value: t.id }, t.name));
  } catch (error) {
    page.append(errorNotice(error));
    return;
  }

  fill(
    page,
    h('h1', null, 'Search'),
    h(
      'p',
      { class: 'lead' },
      'Looks for jobs on the boards you chose in settings, drops the ones that do not fit where you can work, and ranks the rest. A search can take a few minutes.',
    ),
    hasModel
      ? null
      : h(
          'div',
          { class: 'notice' },
          'No everyday model is set, so jobs are ranked by keywords only. ',
          h('a', { href: '#/settings' }, 'Add one in settings'),
          '.',
        ),
    h('div', { class: 'row' }, picker, button),
    h(
      'details',
      { class: 'options' },
      h('summary', null, 'More options'),
      h(
        'div',
        { class: 'stack' },
        h(
          'div',
          { class: 'option' },
          rescore,
          h(
            'p',
            { class: 'help' },
            'Scores the jobs you already have and rates the ones with no AI rating yet. It does not visit the job boards, so it takes a minute or two.',
          ),
        ),
        h(
          'div',
          { class: 'option' },
          rerate,
          h(
            'p',
            { class: 'help' },
            `Throws away the AI ratings of your best jobs and asks ${modelLabel} for new ones. Use it after changing your model or your CV.`,
          ),
        ),
      ),
    ),
    browserBoards.length
      ? h(
          'p',
          { class: 'help' },
          `${browserBoards.map((p) => p.label).join(', ')} ${browserBoards.length === 1 ? 'is' : 'are'} read through a browser window that opens while searching. Leave it alone until the search finishes. You can choose which screen it opens on in settings.`,
        )
      : null,
    status,
    history,
  );

  rerate.disabled = !hasModel;

  // Pick up a search that is already running (for example after a page reload).
  const recent = await api.searches(1).catch(() => []);
  if (recent[0]?.state === 'running') {
    setBusy(true);
    follow(recent[0].id);
  }
  loadHistory();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
