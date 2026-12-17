// The first-run steps, in order. The Setup page draws them and the menu says which one is next.

import { t } from './i18n.js';

/** @param {{setup: {llmCheapConfigured: boolean, profileLoaded: boolean, targetCount: number}}} health */
export function setupSteps(health) {
  const s = health.setup;
  return [
    {
      done: s.llmCheapConfigured,
      what: t('Connect an AI model'),
      why: t(
        'It reads your CV, rates how well each job fits you and writes your applications. Do you have a Claude plan? The app can use it through Claude Code, with no key. A key from another provider works too, and some are free.',
      ),
      href: '#/settings',
      cta: t('Use another model'),
      claude: true,
      finished: t('Your AI model is connected.'),
    },
    {
      done: s.profileLoaded,
      what: t('Build your profile'),
      why: t(
        'Drop in an old CV, a link or a few notes. The AI turns them into your profile and asks about what is missing. Nothing you add is kept except the profile you save.',
      ),
      href: '#/profile',
      cta: t('Build my profile'),
      finished: t('Your profile is saved.'),
    },
    {
      done: s.targetCount > 0,
      what: t('Say what jobs you want'),
      why: t(
        'Describe a role in your own words and where you can work. The app turns it into search words and rules, and you can have several.',
      ),
      href: '#/targets',
      cta: t('Add a target job'),
      finished: t('Your first target job is saved.'),
    },
    {
      done: false,
      last: true,
      what: t('Run your first search'),
      why: t(
        'The app reads the job boards, keeps what fits your targets and ranks it. The first search takes a while; you can leave it running.',
      ),
      href: '#/search',
      cta: t('Go to Search'),
    },
  ];
}

/** How many of the steps that are kept track of are done, and the first one that is not. */
export function setupProgress(health) {
  const steps = setupSteps(health);
  const tracked = steps.filter((step) => !step.last);
  const done = tracked.filter((step) => step.done).length;
  return { steps, done, total: steps.length, next: steps.find((step) => !step.done), ready: done === tracked.length };
}
