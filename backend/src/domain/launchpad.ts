// Ready-made search links per board, for the user's own browsing (assisted capture).
import { sweepRequest } from '../runs/search-run.ts';
import type { Target } from '../types/target.ts';
import { countryFor, searchUrl } from '../jobs/sources/computrabajo-parse.ts';

export type LaunchLink = {
  board: 'linkedin' | 'indeed' | 'computrabajo' | 'bumeran';
  query: string;
  /** A city, or "Remote". */
  location: string;
  url: string;
};

function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const q = encodeURIComponent;

/**
 * One link per board, search word and place, newest first and limited to the
 * search window. Words go to boards in the languages they answer best.
 */
export function launchLinks(
  targets: Target[],
  country: string,
  hoursOld: number,
): LaunchLink[] {
  const request = sweepRequest(targets.filter((t) => t.enabled));
  const base = request.queries.base;
  const es = request.queries.es;
  const days = Math.max(1, Math.ceil(hoursOld / 24));
  const ct = countryFor(country);
  const links: LaunchLink[] = [];

  for (const location of request.locations) {
    const remote = location === 'Remote';
    for (const query of [...base, ...es.filter((w) => !base.includes(w))]) {
      links.push({
        board: 'linkedin',
        query,
        location,
        url:
          `https://www.linkedin.com/jobs/search/?keywords=${q(query)}` +
          `&location=${q(remote ? country : location)}` +
          `&f_TPR=r${hoursOld * 3600}&sortBy=DD${remote ? '&f_WT=2' : ''}`,
      });
    }
    for (const query of [...es, ...base.filter((w) => !es.includes(w))]) {
      links.push({
        board: 'indeed',
        query,
        location,
        url:
          `https://ar.indeed.com/jobs?q=${q(query)}&l=${remote ? '' : q(location)}` +
          `&fromage=${days}&sort=date${remote ? '&sc=0kf%3Aattr(DSQF7)%3B' : ''}`,
      });
      if (ct) {
        links.push({
          board: 'computrabajo',
          query,
          location,
          url: searchUrl(ct, query, location, 1),
        });
      }
    }
  }
  // Bumeran searches the whole country; its results show the work mode.
  for (const query of es) {
    links.push({
      board: 'bumeran',
      query,
      location: country,
      url: `https://www.bumeran.com.ar/empleos-busqueda-${q(slug(query))}.html?recientes=true`,
    });
  }
  return links;
}
