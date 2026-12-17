import { api } from '../api.js';
import { fill, errorNotice, formatDateTime, h, toast } from '../dom.js';
import { newJobs, progressText, resultText } from '../search-status.js';
import { stagesView, timingText } from '../search-stages.js';
import { formatList, t, tn, tParts, mark } from '../i18n.js';

const STATE = { pending: mark('Waiting'), running: mark('Searching'), done: mark('Done'), failed: mark('Failed') };

export async function render(root) {
  const page = h('div', { class: 'page roomy' });
  root.append(page);
  let timer = null;
  let stopped = false;

  const button = h('button', { class: 'primary' }, t('Search for new jobs'));
  const rescore = h('button', null, t('Rate saved jobs'));
  const rerate = h('button', null, t('Replace the ratings'));
  const status = h('div', { class: 'stack card run' });
  // Kept between redraws, so that it stays open while the numbers change.
  const details = h('details', { class: 'options problems' });
  const history = h('div', { class: 'stack card' });
  // The searches listed under Recent searches, and the one drawn above them.
  let runs = [];
  let shown = null;

  let targets = [];
  let browserBoards = [];
  let modelLabel = t('the current model');
  let hasModel = true;
  const picker = h('select', { 'aria-label': t('Target') }, h('option', { value: '' }, t('All active targets')));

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
      shown = run.id;
      follow(run.id);
      loadHistory();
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
        picker.value
          ? t(
              'Rate the best jobs of this target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.',
              { model: modelLabel },
            )
          : t(
              'Rate the best jobs of every active target again with {model}? This uses your AI provider and can take a few minutes. Existing ratings are replaced.',
              { model: modelLabel },
            ),
      )
    )
      start(false, true);
  };

  function drawRun(run) {
    const p = run.progress;
    const names = Object.fromEntries(targets.map((t) => [t.id, t.name]));
    const rows = Object.entries(p.targets ?? {});
    const errors = [...(p.errors ?? []), ...rows.flatMap(([id, t]) => t.errors.map((e) => `${names[id] ?? id}: ${e}`))];
    // A search in progress lights its card, and the light reaches the cards beside it.
    status.classList.toggle('live', run.state === 'running');
    const kept = rows.reduce((sum, [, t]) => sum + t.kept, 0);
    const tile = (figure, label) =>
      h('div', { class: 'tile' }, h('b', { class: figure ? null : 'zero' }, figure), h('span', null, label));
    fill(
      status,
      h(
        'h2',
        null,
        run.state === 'running'
          ? t('Search in progress')
          : run.state === 'done'
            ? t('Search finished')
            : t('Search failed'),
      ),
      h('p', { class: 'lead', role: 'status' }, run.state === 'running' ? `${progressText(run)}.` : resultText(run)),
      h('p', { class: 'help' }, timingText(run)),
      rows.length
        ? h(
            'div',
            { class: 'tiles' },
            p.scrape === false
              ? null
              : tile(p.boards ? `${p.boards.done}/${p.boards.total}` : '', t('boards answered')),
            p.scrape === false ? null : tile(p.fetched ?? 0, t('jobs they returned')),
            tile(kept, t('fit your targets')),
            tile(newJobs(run), t('new to you')),
          )
        : null,
      p.llm === 'not_configured'
        ? h('div', { class: 'notice' }, t('No AI model is set, so jobs are ranked by keywords only.'))
        : null,
      run.state === 'done'
        ? h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/matches?tab=new' }, t('See matches')))
        : null,
      rows.length ? stagesView(run, names) : run.error ? h('div', { class: 'notice error' }, run.error) : null,
      errors.length ? details : null,
    );
    fill(
      details,
      h('summary', null, tn(errors.length, '{n} problem', '{n} problems')),
      h(
        'ul',
        null,
        errors.map((e) => h('li', { class: 'help' }, e)),
      ),
    );
  }

  /** Polls a running search until it ends. It is drawn while it is the one on show. */
  async function follow(id) {
    if (stopped) return;
    try {
      const run = await api.search(id);
      if (shown === id) drawRun(run);
      if (run.state === 'running') {
        timer = setTimeout(() => follow(id), 2000);
      } else {
        setBusy(false);
        loadHistory();
        dispatchEvent(new Event('search-changed'));
      }
    } catch (error) {
      if (shown === id) fill(status, errorNotice(error));
      setBusy(false);
    }
  }

  function drawHistory() {
    fill(
      history,
      runs.length ? h('h2', null, t('Recent searches')) : null,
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
                  h('td', null, STATE[r.state] ? t(STATE[r.state]) : r.state),
                  h('td', null, r.progress.scrape === false ? t('Rated saved jobs') : t('Searched job boards')),
                  h(
                    'td',
                    { class: 'num' },
                    r.id === shown
                      ? h('span', { class: 'help' }, t('Shown above'))
                      : h(
                          'button',
                          {
                            type: 'button',
                            onclick: () => {
                              shown = r.id;
                              drawRun(r);
                              drawHistory();
                              status.scrollIntoView({ block: 'start' });
                            },
                          },
                          t('Show'),
                        ),
                  ),
                ),
              ),
            ),
          )
        : null,
    );
  }

  async function loadHistory() {
    try {
      runs = await api.searches(5);
      drawHistory();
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
    h('h1', null, t('Search##noun')),
    h(
      'p',
      { class: 'lead' },
      t(
        'Looks for jobs on the boards you chose in settings, drops the ones that do not fit where you can work, and ranks the rest. A search can take a few minutes.',
      ),
    ),
    hasModel
      ? null
      : h(
          'div',
          { class: 'notice' },
          tParts('No everyday model is set, so jobs are ranked by keywords only. {link}.', {
            link: h('a', { href: '#/settings' }, t('Add one in settings')),
          }),
        ),
    h(
      'section',
      { class: 'card stack' },
      h('div', { class: 'row' }, picker, button),
      h(
        'details',
        { class: 'options' },
        h('summary', null, t('More options')),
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
              t(
                'Scores the jobs you already have and rates the ones with no AI rating yet. It does not visit the job boards, so it takes a minute or two.',
              ),
            ),
          ),
          h(
            'div',
            { class: 'option' },
            rerate,
            h(
              'p',
              { class: 'help' },
              t(
                'Throws away the AI ratings of your best jobs and asks {model} for new ones. Use it after changing your model or your CV.',
                { model: modelLabel },
              ),
            ),
          ),
        ),
      ),
      browserBoards.length
        ? h(
            'p',
            { class: 'help' },
            tn(
              browserBoards.length,
              '{boards} is read through a browser window that opens while searching. Leave it alone until the search finishes. You can choose which screen it opens on in settings.',
              '{boards} are read through a browser window that opens while searching. Leave it alone until the search finishes. You can choose which screen it opens on in settings.',
              { boards: formatList(browserBoards.map((p) => p.label)) },
            ),
          )
        : null,
    ),
    status,
    history,
  );

  rerate.disabled = !hasModel;

  // Pick up a search that is already running (for example after a page reload).
  // The latest search is shown even when it has ended.
  const recent = await api.searches(1).catch(() => []);
  if (recent[0]) {
    shown = recent[0].id;
    drawRun(recent[0]);
    if (recent[0].state === 'running') {
      setBusy(true);
      follow(recent[0].id);
    }
  }
  loadHistory();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
