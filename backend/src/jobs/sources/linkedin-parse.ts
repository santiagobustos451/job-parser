// Pure helpers for the LinkedIn source: guest URLs and HTML fragments -> data.
// No DOM parser is available (no dependencies), so these read the markup with
// narrow patterns on LinkedIn's stable class names.

const GUEST_BASE = 'https://www.linkedin.com/jobs-guest/jobs/api';

export type WorkType = 'remote' | 'any';

export type SearchParams = {
  keywords: string;
  location: string;
  workType: WorkType;
  hoursOld: number;
  /** Offset of the first result. */
  start: number;
};

export function searchUrl(params: SearchParams, base = GUEST_BASE): string {
  const url = new URL(`${base}/seeMoreJobPostings/search`);
  url.searchParams.set('keywords', params.keywords);
  url.searchParams.set('location', params.location);
  url.searchParams.set(
    'f_TPR',
    `r${Math.max(1, Math.round(params.hoursOld)) * 3600}`,
  );
  if (params.workType === 'remote') {
    // f_WT: 1 on-site, 2 remote, 3 hybrid.
    url.searchParams.set('f_WT', '2');
  }
  // Newest first: a daily run then stops at the first page it has already seen.
  url.searchParams.set('sortBy', 'DD');
  url.searchParams.set('start', String(params.start));
  return url.href;
}

export function detailUrl(id: string, base = GUEST_BASE): string {
  return `${base}/jobPosting/${id}`;
}

export function jobUrl(id: string): string {
  return `https://www.linkedin.com/jobs/view/${id}`;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  uuml: 'ü',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  Ntilde: 'Ñ',
  iquest: '¿',
  iexcl: '¡',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  middot: '·',
  hellip: '…',
  euro: '€',
};

export function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, body: string) => {
      if (body[0] === '#') {
        const code =
          body[1] === 'x' || body[1] === 'X'
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : whole;
      }
      return (
        NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? whole
      );
    },
  );
}

/** Markup -> one line of plain text. */
function inlineText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Markup -> readable plain text: paragraphs and list items keep their line breaks. */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|ul|ol|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  return decodeEntities(withBreaks)
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Text content of the first element whose class attribute contains `className`. */
function classText(html: string, className: string): string | null {
  const open = new RegExp(
    `<([a-z0-9]+)[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>`,
    'i',
  ).exec(html);
  if (!open) return null;
  const from = open.index + open[0].length;
  const close = html.indexOf(`</${open[1]}>`, from);
  if (close < 0) return null;
  return inlineText(html.slice(from, close)) || null;
}

export type SearchCard = {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  /** ISO date (YYYY-MM-DD) from the card. */
  datePosted: string | null;
};

/** Reads the job cards of one search fragment. Cards without an id or title are dropped. */
export function parseSearchCards(html: string): SearchCard[] {
  const cards: SearchCard[] = [];
  const marker = /data-entity-urn="urn:li:jobPosting:(\d+)"/g;
  const starts: { id: string; index: number }[] = [];
  for (let m = marker.exec(html); m; m = marker.exec(html)) {
    starts.push({ id: m[1] as string, index: m.index });
  }
  starts.forEach((start, i) => {
    const chunk = html.slice(start.index, starts[i + 1]?.index ?? html.length);
    const title = classText(chunk, 'base-search-card__title');
    if (!title) return;
    cards.push({
      id: start.id,
      title,
      company: classText(chunk, 'base-search-card__subtitle'),
      location: classText(chunk, 'job-search-card__location'),
      datePosted:
        /<time[^>]*datetime="(\d{4}-\d{2}-\d{2})"/.exec(chunk)?.[1] ?? null,
    });
  });
  return cards;
}

export type Detail = {
  description: string;
  /** The employer's own application page, when the posting links to one. */
  directUrl: string | null;
  /** Whether LinkedIn takes the application itself; absent when the page does not say. */
  applyOnBoard?: boolean;
};

/** Reads one job posting fragment. Null when it has no description block (blocked or changed layout). */
export function parseDetail(html: string): Detail | null {
  const open =
    /<div[^>]*class="[^"]*show-more-less-html__markup[^"]*"[^>]*>/.exec(html);
  if (!open) return null;
  const from = open.index + open[0].length;
  // The block ends where its "show more" button starts; nested divs are rare but possible.
  const moreButton = html.indexOf('show-more-less-html__button', from);
  const end =
    moreButton >= 0
      ? html.lastIndexOf('</div>', moreButton)
      : html.indexOf('</div>', from);
  if (end < from) return null;
  const description = htmlToText(html.slice(from, end));
  if (!description) return null;

  let directUrl: string | null = null;
  const apply = /id="applyUrl"[^>]*>\s*<!--\s*"([^"]+)"/.exec(html);
  if (apply) {
    try {
      const link = new URL(decodeEntities(apply[1] as string));
      directUrl = link.searchParams.get('url') ?? link.href;
    } catch {
      directUrl = null;
    }
  }
  // The apply button's tracking name says where it leads.
  const button = /apply-link-(?:[a-z]+_)?(onsite|offsite)/.exec(html)?.[1];
  return button
    ? { description, directUrl, applyOnBoard: button === 'onsite' }
    : { description, directUrl };
}

/** Title, company and place from the top of one job posting fragment. */
export function parseTopCard(html: string):
  | (Pick<SearchCard, 'title' | 'company' | 'location'> & {
      /** "2 days ago" */
      age: string | null;
    })
  | null {
  const title = classText(html, 'topcard__title');
  return title
    ? {
        title,
        company: classText(html, 'topcard__org-name-link'),
        location: classText(html, 'topcard__flavor--bullet'),
        age: classText(html, 'posted-time-ago__text'),
      }
    : null;
}

/**
 * Past the last page of results the endpoint answers with nothing, or (since late
 * 2026) with an empty document: a doctype and an empty comment.
 */
export function isEmptyPage(html: string): boolean {
  return (
    html
      .replace(/<!doctype[^>]*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim() === ''
  );
}

/** True when a response body is LinkedIn's sign-in wall instead of job data. */
export function isAuthWall(html: string): boolean {
  return /authwall|uas\/login|sign in to (view|see)|inicia sesi[oó]n para/i.test(
    html.slice(0, 4000),
  );
}
