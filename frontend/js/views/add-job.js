import { api } from '../api.js';
import { errorNotice, fill, formatDate, h, toast } from '../dom.js';
import { t, mark } from '../i18n.js';

const MODES = [
  ['', mark('Not stated')],
  ['remote', mark('Remote')],
  ['hybrid', mark('Hybrid')],
  ['onsite', mark('On-site')],
];

const EMPTY = { title: '', company: '', location: '', workMode: null, datePosted: null, description: '' };

const nameOf = (job) => [job.title, job.company].filter(Boolean).join(', ');

/** "you applied on 3 Dec 2026", "you skipped it"; null when nothing was done. */
function doneWith(job) {
  if (job.status === 'applied') {
    return job.appliedOn ? t('you applied on {date}', { date: formatDate(job.appliedOn) }) : t('you applied');
  }
  if (job.status === 'skipped') return t('you skipped it');
  if (job.status === 'interested') return t('marked as interested');
  return job.archived ? t('it was archived') : null;
}

/**
 * "Add a job from a link": a button and the panel it opens. Each link is read,
 * shown for checking, and saved only when the user says so. `openJob(id)`
 * shows a job in the list.
 */
export function addJobPanel(openJob) {
  const links = h('textarea', {
    rows: 2,
    placeholder: t('https://... (one link per line)'),
    'aria-label': t('Links to job postings'),
  });
  const read = h('button', { class: 'primary', onclick: readAll }, t('Read##button'));
  const entries = h('div', { class: 'found', 'aria-live': 'polite' });
  const panel = h(
    'section',
    { class: 'addjob stack', hidden: true, 'aria-label': t('Add a job from a link') },
    h('p', { class: 'field-title' }, t('Paste the link to a job posting')),
    links,
    h('div', { class: 'row' }, read),
    h(
      'p',
      { class: 'help' },
      t(
        'You check the details before anything is saved. A browser window may open for a moment while the page is read.',
      ),
    ),
    entries,
  );
  const toggle = h(
    'button',
    {
      'aria-expanded': 'false',
      onclick: () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute('aria-expanded', String(!panel.hidden));
        if (!panel.hidden) links.focus();
      },
    },
    t('Add a job from a link'),
  );

  async function readAll() {
    const found = [...new Set(links.value.split(/\s+/).filter(Boolean))];
    if (found.length === 0) {
      toast(t('Paste a link first'), 'error');
      return;
    }
    links.value = '';
    read.disabled = true;
    const queue = found.map((url) => {
      const entry = h('div', { class: 'stack' });
      entries.append(entry);
      waiting(entry, url, t('Waiting...'));
      return { url, entry };
    });
    // One at a time: they share the browser window and the model.
    for (const { url, entry } of queue) await readOne(entry, url);
    read.disabled = false;
  }

  const linkLine = (url) => h('p', { class: 'help link' }, url);
  const waiting = (entry, url, text) => fill(entry, h('p', { role: 'status' }, text), linkLine(url));
  const dismiss = (entry, label = t('Close')) => h('button', { class: 'quiet', onclick: () => entry.remove() }, label);

  const openButton = (entry, job) =>
    h(
      'button',
      {
        onclick: () => {
          entry.remove();
          openJob(job.jobId);
        },
      },
      t('Open it'),
    );

  async function readOne(entry, url, text) {
    waiting(entry, url, t('Reading the page. This can take up to a minute...'));
    let result;
    try {
      result = await api.readJobLink(url, text);
    } catch (error) {
      fill(
        entry,
        errorNotice(error),
        linkLine(url),
        h(
          'div',
          { class: 'row' },
          h('button', { onclick: () => readOne(entry, url, text) }, t('Try again')),
          dismiss(entry),
        ),
      );
      return;
    }
    if (result.known) {
      // A job still waiting for review: pasting its link says the user wants it.
      let moved = false;
      if (result.known.status === 'new' && !result.known.archived) {
        try {
          await api.patchJob(result.known.jobId, { status: 'interested' });
          moved = true;
        } catch (error) {
          toast(error.message, 'error');
        }
      }
      const done = moved ? t('now marked as interested') : doneWith(result.known);
      const job = nameOf(result.known);
      fill(
        entry,
        h(
          'p',
          null,
          done ? t('Already in your list: {job} ({done}).', { job, done }) : t('Already in your list: {job}.', { job }),
        ),
        h('div', { class: 'row' }, openButton(entry, result.known), dismiss(entry)),
      );
    } else if (result.draft) {
      drawForm(entry, result.draft, result);
    } else {
      drawProblem(entry, url, result.problem, text);
    }
  }

  function drawProblem(entry, url, problem, text = '') {
    const pasted = h('textarea', { rows: 6, value: text, 'aria-label': t('Text of the job page') });
    fill(
      entry,
      h('div', { class: 'notice' }, problem),
      h('a', { class: 'link', href: url, target: '_blank', rel: 'noopener noreferrer' }, t('Open the page')),
      pasted,
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'primary',
            onclick: () =>
              pasted.value.trim()
                ? readOne(entry, url, pasted.value)
                : toast(t('Paste the text of the page first'), 'error'),
          },
          t('Read this text'),
        ),
        h(
          'button',
          { onclick: () => drawForm(entry, { ...EMPTY, url, description: pasted.value.trim() }, {}) },
          t('Fill in by hand'),
        ),
        text ? null : h('button', { onclick: () => readOne(entry, url) }, t('Try again')),
        dismiss(entry),
      ),
    );
  }

  function drawForm(entry, draft, { similar, warnings = [] }) {
    const field = (label, input) => h('label', { class: 'field' }, h('span', null, label), input);
    const title = h('input', { type: 'text', value: draft.title });
    const company = h('input', { type: 'text', value: draft.company ?? '' });
    const place = h('input', { type: 'text', value: draft.location ?? '' });
    const mode = h(
      'select',
      { value: draft.workMode ?? '' },
      MODES.map(([value, label]) => h('option', { value }, t(label))),
    );
    const posted = h('input', { type: 'date', value: draft.datePosted ?? '' });
    const description = h('textarea', { rows: 10, value: draft.description });
    const save = h('button', { class: 'primary', onclick: submit }, t('Save and rate'));

    async function submit() {
      if (!title.value.trim()) {
        toast(t('The job needs a title'), 'error');
        title.focus();
        return;
      }
      save.disabled = true;
      save.textContent = t('Saving and rating...');
      try {
        const result = await api.addJob({
          ...draft,
          title: title.value,
          company: company.value,
          location: place.value,
          workMode: mode.value || null,
          datePosted: posted.value || null,
          description: description.value,
        });
        toast(
          result.state === 'known'
            ? t('That job was already in your list')
            : result.rank === null
              ? t('Added to your matches.')
              : t('Added to your matches. Score: {score}', { score: Math.round(result.rank) }),
        );
        entry.remove();
        await openJob(result.jobId);
      } catch (error) {
        toast(error.message, 'error');
        save.disabled = false;
        save.textContent = t('Save and rate');
      }
    }

    const done = similar ? doneWith(similar) : null;
    const job = similar ? nameOf(similar) : '';
    fill(
      entry,
      similar
        ? h(
            'div',
            { class: 'notice stack' },
            h(
              'p',
              null,
              done
                ? t(
                    'This looks like a job already in your list: {job} ({done}). It may be the same one, posted again.',
                    { job, done },
                  )
                : t('This looks like a job already in your list: {job}. It may be the same one, posted again.', {
                    job,
                  }),
            ),
            h('div', { class: 'row' }, openButton(entry, similar)),
          )
        : null,
      warnings.length
        ? h(
            'div',
            { class: 'notice' },
            warnings.map((w) => h('p', { style: 'margin:0' }, w)),
          )
        : null,
      h('div', { class: 'two' }, field(t('Job title'), title), field(t('Company'), company)),
      h('div', { class: 'two' }, field(t('Place'), place), field(t('How you would work'), mode)),
      field(t('Posted on'), posted),
      field(t('Job description'), description),
      h('div', { class: 'row' }, save, dismiss(entry, t('Discard'))),
      linkLine(draft.url),
    );
  }

  return { toggle, panel };
}
