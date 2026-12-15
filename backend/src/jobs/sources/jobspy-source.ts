import { fetchJobs, supportedSites } from '../jobspy.ts';
import type { JobSource } from '../source.ts';

function label(site: string): string {
  return site.charAt(0).toUpperCase() + site.slice(1);
}

/** One source per JobSpy site, so each board is selectable on its own. */
export function createJobspySources(): JobSource[] {
  return supportedSites.map((site) => ({
    id: site,
    label: label(site),
    needsBrowser: false,
    queryLanguages: ['base'],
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
