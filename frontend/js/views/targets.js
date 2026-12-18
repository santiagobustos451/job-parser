import { api } from '../api.js';
import { fill, copyText, errorNotice, h, listFromText, tabStrip, toast } from '../dom.js';
import { t, tParts, mark } from '../i18n.js';
import { changeLines } from '../target-changes.js';

const POLICIES = [
  ['remote_ok', mark('Remote or in an office')],
  ['remote_only', mark('Remote only')],
  ['onsite_only', mark('In an office only')],
];

/** The most search words a target keeps in each language. */
const MAX_WORDS = 10;

/** The label of a saved policy, in the language of the interface. The saved value is never translated. */
const policyLabel = (p) => {
  const label = POLICIES.find(([v]) => v === p)?.[1];
  return label ? t(label) : p;
};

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
      ? t('This target is in your searches.')
      : t('This target is paused: searches leave it out until you press Resume.');
  };

  const list = h('div', { class: 'targetlist' });
  const editor = h('section', { class: 'targetedit', 'aria-label': t('The chosen target job') });
  const status = h('span', { class: 'help savestate', role: 'status' });
  const saveButton = h('button', { type: 'button', class: 'primary', onclick: () => save() }, t('Save target'));

  function setDirty(value) {
    dirty = value;
    status.textContent = dirty ? t('Not saved') : current ? t('Saved') : '';
    status.classList.toggle('unsaved', dirty);
    saveButton.disabled = !dirty;
  }

  const leave = () => !dirty || confirm(t('Leave this target without saving your changes?'));

  /** Reads the targets again and how many jobs each has waiting; the list works without the counts. */
  async function load() {
    targets = await api.targets();
    counts = new Map(await Promise.all(targets.map(async (t) => [t.id, await api.jobCounts(t.id).catch(() => null)])));
  }

  async function setEnabled(target, enabled) {
    try {
      await api.updateTarget(target.id, { ...target, enabled });
      toast(
        enabled
          ? t('"{name}" is back in your searches', { name: target.name })
          : t('"{name}" paused', { name: target.name }),
      );
      await load();
      // What is being written in the editor stays as it is.
      if (current?.id === target.id) {
        current = { ...current, enabled };
        sayInSearches(enabled);
      }
      drawList();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function drawList() {
    const row = (target) => {
      const n = counts.get(target.id);
      const on = current?.id === target.id;
      return h(
        'div',
        { class: `targetrow${target.enabled ? '' : ' paused'}`, 'aria-current': on ? 'true' : null },
        h(
          'button',
          { type: 'button', class: 'pick', onclick: () => open(target, true) },
          h('span', { class: 'name' }, target.name),
          h(
            'span',
            { class: 'help' },
            `${policyLabel(target.remotePolicy)}${target.onsiteCities.length ? `, ${target.onsiteCities.join(', ')}` : ''}`,
          ),
          n && n.new + n.interested + n.applied === 0
            ? h('span', { class: 'help zero' }, t('No jobs found yet'))
            : n
              ? h(
                  'span',
                  { class: 'help waiting' },
                  tParts('{n} to review', { n: h('b', { class: n.new ? null : 'zero' }, n.new) }),
                  tParts('{n} shortlisted', { n: h('b', { class: n.interested ? null : 'zero' }, n.interested) }),
                  tParts('{n} applied', { n: h('b', { class: n.applied ? null : 'zero' }, n.applied) }),
                )
              : null,
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'quiet toggle',
            title: target.enabled
              ? t('Leave it out of searches. Its jobs and settings are kept.')
              : t('Include it in searches again'),
            onclick: () => setEnabled(target, !target.enabled),
          },
          target.enabled ? t('Pause') : t('Resume##a paused target'),
        ),
      );
    };
    const active = targets.filter((t) => t.enabled);
    const paused = targets.filter((t) => !t.enabled);
    fill(
      list,
      targets.length === 0
        ? h('p', { class: 'help listnote' }, t('No target jobs yet. Describe the first one and save it.'))
        : null,
      targets.length && !active.length
        ? h('p', { class: 'help listnote warn' }, t('Every target is paused, so searches have nothing to look for.'))
        : null,
      active.map(row),
      paused.length ? [h('h3', null, t('Paused ({n})', { n: paused.length })), paused.map(row)] : null,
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
    if (
      !confirm(
        t('Delete "{name}"? Jobs already found are kept but lose their ranking for this target.', {
          name: target.name,
        }),
      )
    ) {
      return;
    }
    try {
      await api.deleteTarget(target.id);
      toast(t('Target deleted'));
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
        placeholder: t('For example: Frontend or full-stack developer, React and TypeScript, mid-level or senior.'),
        value: target?.description ?? '',
      }),
      name: h('input', {
        type: 'text',
        class: 'titlebox',
        placeholder: t('Name this target job'),
        'aria-label': t('Name'),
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
        POLICIES.map(([v, l]) => h('option', { value: v }, t(l))),
      ),
      regions: h('textarea', { rows: 5, value: lines(target?.remoteRegions) }),
      cities: h('textarea', { rows: 5, value: lines(target?.onsiteCities) }),
      unspecified: h('input', { type: 'checkbox', checked: target?.allowUnspecifiedRemote ?? true }),
    };
    const feedback = h('div', { class: 'workalert' });
    const changesHost = h('div', { class: 'workalert' });
    /** Shows a problem where it can be seen: the panel may be scrolled down to the button. */
    function showError(error) {
      fill(feedback, errorNotice(error));
      feedback.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    /** The AI buttons need a few words about the job first; says so beside the box. */
    function described(box = f.description) {
      if (f.description.value.trim().length >= 10) return true;
      toast(t('First describe the job you want, in a few words.'), 'error');
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      box.focus({ preventScroll: true });
      return false;
    }
    /** Writes how many lines each list has. */
    const tallies = [];
    const tally = () => tallies.forEach((write) => write());

    const draftButton = h(
      'button',
      { type: 'button', disabled: !aiReady, onclick: draft },
      t('Suggest search settings'),
    );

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
      toast(t('Suggestions filled in. Review them, then save'));
    }

    // The same request, for an AI chat outside the app: describe, copy it there, paste the answer back.
    // Its description box is the same description as the one beside it, so either can be typed in.
    const otherDescription = h('textarea', {
      rows: 3,
      placeholder: f.description.placeholder,
      'aria-label': t('The job you want, in your words'),
      value: f.description.value,
      oninput: () => (f.description.value = otherDescription.value),
    });
    f.description.addEventListener('input', () => (otherDescription.value = f.description.value));
    const answer = h('textarea', {
      rows: 4,
      placeholder: t('Paste the answer here'),
      'aria-label': t('The answer of the other AI'),
      oninput: (event) => {
        event.stopPropagation();
        useButton.disabled = !answer.value.trim();
      },
    });
    const copyButton = h('button', { type: 'button', onclick: copyPrompt }, t('Copy the prompt'));
    const useButton = h('button', { type: 'button', disabled: true, onclick: useAnswer }, t('Use this answer'));

    async function copyPrompt() {
      if (!described(otherDescription)) return;
      try {
        const prompt = api.draftTargetPrompt(f.description.value).then((r) => r.prompt);
        const copied = await copyText(prompt);
        fill(feedback);
        if (copied) toast(t('Prompt copied. Paste it into your AI chat'));
        else {
          const box = h('textarea', { rows: 6, readonly: true, value: await prompt });
          fill(feedback, h('p', { class: 'help' }, t('Copying was blocked. Select all and copy it by hand.')), box);
          box.select();
        }
      } catch (error) {
        showError(error);
      }
    }

    async function useAnswer() {
      if (!described(otherDescription)) return;
      try {
        useDraft(await api.draftTargetFromAnswer(f.description.value, answer.value));
        answer.value = '';
        useButton.disabled = true;
      } catch (error) {
        showError(error);
      }
    }

    async function draft() {
      if (!described()) return;
      draftButton.disabled = true;
      draftButton.setAttribute('aria-busy', 'true');
      draftButton.textContent = t('Thinking...');
      try {
        useDraft(await api.draftTarget(f.description.value));
      } catch (error) {
        showError(error);
      } finally {
        draftButton.disabled = !aiReady;
        draftButton.removeAttribute('aria-busy');
        draftButton.textContent = t('Suggest search settings');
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
      placeholder: t('For example: also search for project lead roles, or drop everything about sales.'),
    });
    const reviseButton = h(
      'button',
      { type: 'button', disabled: !aiReady, onclick: () => revise(instruction.value) },
      t('Suggest changes'),
    );
    const spanishButton = h(
      'button',
      // The instruction goes to the model as it is, in English, whatever the language of the interface.
      { type: 'button', class: 'quiet', disabled: !aiReady, onclick: () => revise('Add Spanish terms') },
      t('Add Spanish terms'),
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
      reviseButton.textContent = t('Thinking...');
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
        const summary = changeLines(result.changes);
        fill(
          changesHost,
          summary.length
            ? h(
                'div',
                { class: 'notice changes' },
                h(
                  'div',
                  { class: 'row' },
                  h('strong', null, t('Suggested changes, not saved yet')),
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
                    t('Undo'),
                  ),
                ),
                h(
                  'ul',
                  null,
                  summary.map((line) => h('li', null, line)),
                ),
              )
            : h('p', { class: 'help' }, t('The AI did not suggest any changes.')),
        );
        fill(feedback);
        tally();
        if (summary.length) {
          setDirty(true);
          strip.show('search');
        }
      } catch (error) {
        showError(error);
      } finally {
        buttons.forEach((b) => (b.disabled = !aiReady));
        reviseButton.removeAttribute('aria-busy');
        reviseButton.textContent = t('Suggest changes');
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
        const placed = !current && !body.remoteRegions.length && !body.onsiteCities.length;
        toast(
          placed
            ? t('Target saved. It looks in {places}; change that under Where you can work.', {
                places: [...saved.remoteRegions, ...saved.onsiteCities].join(', '),
              })
            : t('Target saved'),
        );
        await load();
        current = targets.find((t) => t.id === saved.id) ?? saved;
        const tab = strip.current();
        drawEditor(current);
        drawList();
        editor.querySelector(`#tab-${tab}`)?.click();
      } catch (error) {
        showError(error);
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
        count.textContent = most ? t('{n} of {most}', { n, most }) : String(n);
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
        t(
          'Let a model write the lists for you. It never changes where you can work, and nothing is saved until you press Save target.',
        ),
        aiReady
          ? null
          : h(
              'p',
              { class: 'notice' },
              tParts('The first two need an everyday model. {link}. Another AI works without one.', {
                link: h('a', { href: '#/settings' }, t('Add one in settings')),
              }),
            ),
        h(
          'div',
          { class: 'groups' },
          group(
            t('Start from a description'),
            field(
              t('The job you want, in your words'),
              f.description,
              t('Fills in the name, job titles, search words and keywords.'),
            ),
            h('div', { class: 'row' }, draftButton),
          ),
          group(
            t('Ask for a change'),
            field(
              t('What should change?'),
              instruction,
              t('Changes job titles, keywords and search words. You see what changed and can undo it.'),
            ),
            h('div', { class: 'row' }, reviseButton, spanishButton),
          ),
          group(
            t('Use another AI'),
            h(
              'p',
              { class: 'help' },
              t(
                'The prompt holds your description, your CV without name or contact details, and the rules for the answer. Paste it into any AI chat and bring the answer back.',
              ),
            ),
            h('span', { class: 'stephead' }, h('span', { class: 'stepnum' }, '1'), t('Describe the job you want')),
            otherDescription,
            h(
              'span',
              { class: 'stephead' },
              h('span', { class: 'stepnum' }, '2'),
              t('Copy the prompt into the AI chat'),
            ),
            h('div', { class: 'row' }, copyButton),
            h('span', { class: 'stephead' }, h('span', { class: 'stepnum' }, '3'), t('Paste its answer here')),
            answer,
            h('p', { class: 'help' }, t('Fills in the name and the lists. You review them before saving.')),
            h('div', { class: 'row' }, useButton),
          ),
        ),
      ),
      search: pane(
        t(
          'One item per line. The boards are asked for the search words; a job that comes back is kept when its title holds one of your job titles.',
        ),
        h(
          'div',
          { class: 'groups' },
          group(
            t('Jobs to keep'),
            listField(
              t('Job titles to keep'),
              f.searchTerms,
              t('In English and Spanish. Short works best: "full stack", "analista funcional".'),
            ),
            listField(t('Skip titles containing'), f.excluded, t('A job with one of these in its title is dropped.')),
          ),
          group(
            t('Words to search with'),
            listField(
              t('Search words'),
              f.queries,
              t(
                'In English, general words such as "developer". For the international boards, LinkedIn, Indeed and Get on Board.',
              ),
              MAX_WORDS,
            ),
            listField(
              t('Spanish search words'),
              f.queriesEs,
              t(
                'Such as "desarrollador", and names Spanish ads use as they are, such as "full stack". The only words Computrabajo and Bumeran get.',
              ),
              MAX_WORDS,
            ),
          ),
          group(
            t('What ranks higher'),
            listField(t('Useful keywords'), f.preferred, t('Jobs that mention these rank higher.')),
          ),
        ),
      ),
      where: pane(
        t('Jobs outside these rules are dropped, however well they match.'),
        h(
          'div',
          { class: 'groups' },
          group(
            t('Work type'),
            field(t('Jobs to keep'), f.policy),
            h('label', { class: 'check' }, f.unspecified, t('Keep remote jobs that do not say where they are open to')),
          ),
          group(t('Office jobs'), listField(t('Cities you can work in'), f.cities, t('One per line.'))),
          group(
            t('Remote jobs'),
            listField(
              t('Regions you can work from'),
              f.regions,
              t(
                'One per line, such as a country or LATAM. Europe and Brazil also bring office jobs you would move for, when they score 75 or more.',
              ),
            ),
          ),
        ),
      ),
    };
    const strip = tabStrip(
      [
        { id: 'describe', label: t('Write it with AI'), panel: panels.describe },
        { id: 'search', label: t('What to search for'), panel: panels.search },
        { id: 'where', label: t('Where you can work'), panel: panels.where },
      ],
      { label: t('Sections'), start: target ? 'search' : 'describe' },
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
          t('All targets'),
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
                t('Delete this target'),
              ),
            ]
          : h('span', null, t('A new target joins your searches as soon as it is saved.')),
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
        { class: 'targetpane', 'aria-label': t('Your target jobs') },
        h(
          'header',
          { class: 'panehead' },
          h('h2', null, t('Target jobs')),
          h('span', { class: 'grow' }),
          h('button', { type: 'button', onclick: () => open(null, true) }, t('Add')),
        ),
        list,
      ),
      editor,
    ),
  );

  try {
    await load();
  } catch (error) {
    fill(page, h('h1', null, t('Target jobs')), errorNotice(error));
    return;
  }
  fill(page, workspace);
  current = undefined;
  open(targets.find((t) => t.enabled) ?? targets[0] ?? null, targets.length === 0);
}
