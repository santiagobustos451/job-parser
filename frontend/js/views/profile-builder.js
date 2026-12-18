// The Your CV screen: a conversation with the writing model (the everyday one when none is set) on one side and
// the profile on the other. The user adds material (files, text, links) in the
// message box, answers questions, corrects the profile by hand and saves.
// Nothing replaces the saved CV until Save is pressed.
import { api } from '../api.js';
import { copyText, errorNotice, fill, formatDate, h, toast } from '../dom.js';
import { getLanguage, mark, t, tn, tParts } from '../i18n.js';
import { changeLines } from '../target-changes.js';

const MAX_PDF = 8 * 1024 * 1024;
const MAX_PICTURE = 5 * 1024 * 1024;
const MAX_PICTURES_PER_TURN = 9 * 1024 * 1024;
/** Pasted text longer than this becomes an attachment, not part of the message. */
const LONG_PASTE = 600;
const TYPES = [
  ['employment', mark('Job##kind of experience')],
  ['freelance', mark('Freelance')],
  ['project', mark('Project')],
  ['teaching', mark('Teaching')],
  ['internship', mark('Internship')],
  ['other', mark('Other')],
];
const STATUSES = [
  ['completed', mark('Finished##studies')],
  ['in_progress', mark('Studying now')],
  ['paused', mark('Paused')],
];

const SECTIONS = {
  identity: mark('Your details'),
  experience: mark('Experience'),
  education: mark('Education'),
  skills: mark('Skill group'),
  languages: mark('Language'),
};
const FIELDS = {
  name: mark('name'),
  location: mark('city and country'),
  headline: mark('headline'),
  email: mark('email'),
  phone: mark('phone'),
  organization: mark('company or client'),
  role: mark('role'),
  startDate: mark('start date'),
  endDate: mark('end date'),
  description: mark('what you did'),
  institution: mark('where'),
  title: mark('degree or course'),
  category: mark('group name'),
  items: mark('skills'),
  language: mark('language'),
  level: mark('level'),
};

/** "education[0].startDate: must be a non-empty string" in words. */
function issueText({ path, message }) {
  const found = /^(\w+)(?:\[(\d+)\])?(?:\.(\w+))?/.exec(path);
  if (!found || !SECTIONS[found[1]]) return `${path}: ${message}`;
  const section = t(SECTIONS[found[1]]);
  const where = found[2] ? t('{section} {number}', { section, number: String(Number(found[2]) + 1) }) : section;
  const problem = /non-empty/.test(message) ? t('missing') : message;
  if (!found[3]) return t('{where}: {problem}', { where, problem });
  const field = FIELDS[found[3]] ? t(FIELDS[found[3]]) : found[3];
  return t('{where}, {field}: {problem}', { where, field, problem });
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
    reader.onerror = () => reject(new Error(t('{name} could not be opened', { name: file.name })));
    reader.readAsDataURL(file);
  });

const isLink = (text) => /^https?:\/\/\S+$/i.test(text.trim());
const period = (item) =>
  item.startDate ? `${item.startDate} – ${item.endDate || t('now##end date')}` : item.endDate || t('No dates yet');

/** The name the app gives to text pasted as an attachment. It is sent to the model in English and shown translated. */
const PASTED = mark('Pasted text');
/** What the file pickers take as documents: PDFs and Word files. */
const DOCUMENTS = 'application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx';
/** How the API reads a file: a PDF, a Word file or a picture. */
function documentKind(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf';
  if (/wordprocessingml/.test(file.type) || /\.docx$/i.test(file.name)) return 'docx';
  return 'image';
}
const shownName = (name) => (name === PASTED ? t(PASTED) : name);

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
      why: t(
        'Pictures are not used while your contact details are kept from the model, because the app cannot check a picture for them. You can change that under Privacy in settings.',
      ),
      short: t('Pictures are off while your contact details are kept from the model (Settings, Privacy).'),
    };
  }
  if (model.images === false) {
    const why = t('{model} cannot read pictures. Paste the text instead.', { model: model.label });
    return { model, pictures: false, why, short: t('This model cannot read pictures.') };
  }
  return {
    model,
    pictures: true,
    short: model.images === true ? t('Pictures work too.') : '',
    why:
      model.images === true
        ? t('It reads pictures too.')
        : t('Whether it reads pictures is not checked yet: the first picture you add will tell.'),
  };
}

/**
 * The screen as it was left, so that going to another screen and back loses nothing: the conversation, what is
 * attached or typed, a reply still on its way, and the profile changes not saved yet. Kept in memory only, so a
 * reload of the page starts clean. It is dropped when there is nothing in it, when the models or the privacy
 * setting changed, or when the saved profile is no longer the one it was built from.
 */
let kept = null;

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
  const madeWith = JSON.stringify([settings.llm.slots, settings.llm.models, settings.privacy]);
  if (kept && kept.madeWith === madeWith && kept.savedAt() === savedAt && kept.worthKeeping()) {
    // A chat with work in it is never thrown away for a new language: it stays as it was built.
    if (kept.language !== getLanguage()) {
      kept.language = getLanguage();
      toast(t('This chat stays in the language it started in, so nothing is lost. A reload starts a new one.'));
    }
    kept.comeBack(onReplaced);
    return kept.root;
  }
  kept = null;
  let can = capability(settings);
  /** The first saved job search, for the suggestion that changes one. */
  const firstSearch = await api.targets().then(
    (list) => list[0]?.name ?? null,
    () => null,
  );
  /** Which of the two models answers here: the writing one, or the everyday one. */
  const writing = !!settings.llm.slots.strong;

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
      const kind = documentKind(file);
      const pdf = kind !== 'image';
      const refuse = (problem) => pending.push({ kind, name: file.name, text: '', problem });
      if (!pdf && !file.type.startsWith('image/'))
        refuse(t('Only PDFs, Word files and pictures can be added as files.'));
      else if (!pdf && !can.pictures) refuse(can.why);
      else if (file.size > (pdf ? MAX_PDF : MAX_PICTURE))
        refuse(t('This file is too large (over {size} MB).', { size: pdf ? 8 : 5 }));
      else {
        try {
          await addMaterial({ kind, name: file.name, type: file.type, base64: await base64Of(file) }, file.name);
        } catch (error) {
          refuse(error.message);
        }
      }
    }
    drawComposer();
  }

  const addLink = (url) => addMaterial({ kind: 'link', url }, url.replace(/^https?:\/\/(www\.)?/i, ''));
  const addText = (text) => addMaterial({ kind: 'text', text }, PASTED);

  const picker = h('input', {
    type: 'file',
    multiple: true,
    hidden: true,
    accept: `${DOCUMENTS},image/png,image/jpeg,image/webp,image/gif`,
    onchange: async () => {
      const chosen = [...picker.files];
      picker.value = '';
      await addFiles(chosen);
    },
  });

  // ---- Message box ----

  const say = h('textarea', {
    rows: 1,
    'aria-label': t('Your message'),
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
    { type: 'button', class: 'send', 'aria-label': t('Send'), title: t('Send (Enter)'), onclick: () => send() },
    '↑',
  );
  const linkBox = h('input', {
    type: 'url',
    placeholder: t('https://… then press Enter'),
    'aria-label': t('Link to add'),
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
            h('b', null, shownName(m.name)),
            h(
              'small',
              null,
              m.reading
                ? t('Reading…')
                : (m.problem ??
                    (m.kind === 'image'
                      ? t('Picture')
                      : tn(m.text.length, '{n} character read', '{n} characters read'))),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'x',
              'aria-label': t('Remove {name}', { name: shownName(m.name) }),
              title: t('Remove'),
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
      ? t('Add a model in settings to chat')
      : draft
        ? t('Answer, or say what to change')
        : t('Tell it about your work, or add a CV');
    say.disabled = !can.model;
    drawSend();
  }

  // ---- Conversation ----

  // What a suggestion puts in the message box is sent to the model: it stays in English.
  const suggestions = () =>
    current
      ? [
          [t('Add a new job'), () => prefill('Add my new job: ')],
          [t('Add a course or project'), () => prefill('Add this: ')],
          [t('Add a document'), () => picker.click()],
          [
            t('Tighten my descriptions'),
            () => prefill('Make the descriptions of my experience shorter and more concrete.'),
          ],
          [t('Set up a job search'), () => prefill('I am looking for ')],
          firstSearch ? [t('Change a job search'), () => prefill(`Change my job search "${firstSearch}": `)] : null,
        ].filter(Boolean)
      : [
          [t('Add a CV as PDF'), () => picker.click()],
          [t('Add a link'), () => toggleLink(true)],
          [t('Write it from scratch'), () => prefill('I work as ')],
        ];
  /** Text for the model, never translated: it writes the CV, and drafts targets, in the language it is written to. */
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
      const saved = await api.createTarget({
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
      target.like = like ? like.name : null;
      target.places = [...saved.remoteRegions, ...saved.onsiteCities];
      target.saved = true;
    } catch (error) {
      target.problem = error.message;
    }
    target.saving = false;
    drawThread();
  }

  /** Applies a change the chat worked out to a saved target. Places and the on/off switch stay as they are. */
  async function applyEdit(edit) {
    edit.saving = true;
    edit.problem = '';
    drawThread();
    try {
      const current = (await api.targets()).find((target) => target.id === edit.id);
      if (!current) throw new Error(t('That job search no longer exists.'));
      const { id, createdAt, updatedAt, ...rest } = current;
      await api.updateTarget(edit.id, { ...rest, ...edit.target });
      edit.applied = true;
    } catch (error) {
      edit.problem = error.message;
    }
    edit.saving = false;
    drawThread();
  }

  /** A change to a saved job search, worked out from what the person asked. Saved only when they press the button. */
  function editCard(edit) {
    const lines = changeLines(edit.changes);
    return h(
      'div',
      { class: 'notice wanted' },
      h('p', { class: 'field-title' }, t('Change to "{name}"', { name: edit.name })),
      lines.length ? lines.map((line) => h('p', null, line)) : h('p', null, t('Nothing would change.')),
      edit.problem ? h('p', { class: 'problem', role: 'alert' }, edit.problem) : null,
      edit.applied
        ? h(
            'p',
            { role: 'status' },
            tParts('Applied. {review}.', {
              review: h('a', { href: '#/targets' }, t('Review it in Target jobs')),
            }),
          )
        : lines.length
          ? h(
              'div',
              { class: 'row' },
              h(
                'button',
                { type: 'button', class: 'primary', disabled: !!edit.saving, onclick: () => applyEdit(edit) },
                edit.saving ? t('Saving...') : t('Apply this change'),
              ),
              h('span', { class: 'help' }, t('Where it searches stays as it is.')),
            )
          : null,
    );
  }

  /** A job search the chat drafted from what the person said they want. Saved only when they press the button. */
  function targetCard(target) {
    const some = (list) =>
      list.length > 8
        ? t('{list} and {n} more', { list: list.slice(0, 8).join(', '), n: list.length - 8 })
        : list.join(', ');
    const line = (label, list) => (list.length ? h('p', null, h('b', null, label), ' ', some(list)) : null);
    return h(
      'div',
      { class: 'notice wanted' },
      h('p', { class: 'field-title' }, t('Job search: {name}', { name: target.name })),
      line(t('Keeps jobs whose title has:'), target.searchTerms),
      line(t('Searches the boards for:'), [...new Set([...target.queries, ...target.queriesEs])]),
      line(t('Good signs in a posting:'), target.preferredKeywords),
      line(t('Drops titles with:'), target.excludedTitleKeywords),
      target.problem ? h('p', { class: 'problem', role: 'alert' }, target.problem) : null,
      target.saved
        ? h(
            'p',
            { role: 'status' },
            target.like != null
              ? tParts('Saved. It looks in the same places as "{name}". {review}.', {
                  name: target.like,
                  review: h('a', { href: '#/targets' }, t('Review it in Target jobs')),
                })
              : tParts('Saved. It looks in {places}. {review}.', {
                  places: target.places.join(', '),
                  review: h('a', { href: '#/targets' }, t('Review it in Target jobs')),
                }),
          )
        : h(
            'div',
            { class: 'row' },
            h(
              'button',
              { type: 'button', class: 'primary', disabled: !!target.saving, onclick: () => saveTarget(target) },
              target.saving ? t('Saving...') : t('Save this job search'),
            ),
            h('span', { class: 'help' }, t('Nothing is searched until you run a search.')),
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
          h('h1', null, t('Your CV')),
          h(
            'p',
            { class: 'help' },
            tParts('To build or change it by chatting, {link}. You can still edit the profile by hand.', {
              link: h('a', { href: '#/settings' }, t('add a model in settings')),
            }),
          ),
          draft
            ? null
            : h(
                'div',
                { class: 'suggest' },
                h(
                  'button',
                  { type: 'button', onclick: drawOnlineChat },
                  t('Write the first draft with an online chat'),
                ),
              ),
        ),
      );
    } else if (!messages.length) {
      inner.append(
        h(
          'div',
          { class: 'hello' },
          h('img', { src: 'logo.svg', alt: '', width: 44, height: 44 }),
          h('h1', null, current ? t('What is new in your work?') : t('Let’s build your profile')),
          h(
            'p',
            { class: 'help' },
            current
              ? t(
                  'Tell it what changed, or add a document. It updates the profile beside this chat, and you save when it looks right.',
                )
              : t(
                  'Add an old CV, a link or a few notes. It writes the profile, then asks about one missing thing at a time.',
                ),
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
        h('div', { class: 'who' }, h('img', { src: 'logo.svg', alt: '', width: 16, height: 16 }), t('Assistant'));
      for (const m of messages) {
        const mine = m.role === 'user';
        inner.append(
          h(
            'div',
            { class: `msg ${mine ? 'mine' : 'theirs'}` },
            mine ? h('div', { class: 'who' }, t('You')) : assistant(),
            m.files?.length
              ? h(
                  'div',
                  { class: 'sent' },
                  m.files.map((name) => h('span', { class: 'chip' }, h('b', null, shownName(name)))),
                )
              : null,
            !m.text ? null : mine ? h('p', { class: 'said' }, m.text) : h('div', { class: 'prose' }, prose(m.text)),
            (m.targets ?? []).map(targetCard),
            (m.targetEdits ?? []).map(editCard),
            m.targetsProblem
              ? h(
                  'div',
                  { class: 'notice error', role: 'alert' },
                  t('A job search could not be drafted: {problem}', { problem: m.targetsProblem }),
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
              t('Reading and updating your profile. This can take a minute.'),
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
          t('Those pictures are too large to send together. Remove some and add them in a second round.'),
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
        targetEdits: result.targetEdits ?? [],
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
        options.map(([value, text]) => h('option', { value }, t(text))),
      ),
    );
  const removeButton = (list, item, label) =>
    h(
      'button',
      {
        type: 'button',
        class: 'x',
        'aria-label': label,
        title: label,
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
          t('+ Add'),
        ),
      ),
      list.length ? body : h('p', { class: 'help' }, t('Nothing here yet.')),
    );

  /** One job or study, folded to a line until it is opened. */
  function entry(list, item, { heading, sub, fresh, remove, fields }) {
    const title = h('b');
    const under = h('small');
    const refresh = () => {
      title.textContent = heading(item) || fresh;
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
      h('summary', null, h('span', { class: 'chiptext' }, title, under), removeButton(list, item, remove)),
      h('div', { class: 'entrybody' }, fields(refresh)),
    );
  }

  const dates = (item, refresh) =>
    h(
      'div',
      { class: 'two' },
      input(item, 'startDate', t('Started'), { placeholder: t('2021-03 or 2021'), oninput: refresh }),
      input(item, 'endDate', t('Ended'), { placeholder: t('Empty if still going on'), oninput: refresh }),
    );

  function drawStatus() {
    panelStatus.textContent = dirty
      ? t('Not saved')
      : savedAt
        ? t('Saved {date}', { date: formatDate(savedAt) })
        : t('Nothing saved yet');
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
      toast(t('Profile saved'));
      drawPanel();
    } catch (error) {
      issues = Array.isArray(error.details) ? error.details : [{ path: 'profile', message: error.message }];
      drawPanel();
      panelBody.scrollTop = 0;
    }
  }

  const saveButton = h('button', { type: 'button', class: 'primary', onclick: save }, t('Save profile'));
  const undoButton = h(
    'button',
    {
      type: 'button',
      class: 'quiet undo',
      title: current ? t('Go back to your saved profile') : t('Clear the profile'),
      onclick: () => {
        draft = current ? copy(current) : null;
        issues = [];
        dirty = false;
        root.classList.remove('changed');
        drawPanel();
      },
    },
    t('Undo changes'),
  );

  function drawJson() {
    const feedback = h('div');
    const text = h('textarea', {
      rows: 8,
      spellcheck: 'false',
      placeholder: t('Or paste the JSON here'),
      'aria-label': t('CV JSON'),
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
            t('That is not valid JSON. Check for missing commas or quotes.'),
          ),
        );
        return;
      }
      try {
        await api.putProfile(parsed);
        toast(t('CV saved'));
        kept = null;
        onReplaced();
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }
    const file = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      'aria-label': t('Choose CV file'),
      onchange: async () => file.files[0] && replace(await file.files[0].text()),
    });
    fill(
      panelBody,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: drawPanel }, t('← Back to the profile'))),
      h('h3', null, t('Upload a JSON file')),
      h('p', { class: 'help' }, t('For a ready-made profile file. It replaces your saved CV at once.')),
      h('label', { class: 'field' }, h('span', null, t('JSON file')), file),
      text,
      h(
        'div',
        { class: 'row' },
        h('button', { type: 'button', onclick: () => replace(text.value) }, t('Save pasted CV')),
      ),
      feedback,
      h('p', { class: 'field-title' }, t('Expected format')),
      h('pre', { class: 'desc' }, EXAMPLE),
      h(
        'p',
        { class: 'help' },
        t(
          'Experience type: employment, freelance, project, teaching, internship or other. Education status: completed, paused or in_progress. Use null as endDate for current roles.',
        ),
      ),
    );
  }

  /**
   * The first draft through an online chat the person already uses (ChatGPT, Claude, free plans too), for anyone
   * without a model in the app: their CV goes into one prompt to copy, and the chat's answer comes back here.
   */
  function drawOnlineChat() {
    const read = [];
    let found = { emails: [], phones: [], links: [] };
    const feedback = h('div');
    const list = h('div', { class: 'chips' });
    const notes = h('textarea', {
      rows: 3,
      placeholder: t('Or paste your CV or a few notes about your work here'),
      'aria-label': t('Notes about your work'),
    });
    const answer = h('textarea', {
      rows: 6,
      spellcheck: 'false',
      placeholder: t('Paste the whole answer from the chat here'),
      'aria-label': t('Answer from the chat'),
    });
    const show = (problem) =>
      fill(feedback, problem ? h('div', { class: 'notice error', role: 'alert' }, problem) : null);
    function drawList() {
      fill(
        list,
        read.map((m) =>
          h(
            'span',
            { class: `chip${m.problem ? ' bad' : ''}` },
            h(
              'span',
              { class: 'chiptext' },
              h('b', null, shownName(m.name)),
              h(
                'small',
                null,
                m.reading
                  ? t('Reading…')
                  : (m.problem ?? tn(m.text.length, '{n} character read', '{n} characters read')),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'x',
                'aria-label': t('Remove {name}', { name: shownName(m.name) }),
                title: t('Remove'),
                onclick: () => {
                  read.splice(read.indexOf(m), 1);
                  drawList();
                },
              },
              '×',
            ),
          ),
        ),
      );
      list.hidden = !read.length;
    }
    const files = h('input', {
      type: 'file',
      multiple: true,
      hidden: true,
      accept: DOCUMENTS,
      onchange: async () => {
        const chosen = [...files.files];
        files.value = '';
        for (const file of chosen) {
          const item = { name: file.name, text: '', reading: true };
          read.push(item);
          drawList();
          try {
            if (file.size > MAX_PDF) throw new Error(t('This file is too large (over {size} MB).', { size: 8 }));
            const kind = documentKind(file);
            if (kind === 'image') throw new Error(t('Only PDFs and Word files can go into a copied prompt.'));
            Object.assign(item, await api.profileMaterial({ kind, name: file.name, base64: await base64Of(file) }), {
              reading: false,
            });
          } catch (error) {
            Object.assign(item, { reading: false, problem: error.message });
          }
          drawList();
        }
      },
    });
    function materials() {
      const usable = read.filter((m) => !m.problem && !m.reading).map(({ kind, name, text }) => ({ kind, name, text }));
      const typed = notes.value.trim();
      return typed ? [...usable, { kind: 'text', name: PASTED, text: typed }] : usable;
    }
    async function copyPrompt() {
      show(null);
      if (read.some((m) => m.reading)) return show(t('Wait until your files are read.'));
      const chosen = materials();
      if (!chosen.length) return show(t('Add your CV or write a few notes first.'));
      const asked = api.profileFirstPrompt(chosen).then((r) => {
        found = r.contacts;
        return r.prompt;
      });
      if (await copyText(asked)) {
        toast(t('Prompt copied. Paste it into the chat.'));
      } else {
        const box = h('textarea', { rows: 6, readonly: true });
        box.value = await asked.catch(() => '');
        fill(feedback, h('p', { class: 'help' }, t('Copying was blocked. Select all and copy it by hand.')), box);
        box.select();
      }
    }
    async function useAnswer() {
      show(null);
      try {
        const result = await api.profileFirstAnswer(answer.value, found);
        draft = copy(result.draft);
        contacts = result.contacts;
        issues = result.issues;
        dirty = true;
        messages.push({
          role: 'assistant',
          text: t('Your draft is ready beside this chat. Check each part, correct what is wrong and save it.'),
          content: 'The person built this first draft with another chat and pasted it in.',
        });
        root.classList.add('changed');
        drawPanel();
        drawThread();
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }
    const step = (n, title, ...body) =>
      h('section', { class: 'chatstep' }, h('h3', null, h('span', { class: 'stepnum' }, n), title), ...body);
    fill(
      panelBody,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: drawPanel }, t('← Back to the profile'))),
      h('h3', null, t('Use an online chat')),
      h(
        'p',
        { class: 'help' },
        t(
          'No AI model here, or only a free one? Any chat you already use can write the first draft: ChatGPT, Claude or Gemini, free plans too. You copy one prompt there and paste its answer back.',
        ),
      ),
      step(
        '1',
        t('Add your CV'),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', onclick: () => files.click() }, t('Add a PDF or Word file')),
          files,
        ),
        list,
        notes,
      ),
      step(
        '2',
        t('Copy the prompt and paste it into the chat'),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', class: 'primary', onclick: copyPrompt }, t('Copy prompt')),
        ),
        settings.privacy.shareContactDetails
          ? null
          : h('p', { class: 'help' }, t('Your email, phone and links are left out of it; the app fills them in.')),
      ),
      step(
        '3',
        t('Paste its answer here'),
        answer,
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', class: 'primary', onclick: useAnswer }, t('Use this answer')),
        ),
      ),
      feedback,
    );
    drawList();
  }

  function drawPanel() {
    drawStatus();
    if (!draft) {
      fill(
        panelBody,
        h(
          'div',
          { class: 'hello small' },
          h('p', null, t('Your profile appears here.')),
          h(
            'p',
            { class: 'help' },
            t(
              'It is what jobs are rated against and what your applications are written from. You can correct every field before saving.',
            ),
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
              t('Fill it in by hand'),
            ),
            h('button', { type: 'button', onclick: drawJson }, t('Upload a JSON file')),
          ),
          h(
            'div',
            { class: 'offer' },
            h('b', null, t('No AI model, or only a free one?')),
            h(
              'p',
              { class: 'help' },
              t('Write the first draft with ChatGPT, Claude or another online chat you already use.'),
            ),
            h('button', { type: 'button', class: 'primary', onclick: drawOnlineChat }, t('Use an online chat')),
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
            t('Still needed before it can be saved:'),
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
          placeholder: t('Your name'),
          'aria-label': t('Name'),
          oninput: (event) => (id.name = event.target.value),
        }),
        h('input', {
          type: 'text',
          class: 'headline',
          value: id.headline,
          placeholder: t('One line that says what you do'),
          'aria-label': t('Headline'),
          oninput: (event) => (id.headline = event.target.value),
        }),
        h('div', { class: 'two' }, input(id, 'location', t('City and country')), input(id, 'email', t('Email'))),
        h('div', { class: 'two' }, input(id, 'phone', t('Phone')), input(id, 'linkedin', t('LinkedIn or portfolio'))),
        settings.privacy.shareContactDetails
          ? null
          : h('p', { class: 'help' }, t('The app fills in email, phone and link itself; the model never sees them.')),
      ),

      section(
        t('Experience'),
        draft.experience,
        () => ({ type: 'employment', organization: '', role: '', startDate: '', endDate: null, description: [] }),
        draft.experience.map((e) =>
          entry(draft.experience, e, {
            fresh: t('New experience'),
            remove: t('Remove this experience'),
            heading: (x) => [x.role, x.organization].filter(Boolean).join(' · '),
            sub: period,
            fields: (refresh) => [
              h(
                'div',
                { class: 'two' },
                input(e, 'role', t('Role'), { oninput: refresh }),
                input(e, 'organization', t('Company or client'), { oninput: refresh }),
              ),
              dates(e, refresh),
              choice(e, 'type', t('Kind'), TYPES),
              h(
                'label',
                { class: 'field' },
                h('span', null, t('What you did, one thing per line')),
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
        t('Education'),
        draft.education,
        () => ({ institution: '', title: '', status: 'completed', startDate: '', endDate: null }),
        draft.education.map((e) =>
          entry(draft.education, e, {
            fresh: t('New education'),
            remove: t('Remove this education'),
            heading: (x) => [x.title, x.institution].filter(Boolean).join(' · '),
            sub: period,
            fields: (refresh) => [
              h(
                'div',
                { class: 'two' },
                input(e, 'title', t('Degree or course'), { oninput: refresh }),
                input(e, 'institution', t('Where'), { oninput: refresh }),
              ),
              dates(e, refresh),
              choice(e, 'status', t('Status'), STATUSES),
            ],
          }),
        ),
      ),

      section(
        t('Skills'),
        draft.skills,
        () => ({ category: '', items: [] }),
        draft.skills.map((s) =>
          h(
            'div',
            { class: 'line' },
            h('input', {
              type: 'text',
              value: s.category,
              placeholder: t('Group'),
              'aria-label': t('Skill group'),
              oninput: (event) => (s.category = event.target.value),
            }),
            h('input', {
              type: 'text',
              value: s.items.join(', '),
              placeholder: t('Skills, separated by commas'),
              'aria-label': t('Skills, separated by commas'),
              oninput: (event) => (s.items = event.target.value.split(',')),
            }),
            removeButton(draft.skills, s, t('Remove this group')),
          ),
        ),
      ),

      section(
        t('Languages'),
        draft.languages,
        () => ({ language: '', level: '' }),
        draft.languages.map((l) =>
          h(
            'div',
            { class: 'line' },
            h('input', {
              type: 'text',
              value: l.language,
              placeholder: t('Language'),
              'aria-label': t('Language'),
              oninput: (event) => (l.language = event.target.value),
            }),
            h('input', {
              type: 'text',
              value: l.level,
              placeholder: t('Native, C1, B2…'),
              'aria-label': t('Level'),
              oninput: (event) => (l.level = event.target.value),
            }),
            removeButton(draft.languages, l, t('Remove this language')),
          ),
        ),
      ),

      h(
        'p',
        { class: 'help foot' },
        tParts('Answers for application forms, such as expected pay, are under {answers}. {upload}.', {
          answers: h('a', { href: '#/answers' }, t('Form answers')),
          upload: h(
            'button',
            { type: 'button', class: 'linklike', onclick: drawJson },
            t('Upload a JSON file instead'),
          ),
        }),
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
      'aria-label': t('Conversation'),
      ondragover: (event) => event.preventDefault(),
      ondrop: (event) => {
        event.preventDefault();
        if (event.dataTransfer?.files.length) addFiles([...event.dataTransfer.files]);
      },
    },
    h(
      'header',
      { class: 'panehead' },
      h('h2', null, t('Your CV')),
      h(
        'a',
        {
          class: can.model ? 'modelname' : 'modelname none',
          href: '#/settings',
          title: !can.model
            ? t('Add a model in Settings to chat')
            : writing
              ? t('The writing model answers here. Change it in Settings.')
              : t('The everyday model answers here. Change it in Settings.'),
        },
        h('i', { 'aria-hidden': 'true' }),
        h(
          'span',
          null,
          !can.model
            ? t('No model set')
            : writing
              ? t('Writing model: {model}', { model: can.model.label })
              : t('Everyday model: {model}', { model: can.model.label }),
        ),
      ),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'switch', onclick: () => show('profile') }, t('Profile')),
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
              title: can.pictures ? t('Add PDFs or pictures') : t('Add PDFs'),
              disabled: !can.model,
              onclick: () => picker.click(),
            },
            t('Add a file'),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'tool',
              title: t('Add a page by its link'),
              disabled: !can.model,
              onclick: () => toggleLink(),
            },
            t('Add a link'),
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
            `${t('Enter to send. The app reads PDFs, links and long pasted text itself and keeps none of it.')} ${can.short}`,
          )
        : null,
    ),
  );
  // Shown where one side is open at a time. It greets once, the first time it is seen (see glass.css).
  const toChat = h(
    'button',
    {
      type: 'button',
      class: localStorage.getItem('chatGreeted') ? 'switch tochat' : 'switch tochat greet',
      onclick: () => show('chat'),
      onanimationstart: () => localStorage.setItem('chatGreeted', '1'),
      onanimationend: (event) => event.animationName === 'rings' && toChat.classList.remove('greet'),
    },
    t('Chat##cv'),
  );
  const profilePane = h(
    'aside',
    { class: 'profilepane', 'aria-label': t('Your profile') },
    h(
      'header',
      { class: 'panehead' },
      h('h2', null, t('Profile')),
      panelStatus,
      h('span', { class: 'grow' }),
      toChat,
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
  kept = {
    root,
    madeWith,
    language: getLanguage(),
    savedAt: () => savedAt,
    worthKeeping: () => busy || dirty || messages.length > 0 || pending.length > 0 || say.value.trim() !== '',
    comeBack(redraw) {
      onReplaced = redraw;
      // An element taken off the page forgets where it was scrolled to: wait until it is back on it.
      requestAnimationFrame(() => {
        thread.scrollTop = thread.scrollHeight;
        grow();
      });
    },
  };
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
