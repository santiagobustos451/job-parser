import { api } from '../api.js';
import { errorNotice, fill, formatDate, h, toast } from '../dom.js';

const MODES = [
  ['', 'Not stated'],
  ['remote', 'Remote'],
  ['hybrid', 'Hybrid'],
  ['onsite', 'On-site'],
];

const EMPTY = { title: '', company: '', location: '', workMode: null, datePosted: null, description: '' };

const nameOf = (job) => [job.title, job.company].filter(Boolean).join(', ');

/** "you applied on 3 Dec 2026", "you skipped it"; null when nothing was done. */
function doneWith(job) {
  if (job.status === 'applied') return `you applied${job.appliedOn ? ` on ${formatDate(job.appliedOn)}` : ''}`;
  if (job.status === 'skipped') return 'you skipped it';
  if (job.status === 'interested') return 'marked as interested';
  return job.archived ? 'it was archived' : null;
}

/**
 * "Add a job from a link": a button and the panel it opens. Each link is read,
 * shown for checking, and saved only when the user says so. `openJob(id)`
 * shows a job in the list.
 */
export function addJobPanel(openJob) {
  const links = h('textarea', {
    rows: 2,
    placeholder: 'https://... (one link per line)',
    'aria-label': 'Links to job postings',
  });
  const read = h('button', { class: 'primary', onclick: readAll }, 'Read');
  const entries = h('div', { class: 'found', 'aria-live': 'polite' });
  const panel = h(
    'section',
    { class: 'addjob stack', hidden: true, 'aria-label': 'Add a job from a link' },
    h('p', { class: 'field-title' }, 'Paste the link to a job posting'),
    links,
    h('div', { class: 'row' }, read),
    h(
      'p',
      { class: 'help' },
      'You check the details before anything is saved. A browser window may open for a moment while the page is read.',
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
    'Add a job from a link',
  );

  async function readAll() {
    const found = [...new Set(links.value.split(/\s+/).filter(Boolean))];
    if (found.length === 0) {
      toast('Paste a link first', 'error');
      return;
    }
    links.value = '';
    read.disabled = true;
    const queue = found.map((url) => {
      const entry = h('div', { class: 'stack' });
      entries.append(entry);
      waiting(entry, url, 'Waiting...');
      return { url, entry };
    });
    // One at a time: they share the browser window and the model.
    for (const { url, entry } of queue) await readOne(entry, url);
    read.disabled = false;
  }

  const linkLine = (url) => h('p', { class: 'help link' }, url);
  const waiting = (entry, url, text) => fill(entry, h('p', { role: 'status' }, text), linkLine(url));
  const dismiss = (entry, label = 'Close') => h('button', { class: 'quiet', onclick: () => entry.remove() }, label);

  const openButton = (entry, job) =>
    h(
      'button',
      {
        onclick: () => {
          entry.remove();
          openJob(job.jobId);
        },
      },
      'Open it',
    );

  async function readOne(entry, url, text) {
    waiting(entry, url, 'Reading the page. This can take up to a minute...');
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
          h('button', { onclick: () => readOne(entry, url, text) }, 'Try again'),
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
      const done = moved ? 'now marked as interested' : doneWith(result.known);
      fill(
        entry,
        h('p', null, `Already in your list: ${nameOf(result.known)}${done ? ` (${done})` : ''}.`),
        h('div', { class: 'row' }, openButton(entry, result.known), dismiss(entry)),
      );
    } else if (result.draft) {
      drawForm(entry, result.draft, result);
    } else {
      drawProblem(entry, url, result.problem, text);
    }
  }

  function drawProblem(entry, url, problem, text = '') {
    const pasted = h('textarea', { rows: 6, value: text, 'aria-label': 'Text of the job page' });
    fill(
      entry,
      h('div', { class: 'notice' }, problem),
      h('a', { class: 'link', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Open the page'),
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
                : toast('Paste the text of the page first', 'error'),
          },
          'Read this text',
        ),
        h(
          'button',
          { onclick: () => drawForm(entry, { ...EMPTY, url, description: pasted.value.trim() }, {}) },
          'Fill in by hand',
        ),
        text ? null : h('button', { onclick: () => readOne(entry, url) }, 'Try again'),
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
      MODES.map(([value, label]) => h('option', { value }, label)),
    );
    const posted = h('input', { type: 'date', value: draft.datePosted ?? '' });
    const description = h('textarea', { rows: 10, value: draft.description });
    const save = h('button', { class: 'primary', onclick: submit }, 'Save and rate');

    async function submit() {
      if (!title.value.trim()) {
        toast('The job needs a title', 'error');
        title.focus();
        return;
      }
      save.disabled = true;
      save.textContent = 'Saving and rating...';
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
        const score = result.rank === null ? '' : ` Score: ${Math.round(result.rank)}`;
        toast(result.state === 'known' ? 'That job was already in your list' : `Added to your matches.${score}`);
        entry.remove();
        await openJob(result.jobId);
      } catch (error) {
        toast(error.message, 'error');
        save.disabled = false;
        save.textContent = 'Save and rate';
      }
    }

    const done = similar ? doneWith(similar) : null;
    fill(
      entry,
      similar
        ? h(
            'div',
            { class: 'notice stack' },
            h(
              'p',
              null,
              `This looks like a job already in your list: ${nameOf(similar)}${done ? ` (${done})` : ''}. It may be the same one, posted again.`,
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
      h('div', { class: 'two' }, field('Job title', title), field('Company', company)),
      h('div', { class: 'two' }, field('Place', place), field('How you would work', mode)),
      field('Posted on', posted),
      field('Job description', description),
      h('div', { class: 'row' }, save, dismiss(entry, 'Discard')),
      linkLine(draft.url),
    );
  }

  return { toggle, panel };
}
