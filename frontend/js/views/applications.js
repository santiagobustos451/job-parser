// The stages of an application. Applications are listed in the Applied list of Matches.
import { h } from '../dom.js';

export const STAGES = [
  ['applied', 'Waiting for a reply'],
  ['replied', 'They replied'],
  ['interview', 'Interview'],
  ['offer', 'Offer'],
  ['rejected', 'Rejected'],
];

export function stageSelect(value, onChange) {
  const select = h(
    'select',
    { 'aria-label': 'Stage', value },
    STAGES.map(([v, label]) => h('option', { value: v }, label)),
  );
  select.addEventListener('change', () => onChange(select.value));
  return select;
}
