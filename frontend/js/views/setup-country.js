// The first setup step: the country the person lives in.
import { api } from '../api.js';
import { countrySelect, covers, guessCountry } from '../countries.js';
import { errorNotice, fill, h, toast } from '../dom.js';
import { t } from '../i18n.js';

export function countryStep() {
  const host = h('div', { class: 'setupform' });
  const feedback = h('div');

  async function draw() {
    const { countries, search, supportedPlatforms } = await api.getSettings();
    const select = countrySelect(countries, guessCountry(countries)?.name);
    const submit = h('button', { type: 'submit', class: 'primary' }, t('Continue'));

    async function save() {
      const country = select.value;
      // Boards without jobs there are switched off; LinkedIn has jobs everywhere.
      const boards = supportedPlatforms.filter((p) => search.platforms.includes(p.id) && covers(p, countries, country));
      const platforms = boards.length > 0 ? boards.map((p) => p.id) : ['linkedin'];
      await api.putSettings({ search: { country, platforms } });
      toast(t('Your country is saved.'));
      // Draws the page again, with this step done. Someone who moved on is left where they are.
      if (location.hash.startsWith('#/setup')) dispatchEvent(new Event('hashchange'));
    }

    fill(
      host,
      h(
        'form',
        {
          class: 'stack',
          onsubmit: async (event) => {
            event.preventDefault();
            submit.disabled = true;
            fill(feedback);
            try {
              await save();
            } catch (error) {
              fill(feedback, errorNotice(error));
              submit.disabled = false;
            }
          },
        },
        h('label', { class: 'field' }, h('span', null, t('Country')), select),
        feedback,
        h('div', { class: 'row' }, submit),
      ),
    );
  }

  draw().catch((error) => fill(host, errorNotice(error)));
  return host;
}
