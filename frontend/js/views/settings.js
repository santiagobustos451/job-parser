import { api } from '../api.js';
import { fill, errorNotice, h, toast } from '../dom.js';
import { EFFECTS, getEffects, setEffects } from '../effects.js';

const BASE_URLS = [
  ['https://api.openai.com/v1', 'OpenAI'],
  ['https://api.groq.com/openai/v1', 'Groq'],
  ['https://openrouter.ai/api/v1', 'OpenRouter'],
  ['http://localhost:11434/v1', 'Ollama (local)'],
];

/** The Claude Code bridge the launcher starts (npm run llm:claude-bridge). */
const CLAUDE_CODE = 'http://127.0.0.1:3099/v1';

function modelsSection(initial) {
  let state = initial;
  const listHost = h('div');
  const formHost = h('div');
  const note = h('div');
  const cheapSelect = h('select', { 'aria-label': 'Everyday model' });
  const strongSelect = h('select', { 'aria-label': 'Writing model' });

  function fillSelects(cheap, strong) {
    const options = () => [
      h('option', { value: '' }, 'None'),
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
        ? h('div', { class: 'notice' }, 'No models yet. Add one below to rate jobs and use the AI helpers.')
        : cheapSelect.value === ''
          ? h(
              'div',
              { class: 'notice' },
              'No everyday model is chosen, so jobs are ranked by keywords only and the AI helpers are off.',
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
              const uses = [
                state.slots.cheap === m.id ? 'everyday model' : null,
                state.slots.strong === m.id ? 'writing model' : null,
              ].filter(Boolean);
              return h(
                'li',
                null,
                h(
                  'div',
                  null,
                  h('div', { class: 'name' }, m.label),
                  h(
                    'div',
                    { class: 'help' },
                    `${m.baseUrl}${m.hasKey ? ', key saved' : ''}${m.images === true ? ', reads pictures' : m.images === false ? ', no pictures' : ''}${uses.length ? `. Used as ${uses.join(' and ')}.` : ''}`,
                  ),
                ),
                h(
                  'div',
                  { class: 'row' },
                  h('button', { type: 'button', onclick: (e) => test(m, e.currentTarget) }, 'Test'),
                  h('button', { type: 'button', onclick: () => showForm(m) }, 'Edit'),
                  h('button', { type: 'button', class: 'danger', onclick: () => remove(m, uses) }, 'Remove'),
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
    button.textContent = 'Testing...';
    try {
      const result = await api.testModel(model.id);
      const pictures =
        result.images === true ? ' It reads pictures.' : result.images === false ? ' It does not read pictures.' : '';
      toast(`${result.label} works (${result.ms} ms).${pictures}`);
      await refresh();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Test';
    }
  }

  async function remove(model, uses) {
    const warning = uses.length ? ` Your ${uses.join(' and ')} will become empty.` : '';
    if (!confirm(`Remove ${model.label}?${warning}`)) return;
    try {
      await api.deleteModel(model.id);
      toast('Model removed');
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
    const name = h('input', { type: 'text', value: model?.model ?? '', placeholder: 'Model name' });
    const apiKey = h('input', {
      type: 'password',
      autocomplete: 'off',
      placeholder: model?.hasKey
        ? 'Key saved. Leave blank to keep it'
        : 'Paste your API key (leave empty for a local server)',
    });
    const feedback = h('div');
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
        toast('Model saved');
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
        h('h3', null, model ? `Edit ${model.label}` : 'Add a model'),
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
                    },
                  },
                  'Claude Code (your Claude plan)',
                ),
              ),
              h(
                'span',
                { class: 'help' },
                "For a Claude plan without an API key: it answers through the Claude Code program signed in on this computer. No key is needed. Model can be haiku (fast), sonnet or opus. The app's window starts the connection by itself once the model is saved.",
              ),
            ),
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'field' }, h('span', null, 'API address'), baseUrl),
          h('label', { class: 'field' }, h('span', null, 'Model'), name),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'API key'),
          apiKey,
          h('span', { class: 'help' }, 'Stored on this computer only. It is never shown again.'),
        ),
        feedback,
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', class: 'primary', onclick: save }, 'Save model'),
          h('button', { type: 'button', onclick: () => fill(formHost) }, 'Cancel'),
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
        h('h2', null, 'Models'),
        h('p', { class: 'help' }, 'Save the AI models you can use, then choose which one does each job.'),
      ),
      h(
        'div',
        { class: 'two' },
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Everyday model'),
          cheapSelect,
          h(
            'span',
            { class: 'help' },
            'Suggests search settings and rates how well jobs fit. Pick something cheap and fast.',
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Writing model (optional)'),
          strongSelect,
          h(
            'span',
            { class: 'help' },
            'Writes tailored resumes and cover letters. Without one, copy a prompt into any AI site.',
          ),
        ),
      ),
      note,
      listHost,
      formHost,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => showForm(null) }, 'Add a model')),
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
    name: p.id,
    label: p.label,
    available: p.available,
    reason: p.reason,
    box: h('input', {
      type: 'checkbox',
      checked: s.platforms.includes(p.id),
      disabled: !p.available,
    }),
  }));
  const country = h('input', { type: 'text', value: s.country });
  const num = (value, min, max) => h('input', { type: 'number', min, max, value });
  const results = num(s.resultsWanted, 1, 100);
  const hours = num(s.hoursOld, 1, 1440);
  const topN = num(s.llmTopN, 0, 100);
  const maxPages = num(s.maxPagesPerQuery, 1, 10);
  const maxQueries = num(s.maxQueries, 1, 30);
  const b = data.browser;
  const screenSelect = h(
    'select',
    { 'aria-label': 'Screen for the browser window' },
    h('option', { value: 'secondary' }, 'Second screen (or this one if there is only one)'),
    h('option', { value: 'primary' }, 'Main screen'),
  );
  const chromePath = h('input', {
    type: 'text',
    value: b.executablePath ?? '',
    placeholder: 'Leave blank to find Chrome or Chromium automatically',
  });
  const keepOpen = h('input', { type: 'checkbox', checked: b.keepOpen });
  const screensHelp = h('span', { class: 'help' });
  const openUrl = h('input', { type: 'url', placeholder: 'https://... (optional)', 'aria-label': 'Address to open' });
  api
    .browserScreens()
    .then(({ screens }) => {
      screens.forEach((sc) =>
        screenSelect.append(
          h(
            'option',
            { value: String(sc.index) },
            `Display ${sc.index + 1}: ${sc.width}x${sc.height}${sc.primary ? ' (main)' : ''}`,
          ),
        ),
      );
      screenSelect.value = String(b.screen);
      fill(
        screensHelp,
        screens.length
          ? `Detected: ${screens.map((sc) => `${sc.width}x${sc.height}${sc.primary ? ' (main)' : ''}`).join(', ')}`
          : 'Screens could not be detected, so the window opens wherever the system puts it.',
      );
    })
    .catch(() => {
      screenSelect.value = String(b.screen);
    });
  screenSelect.value = String(b.screen);

  const n = data.notify;
  const botToken = h('input', {
    type: 'password',
    autocomplete: 'off',
    placeholder: n.hasToken ? 'Saved. Type a new one to replace it' : 'Paste the token @BotFather gave you',
  });
  const chatId = h('input', { type: 'text', value: n.telegramChatId, placeholder: 'Filled in by "Find my chat"' });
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
      toast(found.name ? `Chat found: ${found.name}` : 'Chat found');
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function testTelegram() {
    try {
      await api.putSettings({ notify: notifyBody() });
      await api.testTelegram();
      toast('Test message sent');
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  const companyBoards = h('textarea', { rows: 4, placeholder: 'greenhouse:gitlab\nlever:toptal\nashby:ramp' });
  companyBoards.value = (s.companyBoards ?? []).join('\n');

  async function openWindow() {
    try {
      await api.openBrowser(openUrl.value.trim());
      toast('Browser window opened');
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  const shareContacts = h('input', { type: 'checkbox', checked: data.privacy.shareContactDetails });

  /** One Save button per section: it sends only that section. */
  function saveButton(name, body) {
    const error = h('div');
    const button = h(
      'button',
      {
        class: 'primary',
        type: 'button',
        onclick: async () => {
          button.disabled = true;
          try {
            await api.putSettings(body());
            if (name === 'Daily digest') botToken.value = '';
            fill(error);
            toast(`${name} saved`);
          } catch (problem) {
            fill(error, errorNotice(problem));
          }
          button.disabled = false;
        },
      },
      'Save',
    );
    return h('div', { class: 'stack' }, error, h('div', { class: 'row' }, button));
  }

  const sectionBody = {
    models: () => ({ llm: { slots: models.readSlots() } }),
    search: () => ({
      search: {
        platforms: platforms.filter((p) => p.box.checked).map((p) => p.name),
        country: country.value,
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
  };
  models.el.append(saveButton('Models', sectionBody.models));

  root.append(
    h(
      'div',
      { class: 'page' },
      h('h1', null, 'Settings'),
      models.el,
      h(
        'section',
        { class: 'block' },
        h('h2', null, 'Search'),
        h(
          'fieldset',
          null,
          h('span', { class: 'field-title' }, 'Job boards'),
          platforms.map((p) =>
            h(
              'label',
              { class: 'check', title: p.available ? '' : p.reason },
              p.box,
              p.available ? p.label : `${p.label} (unavailable: ${p.reason})`,
            ),
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Country'),
          country,
          h('span', { class: 'help' }, 'Used by job boards that need a country, such as Indeed.'),
        ),
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'field' }, h('span', null, 'Results per query'), results),
          h('label', { class: 'field' }, h('span', null, 'Only jobs from the last (hours)'), hours),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Jobs to rate with AI per target'),
          topN,
          h(
            'span',
            { class: 'help' },
            'Only the best-looking jobs are rated by the model. Lower this if your provider limits requests.',
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Result pages per search (LinkedIn and browser-based boards)'),
          maxPages,
          h(
            'span',
            { class: 'help' },
            'Each page has 10 to 20 jobs. More pages means slower, more polite-to-the-site searches.',
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Search words per board, per search'),
          maxQueries,
          h(
            'span',
            { class: 'help' },
            'Search words from all your targets are pooled and each board gets up to this many per search. Fewer means faster searches and less chance of a board blocking you.',
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Company job boards'),
          companyBoards,
          h(
            'span',
            { class: 'help' },
            'One per line, for the "Company job boards" source: greenhouse:, lever: or ashby: followed by the company name in the address of its jobs page (job-boards.greenhouse.io/gitlab is greenhouse:gitlab). Every open job there is read, not only new ones.',
          ),
        ),
        saveButton('Search settings', sectionBody.search),
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, 'Browser window'),
          h(
            'p',
            { class: 'help' },
            'Some job boards only work in a real browser window, which opens by itself while searching.',
          ),
        ),
        h('label', { class: 'field' }, h('span', null, 'Open it on'), screenSelect, screensHelp),
        h('label', { class: 'field' }, h('span', null, 'Chrome or Chromium location'), chromePath),
        h('label', { class: 'check' }, keepOpen, 'Keep the window open after a search finishes'),
        h(
          'div',
          { class: 'row' },
          openUrl,
          h('button', { type: 'button', onclick: openWindow }, 'Open browser window'),
        ),
        h('span', { class: 'help' }, 'Use this to look at a site yourself, or to log in or accept cookies once.'),
        saveButton('Browser window', sectionBody.browser),
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, 'Daily digest'),
          h(
            'p',
            { class: 'help' },
            'The daily search sends its new matches to you on Telegram. In Telegram, message @BotFather, send /newbot and paste the token it gives you here. Then send your new bot any message and press "Find my chat".',
          ),
        ),
        h('label', { class: 'field' }, h('span', null, 'Bot token'), botToken),
        h('label', { class: 'field' }, h('span', null, 'Chat'), chatId),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'button', onclick: findChat }, 'Find my chat'),
          h('button', { type: 'button', onclick: testTelegram }, 'Send test message'),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Most jobs per digest'),
          digestSize,
          h('span', { class: 'help' }, 'Each job is its own message with buttons. The rest wait in Matches.'),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Lowest score to include'),
          minScore,
          h('span', { class: 'help' }, 'Jobs that score below this stay in the app and are not sent.'),
        ),
        saveButton('Daily digest', sectionBody.notify),
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, 'Privacy'),
          h(
            'p',
            { class: 'help' },
            'When the AI builds your profile from what you add, the app first removes emails, phone numbers and links, and fills in those fields itself. The model still sees your name, city and work history.',
          ),
        ),
        h('label', { class: 'check' }, shareContacts, h('span', null, 'Let the model see my contact details')),
        h(
          'p',
          { class: 'help' },
          'Leaving this off means more typing for you: pictures cannot be used, because the app cannot check them, and any contact detail the app misses you fill in by hand. Turn it on if you do not mind the model seeing them.',
        ),
        saveButton('Privacy', sectionBody.privacy),
      ),
      h(
        'section',
        { class: 'block' },
        h(
          'div',
          null,
          h('h2', null, 'Appearance'),
          h(
            'p',
            { class: 'help' },
            'The frosted glass, the moving light and the springy motion ask more of the computer. Turn them down if the app feels slow or the fan starts. This is kept in this browser and applies at once.',
          ),
        ),
        h(
          'label',
          { class: 'field' },
          h('span', null, 'Visual effects'),
          h(
            'select',
            { value: getEffects(), onchange: (event) => setEffects(event.target.value) },
            EFFECTS.map(([value, label]) => h('option', { value }, label)),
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
}
