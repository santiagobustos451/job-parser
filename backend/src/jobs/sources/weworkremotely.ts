// We Work Remotely: the site-wide RSS feed of the latest remote jobs.
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import { decodeEntities } from './linkedin-parse.ts';
import {
  errorText,
  getText,
  htmlToText,
  isFresh,
  isoDate,
  wantsTitle,
} from './feed-util.ts';
import type { FeedOptions } from './feed-util.ts';

function tag(item: string, name: string): string {
  const match = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(item);
  const raw = match?.[1] ?? '';
  const cdata = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(raw.trim());
  return (cdata ? cdata[1]! : decodeEntities(raw)).trim();
}

/** Items of the feed. Titles are "Company: Job title". */
export function parseWwrFeed(xml: string): Job[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const full = tag(item!, 'title');
    const split = full.indexOf(': ');
    const guid = tag(item!, 'guid');
    const region = tag(item!, 'region');
    const country = tag(item!, 'country');
    const place = [region, country].filter(Boolean).join(', ');
    return {
      source: 'weworkremotely',
      sourceId: guid,
      title: split > 0 ? full.slice(split + 2) : full,
      company: split > 0 ? full.slice(0, split) : null,
      location: place ? `Remote (${place})` : 'Remote',
      url: guid,
      directUrl: null,
      datePosted: isoDate(tag(item!, 'pubDate')),
      description: htmlToText(tag(item!, 'description')),
      isRemote: true,
      salary: { min: null, max: null, currency: null, interval: null },
    };
  });
}

export function createWeWorkRemotelySource(
  options: FeedOptions = {},
): JobSource {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  return {
    id: 'weworkremotely',
    label: 'We Work Remotely',
    needsBrowser: false,
    queryLanguages: ['base'],
    availability: async () => ({ ok: true }),
    async fetch(_request, ctx) {
      try {
        const xml = await getText(
          'https://weworkremotely.com/remote-jobs.rss',
          fetchImpl,
        );
        const jobs = parseWwrFeed(xml).filter(
          (job) =>
            isFresh(job.datePosted, ctx, now()) && wantsTitle(job.title, ctx),
        );
        return { jobs, errors: [], requests: 1 };
      } catch (error) {
        return {
          jobs: [],
          errors: [`We Work Remotely: ${errorText(error)}`],
          requests: 1,
        };
      }
    },
  };
}
