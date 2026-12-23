// The setup step for an AI model, with an API key or, for people without one, through their Claude subscription.
import { api } from '../api.js';
import { claudeLocator, claudeSetupLink } from '../claude-locator.js';
import { claudeProblem, useClaudePlan } from '../claude-plan.js';
import { errorNotice, fill, h, toast } from '../dom.js';
import { mark, t, tParts } from '../i18n.js';

/** Providers people can pick without knowing an address. `keys` and `models` are their own pages. */
const PROVIDERS = [
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keys: 'https://platform.openai.com/api-keys',
    models: 'https://platform.openai.com/docs/models',
  },
  {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    keys: 'https://console.groq.com/keys',
    models: 'https://console.groq.com/docs/models',
  },
  {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keys: 'https://openrouter.ai/keys',
    models: 'https://openrouter.ai/models',
  },
  { name: mark('Another one'), baseUrl: null },
];

const outside = (href, label) => h('a', { href, target: '_blank', rel: 'noopener' }, label);

function connected() {
  toast(t('Your AI model is connected.'));
  // Draws the page again, with this step done. Someone who moved on is left where they are.
  if (location.hash.startsWith('#/setup')) dispatchEvent(new Event('hashchange'));
}

/** Runs `work` with the button busy; `fail` draws what went wrong. */
async function busy(button, work, fail) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = t('Connecting…');
  try {
    await work();
    connected();
  } catch (error) {
    fail(error);
    button.disabled = false;
    button.textContent = label;
  }
}

function keyForm(showClaude) {
  const provider = h(
    'select',
    null,
    PROVIDERS.map((p, i) => h('option', { value: String(i) }, t(p.name))),
  );
  const address = h('input', { type: 'url', placeholder: 'https://…/v1' });
  const addressField = h('label', { class: 'field' }, h('span', null, t('API address')), address);
  const key = h('input', { type: 'password', autocomplete: 'new-password', required: true });
  const model = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, required: true });
  const keyHelp = h('span', { class: 'help' });
  const modelHelp = h('span', { class: 'help' });
  const feedback = h('div');
  const submit = h('button', { type: 'submit', class: 'primary' }, t('Connect'));

  function pick() {
    const p = PROVIDERS[Number(provider.value)];
    const own = !p.baseUrl;
    addressField.hidden = !own;
    address.required = own;
    // A model on the person's own computer needs no key.
    key.required = !own;
    fill(
      keyHelp,
      own ? t('Leave empty for a local server.') : outside(p.keys, t('Get a key from {name}', { name: p.name })),
      own ? null : ` ${t('It is stored on this computer only.')}`,
    );
    fill(modelHelp, own ? t('As the provider writes it.') : outside(p.models, t('See the names')));
  }
  provider.addEventListener('change', pick);
  pick();

  async function connect() {
    const baseUrl = PROVIDERS[Number(provider.value)].baseUrl ?? address.value.trim();
    const body = { baseUrl, model: model.value.trim(), apiKey: key.value.trim() || undefined };
    const { llm } = await api.getSettings();
    const before = llm.models.find((m) => m.baseUrl === baseUrl.replace(/\/+$/, '') && m.model === body.model);
    const saved = before ? await api.updateModel(before.id, body) : await api.addModel(body);
    try {
      await api.testModel(saved.id);
    } catch (error) {
      // Only models that answer are kept.
      if (!before) await api.deleteModel(saved.id);
      throw error;
    }
    await api.putSettings({ llm: { slots: { cheap: saved.id } } });
  }

  return h(
    'form',
    {
      class: 'stack',
      onsubmit: (event) => {
        event.preventDefault();
        fill(feedback);
        busy(submit, connect, (error) =>
          fill(
            feedback,
            claudeProblem(error) === 'no-bridge'
              ? h(
                  'p',
                  { class: 'notice error', role: 'alert' },
                  t('Nothing answered at that address. Check it, and your internet connection.'),
                )
              : errorNotice(error),
          ),
        );
      },
    },
    h(
      'div',
      { class: 'two' },
      h('label', { class: 'field' }, h('span', null, t('Provider')), provider),
      h('label', { class: 'field' }, h('span', null, t('Model')), model, modelHelp),
    ),
    addressField,
    h('label', { class: 'field' }, h('span', null, t('API key')), key, keyHelp),
    feedback,
    h('div', { class: 'row' }, submit),
    h(
      'p',
      { class: 'help claudeoffer' },
      tParts("Don't have an API key? {claude}.", {
        claude: h(
          'button',
          { type: 'button', class: 'linklike', onclick: showClaude },
          t('Use your Claude subscription with the Claude bridge'),
        ),
      }),
    ),
  );
}

function claudeForm(showKey) {
  const feedback = h('div', { role: 'status' });
  const connect = h(
    'button',
    {
      type: 'button',
      class: 'primary',
      disabled: true,
      onclick: () => {
        fill(feedback, h('p', { class: 'help' }, t('Asking Claude for a first answer. This can take half a minute.')));
        busy(connect, useClaudePlan, (error) => {
          const problem = claudeProblem(error);
          if (problem === 'not-installed') locator.look();
          fill(
            feedback,
            !problem
              ? errorNotice(error)
              : h(
                  'p',
                  { class: 'notice error', role: 'alert' },
                  problem === 'not-installed'
                    ? t('Claude Code was not found when it was needed. Check its location above.')
                    : problem === 'signed-out'
                      ? t(
                          'Claude Code is not signed in. Open it once, sign in with your Claude account, then try again.',
                        )
                      : t(
                          'The Claude bridge did not start. Open the app from its own window (Job matches), which starts it, then try again.',
                        ),
                ),
          );
        });
      },
    },
    t('Connect'),
  );
  const locator = claudeLocator((found) => (connect.disabled = !found));
  return h(
    'div',
    { class: 'stack' },
    h(
      'p',
      { class: 'help' },
      tParts(
        'The Claude bridge lets the app use your Claude subscription through {program}, a free program from Anthropic. What the app asks counts toward your plan’s limits.',
        { program: claudeSetupLink('Claude Code') },
      ),
    ),
    locator.el,
    feedback,
    h(
      'div',
      { class: 'row' },
      connect,
      h('button', { type: 'button', class: 'quiet', onclick: showKey }, t('Use an API key instead')),
    ),
  );
}

export function modelStep() {
  const host = h('div', { class: 'setupform' });
  const showKey = () => fill(host, keyForm(showClaude));
  // Claude Code is looked for only once someone chooses it.
  const showClaude = () => fill(host, claudeForm(showKey));
  showKey();
  return host;
}
