// The Your CV screen: a conversation with the writing model (the everyday one when none is set) on one side and
// the profile on the other. The user adds material (files, text, links) in the
// message box, answers questions, corrects the profile by hand and saves.
// Nothing replaces the saved CV until Save is pressed.
import { api } from '../api.js';
import { errorNotice, fill, formatDate, h, toast } from '../dom.js';

const MAX_PDF = 8 * 1024 * 1024;
const MAX_PICTURE = 5 * 1024 * 1024;
const MAX_PICTURES_PER_TURN = 9 * 1024 * 1024;
/** Pasted text longer than this becomes an attachment, not part of the message. */
const LONG_PASTE = 600;
const TYPES = [
  ['employment', 'Job'],
  ['freelance', 'Freelance'],
  ['project', 'Project'],
  ['teaching', 'Teaching'],
  ['internship', 'Internship'],
  ['other', 'Other'],
];
const STATUSES = [
  ['completed', 'Finished'],
  ['in_progress', 'Studying now'],
  ['paused', 'Paused'],
];

const SECTIONS = {
  identity: 'Your details',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skill group',
  languages: 'Language',
};
const FIELDS = {
  name: 'name',
  location: 'city and country',
  headline: 'headline',
  email: 'email',
  phone: 'phone',
  organization: 'company or client',
  role: 'role',
  startDate: 'start date',
  endDate: 'end date',
  description: 'what you did',
  institution: 'where',
  title: 'degree or course',
  category: 'group name',
  items: 'skills',
  language: 'language',
  level: 'level',
};

/** "education[0].startDate: must be a non-empty string" in words. */
function issueText({ path, message }) {
  const found = /^(\w+)(?:\[(\d+)\])?(?:\.(\w+))?/.exec(path);
  if (!found || !SECTIONS[found[1]]) return `${path}: ${message}`;
  const where = `${SECTIONS[found[1]]}${found[2] ? ` ${Number(found[2]) + 1}` : ''}`;
  const what = found[3] ? `, ${FIELDS[found[3]] ?? found[3]}` : '';
  return `${where}${what}: ${/non-empty/.test(message) ? 'missing' : message}`;
}

const emptyDraft = () => ({
  identity: { name: '', location: '', headline: '', email: '', phone: '', linkedin: '' },
  experience: [],
  education: [],
  skills: [],
  languages: [],
});

const copy = (cv) => {
  const draft = JSON.parse(JSON.stringify(cv));
  draft.identity.linkedin ??= '';
  return draft;
};

/** The draft as the app saves it: no empty rows, no empty optional fields. */
function cleaned(draft) {
  const { linkedin, ...identity } = draft.identity;
  return {
    identity: { ...identity, ...(linkedin.trim() ? { linkedin: linkedin.trim() } : {}) },
    experience: draft.experience.map((e) => ({
      ...e,
      endDate: e.endDate || null,
      description: e.description.map((line) => line.trim()).filter(Boolean),
    })),
    education: draft.education.map((e) => ({ ...e, endDate: e.endDate || null })),
    skills: draft.skills
      .map((s) => ({ category: s.category, items: s.items.map((item) => item.trim()).filter(Boolean) }))
      .filter((s) => s.items.length),
    languages: draft.languages.filter((l) => l.language.trim()),
  };
}

const base64Of = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error(`${file.name} could not be opened`));
    reader.readAsDataURL(file);
  });

const isLink = (text) => /^https?:\/\/\S+$/i.test(text.trim());
const period = (item) =>
  item.startDate ? `${item.startDate} – ${item.endDate || 'now'}` : item.endDate || 'No dates yet';

/** `**bold**` inside a line of the model's reply. */
const inline = (line) =>
  line
    .split(/(\*\*[^*\n]+\*\*)/)
    .map((part) => (/^\*\*[^*]+\*\*$/.test(part) ? h('strong', null, part.slice(2, -2)) : part));

/**
 * The model's reply as paragraphs and lists instead of one block. Everything
 * is added as text: nothing in a reply runs as HTML.
 */
function prose(text) {
  const blocks = [];
  let open = null;
  const put = (kind, line) => {
    if (open?.kind !== kind) blocks.push((open = { kind, lines: [] }));
    open.lines.push(line);
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (!line) open = null;
    else if (bullet) put('ul', bullet[1]);
    else if (numbered) put('ol', numbered[1]);
    else put('p', line.replace(/^#+\s+/, ''));
  }
  return blocks.map(({ kind, lines }) =>
    kind === 'p'
      ? h(
          'p',
          null,
          lines.map((line, i) => [i ? h('br') : null, inline(line)]),
        )
      : h(
          kind,
          null,
          lines.map((line) => h('li', null, inline(line))),
        ),
  );
}

/** What the model that runs the chat can be given, in words: the writing model, or the everyday one. */
function capability(settings) {
  const model = settings.llm.models.find((m) => m.id === (settings.llm.slots.strong ?? settings.llm.slots.cheap));
  if (!model) return { model: null, pictures: false, why: '' };
  if (!settings.privacy.shareContactDetails) {
    return {
      model,
      pictures: false,
      why: 'Pictures are not used while your contact details are kept from the model, because the app cannot check a picture for them. You can change that under Privacy in settings.',
      short: 'Pictures are off while your contact details are kept from the model (Settings, Privacy).',
    };
  }
  if (model.images === false) {
    const why = `${model.label} cannot read pictures. Paste the text instead.`;
    return { model, pictures: false, why, short: 'This model cannot read pictures.' };
  }
  return {
    model,
    pictures: true,
    short: model.images === true ? 'Pictures work too.' : '',
    why:
      model.images === true
        ? 'It reads pictures too.'
        : 'Whether it reads pictures is not checked yet: the first picture you add will tell.',
  };
}

/**
 * @param {{ current: object | null, savedAt: string | null, onReplaced: () => void }} options
 *   `onReplaced` redraws the screen after a JSON file replaced the CV.
 * @returns {Promise<HTMLElement>}
 */
export async function builder({ current, savedAt, onReplaced }) {
  let settings;
  try {
    settings = await api.getSettings();
  } catch (error) {
    return errorNotice(error);
  }
  let can = capability(settings);
  /** Which of the two models answers here, in the words Settings uses. */
  const slotName = settings.llm.slots.strong ? 'Writing model' : 'Everyday model';

  let draft = current ? copy(current) : null;
  let contacts = { emails: [], phones: [], links: [] };
  let issues = [];
  let dirty = false;
  let busy = false;
  /** Attached in the message box, waiting to be sent to the model. */
  let pending = [];
  /** { role, content, files }: `content` is what the model gets, `text` what the user typed. */
  const messages = [];
  /** Entries of the profile shown unfolded. */
  const unfolded = new WeakSet();

  const root = h('div', { class: 'studio' });
  const thread = h('div', { class: 'thread', 'aria-live': 'polite' });
  const chips = h('div', { class: 'chips' });
  const problemHost = h('div');
  const panelStatus = h('span', { class: 'help' });
  const panelBody = h('div', { class: 'panelbody' });
  const usable = () => pending.filter((m) => !m.problem && !m.reading);

  // ---- Attachments ----

  async function addMaterial(body, name) {
    const item = { kind: body.kind, name, text: '', reading: true };
    pending.push(item);
    drawComposer();
    try {
      Object.assign(item, await api.profileMaterial(body), { reading: false });
    } catch (error) {
      Object.assign(item, { reading: false, problem: error.message });
    }
    drawComposer();
  }

  async function addFiles(files) {
    for (const file of files) {
      const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const refuse = (problem) => pending.push({ kind: pdf ? 'pdf' : 'image', name: file.name, text: '', problem });
      if (!pdf && !file.type.startsWith('image/')) refuse('Only PDFs and pictures can be added as files.');
      else if (!pdf && !can.pictures) refuse(can.why);
      else if (file.size > (pdf ? MAX_PDF : MAX_PICTURE)) refuse(`This file is too large (over ${pdf ? 8 : 5} MB).`);
      else {
        try {
          await addMaterial(
            { kind: pdf ? 'pdf' : 'image', name: file.name, type: file.type, base64: await base64Of(file) },
            file.name,
          );
        } catch (error) {
          refuse(error.message);
        }
      }
    }
    drawComposer();
  }

  const addLink = (url) => addMaterial({ kind: 'link', url }, url.replace(/^https?:\/\/(www\.)?/i, ''));
  const addText = (text) => addMaterial({ kind: 'text', text }, 'Pasted text');

  const picker = h('input', {
    type: 'file',
    multiple: true,
    hidden: true,
    accept: 'application/pdf,.pdf,image/png,image/jpeg,image/webp,image/gif',
    onchange: async () => {
      const chosen = [...picker.files];
      picker.value = '';
      await addFiles(chosen);
    },
  });

  // ---- Message box ----

  const say = h('textarea', {
    rows: 1,
    'aria-label': 'Your message',
    oninput: () => {
      grow();
      drawSend();
    },
    onkeydown: (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        send();
      }
    },
    onpaste: (event) => {
      const data = event.clipboardData;
      if (!data) return;
      if (data.files.length) {
        event.preventDefault();
        addFiles([...data.files]);
        return;
      }
      const text = data.getData('text/plain');
      if (isLink(text)) {
        event.preventDefault();
        addLink(text.trim());
      } else if (text.length > LONG_PASTE) {
        event.preventDefault();
        addText(text);
      }
    },
  });
  function grow() {
    say.style.height = 'auto';
    say.style.height = `${Math.min(say.scrollHeight, 200)}px`;
  }
  const sendButton = h(
    'button',
    { type: 'button', class: 'send', 'aria-label': 'Send', title: 'Send (Enter)', onclick: () => send() },
    '↑',
  );
  const linkBox = h('input', {
    type: 'url',
    placeholder: 'https://… then press Enter',
    'aria-label': 'Link to add',
    onkeydown: (event) => {
      if (event.key === 'Escape') toggleLink(false);
      if (event.key !== 'Enter') return;
      const url = linkBox.value.trim();
      if (!url) return;
      toggleLink(false);
      addLink(/^[a-z]+:/i.test(url) ? url : `https://${url}`);
    },
  });
  const linkRow = h('div', { class: 'linkrow', hidden: true }, linkBox);
  function toggleLink(show = linkRow.hidden) {
    linkRow.hidden = !show;
    linkBox.value = '';
    (show ? linkBox : say).focus();
  }

  function drawSend() {
    const reading = pending.some((m) => m.reading);
    sendButton.disabled = busy || reading || !can.model || (!say.value.trim() && !usable().length);
  }

  function drawComposer() {
    fill(
      chips,
      pending.map((m) =>
        h(
          'span',
          { class: `chip${m.problem ? ' bad' : ''}` },
          h(
            'span',
            { class: 'chiptext' },
            h('b', null, m.name),
            h(
              'small',
              null,
              m.reading
                ? 'Reading…'
                : (m.problem ?? (m.kind === 'image' ? 'Picture' : `${m.text.length.toLocaleString()} characters read`)),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'x',
              'aria-label': `Remove ${m.name}`,
              title: 'Remove',
              onclick: () => {
                pending = pending.filter((other) => other !== m);
                drawComposer();
              },
            },
            '×',
          ),
        ),
      ),
    );
    chips.hidden = !pending.length;
    say.placeholder = !can.model
      ? 'Add a model in settings to chat'
      : draft
        ? 'Answer, or say what to change'
        : 'Tell it about your work, or add a CV';
    say.disabled = !can.model;
    drawSend();
  }

  // ---- Conversation ----

  const suggestions = () =>
    current
      ? [
          ['Add a new job', () => prefill('Add my new job: ')],
          ['Add a course or project', () => prefill('Add this: ')],
          ['Add a document', () => picker.click()],
          [
            'Tighten my descriptions',
            () => prefill('Make the descriptions of my experience shorter and more concrete.'),
          ],
          ['Set up a job search', () => prefill('I am looking for ')],
        ]
      : [
          ['Add a CV as PDF', () => picker.click()],
          ['Add a link', () => toggleLink(true)],
          ['Write it from scratch', () => prefill('I work as ')],
        ];
  function prefill(text) {
    say.value = text;
    grow();
    drawSend();
    say.focus();
  }

  /** Saves a target the chat drafted, for the same places as the user's other targets. */
  async function saveTarget(target) {
    target.saving = true;
    target.problem = '';
    drawThread();
    try {
      const others = await api.targets();
      const like = others.find((t) => t.enabled) ?? others[0];
      const { name, description, searchTerms, preferredKeywords, excludedTitleKeywords, queries, queriesEs } = target;
      await api.createTarget({
        name,
        description,
        searchTerms,
        preferredKeywords,
        excludedTitleKeywords,
        queries,
        queriesEs,
        remotePolicy: like?.remotePolicy ?? 'remote_ok',
        remoteRegions: like?.remoteRegions ?? [],
        onsiteCities: like?.onsiteCities ?? [],
        allowUnspecifiedRemote: like?.allowUnspecifiedRemote ?? true,
        enabled: true,
      });
      target.saved = like ? `It looks in the same places as "${like.name}".` : 'It has no places set yet.';
    } catch (error) {
      target.problem = error.message;
    }
    target.saving = false;
    drawThread();
  }

  /** A job search the chat drafted from what the person said they want. Saved only when they press the button. */
  function targetCard(target) {
    const some = (list) =>
      list.length > 8 ? `${list.slice(0, 8).join(', ')} and ${list.length - 8} more` : list.join(', ');
    const line = (label, list) => (list.length ? h('p', null, h('b', null, label), ' ', some(list)) : null);
    return h(
      'div',
      { class: 'notice wanted' },
      h('p', { class: 'field-title' }, `Job search: ${target.name}`),
      line('Keeps jobs whose title has:', target.searchTerms),
      line('Searches the boards for:', [...new Set([...target.queries, ...target.queriesEs])]),
      line('Good signs in a posting:', target.preferredKeywords),
      line('Drops titles with:', target.excludedTitleKeywords),
      target.problem ? h('p', { class: 'problem', role: 'alert' }, target.problem) : null,
      target.saved
        ? h(
            'p',
            { role: 'status' },
            `Saved. ${target.saved} `,
            h('a', { href: '#/targets' }, 'Review it in Target jobs'),
            '.',
          )
        : h(
            'div',
            { class: 'row' },
            h(
              'button',
              { type: 'button', class: 'primary', disabled: !!target.saving, onclick: () => saveTarget(target) },
              target.saving ? 'Saving...' : 'Save this job search',
            ),
            h('span', { class: 'help' }, 'Nothing is searched until you run a search.'),
          ),
    );
  }

  function drawThread() {
    const inner = h('div', { class: 'threadinner' });
    if (!can.model) {
      inner.append(
        h(
          'div',
          { class: 'hello' },
          h('img', { src: 'logo.svg', alt: '', width: 44, height: 44 }),
          h('h1', null, 'Your CV'),
          h(
            'p',
            { class: 'help' },
            'To build or change it by chatting, ',
            h('a', { href: '#/settings' }, 'add a model in settings'),
            '. You can still edit the profile by hand.',
          ),
        ),
      );
    } else if (!messages.length) {
      inner.append(
        h(
          'div',
          { class: 'hello' },
          h('img', { src: 'logo.svg', alt: '', width: 44, height: 44 }),
          h('h1', null, current ? 'What is new in your work?' : 'Let’s build your profile'),
          h(
            'p',
            { class: 'help' },
            current
              ? 'Tell it what changed, or add a document. It updates the profile beside this chat, and you save when it looks right.'
              : 'Add an old CV, a link or a few notes. It writes the profile, then asks about one missing thing at a time.',
          ),
          h(
            'div',
            { class: 'suggest' },
            suggestions().map(([label, run]) => h('button', { type: 'button', onclick: run }, label)),
          ),
        ),
      );
    } else {
      const assistant = () =>
        h('div', { class: 'who' }, h('img', { src: 'logo.svg', alt: '', width: 16, height: 16 }), 'Assistant');
      for (const m of messages) {
        const mine = m.role === 'user';
        inner.append(
          h(
            'div',
            { class: `msg ${mine ? 'mine' : 'theirs'}` },
            mine ? h('div', { class: 'who' }, 'You') : assistant(),
            m.files?.length
              ? h(
                  'div',
                  { class: 'sent' },
                  m.files.map((name) => h('span', { class: 'chip' }, h('b', null, name))),
                )
              : null,
            !m.text ? null : mine ? h('p', { class: 'said' }, m.text) : h('div', { class: 'prose' }, prose(m.text)),
            (m.targets ?? []).map(targetCard),
            m.targetsProblem
              ? h(
                  'div',
                  { class: 'notice error', role: 'alert' },
                  `A job search could not be drafted: ${m.targetsProblem}`,
                )
              : null,
          ),
        );
      }
      if (busy) {
        inner.append(
          h(
            'div',
            { class: 'msg theirs', role: 'status' },
            assistant(),
            h(
              'p',
              { class: 'working' },
              h('span', { class: 'typing', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
              'Reading and updating your profile. This can take a minute.',
            ),
          ),
        );
      }
    }
    fill(thread, inner);
    thread.scrollTop = thread.scrollHeight;
  }

  function send() {
    const text = say.value.trim();
    if (sendButton.disabled) return;
    say.value = '';
    grow();
    turn(text);
  }

  /** One round with the model: what is attached, plus the message if there is one. */
  async function turn(text) {
    if (busy) return;
    const sending = usable();
    const pictures = sending.reduce((sum, m) => sum + (m.image?.length ?? 0), 0);
    if (pictures > MAX_PICTURES_PER_TURN * 1.37) {
      say.value = text;
      fill(
        problemHost,
        h(
          'div',
          { class: 'notice error', role: 'alert' },
          'Those pictures are too large to send together. Remove some and add them in a second round.',
        ),
      );
      return;
    }
    const names = sending.map((m) => m.name);
    messages.push({ role: 'user', text, files: names, content: text || `I added: ${names.join(', ')}.` });
    pending = pending.filter((m) => !sending.includes(m));
    busy = true;
    fill(problemHost);
    drawThread();
    drawComposer();
    try {
      const result = await api.profileBuild({
        draft: draft ? cleaned(draft) : null,
        materials: sending.map(({ kind, name, text: read, image }) => ({ kind, name, text: read, image })),
        messages: messages.map(({ role, content }) => ({ role, content })),
        contacts,
      });
      draft = copy(result.draft);
      contacts = result.contacts;
      issues = result.issues;
      dirty = true;
      messages.push({
        role: 'assistant',
        text: result.reply,
        content: result.reply,
        targets: result.targets ?? [],
        targetsProblem: result.targetsProblem ?? null,
      });
      root.classList.add('changed');
      drawPanel();
    } catch (error) {
      messages.pop();
      pending = [...sending, ...pending];
      if (text) {
        say.value = text;
        grow();
      }
      fill(problemHost, errorNotice(error));
      if (error.code === 'model_without_images') {
        can = { ...can, pictures: false, why: error.message };
        for (const m of pending) if (m.kind === 'image') m.problem = error.message;
      }
    }
    busy = false;
    drawThread();
    drawComposer();
    say.focus();
  }

  // ---- Profile panel ----

  const changed = () => {
    if (dirty) return;
    dirty = true;
    drawStatus();
  };
  const input = (object, key, label, extra = {}) =>
    h(
      'label',
      { class: 'field' },
      h('span', null, label),
      h('input', {
        type: 'text',
        value: object[key] ?? '',
        ...extra,
        oninput: (event) => {
          object[key] = event.target.value;
          extra.oninput?.();
        },
      }),
    );
  const choice = (object, key, label, options) =>
    h(
      'label',
      { class: 'field' },
      h('span', null, label),
      h(
        'select',
        { value: object[key], onchange: (event) => (object[key] = event.target.value) },
        options.map(([value, text]) => h('option', { value }, text)),
      ),
    );
  const removeButton = (list, item, what) =>
    h(
      'button',
      {
        type: 'button',
        class: 'x',
        'aria-label': `Remove this ${what}`,
        title: `Remove this ${what}`,
        onclick: () => {
          list.splice(list.indexOf(item), 1);
          changed();
          drawPanel();
        },
      },
      '×',
    );
  const section = (title, list, blank, body) =>
    h(
      'section',
      null,
      h(
        'div',
        { class: 'sectionhead' },
        h('h3', null, title),
        list.length ? h('span', { class: 'count' }, list.length) : null,
        h(
          'button',
          {
            type: 'button',
            class: 'quiet',
            onclick: () => {
              const item = blank();
              list.push(item);
              unfolded.add(item);
              changed();
              drawPanel();
            },
          },
          '+ Add',
        ),
      ),
      list.length ? body : h('p', { class: 'help' }, 'Nothing here yet.'),
    );

  /** One job or study, folded to a line until it is opened. */
  function entry(list, item, { heading, sub, what, fields }) {
    const title = h('b');
    const under = h('small');
    const refresh = () => {
      title.textContent = heading(item) || `New ${what}`;
      under.textContent = sub(item);
    };
    refresh();
    return h(
      'details',
      {
        class: 'entry',
        open: unfolded.has(item),
        ontoggle: (event) => (event.target.open ? unfolded.add(item) : unfolded.delete(item)),
      },
      h('summary', null, h('span', { class: 'chiptext' }, title, under), removeButton(list, item, what)),
      h('div', { class: 'entrybody' }, fields(refresh)),
    );
  }

  const dates = (item, refresh) =>
    h(
      'div',
      { class: 'two' },
      input(item, 'startDate', 'Started', { placeholder: '2021-03 or 2021', oninput: refresh }),
      input(item, 'endDate', 'Ended', { placeholder: 'Empty if still going on', oninput: refresh }),
    );

  function drawStatus() {
    panelStatus.textContent = dirty ? 'Not saved' : savedAt ? `Saved ${formatDate(savedAt)}` : 'Nothing saved yet';
    panelStatus.classList.toggle('unsaved', dirty);
    saveButton.disabled = !draft || !dirty;
    undoButton.hidden = !dirty;
  }

  async function save() {
    try {
      const saved = await api.putProfile(cleaned(draft));
      current = cleaned(draft);
      savedAt = saved?.updatedAt ?? new Date().toISOString();
      issues = [];
      dirty = false;
      root.classList.remove('changed');
      toast('Profile saved');
      drawPanel();
    } catch (error) {
      issues = Array.isArray(error.details) ? error.details : [{ path: 'profile', message: error.message }];
      drawPanel();
      panelBody.scrollTop = 0;
    }
  }

  const saveButton = h('button', { type: 'button', class: 'primary', onclick: save }, 'Save profile');
  const undoButton = h(
    'button',
    {
      type: 'button',
      class: 'quiet',
      title: current ? 'Go back to your saved profile' : 'Clear the profile',
      onclick: () => {
        draft = current ? copy(current) : null;
        issues = [];
        dirty = false;
        root.classList.remove('changed');
        drawPanel();
      },
    },
    'Undo changes',
  );

  function drawJson() {
    const feedback = h('div');
    const text = h('textarea', {
      rows: 8,
      spellcheck: 'false',
      placeholder: 'Or paste the JSON here',
      'aria-label': 'CV JSON',
    });
    async function replace(raw) {
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        fill(
          feedback,
          h(
            'div',
            { class: 'notice error', role: 'alert' },
            'That is not valid JSON. Check for missing commas or quotes.',
          ),
        );
        return;
      }
      try {
        await api.putProfile(parsed);
        toast('CV saved');
        onReplaced();
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }
    const file = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      'aria-label': 'Choose CV file',
      onchange: async () => file.files[0] && replace(await file.files[0].text()),
    });
    fill(
      panelBody,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: drawPanel }, '← Back to the profile')),
      h('h3', null, 'Upload a JSON file'),
      h('p', { class: 'help' }, 'For a ready-made profile file. It replaces your saved CV at once.'),
      h('label', { class: 'field' }, h('span', null, 'JSON file'), file),
      text,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => replace(text.value) }, 'Save pasted CV')),
      feedback,
      h('p', { class: 'field-title' }, 'Expected format'),
      h('pre', { class: 'desc' }, EXAMPLE),
      h(
        'p',
        { class: 'help' },
        'Experience type: employment, freelance, project, teaching, internship or other. Education status: completed, paused or in_progress. Use null as endDate for current roles.',
      ),
    );
  }

  function drawPanel() {
    drawStatus();
    if (!draft) {
      fill(
        panelBody,
        h(
          'div',
          { class: 'hello small' },
          h('p', null, 'Your profile appears here.'),
          h(
            'p',
            { class: 'help' },
            'It is what jobs are rated against and what your applications are written from. You can correct every field before saving.',
          ),
          h(
            'div',
            { class: 'suggest' },
            h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  draft = emptyDraft();
                  drawPanel();
                },
              },
              'Fill it in by hand',
            ),
            h('button', { type: 'button', onclick: drawJson }, 'Upload a JSON file'),
          ),
        ),
      );
      return;
    }
    // What the model or the app says is missing opens on its own.
    for (const { path } of issues) {
      const found = /^(experience|education)\[(\d+)\]/.exec(path);
      const item = found && draft[found[1]][Number(found[2])];
      if (item) unfolded.add(item);
    }
    const id = draft.identity;
    fill(
      panelBody,
      issues.length
        ? h(
            'div',
            { class: 'notice', role: 'status' },
            'Still needed before it can be saved:',
            h(
              'ul',
              null,
              issues.map((issue) => h('li', null, issueText(issue))),
            ),
          )
        : null,
      h(
        'section',
        { class: 'identity' },
        h('input', {
          type: 'text',
          class: 'bigname',
          value: id.name,
          placeholder: 'Your name',
          'aria-label': 'Name',
          oninput: (event) => (id.name = event.target.value),
        }),
        h('input', {
          type: 'text',
          class: 'headline',
          value: id.headline,
          placeholder: 'One line that says what you do',
          'aria-label': 'Headline',
          oninput: (event) => (id.headline = event.target.value),
        }),
        h('div', { class: 'two' }, input(id, 'location', 'City and country'), input(id, 'email', 'Email')),
        h('div', { class: 'two' }, input(id, 'phone', 'Phone'), input(id, 'linkedin', 'LinkedIn or portfolio')),
        settings.privacy.shareContactDetails
          ? null
          : h('p', { class: 'help' }, 'The app fills in email, phone and link itself; the model never sees them.'),
      ),

      section(
        'Experience',
        draft.experience,
        () => ({ type: 'employment', organization: '', role: '', startDate: '', endDate: null, description: [] }),
        draft.experience.map((e) =>
          entry(draft.experience, e, {
            what: 'experience',
            heading: (x) => [x.role, x.organization].filter(Boolean).join(' · '),
            sub: period,
            fields: (refresh) => [
              h(
                'div',
                { class: 'two' },
                input(e, 'role', 'Role', { oninput: refresh }),
                input(e, 'organization', 'Company or client', { oninput: refresh }),
              ),
              dates(e, refresh),
              choice(e, 'type', 'Kind', TYPES),
              h(
                'label',
                { class: 'field' },
                h('span', null, 'What you did, one thing per line'),
                h('textarea', {
                  rows: Math.max(3, e.description.length + 1),
                  value: e.description.join('\n'),
                  oninput: (event) => (e.description = event.target.value.split('\n')),
                }),
              ),
            ],
          }),
        ),
      ),

      section(
        'Education',
        draft.education,
        () => ({ institution: '', title: '', status: 'completed', startDate: '', endDate: null }),
        draft.education.map((e) =>
          entry(draft.education, e, {
            what: 'education',
            heading: (x) => [x.title, x.institution].filter(Boolean).join(' · '),
            sub: period,
            fields: (refresh) => [
              h(
                'div',
                { class: 'two' },
                input(e, 'title', 'Degree or course', { oninput: refresh }),
                input(e, 'institution', 'Where', { oninput: refresh }),
              ),
              dates(e, refresh),
              choice(e, 'status', 'Status', STATUSES),
            ],
          }),
        ),
      ),

      section(
        'Skills',
        draft.skills,
        () => ({ category: '', items: [] }),
        draft.skills.map((s) =>
          h(
            'div',
            { class: 'line' },
            h('input', {
              type: 'text',
              value: s.category,
              placeholder: 'Group',
              'aria-label': 'Skill group',
              oninput: (event) => (s.category = event.target.value),
            }),
            h('input', {
              type: 'text',
              value: s.items.join(', '),
              placeholder: 'Skills, separated by commas',
              'aria-label': 'Skills, separated by commas',
              oninput: (event) => (s.items = event.target.value.split(',')),
            }),
            removeButton(draft.skills, s, 'group'),
          ),
        ),
      ),

      section(
        'Languages',
        draft.languages,
        () => ({ language: '', level: '' }),
        draft.languages.map((l) =>
          h(
            'div',
            { class: 'line' },
            h('input', {
              type: 'text',
              value: l.language,
              placeholder: 'Language',
              'aria-label': 'Language',
              oninput: (event) => (l.language = event.target.value),
            }),
            h('input', {
              type: 'text',
              value: l.level,
              placeholder: 'Native, C1, B2…',
              'aria-label': 'Level',
              oninput: (event) => (l.level = event.target.value),
            }),
            removeButton(draft.languages, l, 'language'),
          ),
        ),
      ),

      h(
        'p',
        { class: 'help foot' },
        'Answers for application forms, such as expected pay, are under ',
        h('a', { href: '#/answers' }, 'Form answers'),
        '. ',
        h('button', { type: 'button', class: 'linklike', onclick: drawJson }, 'Upload a JSON file instead'),
        '.',
      ),
    );
  }
  // Typing anywhere in the profile counts as a change.
  panelBody.addEventListener('input', changed);
  panelBody.addEventListener('change', changed);

  // ---- The screen ----

  const show = (side) => {
    root.dataset.show = side;
    if (side === 'profile') root.classList.remove('changed');
  };
  const chatPane = h(
    'section',
    {
      class: 'chatpane',
      'aria-label': 'Conversation',
      ondragover: (event) => event.preventDefault(),
      ondrop: (event) => {
        event.preventDefault();
        if (event.dataTransfer?.files.length) addFiles([...event.dataTransfer.files]);
      },
    },
    h(
      'header',
      { class: 'panehead' },
      h('h2', null, 'Your CV'),
      h(
        'a',
        {
          class: can.model ? 'modelname' : 'modelname none',
          href: '#/settings',
          title: can.model
            ? `The ${slotName.toLowerCase()} answers here. Change it in Settings.`
            : 'Add a model in Settings to chat',
        },
        h('i', { 'aria-hidden': 'true' }),
        h('span', null, can.model ? `${slotName}: ${can.model.label}` : 'No model set'),
      ),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'switch', onclick: () => show('profile') }, 'Profile'),
    ),
    thread,
    h(
      'div',
      { class: 'composerwrap' },
      problemHost,
      h(
        'div',
        { class: 'composer' },
        chips,
        linkRow,
        say,
        h(
          'div',
          { class: 'tools' },
          h(
            'button',
            {
              type: 'button',
              class: 'tool',
              title: can.pictures ? 'Add PDFs or pictures' : 'Add PDFs',
              disabled: !can.model,
              onclick: () => picker.click(),
            },
            'Add a file',
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'tool',
              title: 'Add a page by its link',
              disabled: !can.model,
              onclick: () => toggleLink(),
            },
            'Add a link',
          ),
          h('span', { class: 'grow' }),
          sendButton,
        ),
        picker,
      ),
      can.model
        ? h(
            'p',
            { class: 'fineprint' },
            `Enter to send. The app reads PDFs, links and long pasted text itself and keeps none of it. ${can.short}`,
          )
        : null,
    ),
  );
  const profilePane = h(
    'aside',
    { class: 'profilepane', 'aria-label': 'Your profile' },
    h(
      'header',
      { class: 'panehead' },
      h('button', { type: 'button', class: 'switch', onclick: () => show('chat') }, '← Chat'),
      h('h2', null, 'Profile'),
      panelStatus,
      h('span', { class: 'grow' }),
      undoButton,
      saveButton,
    ),
    panelBody,
  );

  fill(root, chatPane, profilePane);
  // On a narrow screen one side shows at a time: the profile first when there is one to read.
  show(current || !can.model ? 'profile' : 'chat');
  drawThread();
  drawComposer();
  drawPanel();
  return root;
}

const EXAMPLE = `{
  "identity": { "name": "", "location": "", "headline": "", "email": "", "phone": "", "linkedin": "" },
  "experience": [
    { "type": "employment", "organization": "", "role": "", "startDate": "2021-03", "endDate": null, "description": ["What you did"] }
  ],
  "education": [
    { "institution": "", "title": "", "status": "completed", "startDate": "2015", "endDate": "2019" }
  ],
  "skills": [{ "category": "Languages", "items": ["TypeScript"] }],
  "languages": [{ "language": "English", "level": "C1" }]
}`;
