// What the latest search is doing or did, in words. Used by the side menu and the Search page.
import { formatDate } from './dom.js';
import { locale, t, tn } from './i18n.js';

const startOf = (run) => new Date(`${run.startedAt.replace(' ', 'T')}Z`);

/** "today 20:13", "yesterday 9:05" or a date. */
export function whenText(date) {
  const time = date.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const days = Math.ceil((midnight - date) / 86400000);
  return days <= 0
    ? t('today {time}', { time })
    : days === 1
      ? t('yesterday {time}', { time })
      : formatDate(date.toISOString());
}

/** Jobs saved for the first time by a search. */
export const newJobs = (run) => Object.values(run.progress.targets ?? {}).reduce((sum, t) => sum + t.inserted, 0);

/** What a running search is doing now. */
export function progressText(run) {
  const p = run.progress;
  const targets = Object.values(p.targets ?? {});
  const rated = targets.filter((t) => t.state === 'done' || t.state === 'failed').length;
  if (p.scrape && p.boards && p.boards.done < p.boards.total) {
    return t('Searching: {done} of {total} job boards done', { done: p.boards.done, total: p.boards.total });
  }
  // Searches started before the boards were counted.
  if (p.scrape && !p.boards && !(p.sources ?? []).length) return t('Searching the job boards');
  return t('Rating jobs: {done} of {total} targets done', { done: rated, total: targets.length });
}

/** The result of a finished search in one sentence. */
export function resultText(run) {
  const p = run.progress;
  if (run.state === 'failed') return t('The search failed.');
  if (p.scrape === false) {
    const rated = Object.values(p.targets ?? {}).reduce((sum, t) => sum + t.llmScored, 0);
    if (rated === 0) return t('Your saved jobs were scored again. None needed a new AI rating.');
    return tn(rated, '{n} saved job was rated.', '{n} saved jobs were rated.');
  }
  const found = newJobs(run);
  const bad = (p.sources ?? []).filter((s) => ['blocked', 'failed'].includes(s.status)).length;
  const jobs = tn(found, '{n} new job.', '{n} new jobs.');
  return bad ? `${jobs} ${tn(bad, '{n} job board had problems.', '{n} job boards had problems.')}` : jobs;
}

/** Two short lines for the side menu. */
export function menuText(run) {
  if (run.state === 'running') return [t('Search running'), progressText(run).replace(/^[^:]+: /, '')];
  const when = whenText(startOf(run));
  if (run.state === 'failed') return [t('Last search: {when}', { when }), t('It failed')];
  return [t('Last search: {when}', { when }), resultText(run).replace(/\.$/, '')];
}
