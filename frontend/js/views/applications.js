// The stages of an application. Applications are listed in the Applied list of Matches.
import { h } from '../dom.js';
import { t, mark } from '../i18n.js';

/** The second of each pair is English: pass it through t() where it is shown. */
export const STAGES = [
  ['applied', mark('Waiting for a reply')],
  ['replied', mark('They replied')],
  ['interview', mark('Interview')],
  ['offer', mark('Offer')],
  ['rejected', mark('Rejected')],
];

export function stageSelect(value, onChange) {
  const select = h(
    'select',
    { 'aria-label': t('Stage'), value },
    STAGES.map(([v, label]) => h('option', { value: v }, t(label))),
  );
  select.addEventListener('change', () => onChange(select.value));
  return select;
}
