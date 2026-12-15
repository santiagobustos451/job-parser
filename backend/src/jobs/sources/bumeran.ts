// Bumeran (bumeran.com.ar): read in the shared visible browser. The search page
// loads its results as JSON; the source reads that response and the job links
// the page shows, newest first.
import type { Page } from '../../browser/session.ts';
import type { JobSource } from '../source.ts';
import type { Job } from '../types.ts';
import { tagFound } from '../types.ts';
import { browserAvailability } from '../../browser/session.ts';
import { errorText, htmlToText, isFresh, wantsTitle } from './feed-util.ts';

const BASE = 'https://www.bumeran.com.ar';

export type BumeranItem = {
  id: number;
  titulo: string;
  detalle?: string | null;
  empresa?: string | null;
  confidencial?: boolean;
  fechaHoraPublicacion?: string | null;
  localizacion?: string | null;
  modalidadTrabajo?: string | null;
  tipoTrabajo?: string | null;
};

/** "14-12-2026 10:26:42" -> "2026-12-14". */
function bumeranDate(value: string | null | undefined): string | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})/.exec(value ?? '');
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function bumeranToJob(item: BumeranItem, url: string | null): Job {
  const mode = (item.modalidadTrabajo ?? '').toLowerCase();
  const remote = mode.includes('remoto');
  const hybrid = mode.includes('híbrido') || mode.includes('hibrido');
  return {
    source: 'bumeran',
    sourceId: String(item.id),
    title: item.titulo.trim(),
    company: item.confidencial ? null : (item.empresa ?? null),
    location:
      [remote ? 'Remote' : hybrid ? 'Hybrid' : '', item.localizacion ?? '']
        .filter(Boolean)
        .join(', ') || null,
    url: url ?? `${BASE}/empleos/${slug(item.titulo)}-${item.id}.html`,
    directUrl: null,
    datePosted: bumeranDate(item.fechaHoraPublicacion),
    description: htmlToText(item.detalle ?? ''),
    isRemote: remote ? true : mode ? false : null,
    salary: { min: null, max: null, currency: null, interval: null },
  };
}

type PageRead = { items: BumeranItem[]; links: Record<string, string> };

async function readSearch(page: Page, url: string): Promise<PageRead | null> {
  const response = page
    .waitForResponse((r) => r.url().includes('/api/avisos/searchV2'), {
      timeout: 45000,
    })
    .catch(() => null);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const res = await response;
  if (!res || !res.ok()) return null;
  const body = (await res.json().catch(() => null)) as {
    content?: BumeranItem[];
  } | null;
  if (!body?.content) return null;
  await page
    .waitForSelector('a[href*="/empleos/"]', { timeout: 15000 })
    .catch(() => null);
  const links = await page.evaluate(() => {
    const out: Record<string, string> = {};
    for (const a of document.querySelectorAll<HTMLAnchorElement>(
      'a[href*="/empleos/"]',
    )) {
      const id = /-(\d+)\.html/.exec(a.href)?.[1];
      if (id) out[id] = a.href.split('?')[0]!;
    }
    return out;
  });
  return { items: body.content, links };
}

export function createBumeranSource(
  options: { sleep?: (ms: number) => Promise<void>; now?: () => number } = {},
): JobSource {
  const sleep =
    options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const now = options.now ?? Date.now;
  return {
    id: 'bumeran',
    label: 'Bumeran',
    needsBrowser: true,
    queryLanguages: ['es', 'base'],
    async availability() {
      const browser = await browserAvailability();
      return browser.ok ? { ok: true } : { ok: false, reason: browser.reason };
    },
    async fetch(request, ctx) {
      if (ctx.settings.country.toLowerCase() !== 'argentina') {
        return { jobs: [], errors: ['Bumeran: only Argentina is supported'] };
      }
      const page = await ctx.browser.getPage();
      const jobs: Job[] = [];
      const errors: string[] = [];
      const seen = new Set<number>();
      let requests = 0;
      for (const query of request.queries) {
        const from = jobs.length;
        try {
          for (let n = 1; n <= ctx.settings.maxPagesPerQuery; n++) {
            if (requests > 0) await sleep(2500 + Math.random() * 2000);
            requests++;
            const url = `${BASE}/empleos-busqueda-${encodeURIComponent(slug(query))}.html?recientes=true${n > 1 ? `&page=${n}` : ''}`;
            const read = await readSearch(page, url);
            if (!read) {
              errors.push(
                `Bumeran "${query}": the results did not load (blocked, or the site changed)`,
              );
              break;
            }
            let fresh = 0;
            let known = 0;
            for (const item of read.items) {
              const job = bumeranToJob(
                item,
                read.links[String(item.id)] ?? null,
              );
              if (!isFresh(job.datePosted, ctx, now())) continue;
              fresh++;
              if (ctx.knownJob('bumeran', String(item.id))) known++;
              if (seen.has(item.id) || !wantsTitle(job.title, ctx)) continue;
              seen.add(item.id);
              jobs.push(job);
            }
            if (read.items.length === 0 || fresh === 0 || known === fresh)
              break;
          }
        } catch (error) {
          errors.push(`Bumeran "${query}": ${errorText(error)}`);
        }
        // Bumeran searches the whole country.
        tagFound(jobs, from, query, ctx.settings.country);
      }
      return { jobs, errors, requests };
    },
  };
}
