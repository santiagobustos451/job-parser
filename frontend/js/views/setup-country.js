// The first setup step: the country the person lives in, and the job boards to search.
import { api } from '../api.js';
import { cityInput, countrySelect, covers, guessCountry } from '../countries.js';
import { errorNotice, fill, h, toast } from '../dom.js';
import { mark, t } from '../i18n.js';

/** What each board brings, so the choice means something to someone who has never heard of it. */
const HINTS = {
  linkedin: mark('Jobs in every country. No account needed.'),
  'linkedin-account': mark('Searches with your own LinkedIn account, in a browser window you sign in to.'),
  indeed: mark('Jobs in your country.'),
  computrabajo: mark('Jobs in your country. Opens a browser window while it searches.'),
  bumeran: mark('Jobs in your country. Opens a browser window while it searches.'),
  getonbrd: mark('Tech jobs in Latin America.'),
  himalayas: mark('Remote jobs, mostly in tech.'),
  remotive: mark('Remote jobs, mostly in tech.'),
  remoteok: mark('Remote jobs, mostly in tech.'),
  weworkremotely: mark('Remote jobs, mostly in tech.'),
  'company-boards': mark('Careers pages of companies you list under Settings.'),
};
/** Boards that need something more from the person first, so they start switched off. */
const NEEDS_MORE = new Set(['linkedin-account', 'company-boards']);

export function countryStep() {
  const host = h('div', { class: 'setupform' });
  const feedback = h('div');

  async function draw() {
    const { countries, search, supportedPlatforms } = await api.getSettings();
    const select = countrySelect(countries, guessCountry(countries)?.name);
    const city = cityInput(search.city);
    city.required = true;
    const submit = h('button', { type: 'submit', class: 'primary' }, t('Continue'));
    const boards = supportedPlatforms.map((p) => ({
      ...p,
      box: h('input', { type: 'checkbox', checked: p.available && !NEEDS_MORE.has(p.id) }),
      row: null,
    }));
    for (const b of boards) {
      b.box.disabled = !b.available;
      b.row = h(
        'label',
        { class: 'boardpick' },
        b.box,
        h(
          'span',
          null,
          h('strong', null, b.label),
          b.available
            ? HINTS[b.id] && h('span', { class: 'help' }, t(HINTS[b.id]))
            : h('span', { class: 'help' }, b.reason),
        ),
      );
    }
    const list = h('div', { class: 'boardpicks' });
    /** Only the boards with jobs in the chosen country are offered. */
    function drawBoards() {
      const here = boards.filter((b) => covers(b, countries, select.value));
      fill(
        list,
        here.map((b) => b.row),
      );
    }
    select.addEventListener('change', drawBoards);
    drawBoards();

    async function save() {
      const country = select.value;
      const platforms = boards.filter((b) => b.box.checked && covers(b, countries, country)).map((b) => b.id);
      if (platforms.length === 0) throw new Error(t('Choose at least one job board.'));
      await api.putSettings({ search: { country, city: city.value.trim(), platforms } });
      toast(t('Your country and job boards are saved.'));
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
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'field' }, h('span', null, t('Country')), select),
          h('label', { class: 'field' }, h('span', null, t('City')), city),
        ),
        h(
          'span',
          { class: 'help' },
          t('Office and hybrid jobs are looked for in your city. You can add other places for each target job.'),
        ),
        h(
          'fieldset',
          null,
          h('span', { class: 'field-title' }, t('Job boards to search')),
          h('span', { class: 'help' }, t('Untick the ones you do not want. You can change them later under Settings.')),
          list,
        ),
        feedback,
        h('div', { class: 'row' }, submit),
      ),
    );
  }

  draw().catch((error) => fill(host, errorNotice(error)));
  return host;
}
