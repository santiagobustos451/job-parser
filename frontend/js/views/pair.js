// Another device on the home network opens the app: it types the pairing code once.
import { api } from '../api.js';
import { errorNotice, fill, h } from '../dom.js';
import { t } from '../i18n.js';

export function render(root) {
  const code = h('input', {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: false,
    placeholder: 'XXXX-XXXX',
    required: true,
  });
  const feedback = h('div');
  const submit = h('button', { type: 'submit', class: 'primary' }, t('Open the app'));

  async function pair(event) {
    event.preventDefault();
    submit.disabled = true;
    fill(feedback);
    try {
      await api.pairDevice(code.value);
      location.reload();
    } catch (error) {
      fill(feedback, errorNotice(error));
      submit.disabled = false;
    }
  }

  fill(
    root,
    h(
      'div',
      { class: 'page' },
      h('h1', null, t('Open the app on this device')),
      h(
        'section',
        { class: 'block' },
        h(
          'p',
          { class: 'help' },
          t(
            'Type the pairing code shown on the computer, in Settings under Other devices. This device then stays signed in.',
          ),
        ),
        h(
          'form',
          { class: 'stack', onsubmit: pair },
          h('label', { class: 'field' }, h('span', null, t('Pairing code')), code),
          h('div', { class: 'row' }, submit),
        ),
        feedback,
      ),
    ),
  );
  code.focus();
}
