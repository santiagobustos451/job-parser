// Builds or updates the master profile with the everyday model: the user adds
// material (files, text, links), answers its questions, checks the result and saves.
// Nothing replaces the saved CV until Save is pressed.
import { api } from '../api.js';
import { errorNotice, fill, h, toast } from '../dom.js';

const MAX_PDF = 8 * 1024 * 1024;
const MAX_PICTURE = 5 * 1024 * 1024;
const MAX_PICTURES_PER_TURN = 9 * 1024 * 1024;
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

/** What the everyday model can be given, in words. */
function capability(settings) {
  const model = settings.llm.models.find((m) => m.id === settings.llm.slots.cheap);
  if (!model) return { model: null, pictures: false, why: '' };
  if (!settings.privacy.shareContactDetails) {
    return {
      model,
      pictures: false,
      why: 'Pictures are not used while your contact details are kept from the model, because the app cannot check a picture for them. You can change that under Privacy in settings.',
    };
  }
  if (model.images === false) {
    return { model, pictures: false, why: `${model.label} cannot read pictures. Paste the text instead.` };
  }
  return {
    model,
    pictures: true,
    why:
      model.images === true
        ? 'It reads pictures too.'
        : 'Whether it reads pictures is not checked yet: the first picture you add will tell.',
  };
}

/**
 * @param {{ current: object | null, onSaved: () => void }} options
 * @returns {Promise<HTMLElement>}
 */
export async function builder({ current, onSaved }) {
  let settings;
  try {
    settings = await api.getSettings();
  } catch (error) {
    return errorNotice(error);
  }
  let can = capability(settings);
  if (!can.model) {
    return h(
      'div',
      { class: 'notice' },
      'The builder needs an everyday model. ',
      h('a', { href: '#/settings' }, 'Add one in settings'),
      ', then come back.',
    );
  }

  let draft = current ? copy(current) : null;
  let contacts = { emails: [], phones: [], links: [] };
  let issues = [];
  let busy = false;
  /** Read and waiting to be sent to the model. */
  let pending = [];
  /** Names of what the model already got. */
  const used = [];
  const messages = [];

  const materialHost = h('div', { class: 'stack' });
  const chatHost = h('div', { class: 'chat', 'aria-live': 'polite' });
  const formHost = h('div', { class: 'stack' });
  const problemHost = h('div');
  const usable = () => pending.filter((m) => !m.problem);

  // ---- Material ----

  async function addMaterial(body) {
    try {
      pending.push(await api.profileMaterial(body));
    } catch (error) {
      pending.push({ kind: body.kind, name: body.name || body.url || 'Text', text: '', problem: error.message });
    }
    drawMaterial();
  }

  async function addFiles(files) {
    for (const file of files) {
      const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const local = (problem) => pending.push({ kind: pdf ? 'pdf' : 'image', name: file.name, text: '', problem });
      if (!pdf && !file.type.startsWith('image/')) local('Only PDFs and pictures can be added as files.');
      else if (!pdf && !can.pictures) local(can.why);
      else if (file.size > (pdf ? MAX_PDF : MAX_PICTURE)) {
        local(`This file is too large (over ${pdf ? 8 : 5} MB).`);
      } else {
        try {
          await addMaterial({
            kind: pdf ? 'pdf' : 'image',
            name: file.name,
            type: file.type,
            base64: await base64Of(file),
          });
        } catch (error) {
          local(error.message);
        }
      }
    }
    drawMaterial();
  }

  const files = h('input', {
    type: 'file',
    multiple: true,
    accept: 'application/pdf,.pdf,image/png,image/jpeg,image/webp,image/gif',
    'aria-label': 'Add PDFs or pictures',
    onchange: async () => {
      await addFiles([...files.files]);
      files.value = '';
    },
  });
  const pasted = h('textarea', {
    rows: 4,
    placeholder: 'Paste an old CV, a job description you wrote, notes about your work…',
    'aria-label': 'Text to add',
  });
  const link = h('input', {
    type: 'url',
    placeholder: 'https://… a portfolio, a public profile, a project page',
    'aria-label': 'Link to add',
    onkeydown: (event) => event.key === 'Enter' && addLink(),
  });
  async function addText() {
    if (!pasted.value.trim()) return;
    await addMaterial({ kind: 'text', text: pasted.value });
    pasted.value = '';
  }
  async function addLink() {
    const url = link.value.trim();
    if (!url) return;
    link.value = '';
    link.disabled = true;
    await addMaterial({ kind: 'link', url });
    link.disabled = false;
  }

  function drawMaterial() {
    const ready = usable().length;
    fill(
      materialHost,
      pending.length || used.length
        ? h(
            'ul',
            { class: 'targets-list' },
            used.map((name) =>
              h('li', null, h('div', null, h('div', { class: 'name' }, name)), h('span', { class: 'help' }, 'Read')),
            ),
            pending.map((m) =>
              h(
                'li',
                null,
                h(
                  'div',
                  null,
                  h('div', { class: 'name' }, m.name),
                  m.problem
                    ? h('div', { class: 'notice error' }, m.problem)
                    : h(
                        'div',
                        { class: 'help' },
                        m.kind === 'image'
                          ? 'Picture, ready to send'
                          : `${m.text.length.toLocaleString()} characters read`,
                      ),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    onclick: () => {
                      pending = pending.filter((other) => other !== m);
                      drawMaterial();
                    },
                  },
                  'Remove',
                ),
              ),
            ),
          )
        : null,
      ready
        ? h(
            'div',
            { class: 'row' },
            h(
              'button',
              { type: 'button', class: 'primary', disabled: busy, onclick: () => turn('') },
              draft ? `Add ${ready === 1 ? 'it' : 'them'} to the profile` : 'Build my profile',
            ),
          )
        : null,
    );
  }

  // ---- Conversation ----

  const say = h('textarea', {
    rows: 2,
    placeholder: 'Answer, or say what to change: "add my new job at…", "skip", "shorter descriptions"',
    'aria-label': 'Your message',
    onkeydown: (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) send();
    },
  });
  const sendButton = h('button', { type: 'button', class: 'primary', onclick: () => send() }, 'Send');

  function drawChat() {
    fill(
      chatHost,
      messages.map((m) => h('p', { class: m.role === 'user' ? 'mine' : 'theirs' }, m.content)),
      busy ? h('p', { class: 'theirs help' }, `${can.model.label} is working…`) : null,
    );
    chatHost.scrollTop = chatHost.scrollHeight;
    sendButton.disabled = busy;
  }

  function send() {
    const text = say.value.trim();
    if (!text && !usable().length) return;
    say.value = '';
    turn(text);
  }

  /** One round with the model: what is new, plus the message if there is one. */
  async function turn(text) {
    if (busy) return;
    const sending = usable();
    const pictures = sending.reduce((sum, m) => sum + (m.image?.length ?? 0), 0);
    if (pictures > MAX_PICTURES_PER_TURN * 1.37) {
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
    if (text) messages.push({ role: 'user', content: text });
    else if (sending.length) {
      messages.push({ role: 'user', content: `I added: ${sending.map((m) => m.name).join(', ')}.` });
    }
    busy = true;
    fill(problemHost);
    drawChat();
    drawMaterial();
    try {
      const result = await api.profileBuild({
        draft: draft ? cleaned(draft) : null,
        materials: sending.map(({ kind, name, text: read, image }) => ({ kind, name, text: read, image })),
        messages,
        contacts,
      });
      draft = copy(result.draft);
      contacts = result.contacts;
      issues = result.issues;
      messages.push({ role: 'assistant', content: result.reply });
      used.push(...sending.map((m) => m.name));
      pending = pending.filter((m) => !sending.includes(m));
      drawForm();
    } catch (error) {
      messages.pop();
      if (text) say.value = text;
      fill(problemHost, errorNotice(error));
      if (error.code === 'model_without_images') {
        can = { ...can, pictures: false, why: error.message };
        for (const m of pending) if (m.kind === 'image') m.problem = error.message;
      }
    }
    busy = false;
    drawChat();
    drawMaterial();
  }

  // ---- Review form ----

  const input = (object, key, label, extra = {}) =>
    h(
      'label',
      { class: 'field' },
      h('span', null, label),
      h('input', {
        type: 'text',
        value: object[key] ?? '',
        oninput: (event) => (object[key] = event.target.value),
        ...extra,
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
  const remover = (list, item, what) =>
    h(
      'button',
      {
        type: 'button',
        onclick: () => {
          list.splice(list.indexOf(item), 1);
          drawForm();
        },
      },
      `Remove this ${what}`,
    );
  const adder = (list, item, label) =>
    h(
      'div',
      { class: 'row' },
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            list.push(item);
            drawForm();
          },
        },
        label,
      ),
    );
  const dates = (item) =>
    h(
      'div',
      { class: 'two' },
      input(item, 'startDate', 'Started', { placeholder: '2021-03 or 2021' }),
      input(item, 'endDate', 'Ended', { placeholder: 'Empty if still going on' }),
    );

  async function save() {
    try {
      await api.putProfile(cleaned(draft));
      toast('Profile saved');
      onSaved();
    } catch (error) {
      issues = Array.isArray(error.details) ? error.details : [{ path: 'profile', message: error.message }];
      drawForm();
      formHost.querySelector('.notice')?.scrollIntoView({ block: 'nearest' });
    }
  }

  function drawForm() {
    if (!draft) {
      fill(
        formHost,
        h('h2', null, 'Your profile'),
        h(
          'p',
          { class: 'help' },
          'It appears here once the AI has read something. You can correct every field before saving. ',
          h(
            'button',
            {
              type: 'button',
              class: 'linklike',
              onclick: () => {
                draft = emptyDraft();
                drawForm();
              },
            },
            'Or start with an empty form',
          ),
          '.',
        ),
      );
      return;
    }
    const id = draft.identity;
    fill(
      formHost,
      h('h2', null, 'Your profile'),
      h('p', { class: 'help' }, 'Check it and correct anything. Nothing is saved until you press Save profile.'),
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
      h('div', { class: 'two' }, input(id, 'name', 'Name'), input(id, 'location', 'City and country')),
      input(id, 'headline', 'Headline', { placeholder: 'One line that says what you do' }),
      h('div', { class: 'two' }, input(id, 'email', 'Email'), input(id, 'phone', 'Phone')),
      input(id, 'linkedin', 'LinkedIn or portfolio link (optional)'),
      settings.privacy.shareContactDetails
        ? null
        : h(
            'p',
            { class: 'help' },
            'Email, phone and link are filled in by the app from what you added; the model never sees them. Check them.',
          ),

      h('h3', null, 'Experience'),
      draft.experience.map((e) =>
        h(
          'div',
          { class: 'entry' },
          h('div', { class: 'two' }, input(e, 'role', 'Role'), input(e, 'organization', 'Company or client')),
          h('div', { class: 'two' }, choice(e, 'type', 'Kind', TYPES), h('div')),
          dates(e),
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
          h('div', { class: 'row' }, remover(draft.experience, e, 'entry')),
        ),
      ),
      adder(
        draft.experience,
        { type: 'employment', organization: '', role: '', startDate: '', endDate: null, description: [] },
        'Add experience',
      ),

      h('h3', null, 'Education'),
      draft.education.map((e) =>
        h(
          'div',
          { class: 'entry' },
          h('div', { class: 'two' }, input(e, 'title', 'Degree or course'), input(e, 'institution', 'Where')),
          h('div', { class: 'two' }, choice(e, 'status', 'Status', STATUSES), h('div')),
          dates(e),
          h('div', { class: 'row' }, remover(draft.education, e, 'entry')),
        ),
      ),
      adder(
        draft.education,
        { institution: '', title: '', status: 'completed', startDate: '', endDate: null },
        'Add education',
      ),

      h('h3', null, 'Skills'),
      draft.skills.map((s) =>
        h(
          'div',
          { class: 'entry' },
          input(s, 'category', 'Group', { placeholder: 'Languages, Tools…' }),
          h(
            'label',
            { class: 'field' },
            h('span', null, 'Skills, separated by commas'),
            h('input', {
              type: 'text',
              value: s.items.join(', '),
              oninput: (event) => (s.items = event.target.value.split(',')),
            }),
          ),
          h('div', { class: 'row' }, remover(draft.skills, s, 'group')),
        ),
      ),
      adder(draft.skills, { category: '', items: [] }, 'Add a skill group'),

      h('h3', null, 'Languages'),
      draft.languages.map((l) =>
        h(
          'div',
          { class: 'entry' },
          h(
            'div',
            { class: 'two' },
            input(l, 'language', 'Language'),
            input(l, 'level', 'Level', { placeholder: 'Native, C1, B2…' }),
          ),
          h('div', { class: 'row' }, remover(draft.languages, l, 'language')),
        ),
      ),
      adder(draft.languages, { language: '', level: '' }, 'Add a language'),

      h(
        'div',
        { class: 'savebar row' },
        h('button', { type: 'button', class: 'primary', onclick: save }, 'Save profile'),
        h('span', { class: 'help' }, current ? 'This replaces your saved CV.' : 'You can change it again later.'),
      ),
    );
  }

  drawMaterial();
  drawChat();
  drawForm();

  return h(
    'div',
    { class: 'builder' },
    h(
      'div',
      { class: 'stack' },
      h(
        'p',
        { class: 'help' },
        `${can.model.label} writes the profile. The app itself reads PDFs, links and pasted text. ${can.why} What you add is used for this and not kept.`,
      ),
      h('h2', null, current ? '1. Add what is new' : '1. Add what you have'),
      h(
        'label',
        { class: 'field' },
        h('span', null, can.pictures ? 'PDFs or pictures' : 'PDFs'),
        files,
        h('span', { class: 'help' }, 'An old CV, certificates, a LinkedIn profile saved as PDF.'),
      ),
      h(
        'div',
        { class: 'field' },
        h('span', { class: 'field-title' }, 'Text'),
        pasted,
        h('div', { class: 'row' }, h('button', { type: 'button', onclick: addText }, 'Add text')),
      ),
      h(
        'div',
        { class: 'field' },
        h('span', { class: 'field-title' }, 'Link'),
        link,
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', onclick: addLink }, 'Add link'),
          h(
            'span',
            { class: 'help' },
            'The app opens the page and reads it. Pages that need you signed in cannot be read.',
          ),
        ),
      ),
      materialHost,
      h('h2', null, '2. Answer its questions'),
      h(
        'p',
        { class: 'help' },
        'It asks about one missing thing at a time. Say "skip" when you do not want to answer. It only uses what you give it.',
      ),
      chatHost,
      problemHost,
      say,
      h('div', { class: 'row' }, sendButton, h('span', { class: 'help' }, 'Ctrl+Enter sends.')),
    ),
    formHost,
  );
}
