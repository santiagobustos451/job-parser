import { api } from '../api.js';
import { cityInput, countrySelect, covers } from '../countries.js';
import { claudeLocator } from '../claude-locator.js';
import { CLAUDE_CODE } from '../claude-plan.js';
import { fill, errorNotice, formatDateTime, h, toast } from '../dom.js';
import { EFFECTS, LOOKS, getEffects, getLook, setEffects, setLook } from '../effects.js';
import { LANGUAGES, getLanguage, mark, setLanguage, t } from '../i18n.js';

/** What each section's Save button says when it worked. */
const SAVED = {
  Models: mark('Models saved'),
  'Search settings': mark('Search settings saved'),
  'Browser window': mark('Browser window saved'),
  'Daily digest': mark('Daily digest saved'),
  Privacy: mark('Privacy saved'),
  Backups: mark('Backups saved'),
};

const BASE_URLS = [
  ['https://api.openai.com/v1', 'OpenAI'],
  ['https://api.groq.com/openai/v1', 'Groq'],
  ['https://openrouter.ai/api/v1', 'OpenRouter'],
  ['http://localhost:11434/v1', 'Ollama (local)'],
];

function modelsSection(initial) {
  let state = initial;
  const listHost = h('div');
  const formHost = h('div');
  const note = h('div');
  const cheapSelect = h('select', { 'aria-label': t('Everyday model') });
  const strongSelect = h('select', { 'aria-label': t('Writing model') });

  function fillSelects(cheap, strong) {
    const options = () => [
      h('option', { value: '' }, t('None')),
      ...state.models.map((m) => h('option', { value: m.id }, m.label)),
    ];
    fill(cheapSelect, ...options());
    fill(strongSelect, ...options());
    const ids = new Set(state.models.map((m) => m.id));
    cheapSelect.value = ids.has(cheap) ? cheap : '';
    strongSelect.value = ids.has(strong) ? strong : '';
    fill(
      note,
      state.models.length === 0
        ? h('div', { class: 'notice' }, t('No models yet. Add one below to rate jobs and use the AI helpers.'))
        : cheapSelect.value === ''
          ? h(
              'div',
              { class: 'notice' },
              t('No everyday model is chosen, so jobs are ranked by keywords only and the AI helpers are off.'),
            )
          : null,
    );
  }

  function drawList() {
    fill(
      listHost,
      state.models.length
        ? h(
            'ul',
            { class: 'targets-list' },
            state.models.map((m) => {
              const uses = { cheap: state.slots.cheap === m.id, strong: state.slots.strong === m.id };
              const facts = [
                m.baseUrl,
                m.hasKey ? t('key saved') : null,
                m.images === true ? t('reads pictures') : m.images === false ? t('no pictures') : null,
              ]
                .filter(Boolean)
                .join(', ');
              const used =
                uses.cheap && uses.strong
                  ? t('Used as everyday model and writing model.')
                  : uses.cheap
                    ? t('Used as everyday model.')
                    : uses.strong
                      ? t('Used as writing model.')
                      : '';
              return h(
                'li',
                null,
                h(
                  'div',
                  null,
                  h('div', { class: 'name' }, m.label),
                  h('div', { class: 'help' }, used ? `${facts}. ${used}` : facts),
                ),
                h(
                  'div',
                  { class: 'row' },
                  h('button', { type: 'button', onclick: (e) => test(m, e.currentTarget) }, t('Test')),
                  h('button', { type: 'button', onclick: () => showForm(m) }, t('Edit')),
                  h('button', { type: 'button', class: 'danger', onclick: () => remove(m, uses) }, t('Remove')),
                ),
              );
            }),
          )
        : null,
    );
  }

  async function refresh() {
    const keep = { cheap: cheapSelect.value, strong: strongSelect.value };
    state = (await api.getSettings()).llm;
    drawList();
    fillSelects(keep.cheap, keep.strong);
  }

  async function test(model, button) {
    button.disabled = true;
    button.textContent = t('Testing...');
    try {
      const result = await api.testModel(model.id);
      const values = { name: result.label, ms: result.ms };
      toast(
        result.images === true
          ? t('{name} works ({ms} ms). It reads pictures.', values)
          : result.images === false
            ? t('{name} works ({ms} ms). It does not read pictures.', values)
            : t('{name} works ({ms} ms).', values),
      );
      await refresh();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = t('Test');
    }
  }

  async function remove(model, uses) {
    const values = { name: model.label };
    const question =
      uses.cheap && uses.strong
        ? t('Remove {name}? Your everyday model and writing model will become empty.', values)
        : uses.cheap
          ? t('Remove {name}? Your everyday model will become empty.', values)
          : uses.strong
            ? t('Remove {name}? Your writing model will become empty.', values)
            : t('Remove {name}?', values);
    if (!confirm(question)) return;
    try {
      await api.deleteModel(model.id);
      toast(t('Model removed'));
      await refresh();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function showForm(model) {
    const baseUrl = h('input', {
      type: 'url',
      list: 'base-urls',
      value: model?.baseUrl ?? '',
      placeholder: 'https://api.openai.com/v1',
    });
    const name = h('input', { type: 'text', value: model?.model ?? '', placeholder: t('Model name') });
    const apiKey = h('input', {
      type: 'password',
      autocomplete: 'new-password',
      placeholder: model?.hasKey
        ? t('Key saved. Leave blank to keep it')
        : t('Paste your API key (leave empty for a local server)'),
    });
    const feedback = h('div');
    const claudeHost = h('div');
    async function save() {
      const body = {
        baseUrl: baseUrl.value.trim() || undefined,
        model: name.value.trim(),
        apiKey: apiKey.value.trim() || undefined,
      };
      try {
        if (model) await api.updateModel(model.id, body);
        else await api.addModel(body);
        fill(formHost);
        toast(t('Model saved'));
        await refresh();
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }
    fill(
      formHost,
      h(
        'div',
        { class: 'block' },
        h('h3', null, model ? t('Edit {name}', { name: model.label }) : t('Add a model')),
        model
          ? null
          : h(
              'div',
              { class: 'stack' },
              h(
                'div',
                { class: 'row' },
                h(
                  'button',
                  {
                    type: 'button',
                    onclick: () => {
                      baseUrl.value = CLAUDE_CODE;
                      name.value = 'haiku';
                      apiKey.value = '';
                      fill(claudeHost, claudeLocator().el);
                    },
                  },
                  t('Claude Code (your Claude plan)'),
                ),
              ),
              h(
                'span',
                { class: 'help' },
                t(
                  "For a Claude plan without an API key: it answers through the Claude Code program signed in on this computer. No key is needed. Model can be haiku (fast), sonnet or opus. The app's window starts the connection by itself once the model is saved.",
                ),
              ),
              claudeHost,
            ),
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'field' }, h('span', null, t('API address')), baseUrl),
          h('label', { class: 'field' }, h('span', null, t('Model')), name),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('API key')),
          apiKey,
          h('span', { class: 'help' }, t('Stored on this computer only. It is never shown again.')),
        ),
        feedback,
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', class: 'primary', onclick: save }, t('Save model')),
          h('button', { type: 'button', onclick: () => fill(formHost) }, t('Cancel')),
        ),
      ),
    );
  }

  drawList();
  fillSelects(state.slots.cheap, state.slots.strong);

  return {
    el: h(
      'section',
      { class: 'block' },
      h(
        'div',
        null,
        h('h2', null, t('Models')),
        h('p', { class: 'help' }, t('Save the AI models you can use, then choose which one does each job.')),
      ),
      h(
        'div',
        { class: 'two' },
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Everyday model')),
          cheapSelect,
          h(
            'span',
            { class: 'help' },
            t('Suggests search settings and rates how well jobs fit. Pick something cheap and fast.'),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Writing model (optional)')),
          strongSelect,
          h(
            'span',
            { class: 'help' },
            t('Writes tailored resumes and cover letters. Without one, copy a prompt into any AI site.'),
          ),
        ),
      ),
      note,
      listHost,
      formHost,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => showForm(null) }, t('Add a model'))),
    ),
    readSlots: () => ({ cheap: cheapSelect.value || null, strong: strongSelect.value || null }),
  };
}

export async function render(root) {
  let data;
  try {
    data = await api.getSettings();
  } catch (error) {
    root.append(h('div', { class: 'page' }, errorNotice(error)));
    return;
  }

  const models = modelsSection(data.llm);

  const s = data.search;
  const platforms = data.supportedPlatforms.map((p) => ({
    ...p,
    name: p.id,
    box: h('input', {
      type: 'checkbox',
      checked: s.platforms.includes(p.id),
    }),
    text: h('span'),
  }));
  const country = countrySelect(data.countries, s.country);
  /** A board can be chosen when it works on this computer and has jobs in the country. */
  function drawBoards() {
    for (const p of platforms) {
      const here = covers(p, data.countries, country.value);
      const reason = !p.available
        ? p.reason
        : here
          ? ''
          : t('no jobs in {country}', { country: country.selectedOptions[0].textContent });
      p.usable = !reason;
      p.box.disabled = !p.usable;
      p.text.title = reason;
      p.text.textContent = p.usable ? p.label : t('{board} (unavailable: {reason})', { board: p.label, reason });
    }
  }
  const city = cityInput(s.city);
  country.addEventListener('change', drawBoards);
  drawBoards();
  const num = (value, min, max) => h('input', { type: 'number', min, max, value });
  const results = num(s.resultsWanted, 1, 100);
  const hours = num(s.hoursOld, 1, 1440);
  const topN = num(s.llmTopN, 0, 100);
  const maxPages = num(s.maxPagesPerQuery, 1, 10);
  const maxQueries = num(s.maxQueries, 1, 30);
  const b = data.browser;
  const screenSelect = h(
    'select',
    { 'aria-label': t('Screen for the browser window') },
    h('option', { value: 'secondary' }, t('Second screen (or this one if there is only one)')),
    h('option', { value: 'primary' }, t('Main screen')),
  );
  const chromePath = h('input', {
    type: 'text',
    value: b.executablePath ?? '',
    placeholder: t('Leave blank to find Chrome or Chromium automatically'),
  });
  const keepOpen = h('input', { type: 'checkbox', checked: b.keepOpen });
  const screensHelp = h('span', { class: 'help' });
  const openUrl = h('input', {
    type: 'url',
    autocomplete: 'off',
    placeholder: t('https://... (optional)'),
    'aria-label': t('Address to open'),
  });
  api
    .browserScreens()
    .then(({ screens }) => {
      screens.forEach((sc) =>
        screenSelect.append(
          h(
            'option',
            { value: String(sc.index) },
            sc.primary
              ? t('Display {number}: {size} (main)', { number: sc.index + 1, size: `${sc.width}x${sc.height}` })
              : t('Display {number}: {size}', { number: sc.index + 1, size: `${sc.width}x${sc.height}` }),
          ),
        ),
      );
      screenSelect.value = String(b.screen);
      fill(
        screensHelp,
        screens.length
          ? t('Detected: {screens}', {
              screens: screens
                .map((sc) =>
                  sc.primary ? t('{size} (main)', { size: `${sc.width}x${sc.height}` }) : `${sc.width}x${sc.height}`,
                )
                .join(', '),
            })
          : t('Screens could not be detected, so the window opens wherever the system puts it.'),
      );
    })
    .catch(() => {
      screenSelect.value = String(b.screen);
    });
  screenSelect.value = String(b.screen);

  const n = data.notify;
  const botToken = h('input', {
    type: 'password',
    autocomplete: 'new-password',
    placeholder: n.hasToken ? t('Saved. Type a new one to replace it') : t('Paste the token @BotFather gave you'),
  });
  const chatId = h('input', { type: 'text', value: n.telegramChatId, placeholder: t('Filled in by "Find my chat"') });
  const digestSize = h('input', { type: 'number', min: 1, max: 50, value: n.digestSize });
  const minScore = h('input', { type: 'number', min: 0, max: 100, value: n.minScore });

  function notifyBody() {
    return {
      // An empty box keeps the saved token.
      ...(botToken.value.trim() ? { telegramToken: botToken.value.trim() } : {}),
      telegramChatId: chatId.value.trim(),
      digestSize: Number(digestSize.value),
      minScore: Number(minScore.value),
    };
  }

  async function findChat() {
    try {
      await api.putSettings({ notify: notifyBody() });
      const found = await api.findTelegramChat();
      chatId.value = found.telegramChatId;
      toast(found.name ? t('Chat found: {name}', { name: found.name }) : t('Chat found'));
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function testTelegram() {
    try {
      await api.putSettings({ notify: notifyBody() });
      await api.testTelegram();
      toast(t('Test message sent'));
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  const companyBoards = h('textarea', { rows: 4, placeholder: 'greenhouse:gitlab\nlever:toptal\nashby:ramp' });
  companyBoards.value = (s.companyBoards ?? []).join('\n');

  async function openWindow() {
    try {
      await api.openBrowser(openUrl.value.trim());
      toast(t('Browser window opened'));
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  /** Downloads the saved profile as a file. */
  async function exportProfile() {
    try {
      const { masterCv } = await api.getProfile();
      const link = h('a', {
        href: URL.createObjectURL(new Blob([JSON.stringify(masterCv, null, 2)], { type: 'application/json' })),
        download: 'profile.json',
      });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    } catch (error) {
      toast(
        error.code === 'profile_missing' ? t('There is no saved profile yet. Build it under Your CV.') : error.message,
        'error',
      );
    }
  }

  const shareContacts = h('input', { type: 'checkbox', checked: data.privacy.shareContactDetails });
  const backupFolder = h('input', {
    type: 'text',
    value: data.backup.folder,
    placeholder: t('For example E:\\Backups\\jobs or /media/usb/jobs'),
    spellcheck: false,
    // Where files are written: changed only on the computer itself.
    disabled: !data.network.here,
  });

  // Other devices on the home network. Saved at once on its own, because the addresses and the code
  // it shows depend on the answer.
  const networkBox = h('div', { class: 'stack' });
  function drawNetwork(network) {
    if (!network.here) {
      fill(
        networkBox,
        h('p', { class: 'help' }, t('You are on another device. These can only be changed on the computer itself.')),
      );
      return;
    }
    const enabled = h('input', { type: 'checkbox', checked: network.enabled, 'data-at-once': true });
    const port = h('input', { type: 'number', min: 1024, max: 65535, value: network.port, 'data-at-once': true });
    const feedback = h('div');
    async function save(body) {
      fill(feedback);
      try {
        drawNetwork((await api.putSettings({ network: body })).network);
      } catch (problem) {
        drawNetwork({ ...network });
        fill(networkBox.lastChild, errorNotice(problem));
      }
    }
    async function newCode() {
      if (!confirm(t('Make a new code? Every device signed in now has to type the new one.'))) return;
      try {
        drawNetwork(await api.resetPairing());
        toast(t('New code made. Other devices were signed out.'));
      } catch (problem) {
        toast(problem.message, 'error');
      }
    }
    enabled.onchange = () => save({ enabled: enabled.checked });
    port.onchange = () => save({ port: Number(port.value) });
    const open = network.enabled
      ? [
          h(
            'div',
            { class: 'field' },
            h('span', null, t('Open on the other device')),
            network.addresses.length
              ? h(
                  'ul',
                  { class: 'plain' },
                  network.addresses.map((address) => h('li', null, h('code', null, address))),
                )
              : h('p', { class: 'help' }, t('This computer is not connected to a network right now.')),
          ),
          h(
            'div',
            { class: 'field' },
            h('span', null, t('Pairing code')),
            h('code', { class: 'pairing' }, network.code),
            h('span', { class: 'help' }, t('Typed once on each device, which then stays signed in.')),
          ),
          h(
            'p',
            { class: 'help' },
            network.devices.length
              ? t('Signed in: {devices}', {
                  devices: network.devices.map((d) => `${d.label} (${formatDateTime(d.at)})`).join(', '),
                })
              : t('No device signed in yet.'),
          ),
          h('div', { class: 'row' }, h('button', { type: 'button', onclick: newCode }, t('New code'))),
        ]
      : [];
    fill(
      networkBox,
      h('label', { class: 'check' }, enabled, h('span', null, t('Let devices on my network open the app'))),
      h(
        'label',
        { class: 'field' },
        h('span', null, t('Port')),
        port,
        h(
          'span',
          { class: 'help' },
          t('The first time, Windows may ask whether Node.js can use the network: allow it on private networks.'),
        ),
      ),
      ...open,
      feedback,
    );
  }
  drawNetwork(data.network);
  const backupKeep = h('input', { type: 'number', min: 1, max: 100, value: data.backup.keep });
  const lastBackup = h('p', { class: 'help', 'aria-live': 'polite' });
  function showLastBackup(last) {
    if (!last) lastBackup.textContent = t('No backup made yet.');
    else if (last.error)
      lastBackup.textContent = t('The last backup failed ({when}): {error}', {
        when: formatDateTime(last.at),
        error: last.error,
      });
    else lastBackup.textContent = t('Last backup: {when}, {file}', { when: formatDateTime(last.at), file: last.file });
  }
  showLastBackup(data.backup.last);
  async function backUpNow(event) {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await backupSaver.save();
      const last = await api.backupNow();
      showLastBackup(last);
      toast(t('Database backed up.'));
    } catch (problem) {
      toast(problem.message, 'error');
      api.getSettings().then(
        (fresh) => showLastBackup(fresh.backup.last),
        () => {},
      );
    } finally {
      button.disabled = false;
    }
  }

  /**
   * Each section saves itself: a moment after a change, and at once when the person leaves the page
   * or the browser tab. It sends only that section. `el` shows whether it worked.
   */
  const savers = [];
  function autosave(name, body) {
    const error = h('div');
    const status = h('span', { class: 'help autosaved', 'aria-live': 'polite' });
    let changed = false;
    let timer = null;
    let saving = Promise.resolve();
    function save() {
      clearTimeout(timer);
      if (!changed) return saving;
      changed = false;
      saving = saving.then(async () => {
        try {
          await api.putSettings(body());
          if (name === 'Daily digest') botToken.value = '';
          fill(error);
          status.textContent = t(SAVED[name]);
        } catch (problem) {
          changed = true;
          status.textContent = '';
          fill(error, errorNotice(problem));
          if (!document.body.contains(error)) toast(problem.message, 'error');
        }
      });
      return saving;
    }
    const saver = {
      el: h('div', { class: 'stack' }, error, status),
      /** Typing: saved when the field is left, or the page. */
      typed() {
        changed = true;
        status.textContent = '';
      },
      /** A finished change (a box ticked, a field left): saved after a moment. */
      changed() {
        changed = true;
        clearTimeout(timer);
        timer = setTimeout(save, 400);
      },
      save,
    };
    savers.push(saver);
    return saver;
  }
  const saveAll = () => Promise.all(savers.map((s) => s.save()));
  /** Listens on a section: changes inside it save it. */
  const watch = (saver) => ({
    oninput: (event) => {
      if (!('atOnce' in event.target.dataset)) saver.typed();
    },
    onchange: (event) => {
      if (!('atOnce' in event.target.dataset)) saver.changed();
    },
  });

  const sectionBody = {
    models: () => ({ llm: { slots: models.readSlots() } }),
    search: () => ({
      search: {
        platforms: platforms
          .filter((p) => p.box.checked && covers(p, data.countries, country.value))
          .map((p) => p.name),
        country: country.value,
        city: city.value.trim(),
        resultsWanted: Number(results.value),
        hoursOld: Number(hours.value),
        llmTopN: Number(topN.value),
        maxPagesPerQuery: Number(maxPages.value),
        maxQueries: Number(maxQueries.value),
        companyBoards: companyBoards.value
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      },
    }),
    browser: () => ({
      browser: {
        screen: ['secondary', 'primary'].includes(screenSelect.value) ? screenSelect.value : Number(screenSelect.value),
        executablePath: chromePath.value.trim() || null,
        keepOpen: keepOpen.checked,
      },
    }),
    notify: () => ({ notify: notifyBody() }),
    privacy: () => ({ privacy: { shareContactDetails: shareContacts.checked } }),
    backup: () => ({ backup: { folder: backupFolder.value.trim(), keep: Number(backupKeep.value) } }),
  };
  const modelsSaver = autosave('Models', sectionBody.models);
  models.el.append(modelsSaver.el);
  const slotsWatch = watch(modelsSaver);
  models.el.addEventListener('input', slotsWatch.oninput);
  models.el.addEventListener('change', slotsWatch.onchange);
  const searchSaver = autosave('Search settings', sectionBody.search);
  const browserSaver = autosave('Browser window', sectionBody.browser);
  const notifySaver = autosave('Daily digest', sectionBody.notify);
  const privacySaver = autosave('Privacy', sectionBody.privacy);
  const backupSaver = autosave('Backups', sectionBody.backup);

  root.append(
    h(
      'div',
      { class: 'page' },
      h('h1', null, t('Settings')),
      h('p', { class: 'help' }, t('Changes here are saved as you make them.')),
      models.el,
      h(
        'section',
        { class: 'block', ...watch(searchSaver) },
        h('h2', null, t('Search')),
        h(
          'fieldset',
          null,
          h('span', { class: 'field-title' }, t('Job boards')),
          platforms.map((p) => h('label', { class: 'check' }, p.box, p.text)),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Country')),
          country,
          h(
            'span',
            { class: 'help' },
            t('Where you live. Decides which job boards can be used, which offices are near you and your currency.'),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('City')),
          city,
          h(
            'span',
            { class: 'help' },
            t('New target jobs look for office and hybrid jobs here. Each target keeps its own places.'),
          ),
        ),
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'field' }, h('span', null, t('Results per query')), results),
          h('label', { class: 'field' }, h('span', null, t('Only jobs from the last (hours)')), hours),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Jobs to rate with AI per target')),
          topN,
          h(
            'span',
            { class: 'help' },
            t('Only the best-looking jobs are rated by the model. Lower this if your provider limits requests.'),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Result pages per search (LinkedIn and browser-based boards)')),
          maxPages,
          h(
            'span',
            { class: 'help' },
            t('Each page has 10 to 20 jobs. More pages means slower, more polite-to-the-site searches.'),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Search words per board, per search')),
          maxQueries,
          h(
            'span',
            { class: 'help' },
            t(
              'Search words from all your targets are pooled and each board gets up to this many per search. Fewer means faster searches and less chance of a board blocking you.',
            ),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Company job boards')),
          companyBoards,
          h(
            'span',
            { class: 'help' },
            t(
              'One per line, for the "Company job boards" source: greenhouse:, lever: or ashby: followed by the company name in the address of its jobs page (job-boards.greenhouse.io/gitlab is greenhouse:gitlab). Every open job there is read, not only new ones.',
            ),
          ),
        ),
        searchSaver.el,
      ),
      h(
        'section',
        { class: 'block', ...watch(browserSaver) },
        h(
          'div',
          null,
          h('h2', null, t('Browser window')),
          h(
            'p',
            { class: 'help' },
            t('Some job boards only work in a real browser window, which opens by itself while searching.'),
          ),
        ),
        h('label', { class: 'field' }, h('span', null, t('Open it on')), screenSelect, screensHelp),
        h('label', { class: 'field' }, h('span', null, t('Chrome or Chromium location')), chromePath),
        h('label', { class: 'check' }, keepOpen, t('Keep the window open after a search finishes')),
        h(
          'div',
          { class: 'row' },
          openUrl,
          h('button', { type: 'button', onclick: openWindow }, t('Open browser window')),
        ),
        h('span', { class: 'help' }, t('Use this to look at a site yourself, or to log in or accept cookies once.')),
        browserSaver.el,
      ),
      h(
        'section',
        { class: 'block', ...watch(notifySaver) },
        h(
          'div',
          null,
          h('h2', null, t('Daily digest')),
          h(
            'p',
            { class: 'help' },
            t(
              'The daily search sends its new matches to you on Telegram. In Telegram, message @BotFather, send /newbot and paste the token it gives you here. Then send your new bot any message and press "Find my chat".',
            ),
          ),
        ),
        h('label', { class: 'field' }, h('span', null, t('Bot token')), botToken),
        h('label', { class: 'field' }, h('span', null, t('Chat')), chatId),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', onclick: findChat }, t('Find my chat')),
          h('button', { type: 'button', onclick: testTelegram }, t('Send test message')),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Most jobs per digest')),
          digestSize,
          h('span', { class: 'help' }, t('Each job is its own message with buttons. The rest wait in Matches.')),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Lowest score to include')),
          minScore,
          h('span', { class: 'help' }, t('Jobs that score below this stay in the app and are not sent.')),
        ),
        notifySaver.el,
      ),
      h(
        'section',
        { class: 'block', ...watch(privacySaver) },
        h(
          'div',
          null,
          h('h2', null, t('Privacy')),
          h(
            'p',
            { class: 'help' },
            t(
              'When the AI builds your profile from what you add, the app first removes emails, phone numbers and links, and fills in those fields itself. The model still sees your name, city and work history.',
            ),
          ),
        ),
        h('label', { class: 'check' }, shareContacts, h('span', null, t('Let the model see my contact details'))),
        h(
          'p',
          { class: 'help' },
          t(
            'Leaving this off means more typing for you: pictures cannot be used, because the app cannot check them, and any contact detail the app misses you fill in by hand. Turn it on if you do not mind the model seeing them.',
          ),
        ),
        privacySaver.el,
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, t('Other devices')),
          h(
            'p',
            { class: 'help' },
            t(
              'Open the app from your phone or another computer on the same network, while it runs here. Turn it on only on a network you trust, like your home Wi-Fi: what the app shows travels over it without its own encryption.',
            ),
          ),
        ),
        networkBox,
      ),
      h(
        'section',
        { class: 'block', ...watch(backupSaver) },
        h(
          'div',
          null,
          h('h2', null, t('Backups')),
          h(
            'p',
            { class: 'help' },
            t(
              'A copy of everything the app keeps (jobs, ratings, profile, settings), saved after a search at most once a day. Pick a folder on another drive, a USB stick or a synced cloud folder.',
            ),
          ),
        ),
        h('label', { class: 'field' }, h('span', null, t('Backup folder')), backupFolder),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Copies to keep')),
          backupKeep,
          h('span', { class: 'help' }, t('Older copies in that folder are removed. Other files there are left alone.')),
        ),
        h('div', { class: 'row' }, h('button', { type: 'button', onclick: backUpNow }, t('Back up now'))),
        lastBackup,
        h(
          'p',
          { class: 'help' },
          t(
            'To go back to a copy: quit the app, put the copy in its data folder in place of jobs.db (named jobs.db), and delete jobs.db-wal and jobs.db-shm if they are there.',
          ),
        ),
        backupSaver.el,
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, t('Your profile file')),
          h(
            'p',
            { class: 'help' },
            t(
              'Your saved profile as a JSON file: a copy to keep, or to load on another computer (Your CV, Upload a JSON file).',
            ),
          ),
        ),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', onclick: exportProfile }, t('Export profile as JSON')),
        ),
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, t('Appearance')),
          h(
            'p',
            { class: 'help' },
            t(
              'The frosted glass, the moving light and the springy motion ask more of the computer. Turn them down if the app feels slow or the fan starts. This is kept in this browser and applies at once.',
            ),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Look')),
          h(
            'select',
            { value: getLook(), 'data-at-once': true, onchange: (event) => setLook(event.target.value) },
            LOOKS.map(([value, label]) => h('option', { value }, t(label))),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Visual effects')),
          h(
            'select',
            { value: getEffects(), 'data-at-once': true, onchange: (event) => setEffects(event.target.value) },
            EFFECTS.map(([value, label]) => h('option', { value }, t(label))),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, t('Language')),
          h(
            'select',
            {
              value: getLanguage(),
              'data-at-once': true,
              // The page is drawn again in the new language, so what is typed is saved first.
              onchange: (event) => saveAll().then(() => setLanguage(event.target.value)),
            },
            LANGUAGES.map(([value, label]) => h('option', { value }, label)),
          ),
          h(
            'span',
            { class: 'help' },
            t('The language of the app. It does not change which jobs are searched or how they are matched.'),
          ),
        ),
      ),
      h(
        'datalist',
        { id: 'base-urls' },
        BASE_URLS.map(([value, label]) => h('option', { value }, label)),
      ),
    ),
  );

  // Leaving for another browser tab or closing it saves what is still waiting; so does leaving the page.
  const onHide = () => {
    if (document.visibilityState === 'hidden') saveAll();
  };
  document.addEventListener('visibilitychange', onHide);
  return () => {
    document.removeEventListener('visibilitychange', onHide);
    saveAll();
  };
}
