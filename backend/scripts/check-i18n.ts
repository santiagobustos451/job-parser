// Checks the frontend's translations: every sentence passed to t / tn / tParts / mark in
// frontend/js and frontend/practice has a Spanish and a Portuguese version with the same {placeholders}.
// Run from backend/: node scripts/check-i18n.ts   (exits 1 when something is missing or wrong)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const frontend = join(import.meta.dirname, '..', '..', 'frontend');
type Entry = string | [string, string];
type Dictionary = Record<string, Entry>;

type Use = { key: string; plural: boolean; where: string };

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === 'i18n' ? [] : sourceFiles(path);
    return entry.name.endsWith('.js') ? [path] : [];
  });
}

/** Reads string literals joined with `+` starting at `at`. Null when it is not a constant string. */
function readString(
  code: string,
  at: number,
): { text: string; end: number } | null {
  let text = '';
  let i = at;
  for (;;) {
    while (/\s/.test(code[i])) i++;
    const quote = code[i];
    if (quote !== "'" && quote !== '"' && quote !== '`') return null;
    i++;
    let piece = '';
    while (code[i] !== quote) {
      if (i >= code.length) return null;
      if (quote === '`' && code[i] === '$' && code[i + 1] === '{') return null;
      if (code[i] === '\\') {
        const next = code[i + 1];
        piece += next === 'n' ? '\n' : next === 't' ? '\t' : next;
        i += 2;
      } else piece += code[i++];
    }
    i++;
    text += piece;
    let after = i;
    while (/\s/.test(code[after])) after++;
    if (code[after] !== '+') return { text, end: i };
    i = after + 1;
  }
}

/** The index just after the next comma that is not inside brackets or a string. */
function afterComma(code: string, at: number): number | null {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    const c = code[i];
    if (c === "'" || c === '"' || c === '`') {
      for (i++; code[i] !== c; i++) if (code[i] === '\\') i++;
    } else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      if (depth === 0) return null;
      depth--;
    } else if (c === ',' && depth === 0) return i + 1;
  }
  return null;
}

const uses: Use[] = [];
const problems: string[] = [];
const notConstant: string[] = [];

for (const file of [
  ...sourceFiles(join(frontend, 'js')),
  ...sourceFiles(join(frontend, 'practice')),
]) {
  const code = readFileSync(file, 'utf8');
  const name = relative(frontend, file).replaceAll('\\', '/');
  if (name === 'js/i18n.js') continue;
  for (const match of code.matchAll(/(?<![\w.$])(t|tn|tParts|mark)\(/g)) {
    const start = match.index + match[0].length;
    const where = `${name}:${code.slice(0, match.index).split('\n').length}`;
    if (match[1] === 'tn') {
      const oneAt = afterComma(code, start);
      const one = oneAt === null ? null : readString(code, oneAt);
      const otherAt = one ? afterComma(code, one.end) : null;
      const other = otherAt === null ? null : readString(code, otherAt);
      if (!one || !other)
        problems.push(`${where}: tn() needs two constant sentences`);
      else uses.push({ key: other.text, plural: true, where });
      continue;
    }
    const first = readString(code, start);
    if (first) uses.push({ key: first.text, plural: false, where });
    // t(variable) is fine when the variable holds a mark()ed sentence; a template with ${} never is.
    else if (/^\s*`/.test(code.slice(start, start + 20)))
      problems.push(`${where}: ${match[1]}() with \${} in it`);
    else
      notConstant.push(
        `${where}: ${code.slice(match.index, code.indexOf('\n', match.index)).trim()}`,
      );
  }
}

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',');
const english = (key: string) => key.split('##')[0];

for (const language of ['es', 'pt']) {
  const module = await import(
    pathToFileURL(join(frontend, 'js', 'i18n', `${language}.js`)).href
  );
  const dictionary = module[language] as Dictionary;
  const used = new Set<string>();
  for (const { key, plural, where } of uses) {
    used.add(key);
    const entry = dictionary[key];
    if (entry === undefined)
      problems.push(`${language}: missing "${key}" (${where})`);
    else if (plural !== Array.isArray(entry)) {
      problems.push(
        `${language}: "${key}" is used ${plural ? 'with tn(), so it needs a pair' : 'with t(), so it needs one sentence'} (${where})`,
      );
    } else {
      for (const text of [entry].flat()) {
        // The sentence for one thing may leave values out ("its last search").
        const wanted = placeholders(english(key));
        const got = placeholders(text);
        const fewer =
          plural &&
          text === entry[0] &&
          got
            .split(',')
            .every((name) => !name || wanted.split(',').includes(name));
        if (got !== wanted && !fewer) {
          problems.push(
            `${language}: "${key}" has {${wanted}} but its translation has {${got}}`,
          );
        }
      }
    }
  }
  for (const key of Object.keys(dictionary)) {
    if (!used.has(key))
      problems.push(`${language}: "${key}" is not used any more`);
  }
}

const keys = new Set(uses.map((use) => use.key));
console.log(`${keys.size} sentences in ${uses.length} places.`);
if (process.argv.includes('--variables')) {
  console.log(
    `\nt() of a variable (check each holds a mark()ed sentence):\n${notConstant.join('\n')}`,
  );
}
if (problems.length) {
  console.error(
    `\n${problems.length} problems:\n${[...new Set(problems)].join('\n')}`,
  );
  process.exit(1);
}
console.log('Every sentence has a Spanish and a Portuguese version.');
