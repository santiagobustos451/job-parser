import { claudeProblem, useClaudePlan } from '../claude-plan.js';
import { errorNotice, fill, h, toast } from '../dom.js';
import { t, tParts } from '../i18n.js';
import { setupProgress } from '../setup-steps.js';

const INSTALL = 'https://claude.com/claude-code';

/** What to do about it, in the person's words. */
function claudeHelp(error) {
  const problem = claudeProblem(error);
  if (!problem) return errorNotice(error);
  const site = h('a', { href: INSTALL, target: '_blank', rel: 'noopener' }, t('Claude Code'));
  return h(
    'p',
    { class: 'notice error', role: 'alert', style: 'margin-top:8px' },
    problem === 'not-installed'
      ? tParts('{site} is not installed on this computer. Install it, sign in with your Claude plan, then try again.', {
          site,
        })
      : problem === 'signed-out'
        ? tParts('{site} is not signed in. Open it once, sign in with your Claude plan, then try again.', { site })
        : t(
            'The connection to Claude did not start. Open the app from its own window (Job matches), which starts it, then try again.',
          ),
  );
}

/** The suggestion in the first step: connect the person's Claude plan without leaving the page. */
function claudeOffer() {
  const feedback = h('div', { role: 'status' });
  const button = h(
    'button',
    {
      type: 'button',
      class: 'primary',
      onclick: async () => {
        button.disabled = true;
        button.textContent = t('Connecting…');
        fill(
          feedback,
          h('span', { class: 'help' }, t('Asking Claude for a first answer. This can take half a minute.')),
        );
        try {
          await useClaudePlan();
          toast(t('Your AI model is connected.'));
          // Draws the page again, with this step done.
          if (button.isConnected) dispatchEvent(new Event('hashchange'));
        } catch (error) {
          fill(feedback, claudeHelp(error));
          button.disabled = false;
          button.textContent = t('Use my Claude plan');
        }
      },
    },
    t('Use my Claude plan'),
  );
  return { button, feedback };
}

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
          const offer = current && step.claude ? claudeOffer() : null;
          return h(
            'li',
            { class: step.done ? 'done' : current ? 'current' : 'waiting', 'aria-current': current ? 'step' : null },
            h(
              'div',
              null,
              h('div', { class: 'what' }, step.what),
              h('div', { class: 'help' }, step.why),
              offer?.feedback,
            ),
            waiting
              ? h('span', { class: 'help' }, t('After the step before'))
              : h(
                  'div',
                  { class: 'stack' },
                  offer?.button,
                  h(
                    'a',
                    { class: current && !offer ? 'btn primary' : 'btn', href: step.href },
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
