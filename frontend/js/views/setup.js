import { h } from '../dom.js';
import { t, tParts } from '../i18n.js';
import { setupProgress } from '../setup-steps.js';
import { countryStep } from './setup-country.js';
import { modelStep } from './setup-model.js';

/** Steps that are done right on this page; the others have their own. */
const FORMS = { country: countryStep, model: modelStep };

export function render(root, { health }) {
  const { steps, done, total, next, ready } = setupProgress(health);

  root.append(
    h(
      'div',
      { class: 'page setup' },
      h('h1', null, done === 0 ? t('Welcome to Job matches') : ready ? t('You are set up') : t('Almost there')),
      h(
        'p',
        { class: 'lead' },
        done === 0
          ? t(
              'It searches the job boards for you every day, keeps the jobs that fit what you want, ranks them against your CV, and helps you write each application. Everything stays on this computer.',
            )
          : ready
            ? t('Everything is in place. Run a search to see your first matches.')
            : t('Each step is done once. After that, finding new jobs takes one click.'),
      ),
      h(
        'p',
        { class: 'setupcount', role: 'status' },
        h('progress', { value: done, max: total - 1, 'aria-label': t('Setup steps done') }),
        ready ? t('All set. One thing left: your first search.') : t('{done} of {total} done', { done, total }),
      ),
      h(
        'ol',
        { class: 'steps' },
        steps.map((step) => {
          const current = step === next;
          // A step waits until the ones before it are done: each one needs the last.
          const waiting = !step.done && !current;
          const form = current && step.form ? FORMS[step.form]() : null;
          return h(
            'li',
            {
              class: step.done ? 'done' : form ? 'current withform' : current ? 'current' : 'waiting',
              'aria-current': current ? 'step' : null,
            },
            h(
              'div',
              null,
              h('div', { class: 'what' }, step.what),
              h('div', { class: 'help' }, step.why),
              form,
              step.tips && !step.done
                ? h(
                    'details',
                    { class: 'setuptips', open: current },
                    h('summary', null, t('How to make it good')),
                    h(
                      'div',
                      { class: 'tiplist' },
                      step.tips.map((tip) => h('p', null, tip)),
                    ),
                  )
                : null,
            ),
            form
              ? null
              : waiting
                ? h('span', { class: 'help' }, t('After the step before'))
                : h(
                    'div',
                    null,
                    h(
                      'a',
                      { class: current ? 'btn primary' : 'btn', href: step.href },
                      step.done ? t('Change') : step.cta,
                    ),
                  ),
          );
        }),
      ),
      h(
        'p',
        { class: 'help' },
        tParts('Stuck? The {manual} explains every page.', {
          manual: h('a', { href: 'practice/checklist.html' }, t('manual')),
        }),
      ),
    ),
  );
}
