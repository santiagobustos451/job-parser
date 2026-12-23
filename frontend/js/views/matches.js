import { api } from '../api.js';
import {
  fill,
  copyText,
  downloadPdf,
  downloadText,
  errorNotice,
  formatDate,
  formatDateTime,
  h,
  toast,
} from '../dom.js';
import { addJobPanel } from './add-job.js';
import { STAGES, stageSelect } from './applications.js';
import { t, tn, mark } from '../i18n.js';

/** Remembers "Only jobs in my country". */
const HOME_ONLY = 'matches.homeOnly';
const PAGE_SIZE = 50;
// The words in these lists are English: they go through t() where they are shown.
const MODE_LABEL = { remote: mark('Remote'), hybrid: mark('Hybrid'), onsite: mark('On-site') };
const modeLabel = (mode) => (MODE_LABEL[mode] ? t(MODE_LABEL[mode]) : null);

const STATUSES = [
  ['new', mark('New##job')],
  ['interested', mark('Interested')],
  ['applied', mark('Applied')],
  ['skipped', mark('Skipped')],
];
const KIND_LABEL = { resume: mark('Resume'), cover_letter: mark('Cover letter') };
const SENT_LABEL = { resume: mark('Resume sent'), cover_letter: mark('Cover letter sent') };
const DOWNLOAD_LABEL = { resume: mark('Download resume PDF'), cover_letter: mark('Download cover letter PDF') };
/** The lists of the page, one per decision; the last two sit under "More". */
const TABS = ['new', 'interested', 'applied'];
const MORE = [
  ['skipped', mark('Skipped')],
  ['archived', mark('Archived')],
];
const TAB_LABEL = { new: mark('To review'), interested: mark('Shortlist'), applied: mark('Applied') };
/** What is said when a decision moves the open job to another list. */
const MOVED = {
  new: mark('Moved to To review'),
  interested: mark('Moved to Shortlist'),
  applied: mark('Moved to Applied'),
  skipped: mark('Moved to Skipped'),
};
const ELIGIBILITY = {
  unclear: [
    mark('Check who can apply'),
    mark('Remote, but the posting does not say whether people in your region can apply'),
  ],
  away: [mark('May require living there'), mark('Remote, but limited to a region you do not live in')],
  move: [mark('Requires moving'), mark('An office job abroad, kept because it scores high')],
};
const EMPTY = {
  new: [mark('Nothing new to review'), mark('Run a search to find and rank more jobs.')],
  interested: [
    mark('Your shortlist is empty'),
    mark('Mark a job as Interested to keep it here while you prepare the application.'),
  ],
  applied: [
    mark('No applications yet'),
    mark('Mark a job as Applied and it shows here, with how long you have been waiting.'),
  ],
  skipped: [mark('Nothing skipped'), mark('Jobs you skip are kept here.')],
  archived: [mark('Nothing archived'), mark('Old postings move here by themselves.')],
};
const DAY_MS = 24 * 3600 * 1000;

/** Whole days since a calendar day. */
const daysSince = (day) => Math.max(0, Math.floor((Date.now() - new Date(`${day}T00:00`)) / DAY_MS));

/** "Waiting 9 days", "Interview" and so on, for an applied job. */
function stageText(application) {
  if (application.stage !== 'applied') {
    const label = STAGES.find(([value]) => value === application.stage)?.[1];
    return label ? t(label) : application.stage;
  }
  const days = daysSince(application.appliedOn);
  return days === 0 ? t('Applied today') : tn(days, 'Waiting {n} day', 'Waiting {n} days');
}

/**
 * When the user last came to this page before this visit, so that jobs found
 * since then can be marked. Reloads within half an hour count as one visit.
 */
function previousVisit() {
  const KEY = 'matches.visit';
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    // An unreadable value is the same as none.
  }
  const now = Date.now();
  const prev = saved.at && now - saved.at > 30 * 60 * 1000 ? saved.at : (saved.prev ?? null);
  localStorage.setItem(KEY, JSON.stringify({ prev, at: now }));
  return prev;
}

/** How to apply, in words; null when the board does not say. */
function applyText({ method, email, system }) {
  if (method === 'email') return t('By email to {email}', { email });
  if (method === 'company_form') {
    return system ? t("On the company's site ({system})", { system }) : t("On the company's site");
  }
  if (method === 'board') return t('On the job board');
  return null;
}

const band = (rank) => (rank === null ? '' : rank >= 70 ? 'high' : rank >= 50 ? 'mid' : '');

export async function render(root) {
  let targets = [];
  let items = [];
  // "#/matches?job=12" opens that job, even when the list below does not show it.
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const linkedId = Number(params.get('job')) || null;
  /** The list that is showing. */
  let tab = [...TABS, 'skipped', 'archived'].includes(params.get('tab')) ? params.get('tab') : 'new';
  let counts = null;
  /** Where the open job was in the list before a decision moved it to another one. */
  let gapAt = null;
  const lastVisit = previousVisit();
  // Stays open even when the list below does not show it.
  let keptId = linkedId;
  let selectedId = linkedId;
  let exhausted = false;
  let health = null;
  let llm = { models: [], slots: { cheap: null, strong: null } };
  let country = '';

  try {
    [targets, health] = await Promise.all([api.targets(), api.health()]);
    const settings = await api.getSettings();
    llm = settings.llm;
    country = settings.search.country;
  } catch (error) {
    root.append(h('div', { class: 'page' }, errorNotice(error)));
    return;
  }

  const targetSelect = h(
    'select',
    { 'aria-label': t('Target') },
    h('option', { value: '' }, t('All targets')),
    targets.map((target) => h('option', { value: target.id }, target.name)),
  );
  const tabButtons = TABS.map((value) => h('button', { role: 'tab', onclick: () => setTab(value) }));
  const moreSelect = h('select', { 'aria-label': t('More lists') });
  moreSelect.addEventListener('change', () => setTab(moreSelect.value || 'new'));
  const tabBar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': t('Lists') }, tabButtons, moreSelect);
  const appliedOrder = h('option', { value: 'applied' }, t('Latest applied first'));
  const sortSelect = h(
    'select',
    { 'aria-label': t('Order') },
    appliedOrder,
    h('option', { value: 'score' }, t('Best match first')),
    h('option', { value: 'date' }, t('Newest first')),
    h('option', { value: 'pay' }, t('Pay in USD/EUR first')),
    h('option', { value: 'remote' }, t('Remote first')),
  );
  // Kept in this browser, so the list stays as the person left it.
  const homeOnly = h('input', {
    type: 'checkbox',
    checked: localStorage.getItem(HOME_ONLY) === 'yes',
    onchange: () => {
      localStorage.setItem(HOME_ONLY, homeOnly.checked ? 'yes' : 'no');
      onFilter();
    },
  });
  const searchBox = h('input', {
    type: 'search',
    placeholder: t('Search title, company, place or text'),
    'aria-label': t('Search your matches'),
  });
  const list = h('ul', { class: 'jobs', onkeydown: onListKey });
  /** Job id -> its button in the list. */
  const rows = new Map();
  const more = h('button', { onclick: () => load(true) }, t('Show more'));
  const listHost = h('div', { class: 'joblist' });
  const detail = h('div', { class: 'detailpane', tabindex: '-1', 'aria-label': t('Job details') });
  const listPane = h(
    'div',
    { class: 'listpane' },
    h(
      'div',
      { class: 'filters' },
      tabBar,
      searchBox,
      targetSelect,
      sortSelect,
      h('label', { class: 'check' }, homeOnly, h('span', null, t('Only jobs in {country}', { country }))),
      h('p', { class: 'help keys' }, t('Keys: ↓ or J next, ↑ or K previous, I interested, S skip, / search')),
    ),
    listHost,
  );
  const panes = h('div', { class: 'matches' }, listPane, detail);
  // On narrow screens only one pane shows at a time (see styles.css).
  const narrow = matchMedia('(max-width: 900px)');
  let listScroll = 0;

  function showDetail() {
    if (panes.classList.contains('open')) return;
    listScroll = scrollY;
    panes.classList.add('open');
    if (narrow.matches) scrollTo(0, 0);
  }

  function showList() {
    panes.classList.remove('open');
    scrollTo(0, listScroll);
    rows.get(selectedId)?.focus({ preventScroll: true });
  }

  /** Where the open job is in the list, and how to move to its neighbours. */
  const position = h('span', { class: 'help', role: 'status' });
  const previous = h('button', { onclick: () => step(-1), title: t('Previous job in the list (K)') }, t('Previous'));
  const next = h('button', { onclick: () => step(1), title: t('Next job in the list (J)') }, t('Next'));
  const backToList = h('button', { class: 'back', onclick: showList }, t('Back to list'));

  const indexOfSelected = () => visible().findIndex((i) => i.job.id === selectedId);

  function drawPosition() {
    const shown = visible();
    const at = indexOfSelected();
    if (at < 0) {
      // The open job moved to another list: Next goes on from where it was.
      position.textContent = '';
      previous.disabled = gapAt === null || gapAt <= 0;
      next.disabled = gapAt === null || (gapAt >= shown.length && exhausted);
      return;
    }
    const place = { at: at + 1, total: shown.length };
    position.textContent = exhausted ? t('{at} of {total}', place) : t('{at} of {total}+', place);
    previous.disabled = at <= 0;
    next.disabled = at === shown.length - 1 && exhausted;
  }

  async function step(by, focusRow = false) {
    const at = indexOfSelected();
    if (at < 0 && gapAt === null) return;
    const goal = at >= 0 ? at + by : by > 0 ? gapAt : gapAt - 1;
    if (goal >= visible().length && !exhausted) await load(true);
    const target = visible()[goal];
    if (!target) return;
    const done = select(target.job.id);
    const button = rows.get(target.job.id);
    button?.scrollIntoView({ block: 'nearest' });
    if (focusRow) button?.focus({ preventScroll: true });
    await done;
  }

  function onListKey(event) {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by || narrow.matches) return;
    event.preventDefault();
    step(by, true);
  }

  /** The loaded jobs still in the open list: a decision moves a job to another one. */
  function visible() {
    return tab === 'archived' ? items : items.filter((i) => i.status.status === tab);
  }

  function drawTabs() {
    const count = (value) => (counts ? String(counts[value]) : '');
    tabButtons.forEach((button, i) => {
      fill(button, t(TAB_LABEL[TABS[i]]), h('span', { class: 'count' }, count(TABS[i])));
      button.setAttribute('aria-selected', String(tab === TABS[i]));
    });
    fill(
      moreSelect,
      h('option', { value: '' }, t('More##lists')),
      MORE.map(([value, label]) => h('option', { value }, `${t(label)} ${count(value)}`.trim())),
    );
    moreSelect.value = TABS.includes(tab) ? '' : tab;
    moreSelect.classList.toggle('on', !TABS.includes(tab));
    // Applications read best by date; the other lists by score.
    appliedOrder.hidden = appliedOrder.disabled = tab !== 'applied';
  }

  async function refreshCounts() {
    try {
      counts = await api.jobCounts(targetSelect.value);
      drawTabs();
    } catch {
      // The tabs keep their last numbers.
    }
  }

  function setTab(value, keep = false) {
    tab = value;
    if (tab === 'applied') sortSelect.value = 'applied';
    else if (sortSelect.value === 'applied') sortSelect.value = 'score';
    drawTabs();
    if (!keep) onFilter();
  }

  /** Why the list is empty, and what to do about it. */
  function emptyNotice() {
    const words = searchBox.value.trim();
    if (words) {
      return h(
        'div',
        { class: 'empty' },
        h('h2', null, t('Nothing found for "{words}"', { words })),
        h('p', null, t('Only the list and the target chosen above are searched.')),
        h('button', { onclick: clearSearch }, t('Clear the search')),
      );
    }
    const [title, text] = EMPTY[tab];
    return h(
      'div',
      { class: 'empty' },
      h('h2', null, t(title)),
      h('p', null, t(text)),
      tab === 'new' ? h('a', { class: 'btn primary', href: '#/search' }, t('Go to search')) : null,
    );
  }

  function drawList() {
    const shown = visible();
    rows.clear();
    fill(list, ...shown.map(row));
    drawPosition();
    fill(listHost, shown.length === 0 ? emptyNotice() : [list, exhausted ? null : more]);
  }

  function row(item) {
    const rank = item.best.rank;
    const meta = [item.job.company, item.job.location].filter(Boolean).join(' · ');
    // On a line of their own, so a long title never pushes them around.
    const tags = [
      tab === 'new' && lastVisit && new Date(`${item.job.createdAt.replace(' ', 'T')}Z`) > lastVisit
        ? h('span', { class: 'tag fresh', title: t('Found since your last visit') }, t('Just in'))
        : null,
      item.application
        ? h(
            'span',
            {
              class: `tag stage ${item.application.stage}`,
              title: t('Applied on {date}', { date: formatDate(item.application.appliedOn) }),
            },
            stageText(item.application),
          )
        : null,
      // The archive mixes every decision.
      tab === 'archived' && item.status.status !== 'new'
        ? h('span', { class: 'tag' }, t(STATUSES.find(([v]) => v === item.status.status)[1]))
        : null,
      ELIGIBILITY[item.notes?.eligibility]
        ? h(
            'span',
            { class: 'tag', title: t(ELIGIBILITY[item.notes.eligibility][1]) },
            t(ELIGIBILITY[item.notes.eligibility][0]),
          )
        : null,
    ].filter(Boolean);
    const button = h(
      'button',
      {
        class: `job ${band(rank)}`,
        'aria-current': item.job.id === selectedId ? 'true' : null,
        onclick: () => {
          showDetail();
          select(item.job.id);
        },
      },
      h('span', { class: 'gauge', 'aria-hidden': 'true' }, h('i', { style: `height:${rank ?? 0}%` })),
      h('span', { class: 'score', title: t('Fit score out of 100') }, rank === null ? '-' : Math.round(rank)),
      h(
        'span',
        { class: 'about' },
        h('span', { class: 'title' }, item.job.title),
        meta ? h('span', { class: 'meta' }, meta) : null,
        h(
          'span',
          { class: 'meta' },
          [
            modeLabel(item.notes?.workMode),
            item.job.apply.method === 'email'
              ? t('Apply by email')
              : item.job.apply.method === 'company_form'
                ? t('Company form')
                : null,
            item.notes?.pay || null,
            item.job.datePosted ? formatDate(item.job.datePosted) : t('Date not listed'),
          ]
            .filter(Boolean)
            .join(' · '),
        ),
        tags.length ? h('span', { class: 'tags' }, tags) : null,
        item.best.llmReason ? h('span', { class: 'why' }, item.best.llmReason) : null,
      ),
    );
    rows.set(item.job.id, button);
    return h('li', null, button);
  }

  let loadId = 0;
  async function load(append = false) {
    const turn = ++loadId;
    try {
      const batch = await api.jobs({
        target: targetSelect.value,
        status: tab,
        sort: sortSelect.value,
        search: searchBox.value.trim(),
        place: homeOnly.checked ? 'home' : '',
        limit: PAGE_SIZE,
        offset: append ? items.length : 0,
      });
      // The filters or the search changed while this loaded.
      if (turn !== loadId) return;
      items = append ? items.concat(batch) : batch;
      exhausted = batch.length < PAGE_SIZE;
      if (!append) refreshCounts();
      drawList();
      if (!append && (keptId === null || selectedId !== keptId) && !visible().some((i) => i.job.id === selectedId)) {
        const first = visible()[0];
        if (first) select(first.job.id);
        else fill(detail);
      }
    } catch (error) {
      fill(listHost, errorNotice(error));
    }
  }

  async function select(id) {
    selectedId = id;
    gapAt = null;
    for (const [rowId, button] of rows) {
      if (rowId === id) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    drawPosition();
    try {
      const data = await api.job(id);
      // Another job was opened while this one loaded.
      if (selectedId !== id) return;
      // So that reloading the page comes back to this job.
      if (location.hash.startsWith('#/matches')) history.replaceState(null, '', `#/matches?job=${id}`);
      drawDetail(data);
      detail.scrollTop = 0;
      if (narrow.matches && panes.classList.contains('open')) scrollTo(0, 0);
    } catch (error) {
      if (selectedId === id) fill(detail, errorNotice(error));
    }
  }

  /** A skipped job leaves the list, so the one after it opens; Undo brings it back. */
  function afterSkip(id, before, at) {
    const shown = visible();
    const following = shown[Math.min(at, shown.length - 1)];
    toast(t('Skipped'), 'info', {
      label: t('Undo'),
      run: async () => {
        try {
          updateItem(id, await api.patchJob(id, { status: before }));
          refreshCounts();
          await select(id);
          rows.get(id)?.scrollIntoView({ block: 'nearest' });
        } catch (error) {
          toast(error.message, 'error');
        }
      },
    });
    if (following) {
      select(following.job.id);
      rows.get(following.job.id)?.scrollIntoView({ block: 'nearest' });
    }
  }

  function updateItem(id, patch, application) {
    const item = items.find((i) => i.job.id === id);
    if (item) {
      item.status = { ...item.status, ...patch };
      if (application !== undefined) item.application = application;
      drawList();
    }
  }

  function drawDetail(d) {
    const { job } = d;
    let status = d.status;
    let application = d.application;
    const applicationHost = h('div');
    keys = { patch };
    const stepsHost = h('div');
    const best = d.scores[0];
    const kind = h(
      'select',
      { 'aria-label': t('What to write'), value: 'both' },
      h('option', { value: 'both' }, t('Resume and cover letter')),
      h('option', { value: 'resume' }, t('Resume only')),
      h('option', { value: 'cover_letter' }, t('Cover letter only')),
    );
    const asFile = h('input', { type: 'checkbox', checked: true });
    const promptHost = h('div');
    const docsHost = h('div', { class: 'stack' });
    // Any saved model can write a draft; the writing model is the default.
    const strongReady = llm.models.length > 0;
    const modelPicker = h(
      'select',
      { 'aria-label': t('Model to write with') },
      llm.models.map((m) =>
        h(
          'option',
          { value: m.id },
          m.id === llm.slots.strong ? t('{model} (writing model)', { model: m.label }) : m.label,
        ),
      ),
    );
    modelPicker.value = llm.slots.strong ?? llm.models[0]?.id ?? '';

    const segButtons = STATUSES.map(([value, label]) =>
      h(
        'button',
        {
          'aria-pressed': String(status.status === value),
          title:
            { interested: t('Shortcut: {key}', { key: 'I' }), skipped: t('Shortcut: {key}', { key: 'S' }) }[value] ??
            null,
          onclick: () => patch({ status: value }),
        },
        t(label),
      ),
    );
    const thumbs = [
      [1, t('Good match')],
      [-1, t('Poor match')],
    ].map(([value, label]) =>
      h(
        'button',
        {
          'aria-pressed': String(status.rating === value),
          onclick: () => patch({ rating: status.rating === value ? 0 : value }),
        },
        label,
      ),
    );
    const notes = h('textarea', {
      rows: 3,
      placeholder: t('Notes for yourself'),
      value: status.notes,
      'aria-label': t('Notes'),
    });
    notes.addEventListener('change', () => patch({ notes: notes.value }));

    async function patch(change) {
      const before = status.status;
      const at = indexOfSelected();
      try {
        status = await api.patchJob(job.id, change);
        segButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(status.status === STATUSES[i][0])));
        thumbs.forEach((b, i) => b.setAttribute('aria-pressed', String(status.rating === [1, -1][i])));
        updateItem(job.id, status);
        if (!change.status || status.status === before) return;
        refreshCounts();
        const left = at >= 0 && indexOfSelected() < 0;
        if (left && status.status === 'skipped') {
          afterSkip(job.id, before, at);
          return;
        }
        if (left) {
          // It stays open; Next goes on from where it was in the list.
          gapAt = at;
          drawPosition();
          toast(t(MOVED[status.status]));
        }
        application = (await api.job(job.id)).application;
        updateItem(job.id, {}, application);
        drawSteps();
      } catch (error) {
        toast(error.message, 'error');
      }
    }

    async function patchApplication(change) {
      try {
        application = await api.patchApplication(job.id, change);
        updateItem(job.id, {}, application);
        toast(t('Saved'));
      } catch (error) {
        toast(error.message, 'error');
      }
      drawApplication();
    }

    function sentSelect(field, docKind) {
      const choices = d.documents.filter((doc) => doc.kind === docKind);
      if (choices.length === 0) return null;
      const select = h(
        'select',
        { value: String(application[field] ?? '') },
        h('option', { value: '' }, t('Not recorded')),
        choices.map((doc) =>
          h(
            'option',
            { value: String(doc.id) },
            t('Draft of {date}', { date: formatDateTime(doc.createdAt.replace(' ', 'T') + 'Z') }),
          ),
        ),
      );
      select.addEventListener('change', () =>
        patchApplication({ [field]: select.value ? Number(select.value) : null }),
      );
      return h('label', { class: 'row' }, t(SENT_LABEL[docKind]), select);
    }

    function drawApplication() {
      if (status.status !== 'applied' || !application) {
        fill(
          applicationHost,
          h('button', { class: 'primary', onclick: () => patch({ status: 'applied' }) }, t('I applied')),
        );
        return;
      }
      const date = h('input', { type: 'date', value: application.appliedOn });
      date.addEventListener('change', () => date.value && patchApplication({ appliedOn: date.value }));
      fill(
        applicationHost,
        h(
          'div',
          { class: 'row' },
          h('label', { class: 'row' }, t('Applied on'), date),
          stageSelect(application.stage, (stage) => patchApplication({ stage })),
          sentSelect('resumeDocumentId', 'resume'),
          sentSelect('coverLetterDocumentId', 'cover_letter'),
        ),
      );
    }

    async function restore() {
      try {
        await api.patchJob(job.id, { archived: false });
        toast(t('Back in your matches'));
        await load(false);
      } catch (error) {
        toast(error.message, 'error');
      }
    }

    async function copyPrompt() {
      try {
        const asked = api.promptFor(job.id, kind.value, asFile.checked).then((r) => r.prompt);
        const copied = await copyText(asked);
        const prompt = await asked;
        if (copied) {
          toast(t('Prompt copied. Paste it into your AI of choice'));
          fill(promptHost);
        } else {
          fill(
            promptHost,
            h('p', { class: 'help' }, t('Copying was blocked. Select all and copy it by hand, or download it.')),
            h('textarea', { rows: 8, readonly: true, value: prompt }),
            h('button', { onclick: () => downloadText('application-prompt.txt', prompt) }, t('Download as text')),
          );
        }
      } catch (error) {
        toast(error.message, 'error');
      }
    }

    /** Shows the new documents. The app marks a new or skipped job interested when it writes for it: true if it did. */
    async function afterWriting() {
      const was = status.status;
      const data = await api.job(job.id);
      const moved = data.status.status === 'interested' && was !== 'interested';
      const open = selectedId === job.id;
      const at = open ? indexOfSelected() : -1;
      updateItem(job.id, data.status, data.application);
      if (moved) refreshCounts();
      // Another job may have been opened while the model was writing.
      if (!open) return moved;
      if (at >= 0 && indexOfSelected() < 0) {
        gapAt = at;
        drawPosition();
      }
      drawDetail(data);
      return moved;
    }

    async function generate(event) {
      const button = event.currentTarget;
      const kinds = kind.value === 'both' ? ['resume', 'cover_letter'] : [kind.value];
      button.disabled = true;
      button.textContent = t('Writing...');
      let written = 0;
      try {
        for (const k of kinds) {
          await api.tailor(job.id, k, modelPicker.value || undefined);
          written++;
        }
        const moved = await afterWriting();
        toast(
          moved
            ? t('Done. Your documents are ready to download, and the job is marked Interested')
            : t('Done. Your documents are ready to download'),
        );
      } catch (error) {
        // The first document may be there even if the second failed.
        if (written) await afterWriting().catch(() => {});
        toast(error.message, 'error');
        button.disabled = false;
        button.textContent = t('Write with API');
      }
    }

    const docs = d.documents.filter((doc) => doc.kind !== 'prompt');
    async function savePdf(event, doc) {
      const button = event.currentTarget;
      const label = button.textContent;
      button.disabled = true;
      button.textContent = t('Making the PDF...');
      try {
        const file = await api.documentPdf(job.id, doc.id);
        downloadPdf(file.name, file.base64);
        toast(t('PDF downloaded'));
      } catch (error) {
        toast(error.message, 'error');
      }
      button.disabled = false;
      button.textContent = label;
    }
    // Newest first, so the first of each kind is the one to send.
    const latest = ['resume', 'cover_letter'].map((k) => docs.find((doc) => doc.kind === k)).filter(Boolean);
    if (latest.length) {
      docsHost.append(
        h(
          'div',
          { class: 'row' },
          latest.map((doc) =>
            h('button', { class: 'primary', onclick: (event) => savePdf(event, doc) }, t(DOWNLOAD_LABEL[doc.kind])),
          ),
        ),
      );
    }
    docsHost.append(
      ...docs.map((doc) =>
        h(
          'details',
          { class: 'doc' },
          h(
            'summary',
            null,
            `${t(KIND_LABEL[doc.kind])}, ${formatDateTime(doc.createdAt.replace(' ', 'T') + 'Z')}${doc.model ? ` (${doc.model})` : ''}`,
          ),
          h('pre', null, doc.content),
          h(
            'div',
            { class: 'row' },
            h('button', { onclick: async () => (await copyText(doc.content)) && toast(t('Copied')) }, t('Copy')),
            h('button', { onclick: (event) => savePdf(event, doc) }, t('Download PDF')),
          ),
        ),
      ),
    );

    /** One numbered step of applying; a done one shows a tick. */
    const stepItem = (done, title, ...body) =>
      h('li', { class: done ? 'done' : null }, h('div', { class: 'stack' }, h('div', { class: 'what' }, title), body));

    function drawSteps() {
      drawApplication();
      const sent = status.status === 'applied';
      fill(
        stepsHost,
        h(
          'ol',
          { class: 'steps apply' },
          stepItem(
            docs.length > 0,
            t('Write your CV and cover letter'),
            h(
              'div',
              { class: 'row' },
              kind,
              strongReady ? modelPicker : null,
              h(
                'button',
                {
                  class: docs.length ? null : 'primary',
                  onclick: generate,
                  disabled: !strongReady,
                  title: strongReady ? '' : t('Add a model in settings to use this'),
                },
                docs.length ? t('Write again') : t('Write with API'),
              ),
            ),
            strongReady ? null : h('p', { class: 'help' }, t('To write them here, add a model in settings.')),
            h(
              'details',
              { class: 'other' },
              h('summary', null, t('Other ways')),
              h(
                'div',
                { class: 'stack' },
                h(
                  'p',
                  { class: 'help' },
                  t('Copy a prompt with your full CV and this job, and paste it into any AI site.'),
                ),
                h(
                  'div',
                  { class: 'row' },
                  h('button', { onclick: copyPrompt }, t('Copy prompt')),
                  h('label', { class: 'row' }, asFile, t('Ask for a PDF/DOCX file')),
                ),
                promptHost,
              ),
            ),
          ),
          stepItem(
            sent && docs.length > 0,
            t('Download them and read them'),
            docs.length ? docsHost : h('p', { class: 'help' }, t('Nothing written for this job yet.')),
          ),
          stepItem(
            sent,
            t('Send your application'),
            h(
              'p',
              null,
              applyText(job.apply) ?? t('The posting does not say how to apply.'),
              ' ',
              /^https?:/.test(job.apply.url)
                ? h(
                    'a',
                    { href: job.apply.url, target: '_blank', rel: 'noopener noreferrer' },
                    job.apply.method === 'company_form' && job.apply.url !== job.url
                      ? t('Open the form')
                      : t('Open the posting'),
                  )
                : null,
            ),
          ),
          stepItem(sent, sent ? t('Keep track of it') : t('Mark it as applied'), applicationHost),
          stepItem(
            false,
            t('Get ready for the interview'),
            h('p', { class: 'help' }, t('Answer likely questions for this job and see how to answer them better.')),
            h(
              'div',
              { class: 'row' },
              h(
                'a',
                {
                  class: sent && ['replied', 'interview'].includes(application?.stage) ? 'btn primary' : 'btn',
                  href: `#/interview?job=${job.id}`,
                },
                t('Practice the interview'),
              ),
            ),
          ),
        ),
      );
    }

    const description = h('div', { class: 'desc' }, job.description || t('No description was listed.'));
    const long = (job.description ?? '').length > 1800;
    if (long) description.classList.add('clamped');
    const showAll = h(
      'button',
      {
        class: 'quiet',
        onclick: () => {
          const clamped = description.classList.toggle('clamped');
          showAll.textContent = clamped ? t('Show all of it') : t('Show less');
        },
      },
      t('Show all of it'),
    );

    const facts = [
      modeLabel(d.facts?.workMode),
      d.facts?.pay,
      job.datePosted ? t('Posted {date}', { date: formatDate(job.datePosted) }) : t('Date not listed'),
      job.source === 'link' ? t('Added by you') : t('Found on {source}', { source: job.source }),
    ].filter(Boolean);
    const matched = targets.find((target) => target.id === best?.targetId)?.name ?? String(best?.targetId);
    const scored = {
      score: best?.detScore ?? '-',
      fit: best?.llmScore,
      model: best?.llmModel,
      target: matched,
    };
    const warning = ELIGIBILITY[d.facts?.eligibility];

    const meta = [job.company, job.location].filter(Boolean).join(', ');
    drawSteps();
    fill(
      detail,
      h(
        'div',
        { class: 'bar' },
        backToList,
        h('div', { class: 'seg', role: 'group', 'aria-label': t('Your decision') }, segButtons),
        h('div', { class: 'row steps-nav' }, position, previous, next),
      ),
      // Everything under the bar, as one block: the bar floats over it while it scrolls (see glass.css).
      h(
        'div',
        { class: 'detailbody', tabindex: '-1' },
        h(
          'div',
          { class: 'head' },
          h('h2', null, job.title),
          h('p', null, meta || t('Company and location not listed')),
          h(
            'p',
            { class: 'facts' },
            facts.map((fact) => h('span', { class: 'tag' }, fact)),
            warning ? h('span', { class: 'tag warn', title: t(warning[1]) }, t(warning[0])) : null,
          ),
          d.archived
            ? h(
                'div',
                { class: 'notice row' },
                t('This job is archived.'),
                h('button', { onclick: restore }, t('Restore it')),
              )
            : null,
          h(
            'div',
            null,
            h(
              'a',
              { href: job.directUrl ?? job.url, target: '_blank', rel: 'noopener noreferrer' },
              t('Open the original posting'),
            ),
            d.copies?.length
              ? h(
                  'p',
                  { class: 'help' },
                  t('Also posted on: '),
                  d.copies.map((c, i) => [
                    i ? ', ' : '',
                    h('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer' }, c.source),
                  ]),
                )
              : null,
          ),
        ),
        best
          ? h(
              'section',
              { class: 'stack' },
              h('h3', null, t('Why it ranks here')),
              best.llmReason
                ? h('p', null, best.llmReason)
                : h('p', { class: 'help' }, t('Not rated by the AI model yet. Ranked by keywords and title only.')),
              h(
                'p',
                { class: 'help' },
                best.llmScore === null
                  ? t('Keyword score {score}. Matched target: {target}.', scored)
                  : best.llmModel
                    ? t('Keyword score {score}, AI fit {fit} (rated by {model}). Matched target: {target}.', scored)
                    : t('Keyword score {score}, AI fit {fit}. Matched target: {target}.', scored),
              ),
            )
          : null,
        h(
          'section',
          { class: 'stack' },
          h('h3', null, t('Job description')),
          description,
          long ? h('div', null, showAll) : null,
        ),
        h('section', { class: 'stack' }, h('h3', null, t('Apply##to a job')), stepsHost),
        h(
          'section',
          { class: 'stack' },
          h('h3', null, t('Your notes')),
          h(
            'div',
            { class: 'row' },
            h('span', { class: 'help' }, t('Was the app right to show you this job?')),
            h('div', { class: 'seg', role: 'group', 'aria-label': t('Rating') }, thumbs),
          ),
          notes,
        ),
      ),
    );
  }

  /** The actions of the open job, for the keyboard. */
  let keys = null;
  function onKey(event) {
    // The list has already taken an arrow key pressed on one of its rows.
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    // Not while typing, choosing from a list, or with a window on top.
    if (
      event.target.closest?.('input, textarea, select, [contenteditable]') ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    if (key === '/') searchBox.focus();
    else if (key === 'j') step(1);
    else if (key === 'k') step(-1);
    // The arrows too, except inside the open job, where they scroll its text, and on a phone, where they scroll the page.
    else if (key === 'arrowdown' || key === 'arrowup') {
      if (narrow.matches || event.target.closest?.('.detailpane')) return;
      step(key === 'arrowdown' ? 1 : -1);
    } else if (key === 'i' && keys) keys.patch({ status: 'interested' });
    else if (key === 's' && keys) keys.patch({ status: 'skipped' });
    else return;
    event.preventDefault();
  }
  document.addEventListener('keydown', onKey);

  /** Opens a job that was just added, or that a link turned out to be. */
  async function openJob(id) {
    searchBox.value = '';
    keptId = id;
    selectedId = id;
    await showTabOf(id);
    await load(false);
    showDetail();
    await select(id);
    rows.get(id)?.scrollIntoView({ block: 'nearest' });
  }

  /** Switches to the list a job is in. */
  async function showTabOf(id) {
    try {
      const data = await api.job(id);
      setTab(data.archived ? 'archived' : data.status.status, true);
    } catch {
      // The job opens anyway, beside whatever list is showing.
    }
  }

  const adder = addJobPanel(openJob);
  const onFilter = () => {
    keptId = null;
    listPane.scrollTop = 0;
    load(false);
  };
  let typing = 0;
  searchBox.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(onFilter, 250);
  });
  searchBox.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && searchBox.value) {
      event.preventDefault();
      clearSearch();
    }
  });
  function clearSearch() {
    clearTimeout(typing);
    searchBox.value = '';
    searchBox.focus();
    onFilter();
  }
  targetSelect.addEventListener('change', onFilter);
  sortSelect.addEventListener('change', onFilter);

  root.append(
    h(
      'div',
      { class: 'page wide' },
      h('header', { class: 'panehead' }, h('h2', null, t('Matches')), h('span', { class: 'grow' }), adder.toggle),
      adder.panel,
      panes,
    ),
  );
  setTab(tab, true);
  if (linkedId) {
    if (!params.get('tab')) await showTabOf(linkedId);
    showDetail();
    select(linkedId);
  }
  await load(false);
  rows.get(selectedId)?.scrollIntoView({ block: 'nearest' });
  return () => document.removeEventListener('keydown', onKey);
}
