// Works out how to apply for a job from its links and text. Code only, no model.
import type { Job } from '../jobs/types.ts';
import { normalizeText } from './text.ts';

/** board = through the job board's own page; company_form = the employer's page. */
export type ApplyMethod = 'email' | 'company_form' | 'board' | 'unknown';

export type ApplyInfo = {
  method: ApplyMethod;
  /** Where to apply (the posting itself when nothing better is known). */
  url: string;
  email: string | null;
  /** The form system behind a company form, when recognized. */
  system: string | null;
};

const SYSTEMS: [string, string][] = [
  ['greenhouse.io', 'Greenhouse'],
  ['lever.co', 'Lever'],
  ['ashbyhq.com', 'Ashby'],
  ['myworkdayjobs.com', 'Workday'],
  ['workable.com', 'Workable'],
  ['smartrecruiters.com', 'SmartRecruiters'],
  ['bamboohr.com', 'BambooHR'],
  ['teamtailor.com', 'Teamtailor'],
  ['breezy.hr', 'Breezy'],
  ['recruitee.com', 'Recruitee'],
  ['icims.com', 'iCIMS'],
  ['jobvite.com', 'Jobvite'],
  ['hiringroom.com', 'HiringRoom'],
];

/** Boards' own sites: a link there is not the employer's form. */
const BOARD_HOSTS = [
  'linkedin.com',
  'indeed.com',
  'computrabajo.com',
  'bumeran.com.ar',
  'getonbrd.com',
  'himalayas.app',
  'remotive.com',
  'remoteok.com',
  'weworkremotely.com',
];

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;

/** Words before an address that invite an application to it. */
const INVITES =
  /\b(apply|send|submit|email|forward|share|envia\w*|enviar\w*|manda\w*|postul\w*|remit\w*)\b[^.!?]*\b(cv|resume|curriculum|application|portfolio|postulacion|apply)\b|\b(to apply|apply (at|by|via|to)|cv (a|to)|postul\w* (a|en))\b/;
/** A recruiter signing the posting with their address. */
const SIGNATURE = /\b(thank you|thanks|regards|saludos|gracias)\b/;
/** Addresses for other purposes: disability requests, privacy, fraud warnings. */
const OTHER_PURPOSE =
  /\b(accommodations?|disabilit\w*|accessib\w*|assistance|discapacidad|ajustes razonables|privacy|privacidad|fraud\w*|scam\w*|phishing|unsubscribe)\b/;

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return /^https?:$/.test(parsed.protocol) ? parsed.hostname : null;
  } catch {
    return null;
  }
}

const within = (host: string, domain: string) =>
  host === domain || host.endsWith(`.${domain}`);

/** The form system behind a link, when recognized. */
function systemOf(url: string | null): string | null {
  const host = hostOf(url);
  return (
    (host && SYSTEMS.find(([domain]) => within(host, domain))?.[1]) || null
  );
}

/** The address the posting asks applications to be sent to, or null. */
export function applyEmail(description: string): string | null {
  for (const match of description.matchAll(EMAIL)) {
    const before = normalizeText(
      description.slice(Math.max(0, match.index - 220), match.index),
    );
    if (OTHER_PURPOSE.test(before)) continue;
    if (INVITES.test(before.slice(-140)) || SIGNATURE.test(before.slice(-60))) {
      return match[0];
    }
  }
  return null;
}

export function applyInfo(
  job: Pick<
    Job,
    'source' | 'url' | 'directUrl' | 'description' | 'applyOnBoard'
  >,
): ApplyInfo {
  const email = applyEmail(job.description);
  const formUrl = [
    job.directUrl,
    job.source === 'company-boards' ? job.url : null,
    // A link the user added: the employer's page when it is on a known form system.
    job.source === 'link' && systemOf(job.url) ? job.url : null,
  ].find((url) => {
    const host = hostOf(url);
    return host !== null && !BOARD_HOSTS.some((b) => within(host, b));
  });
  const system = systemOf(formUrl ?? null);

  if (formUrl) return { method: 'company_form', url: formUrl, email, system };
  if (email) return { method: 'email', url: job.url, email, system: null };
  // LinkedIn says whether it takes the application itself; the other boards do.
  // A link the user added may be on any site, so it is only known for the boards.
  const host = hostOf(job.url);
  const stated =
    job.source === 'linkedin' ||
    (job.source === 'link' &&
      !BOARD_HOSTS.some((b) => host !== null && within(host, b)));
  const onBoard = stated ? (job.applyOnBoard ?? null) : true;
  const method =
    onBoard === null ? 'unknown' : onBoard ? 'board' : 'company_form';
  return { method, url: job.url, email: null, system: null };
}

/** Short phrase for lists and the digest, or null when unknown. */
export function applyLabel(info: ApplyInfo): string | null {
  switch (info.method) {
    case 'email':
      return 'by email';
    case 'company_form':
      return `on the company's site${info.system ? ` (${info.system})` : ''}`;
    case 'board':
      return 'on the job board';
    case 'unknown':
      return null;
  }
}
