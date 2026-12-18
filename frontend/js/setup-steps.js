// The first-run steps, in order. The Setup page draws them and the menu says which one is next.

import { t } from './i18n.js';

/** @param {{setup: {countryChosen: boolean, llmCheapConfigured: boolean, profileLoaded: boolean, targetCount: number, searched: boolean}}} health */
export function setupSteps(health) {
  const s = health.setup;
  return [
    {
      done: s.countryChosen,
      what: t('Say where you live and where to look'),
      why: t(
        'Your country decides which job boards and offices are within reach, and the currency you are paid in. Then pick the job boards to search. You say which places you want to work in later.',
      ),
      href: '#/settings',
      form: 'country',
      finished: t('Your country and job boards are saved.'),
    },
    {
      done: s.llmCheapConfigured,
      what: t('Connect an AI model'),
      why: t(
        'It reads your CV, rates how well each job fits you and writes your applications. Paste an API key from an AI provider; some are free.',
      ),
      href: '#/settings',
      cta: t('Connect a model'),
      form: 'model',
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
      tips: [
        t(
          'Put in everything, not only jobs: side projects, freelance work, teaching, volunteering. The profile is a pool; each application takes only what fits the job.',
        ),
        t(
          'Give each job a few short lines, one thing you did per line, with numbers where you have them: people served, time saved, team size, results.',
        ),
        t(
          'Name the tools and methods inside those lines, and group your skills by kind (tools, languages, people skills).',
        ),
        t('Write a one-line headline that says what you are and what you are aiming for.'),
        t('Give each language an honest level, like B2 or C1. Forms and job ads ask for it.'),
      ],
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
      tips: [
        t(
          'Make one target per kind of job, and have several. Include jobs you could land soon, not only the one you most want.',
        ),
        t(
          'Describe each one in two or three sentences: the role, your level, what you would like in it and what you do not want (sales, night shifts, senior roles).',
        ),
        t(
          'Check the job titles it keeps. Ads name the same job in many ways, in English and in Spanish, so a long list (15 to 30) finds much more.',
        ),
        t('Add words to leave out, like senior, lead or sales. The more you add, the cleaner your matches.'),
        t('Leave remote work open for the regions you can work from, and add your city for office jobs.'),
        t('Once matches come in, mark the ones you like and skip the rest: the ranking learns from it.'),
      ],
      finished: t('Your first target job is saved.'),
    },
    {
      done: !!s.searched,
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

/**
 * How many of the steps that are kept track of are done, and the first one that is not.
 * `ready`: everything a search needs is in place. `complete`: a search was started too, so the steps can go.
 */
export function setupProgress(health) {
  const steps = setupSteps(health);
  const tracked = steps.filter((step) => !step.last);
  const done = tracked.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  return { steps, done, total: steps.length, next, ready: done === tracked.length, complete: !next };
}
