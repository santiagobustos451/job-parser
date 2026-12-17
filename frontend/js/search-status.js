// What the latest search is doing or did, in words. Used by the side menu and the Search page.
import { formatDate } from './dom.js';

const startOf = (run) => new Date(`${run.startedAt.replace(' ', 'T')}Z`);

/** "today 20:13", "yesterday 9:05" or a date. */
export function whenText(date) {
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const days = Math.ceil((midnight - date) / 86400000);
  return days <= 0 ? `today ${time}` : days === 1 ? `yesterday ${time}` : formatDate(date.toISOString());
}

/** Jobs saved for the first time by a search. */
export const newJobs = (run) => Object.values(run.progress.targets ?? {}).reduce((sum, t) => sum + t.inserted, 0);

/** What a running search is doing now. */
export function progressText(run) {
  const p = run.progress;
  const targets = Object.values(p.targets ?? {});
  const rated = targets.filter((t) => t.state === 'done' || t.state === 'failed').length;
  if (p.scrape && p.boards && p.boards.done < p.boards.total) {
    return `Searching: ${p.boards.done} of ${p.boards.total} job boards done`;
  }
  // Searches started before the boards were counted.
  if (p.scrape && !p.boards && !(p.sources ?? []).length) return 'Searching the job boards';
  return `Rating jobs: ${rated} of ${targets.length} targets done`;
}

/** The result of a finished search in one sentence. */
export function resultText(run) {
  const p = run.progress;
  if (run.state === 'failed') return 'The search failed.';
  if (p.scrape === false) {
    const rated = Object.values(p.targets ?? {}).reduce((sum, t) => sum + t.llmScored, 0);
    if (rated === 0) return 'Your saved jobs were scored again. None needed a new AI rating.';
    return `${rated} saved ${rated === 1 ? 'job was' : 'jobs were'} rated.`;
  }
  const found = newJobs(run);
  const bad = (p.sources ?? []).filter((s) => ['blocked', 'failed'].includes(s.status)).length;
  return `${found} new ${found === 1 ? 'job' : 'jobs'}.${bad ? ` ${bad} job ${bad === 1 ? 'board' : 'boards'} had problems.` : ''}`;
}

/** Two short lines for the side menu. */
export function menuText(run) {
  if (run.state === 'running') return ['Search running', progressText(run).replace(/^\w+: /, '')];
  const when = whenText(startOf(run));
  if (run.state === 'failed') return [`Last search: ${when}`, 'It failed'];
  return [`Last search: ${when}`, resultText(run).replace(/\.$/, '')];
}
