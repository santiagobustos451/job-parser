import { h } from '../dom.js';

export function render(root, { health }) {
  const s = health.setup;
  const steps = [
    {
      done: s.llmCheapConfigured,
      what: 'Connect an AI model',
      why: 'A low-cost model suggests search settings and rates how well each job fits you.',
      href: '#/settings',
      cta: 'Open settings',
    },
    {
      done: s.profileLoaded,
      what: 'Build your profile',
      why: 'Add an old CV, links or notes, and the AI turns them into your profile with a few questions. It is used to rate jobs and to write applications.',
      href: '#/profile',
      cta: 'Build profile',
    },
    {
      done: s.targetCount > 0,
      what: 'Describe the jobs you want',
      why: 'Say what roles you are after and where you can work. You can add several.',
      href: '#/targets',
      cta: 'Add a target job',
    },
    {
      done: false,
      what: 'Run your first search',
      why: 'The app scrapes job boards and ranks what it finds.',
      href: '#/search',
      cta: 'Go to search',
    },
  ];
  const ready = steps.slice(0, 3).every((step) => step.done);

  root.append(
    h(
      'div',
      { class: 'page' },
      h('h1', null, 'Set up in four steps'),
      h(
        'p',
        { class: 'lead' },
        ready
          ? 'Everything is in place. Run a search to see your first matches.'
          : 'Finish these steps once, then searching takes one click.',
      ),
      h(
        'ol',
        { class: 'steps' },
        steps.map((step, i) =>
          h(
            'li',
            { class: step.done ? 'done' : '' },
            h('div', null, h('div', { class: 'what' }, step.what), h('div', { class: 'help' }, step.why)),
            i === 3 && !ready
              ? null
              : h('a', { class: step.done || i === 3 ? 'btn' : 'btn', href: step.href }, step.done ? 'Edit' : step.cta),
          ),
        ),
      ),
    ),
  );
}
