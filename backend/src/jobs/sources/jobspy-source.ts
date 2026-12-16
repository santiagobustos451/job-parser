import { fetchJobs, supportedSites } from '../jobspy.ts';
import type { JobSource } from '../source.ts';

function label(site: string): string {
  return site.charAt(0).toUpperCase() + site.slice(1);
}

/** Boards with a source of their own in this folder. */
const OWN_SOURCES = new Set(['linkedin']);

/** One source per JobSpy site, so each board is selectable on its own. */
export function createJobspySources(): JobSource[] {
  return supportedSites
    .filter((site) => !OWN_SOURCES.has(site))
    .map((site) => ({
      id: site,
      label: label(site),
      needsBrowser: false,
      // Indeed's local sites are mostly in the local language.
      queryLanguages: site === 'indeed' ? ['es', 'base'] : ['base'],
      availability: async () => ({ ok: true }),
      fetch: (request, ctx) =>
        fetchJobs(request, {
          sites: [site],
          resultsWanted: ctx.settings.resultsWanted,
          hoursOld: ctx.settings.hoursOld,
          country: ctx.settings.country,
        }),
    }));
}
