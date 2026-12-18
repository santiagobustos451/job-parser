// How a suggested change to a target is put in words: on the Target jobs page and in the CV chat.
import { mark, t } from './i18n.js';

const CHANGE_LABELS = {
  name: mark('Name'),
  searchTerms: mark('Job titles to keep'),
  preferredKeywords: mark('Useful keywords'),
  excludedTitleKeywords: mark('Skip titles containing'),
  queries: mark('Search words'),
  queriesEs: mark('Spanish search words'),
};

/** One line per changed field, such as "Search words: added tutor; removed teacher". */
export function changeLines(changes) {
  return changes.map((c) => {
    const field = t(CHANGE_LABELS[c.field] ?? c.field);
    if (c.field === 'name') return t('{field}: "{from}" to "{to}"', { field, from: c.from, to: c.to });
    const added = c.added.join(', ');
    const removed = c.removed.join(', ');
    return added && removed
      ? t('{field}: added {added}; removed {removed}', { field, added, removed })
      : added
        ? t('{field}: added {added}', { field, added })
        : removed
          ? t('{field}: removed {removed}', { field, removed })
          : `${field}: `;
  });
}
