import { api } from '../api.js';
import { errorNotice, fill, formatDate, h, toast } from '../dom.js';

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

export async function render(root) {
  const page = h('div', { class: 'page' });
  root.append(page);
  const body = h('div', { class: 'stack' });
  fill(page, h('h1', null, 'Applications'), body);

  let items;
  try {
    items = await api.applications();
  } catch (error) {
    fill(body, errorNotice(error));
    return;
  }

  const filter = h(
    'select',
    { 'aria-label': 'Show' },
    h('option', { value: '' }, 'All stages'),
    STAGES.map(([v, label]) => h('option', { value: v }, label)),
  );
  const table = h('div');

  async function setStage(item, stage) {
    try {
      Object.assign(item, await api.patchApplication(item.jobId, { stage }));
      toast('Saved');
    } catch (error) {
      toast(error.message, 'error');
    }
    draw();
  }

  function draw() {
    const rows = items.filter((i) => !filter.value || i.stage === filter.value);
    if (rows.length === 0) {
      fill(
        table,
        h(
          'p',
          { class: 'help' },
          items.length
            ? 'No applications at this stage.'
            : 'None yet. Mark a job as "Applied" in Matches and it shows up here.',
        ),
      );
      return;
    }
    fill(
      table,
      h(
        'table',
        null,
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            ['Applied', 'Job', 'Company', 'Stage', 'Notes'].map((l) => h('th', null, l)),
          ),
        ),
        h(
          'tbody',
          null,
          rows.map((item) =>
            h(
              'tr',
              null,
              h('td', null, formatDate(item.appliedOn)),
              h('td', null, h('a', { href: `#/matches?job=${item.jobId}` }, item.title)),
              h('td', null, item.company ?? 'Not listed'),
              h(
                'td',
                null,
                stageSelect(item.stage, (stage) => setStage(item, stage)),
              ),
              h('td', null, item.notes),
            ),
          ),
        ),
      ),
    );
  }

  filter.addEventListener('change', draw);
  fill(body, h('div', { class: 'row' }, filter), table);
  draw();
}
