// Takes contact details out of text before a model sees it, and keeps what it found
// so that code can fill those fields of the profile itself.

export type Contacts = { emails: string[]; phones: string[]; links: string[] };

export const EMAIL_MARK = '[email]';
export const PHONE_MARK = '[phone]';
export const LINK_MARK = '[link]';

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const LINK =
  /\b(?:https?:\/\/|www\.)[^\s<>()"']+|\b(?:[a-z]{2,3}\.)?(?:linkedin\.com|github\.com|gitlab\.com)\/[^\s<>()"']+/gi;
// A plus sign or a digit, then digits with the usual separators: 9 digits or more in all.
const PHONE = /(?<![\w/.-])\+?\(?\d[\d\s().-]{7,}\d(?![\w/])/g;

const digits = (text: string) => text.replace(/\D/g, '');

/** A run of digits that is a year range or a date is not a phone number. */
function isPhone(match: string): boolean {
  const count = digits(match).length;
  if (count < 9 || count > 15) return false;
  return !/^\(?\d{4}\)?\s*[-.]\s*\(?\d{4}\)?$|^\d{1,4}[-./]\d{1,2}[-./]\d{1,4}$/.test(
    match.trim(),
  );
}

export function emptyContacts(): Contacts {
  return { emails: [], phones: [], links: [] };
}

const add = (list: string[], value: string) => {
  if (!list.includes(value)) list.push(value);
};

/** The text with marks where contact details were; what was found is added to `found`. */
export function redactContacts(text: string, found: Contacts): string {
  return text
    .replace(EMAIL, (match) => {
      add(found.emails, match);
      return EMAIL_MARK;
    })
    .replace(LINK, (match) => {
      const link = match.replace(/[.,;:]+$/, '');
      add(found.links, link);
      return LINK_MARK + match.slice(link.length);
    })
    .replace(PHONE, (match) => {
      if (!isPhone(match)) return match;
      add(found.phones, match.trim());
      return PHONE_MARK;
    });
}

export function mergeContacts(into: Contacts, more: Partial<Contacts>): void {
  for (const key of ['emails', 'phones', 'links'] as const) {
    for (const value of more[key] ?? []) {
      if (typeof value === 'string' && value.length <= 300) {
        add(into[key], value);
      }
    }
  }
}

/** A model that copied a mark into a field left that field unknown. */
export const hasMark = (text: string) =>
  [EMAIL_MARK, PHONE_MARK, LINK_MARK].some((mark) => text.includes(mark));
