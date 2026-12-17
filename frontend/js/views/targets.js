import { api } from '../api.js';
import { fill, errorNotice, h, listFromText, toast } from '../dom.js';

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

const policyLabel = (p) => POLICIES.find(([v]) => v === p)?.[1] ?? p;

export async function render(root) {
  const page = h('div', { class: 'page' });
  root.append(page);
  // The AI helpers need the everyday model.
  const aiReady = await api.health().then(
    (health) => health.setup.llmCheapConfigured,
    () => true,
  );

  async function showList() {
    let targets;
    try {
      targets = await api.targets();
    } catch (error) {
      fill(page, errorNotice(error));
      return;
    }
    // How many jobs each target has waiting; the list works without them.
    const counts = new Map(
      await Promise.all(targets.map(async (t) => [t.id, await api.jobCounts(t.id).catch(() => null)])),
    );

    async function setEnabled(t, enabled) {
      try {
        await api.updateTarget(t.id, { ...t, enabled });
        toast(enabled ? `"${t.name}" is back in your searches` : `"${t.name}" paused`);
        showList();
      } catch (error) {
        toast(error.message, 'error');
      }
    }

    const item = (t) => {
      const n = counts.get(t.id);
      return h(
        'li',
        null,
        h(
          'div',
          null,
          h('div', { class: 'name' }, t.name),
          h(
            'div',
            { class: 'help' },
            `${policyLabel(t.remotePolicy)}${t.onsiteCities.length ? `, ${t.onsiteCities.join(', ')}` : ''}. ${t.queries.length} search words${t.queriesEs?.length ? `, ${t.queriesEs.length} in Spanish` : ''}.`,
          ),
          n
            ? h(
                'div',
                { class: 'help' },
                `${n.new} to review, ${n.interested} on your shortlist, ${n.applied} applied.`,
              )
            : null,
        ),
        h(
          'div',
          { class: 'row' },
          h('button', { onclick: () => showForm(t) }, 'Edit'),
          h(
            'button',
            {
              class: 'quiet',
              title: t.enabled
                ? 'Leave it out of searches. Its jobs and settings are kept.'
                : 'Include it in searches again',
              onclick: () => setEnabled(t, !t.enabled),
            },
            t.enabled ? 'Pause' : 'Resume',
          ),
        ),
      );
    };
    const active = targets.filter((t) => t.enabled);
    const paused = targets.filter((t) => !t.enabled);

    fill(
      page,
      h(
        'div',
        { class: 'row' },
        h('h1', null, 'Target jobs'),
        h('button', { class: 'primary', onclick: () => showForm(null) }, 'Add a target job'),
      ),
      h(
        'p',
        { class: 'lead' },
        'Each target is a kind of job you want, with where you can work. Searches run once per target.',
      ),
      targets.length === 0
        ? h(
            'div',
            { class: 'empty' },
            h('h2', null, 'No target jobs yet'),
            h('p', null, 'Describe the job you want and the app will suggest what to search for.'),
          )
        : [
            active.length
              ? h('ul', { class: 'targets-list' }, active.map(item))
              : h('div', { class: 'notice' }, 'Every target is paused, so searches have nothing to look for.'),
            paused.length
              ? h(
                  'details',
                  { class: 'options' },
                  h('summary', null, `Paused (${paused.length})`),
                  h('ul', { class: 'targets-list' }, paused.map(item)),
                )
              : null,
          ],
    );
  }

  async function remove(target) {
    if (!confirm(`Delete "${target.name}"? Jobs already found are kept but lose their ranking for this target.`)) {
      return;
    }
    try {
      await api.deleteTarget(target.id);
      toast('Target deleted');
      showList();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function showForm(target) {
    const lines = (arr) => (arr ?? []).join('\n');
    const f = {
      description: h('textarea', {
        rows: 3,
        placeholder: 'For example: Frontend or full-stack developer, React and TypeScript, mid-level or senior.',
        value: target?.description ?? '',
      }),
      name: h('input', { type: 'text', value: target?.name ?? '' }),
      searchTerms: h('textarea', { rows: 4, value: lines(target?.searchTerms) }),
      queries: h('textarea', { rows: 5, value: lines(target?.queries) }),
      queriesEs: h('textarea', { rows: 5, value: lines(target?.queriesEs) }),
      preferred: h('textarea', { rows: 3, value: lines(target?.preferredKeywords) }),
      excluded: h('textarea', { rows: 3, value: lines(target?.excludedTitleKeywords) }),
      policy: h(
        'select',
        { value: target?.remotePolicy ?? 'remote_ok' },
        POLICIES.map(([v, l]) => h('option', { value: v }, l)),
      ),
      regions: h('textarea', { rows: 3, value: lines(target?.remoteRegions) }),
      cities: h('textarea', { rows: 3, value: lines(target?.onsiteCities) }),
      unspecified: h('input', { type: 'checkbox', checked: target?.allowUnspecifiedRemote ?? true }),
      enabled: h('input', { type: 'checkbox', checked: target?.enabled ?? true }),
    };
    const feedback = h('div');
    const aiNote = aiReady
      ? null
      : h(
          'p',
          { class: 'notice' },
          'The AI helpers need an everyday model. ',
          h('a', { href: '#/settings' }, 'Add one in settings'),
          '.',
        );
    const draftButton = h('button', { type: 'button', disabled: !aiReady, onclick: draft }, 'Suggest search settings');

    async function draft() {
      draftButton.disabled = true;
      draftButton.textContent = 'Thinking...';
      try {
        const d = await api.draftTarget(f.description.value);
        f.name.value = d.name;
        f.searchTerms.value = lines(d.searchTerms);
        f.queries.value = lines(d.queries);
        f.queriesEs.value = lines(d.queriesEs);
        f.preferred.value = lines(d.preferredKeywords);
        f.excluded.value = lines(d.excludedTitleKeywords);
        fill(feedback);
        toast('Suggestions filled in. Review them below');
      } catch (error) {
        fill(feedback, errorNotice(error));
      } finally {
        draftButton.disabled = !aiReady;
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
      rows: 2,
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
    const changesHost = h('div', { class: 'stack' });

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
                { class: 'notice' },
                h('strong', null, 'Changes (not saved yet)'),
                h(
                  'ul',
                  null,
                  summary.map((line) => h('li', null, line)),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    onclick: () => {
                      restore(before);
                      fill(changesHost);
                    },
                  },
                  'Undo',
                ),
              )
            : h('p', { class: 'help' }, 'The AI did not suggest any changes.'),
        );
        fill(feedback);
      } catch (error) {
        fill(feedback, errorNotice(error));
      } finally {
        buttons.forEach((b) => (b.disabled = !aiReady));
        reviseButton.textContent = 'Suggest changes';
      }
    }

    async function save() {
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
        enabled: f.enabled.checked,
      };
      try {
        if (target) await api.updateTarget(target.id, body);
        else await api.createTarget(body);
        toast('Target saved');
        showList();
      } catch (error) {
        fill(feedback, errorNotice(error));
        feedback.scrollIntoView({ block: 'nearest' });
      }
    }

    const field = (label, control, help) =>
      h('label', { class: 'field' }, h('span', null, label), control, help ? h('span', { class: 'help' }, help) : null);

    fill(
      page,
      h('h1', null, target ? `Edit ${target.name}` : 'Add a target job'),
      aiNote,
      h(
        'section',
        { class: 'block' },
        field('Describe the job you want', f.description, 'Needs the everyday model from settings.'),
        h('div', { class: 'row' }, draftButton),
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Change with AI'),
        field(
          'What should change?',
          instruction,
          'Needs the everyday model from settings. Only job titles, keywords and search queries change, never where you can work. You review the result before saving.',
        ),
        h('div', { class: 'row' }, reviseButton, spanishButton),
        changesHost,
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'What to search for'),
        field('Name', f.name),
        field(
          'Job titles to keep',
          f.searchTerms,
          'One per line, in English and Spanish. A job is kept when its title contains one of these lines as a phrase. Short works best: "full stack", "analista funcional".',
        ),
        field(
          'Search words',
          f.queries,
          'One per line, in English. General words such as "developer" or "analyst", sent to the international boards, LinkedIn, Indeed and Get on Board. Everything they return is then filtered by the job titles above. Up to 10.',
        ),
        field(
          'Spanish search words',
          f.queriesEs,
          'One per line, such as "desarrollador" or "analista". Computrabajo and Bumeran are searched only with these; LinkedIn, Indeed and Get on Board use both lists. Add names used as they are in Spanish ads too, such as "full stack" or "PHP". Up to 10.',
        ),
        h(
          'div',
          { class: 'two' },
          field('Useful keywords', f.preferred, 'One per line. Jobs mentioning these rank higher.'),
          field('Skip titles containing', f.excluded, 'One per line. Matching jobs are dropped.'),
        ),
      ),
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Where you can work'),
        field('Work type', f.policy),
        h(
          'div',
          { class: 'two' },
          field('Cities for office jobs', f.cities, 'One per line.'),
          field(
            'Regions you can work remotely from',
            f.regions,
            'One per line, such as a country or LATAM. Europe and Brazil also bring office jobs you would move for, when they score 75 or more.',
          ),
        ),
        h('label', { class: 'check' }, f.unspecified, 'Keep remote jobs that do not say where they are open to'),
        h('label', { class: 'check' }, f.enabled, 'Include this target in searches'),
      ),
      feedback,
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'primary', onclick: save }, 'Save target'),
        h('button', { onclick: showList }, 'Cancel'),
      ),
      target
        ? h(
            'section',
            { class: 'block' },
            h('h2', null, 'Delete this target'),
            h(
              'p',
              { class: 'help' },
              'To stop searching for it for a while, pause it in the list instead: that keeps its settings.',
            ),
            h('div', { class: 'row' }, h('button', { class: 'danger', onclick: () => remove(target) }, 'Delete')),
          )
        : null,
    );
  }

  await showList();
}
