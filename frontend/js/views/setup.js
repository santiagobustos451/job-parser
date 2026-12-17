import { h } from '../dom.js';
import { setupProgress } from '../setup-steps.js';

export function render(root, { health }) {
  const { steps, done, total, next, ready } = setupProgress(health);

  root.append(
    h(
      'div',
      { class: 'page setup' },
      h('h1', null, done === 0 ? 'Welcome to Job matches' : ready ? 'You are set up' : 'Almost there'),
      h(
        'p',
        { class: 'lead' },
        done === 0
          ? 'It searches the job boards for you every day, keeps the jobs that fit what you want, ranks them against your CV, and helps you write each application. Everything stays on this computer.'
          : ready
            ? 'Everything is in place. Run a search to see your first matches.'
            : 'Each step is done once. After that, finding new jobs takes one click.',
      ),
      h(
        'p',
        { class: 'setupcount', role: 'status' },
        h('progress', { value: done, max: total - 1, 'aria-label': 'Setup steps done' }),
        ready ? 'All set. One thing left: your first search.' : `${done} of ${total} done`,
      ),
      h(
        'ol',
        { class: 'steps' },
        steps.map((step) => {
          const current = step === next;
          // A step waits until the ones before it are done: each one needs the last.
          const waiting = !step.done && !current;
          return h(
            'li',
            { class: step.done ? 'done' : current ? 'current' : 'waiting', 'aria-current': current ? 'step' : null },
            h('div', null, h('div', { class: 'what' }, step.what), h('div', { class: 'help' }, step.why)),
            waiting
              ? h('span', { class: 'help' }, 'After the step before')
              : h('a', { class: current ? 'btn primary' : 'btn', href: step.href }, step.done ? 'Change' : step.cta),
          );
        }),
      ),
      h(
        'p',
        { class: 'help' },
        'Stuck? The ',
        h('a', { href: 'practice/checklist.html' }, 'manual'),
        ' explains every page.',
      ),
    ),
  );
}
