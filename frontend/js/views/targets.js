import { api } from '../api.js';
import { fill, copyText, errorNotice, h, listFromText, tabStrip, toast } from '../dom.js';

const POLICIES = [
  ['remote_ok', 'Remote or in an office'],
  ['remote_only', 'Remote only'],
  ['onsite_only', 'In an office only'],
];

const CHANGE_LABELS = {
  name: 'Name',
  searchTerms: 'Job titles to keep',
  preferredKeywords: 'Useful keywords',
  excludedTitleKeywords: 'Skip titles containing',
  queries: 'Search words',
  queriesEs: 'Spanish search words',
};

/** The most search words a target keeps in each language. */
const MAX_WORDS = 10;

const policyLabel = (p) => POLICIES.find(([v]) => v === p)?.[1] ?? p;

/**
 * Your target jobs on the left, the chosen one open on the right: one section
 * at a time, with one Save for all of it.
 */
export async function render(root) {
  const page = h('div', { class: 'page wide' });
  root.append(page);
  // The AI helpers need the everyday model.
  const aiReady = await api.health().then(
    (health) => health.setup.llmCheapConfigured,
    () => true,
  );

  let targets = [];
  let counts = new Map();
  /** The target in the editor; null while a new one is being written. */
  let current = null;
  let dirty = false;
  /** Set by drawEditor(): sends what is on the screen. */
  let save = async () => {};
  /** The line under the editor that says whether the target is searched. */
  const inSearches = h('span');
  const sayInSearches = (enabled) => {
    inSearches.textContent = enabled
      ? 'This target is in your searches.'
      : 'This target is paused: searches leave it out until you press Resume.';
  };

  const list = h('div', { class: 'targetlist' });
  const editor = h('section', { class: 'targetedit', 'aria-label': 'The chosen target job' });
  const status = h('span', { class: 'help savestate', role: 'status' });
  const saveButton = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Save target');

  function setDirty(value) {
    dirty = value;
    status.textContent = dirty ? 'Not saved' : current ? 'Saved' : '';
    status.classList.toggle('unsaved', dirty);
    saveButton.disabled = !dirty;
  }

  const leave = () => !dirty || confirm('Leave this target without saving your changes?');

  /** Reads the targets again and how many jobs each has waiting; the list works without the counts. */
  async function load() {
    targets = await api.targets();
    counts = new Map(await Promise.all(targets.map(async (t) => [t.id, await api.jobCounts(t.id).catch(() => null)])));
  }

  async function setEnabled(t, enabled) {
    try {
      await api.updateTarget(t.id, { ...t, enabled });
      toast(enabled ? `"${t.name}" is back in your searches` : `"${t.name}" paused`);
      await load();
      // What is being written in the editor stays as it is.
      if (current?.id === t.id) {
        current = { ...current, enabled };
        sayInSearches(enabled);
      }
      drawList();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function drawList() {
    const row = (t) => {
      const n = counts.get(t.id);
      const on = current?.id === t.id;
      return h(
        'div',
        { class: `targetrow${t.enabled ? '' : ' paused'}`, 'aria-current': on ? 'true' : null },
        h(
          'button',
          { type: 'button', class: 'pick', onclick: () => open(t, true) },
          h('span', { class: 'name' }, t.name),
          h(
            'span',
            { class: 'help' },
            `${policyLabel(t.remotePolicy)}${t.onsiteCities.length ? `, ${t.onsiteCities.join(', ')}` : ''}`,
          ),
          n && n.new + n.interested + n.applied === 0
            ? h('span', { class: 'help zero' }, 'No jobs found yet')
            : n
              ? h(
                  'span',
                  { class: 'help waiting' },
                  h('b', { class: n.new ? null : 'zero' }, n.new),
                  ' to review',
                  h('b', { class: n.interested ? null : 'zero' }, n.interested),
                  ' shortlisted',
                  h('b', { class: n.applied ? null : 'zero' }, n.applied),
                  ' applied',
                )
              : null,
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'quiet toggle',
            title: t.enabled
              ? 'Leave it out of searches. Its jobs and settings are kept.'
              : 'Include it in searches again',
            onclick: () => setEnabled(t, !t.enabled),
          },
          t.enabled ? 'Pause' : 'Resume',
        ),
      );
    };
    const active = targets.filter((t) => t.enabled);
    const paused = targets.filter((t) => !t.enabled);
    fill(
      list,
      targets.length === 0
        ? h('p', { class: 'help listnote' }, 'No target jobs yet. Describe the first one and save it.')
        : null,
      targets.length && !active.length
        ? h('p', { class: 'help listnote warn' }, 'Every target is paused, so searches have nothing to look for.')
        : null,
      active.map(row),
      paused.length ? [h('h3', null, `Paused (${paused.length})`), paused.map(row)] : null,
    );
  }

  /** Opens a target in the editor, or an empty one. `shown` also brings the editor forward on a narrow screen. */
  function open(target, shown = false) {
    // Picking what is already open only shows it: what was being written stays.
    const same = current !== undefined && (target?.id ?? null) === (current?.id ?? null);
    if (!same) {
      if (!leave()) return;
      current = target;
      drawEditor(target);
    }
    workspace.classList.toggle('editing', shown);
    drawList();
  }

  async function remove(target) {
    if (!confirm(`Delete "${target.name}"? Jobs already found are kept but lose their ranking for this target.`)) {
      return;
    }
    try {
      await api.deleteTarget(target.id);
      toast('Target deleted');
      await load();
      current = undefined;
      setDirty(false);
      open(targets.find((t) => t.enabled) ?? targets[0] ?? null);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function drawEditor(target) {
    const lines = (arr) => (arr ?? []).join('\n');
    const f = {
      description: h('textarea', {
        rows: 4,
        placeholder: 'For example: Frontend or full-stack developer, React and TypeScript, mid-level or senior.',
        value: target?.description ?? '',
      }),
      name: h('input', {
        type: 'text',
        class: 'titlebox',
        placeholder: 'Name this target job',
        'aria-label': 'Name',
        value: target?.name ?? '',
      }),
      searchTerms: h('textarea', { rows: 8, value: lines(target?.searchTerms) }),
      queries: h('textarea', { rows: 5, value: lines(target?.queries) }),
      queriesEs: h('textarea', { rows: 5, value: lines(target?.queriesEs) }),
      preferred: h('textarea', { rows: 8, value: lines(target?.preferredKeywords) }),
      excluded: h('textarea', { rows: 3, value: lines(target?.excludedTitleKeywords) }),
      policy: h(
        'select',
        { value: target?.remotePolicy ?? 'remote_ok' },
        POLICIES.map(([v, l]) => h('option', { value: v }, l)),
      ),
      regions: h('textarea', { rows: 5, value: lines(target?.remoteRegions) }),
      cities: h('textarea', { rows: 5, value: lines(target?.onsiteCities) }),
      unspecified: h('input', { type: 'checkbox', checked: target?.allowUnspecifiedRemote ?? true }),
    };
    const feedback = h('div', { class: 'workalert' });
    const changesHost = h('div', { class: 'workalert' });
    /** Writes how many lines each list has. */
    const tallies = [];
    const tally = () => tallies.forEach((write) => write());

    const draftButton = h('button', { type: 'button', disabled: !aiReady, onclick: draft }, 'Suggest search settings');

    /** Writes a drafted target into the lists and shows them. */
    function useDraft(d) {
      f.name.value = d.name;
      f.searchTerms.value = lines(d.searchTerms);
      f.queries.value = lines(d.queries);
      f.queriesEs.value = lines(d.queriesEs);
      f.preferred.value = lines(d.preferredKeywords);
      f.excluded.value = lines(d.excludedTitleKeywords);
      fill(feedback);
      fill(changesHost);
      tally();
      setDirty(true);
      strip.show('search');
      toast('Suggestions filled in. Review them, then save');
    }

    // The same request, for an AI chat outside the app: copy it there, paste the answer back.
    const answer = h('textarea', {
      rows: 4,
      placeholder: 'Paste the answer here',
      'aria-label': 'The answer of the other AI',
      oninput: (event) => {
        event.stopPropagation();
        useButton.disabled = !answer.value.trim();
      },
    });
    const copyButton = h('button', { type: 'button', onclick: copyPrompt }, 'Copy the prompt');
    const useButton = h('button', { type: 'button', disabled: true, onclick: useAnswer }, 'Use this answer');

    async function copyPrompt() {
      try {
        const { prompt } = await api.draftTargetPrompt(f.description.value);
        fill(feedback);
        if (await copyText(prompt)) toast('Prompt copied. Paste it into your AI chat');
        else toast('The prompt could not be copied', 'error');
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }

    async function useAnswer() {
      try {
        useDraft(await api.draftTargetFromAnswer(f.description.value, answer.value));
        answer.value = '';
        useButton.disabled = true;
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }

    async function draft() {
      draftButton.disabled = true;
      draftButton.setAttribute('aria-busy', 'true');
      draftButton.textContent = 'Thinking...';
      try {
        useDraft(await api.draftTarget(f.description.value));
      } catch (error) {
        fill(feedback, errorNotice(error));
      } finally {
        draftButton.disabled = !aiReady;
        draftButton.removeAttribute('aria-busy');
        draftButton.textContent = 'Suggest search settings';
      }
    }

    // The AI editor only touches these fields. Location rules are never sent.
    const editable = {
      searchTerms: f.searchTerms,
      preferredKeywords: f.preferred,
      excludedTitleKeywords: f.excluded,
      queries: f.queries,
      queriesEs: f.queriesEs,
    };
    const instruction = h('textarea', {
      rows: 4,
      // An instruction is not part of the target: writing one leaves nothing to save.
      oninput: (event) => event.stopPropagation(),
      placeholder: 'For example: also search for project lead roles, or drop everything about sales.',
    });
    const reviseButton = h(
      'button',
      { type: 'button', disabled: !aiReady, onclick: () => revise(instruction.value) },
      'Suggest changes',
    );
    const spanishButton = h(
      'button',
      { type: 'button', class: 'quiet', disabled: !aiReady, onclick: () => revise('Add Spanish terms') },
      'Add Spanish terms',
    );

    function snapshot() {
      return { name: f.name.value, ...Object.fromEntries(Object.entries(editable).map(([k, el]) => [k, el.value])) };
    }

    function restore(values) {
      f.name.value = values.name;
      for (const [k, el] of Object.entries(editable)) el.value = values[k];
    }

    async function revise(text) {
      const before = snapshot();
      const buttons = [reviseButton, spanishButton];
      buttons.forEach((b) => (b.disabled = true));
      reviseButton.setAttribute('aria-busy', 'true');
      reviseButton.textContent = 'Thinking...';
      try {
        const result = await api.reviseTarget(
          {
            name: f.name.value,
            ...Object.fromEntries(Object.entries(editable).map(([k, el]) => [k, listFromText(el.value)])),
          },
          text,
        );
        f.name.value = result.target.name;
        for (const [k, el] of Object.entries(editable)) el.value = lines(result.target[k]);
        const summary = result.changes.map((c) =>
          c.field === 'name'
            ? `${CHANGE_LABELS.name}: "${c.from}" to "${c.to}"`
            : `${CHANGE_LABELS[c.field]}: ${[
                c.added.length ? `added ${c.added.join(', ')}` : '',
                c.removed.length ? `removed ${c.removed.join(', ')}` : '',
              ]
                .filter(Boolean)
                .join('; ')}`,
        );
        fill(
          changesHost,
          summary.length
            ? h(
                'div',
                { class: 'notice changes' },
                h(
                  'div',
                  { class: 'row' },
                  h('strong', null, 'Suggested changes, not saved yet'),
                  h('span', { class: 'grow' }),
                  h(
                    'button',
                    {
                      type: 'button',
                      onclick: () => {
                        restore(before);
                        fill(changesHost);
                        tally();
                      },
                    },
                    'Undo',
                  ),
                ),
                h(
                  'ul',
                  null,
                  summary.map((line) => h('li', null, line)),
                ),
              )
            : h('p', { class: 'help' }, 'The AI did not suggest any changes.'),
        );
        fill(feedback);
        tally();
        if (summary.length) {
          setDirty(true);
          strip.show('search');
        }
      } catch (error) {
        fill(feedback, errorNotice(error));
      } finally {
        buttons.forEach((b) => (b.disabled = !aiReady));
        reviseButton.removeAttribute('aria-busy');
        reviseButton.textContent = 'Suggest changes';
      }
    }

    save = async function save() {
      const body = {
        name: f.name.value,
        description: f.description.value,
        searchTerms: listFromText(f.searchTerms.value),
        queries: listFromText(f.queries.value),
        queriesEs: listFromText(f.queriesEs.value),
        preferredKeywords: listFromText(f.preferred.value),
        excludedTitleKeywords: listFromText(f.excluded.value),
        remotePolicy: f.policy.value,
        remoteRegions: listFromText(f.regions.value),
        onsiteCities: listFromText(f.cities.value),
        allowUnspecifiedRemote: f.unspecified.checked,
        // Pause and Resume in the list decide this; a new target starts in the searches.
        enabled: current?.enabled ?? true,
      };
      saveButton.disabled = true;
      try {
        const saved = current ? await api.updateTarget(current.id, body) : await api.createTarget(body);
        toast('Target saved');
        await load();
        current = targets.find((t) => t.id === saved.id) ?? saved;
        const tab = strip.current();
        drawEditor(current);
        drawList();
        editor.querySelector(`#tab-${tab}`)?.click();
      } catch (error) {
        fill(feedback, errorNotice(error));
        setDirty(true);
      }
    };

    const field = (label, control, help) =>
      h('label', { class: 'field' }, h('span', null, label), control, help ? h('span', { class: 'help' }, help) : null);
    /** A list written one item per line, with how many it holds. */
    const listField = (label, area, help, most) => {
      const count = h('span', { class: 'count' });
      tallies.push(() => {
        const n = listFromText(area.value).length;
        count.textContent = most ? `${n} of ${most}` : String(n);
        count.classList.toggle('over', Boolean(most) && n > most);
        count.classList.toggle('zero', n === 0);
      });
      return h(
        'label',
        { class: 'field' },
        h('span', { class: 'fieldhead' }, label, count),
        area,
        help ? h('span', { class: 'help' }, help) : null,
      );
    };
    const group = (title, ...content) =>
      h('section', { class: 'group' }, h('div', { class: 'grouphead' }, h('h3', null, title)), content);
    const pane = (lead, ...content) =>
      h(
        'section',
        { class: 'workpane' },
        h('div', { class: 'paneinner full' }, h('p', { class: 'lead' }, lead), content),
      );

    const panels = {
      describe: pane(
        'Let a model write the lists for you. It never changes where you can work, and nothing is saved until you press Save target.',
        aiReady
          ? null
          : h(
              'p',
              { class: 'notice' },
              'The first two need an everyday model. ',
              h('a', { href: '#/settings' }, 'Add one in settings'),
              '. Another AI works without one.',
            ),
        h(
          'div',
          { class: 'groups' },
          group(
            'Start from a description',
            field(
              'The job you want, in your words',
              f.description,
              'Fills in the name, job titles, search words and keywords.',
            ),
            h('div', { class: 'row' }, draftButton),
          ),
          group(
            'Ask for a change',
            field(
              'What should change?',
              instruction,
              'Changes job titles, keywords and search words. You see what changed and can undo it.',
            ),
            h('div', { class: 'row' }, reviseButton, spanishButton),
          ),
          group(
            'Use another AI',
            h(
              'p',
              { class: 'help' },
              'The prompt holds your description, your CV without name or contact details, and the rules for the answer. Paste it into any AI chat and bring the answer back.',
            ),
            h('div', { class: 'row' }, copyButton),
            field('Its answer', answer, 'Fills in the name and the lists. You review them before saving.'),
            h('div', { class: 'row' }, useButton),
          ),
        ),
      ),
      search: pane(
        'One item per line. The boards are asked for the search words; a job that comes back is kept when its title holds one of your job titles.',
        h(
          'div',
          { class: 'groups' },
          group(
            'Jobs to keep',
            listField(
              'Job titles to keep',
              f.searchTerms,
              'In English and Spanish. Short works best: "full stack", "analista funcional".',
            ),
            listField('Skip titles containing', f.excluded, 'A job with one of these in its title is dropped.'),
          ),
          group(
            'Words to search with',
            listField(
              'Search words',
              f.queries,
              'In English, general words such as "developer". For the international boards, LinkedIn, Indeed and Get on Board.',
              MAX_WORDS,
            ),
            listField(
              'Spanish search words',
              f.queriesEs,
              'Such as "desarrollador", and names Spanish ads use as they are, such as "full stack". The only words Computrabajo and Bumeran get.',
              MAX_WORDS,
            ),
          ),
          group('What ranks higher', listField('Useful keywords', f.preferred, 'Jobs that mention these rank higher.')),
        ),
      ),
      where: pane(
        'Jobs outside these rules are dropped, however well they match.',
        h(
          'div',
          { class: 'groups' },
          group(
            'Work type',
            field('Jobs to keep', f.policy),
            h('label', { class: 'check' }, f.unspecified, 'Keep remote jobs that do not say where they are open to'),
          ),
          group('Office jobs', listField('Cities you can work in', f.cities, 'One per line.')),
          group(
            'Remote jobs',
            listField(
              'Regions you can work from',
              f.regions,
              'One per line, such as a country or LATAM. Europe and Brazil also bring office jobs you would move for, when they score 75 or more.',
            ),
          ),
        ),
      ),
    };
    const strip = tabStrip(
      [
        { id: 'describe', label: 'Write it with AI', panel: panels.describe },
        { id: 'search', label: 'What to search for', panel: panels.search },
        { id: 'where', label: 'Where you can work', panel: panels.where },
      ],
      { label: 'Sections', start: target ? 'search' : 'describe' },
    );
    const body = h('div', { class: 'workbody' }, strip.bar, feedback, changesHost, Object.values(panels));
    body.oninput = () => {
      tally();
      setDirty(true);
    };
    f.name.oninput = () => setDirty(true);

    fill(
      editor,
      h(
        'header',
        { class: 'panehead' },
        h(
          'button',
          { type: 'button', class: 'quiet back', onclick: () => workspace.classList.remove('editing') },
          'All targets',
        ),
        f.name,
        status,
        saveButton,
      ),
      body,
      h(
        'div',
        { class: 'workfoot help row' },
        target
          ? [
              inSearches,
              h('span', { class: 'grow' }),
              h(
                'button',
                { type: 'button', class: 'linklike danger', onclick: () => remove(target) },
                'Delete this target',
              ),
            ]
          : h('span', null, 'A new target joins your searches as soon as it is saved.'),
      ),
    );
    if (target) sayInSearches(target.enabled);
    tally();
    setDirty(false);
  }

  const workspace = h(
    'div',
    {
      class: 'workspace targetsview',
      onkeydown: (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          if (dirty) save();
        }
      },
    },
    h(
      'div',
      { class: 'duo' },
      h(
        'aside',
        { class: 'targetpane', 'aria-label': 'Your target jobs' },
        h(
          'header',
          { class: 'panehead' },
          h('h2', null, 'Target jobs'),
          h('span', { class: 'grow' }),
          h('button', { type: 'button', onclick: () => open(null, true) }, 'Add'),
        ),
        list,
      ),
      editor,
    ),
  );

  try {
    await load();
  } catch (error) {
    fill(page, h('h1', null, 'Target jobs'), errorNotice(error));
    return;
  }
  fill(page, workspace);
  current = undefined;
  open(targets.find((t) => t.enabled) ?? targets[0] ?? null, targets.length === 0);
}
