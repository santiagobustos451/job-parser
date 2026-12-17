// "Where is Claude Code?": looks for the program, and when it is nowhere helps install it or point to it.
// Used by the first setup step and by Settings > Add a model.
import { api } from './api.js';
import { errorNotice, fill, h } from './dom.js';
import { t, tParts } from './i18n.js';

const SETUP = 'https://code.claude.com/docs/en/setup';

export const claudeSetupLink = (label) => h('a', { href: SETUP, target: '_blank', rel: 'noopener' }, label);

/** An element that looks at once. `onChange(found)` runs each time it has looked. */
export function claudeLocator(onChange = () => {}) {
  const host = h('div', { class: 'stack', role: 'status' }, h('p', { class: 'help' }, t('Looking for Claude Code…')));

  function drawFound(state) {
    fill(
      host,
      h(
        'p',
        { class: 'help' },
        tParts('{check} Claude Code is at {path}', {
          check: h('strong', null, '✓'),
          path: h('code', { style: 'overflow-wrap:anywhere' }, state.path),
        }),
        ' ',
        h('button', { type: 'button', class: 'quiet', onclick: () => drawMissing(state, true) }, t('Change')),
      ),
    );
  }

  function drawMissing(state, changing = false) {
    const feedback = h('div');
    const path = h('input', {
      type: 'text',
      spellcheck: false,
      autocomplete: 'off',
      placeholder: state.windows ? 'C:\\Users\\…\\claude.exe' : '/home/…/claude',
    });
    const check = h(
      'button',
      {
        type: 'button',
        onclick: async () => {
          check.disabled = true;
          try {
            // Nothing typed: it may have been installed just now, so look again.
            const now = path.value.trim() ? await api.setClaudeCode(path.value) : await api.claudeCode();
            if (now.found) {
              drawFound(now);
              onChange(true);
              return;
            }
            fill(feedback, h('p', { class: 'notice' }, t('Still not found. Paste its location above.')));
          } catch (error) {
            fill(
              feedback,
              error.code === 'claude_not_found'
                ? h('p', { class: 'notice error', role: 'alert' }, t('Claude Code is not at that location.'))
                : errorNotice(error),
            );
          }
          check.disabled = false;
        },
      },
      t('Check'),
    );
    const where = h('code', null, state.windows ? 'where.exe claude' : 'which claude');
    fill(
      host,
      changing
        ? null
        : h(
            'p',
            { class: 'help' },
            tParts(
              'Claude Code was not found on this computer. {install}, open it once to sign in with your Claude account, then press Check.',
              { install: claudeSetupLink(t('Install it')) },
            ),
          ),
      h(
        'label',
        { class: 'field' },
        h('span', null, changing ? t('Location of Claude Code') : t('Already installed? Paste its location')),
        path,
        h('span', { class: 'help' }, tParts('To find it, type {command} in a terminal.', { command: where })),
      ),
      h('div', { class: 'row' }, check),
      feedback,
    );
  }

  async function look() {
    try {
      const state = await api.claudeCode();
      if (state.found) drawFound(state);
      else drawMissing(state);
      onChange(state.found);
    } catch (error) {
      fill(host, errorNotice(error));
    }
  }
  look();
  return { el: host, look };
}
