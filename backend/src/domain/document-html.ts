// Turns a drafted resume or cover letter (light Markdown) into a plain, ATS-friendly page for printing to PDF.

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Escaped text with **bold** kept and links written out. */
function inline(text: string): string {
  return escape(text)
    .replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_all, label: string, url: string) =>
        label === url ? url : `${label} (${url})`,
    )
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replaceAll('`', '');
}

const STYLE = `
@page { size: A4; margin: 18mm; }
body { font: 10.5pt/1.4 Arial, "Liberation Sans", sans-serif; color: #111; margin: 0; }
h1 { font-size: 18pt; margin: 0 0 4pt; }
h2 { font-size: 12pt; margin: 12pt 0 4pt; padding-bottom: 2pt; border-bottom: 1px solid #999; }
h3 { font-size: 10.5pt; margin: 8pt 0 2pt; }
h1, h2, h3 { break-after: avoid; }
p { margin: 0 0 5pt; }
ul { margin: 0 0 6pt; padding-left: 14pt; }
li { margin-bottom: 2pt; break-inside: avoid; }`;

/** "EXPERIENCE", "EDUCACIÓN Y CURSOS": a section title in a plain-text resume. */
const SECTION = /^(?=.{4,50}$)\p{Lu}[\p{Lu} &/,-]*$/u;

/**
 * A resume written as plain text (from the app) with heading marks added: the
 * name, the sections, and the line that opens each role. Anything else, a
 * cover letter included, is returned as it is.
 */
function withHeadings(content: string): string {
  const lines = content
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim());
  if (lines.some((line) => /^#{1,6}\s/.test(line))) return content;
  if (lines.filter((line) => SECTION.test(line)).length < 2) return content;
  return lines
    .map((line, i) => {
      if (i === 0) return `# ${line}`;
      if (SECTION.test(line)) return `## ${line}`;
      // A role: one or two lines after a gap, then bullets.
      const opens = lines[i - 1] === '' || SECTION.test(lines[i - 1]!);
      const isBullet = (at: number) => /^[-*•]\s/.test(lines[at] ?? '');
      const role =
        opens && line && !isBullet(i) && (isBullet(i + 1) || isBullet(i + 2));
      return role ? `### ${line}` : line;
    })
    .join('\n');
}

export function documentHtml(content: string, title: string): string {
  const out: string[] = [];
  let list: string[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) out.push(`<p>${paragraph.join('<br>')}</p>`);
    if (list.length) out.push(`<ul>${list.join('')}</ul>`);
    paragraph = [];
    list = [];
  };
  for (const raw of withHeadings(content).split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    const bullet = /^[-*•]\s+(.+)$/.exec(line);
    if (line === '' || /^([-*_])\1{2,}$/.test(line) || /^```/.test(line)) {
      flush();
    } else if (heading) {
      flush();
      const level = Math.min(heading[1]!.length, 3);
      out.push(`<h${level}>${inline(heading[2]!)}</h${level}>`);
    } else if (bullet) {
      if (paragraph.length) flush();
      list.push(`<li>${inline(bullet[1]!)}</li>`);
    } else {
      if (list.length) flush();
      paragraph.push(inline(line));
    }
  }
  flush();
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title><style>${STYLE}</style></head><body>${out.join('\n')}</body></html>`;
}

/** The draft without its layout marks, for pasting into a form. */
export function plainText(content: string): string {
  return content
    .split(/\r?\n/)
    .map((line) =>
      line.replace(/^#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1'),
    )
    .join('\n')
    .trim();
}

/** "CV - Ana Example - Acme.pdf", with only characters every system accepts. */
export function fileName(
  kind: string,
  person: string,
  job: { title: string; company: string | null },
): string {
  const clean = `${kind} - ${person} - ${job.company ?? job.title}`
    .replace(/[^\p{L}\p{N} .&-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${clean.slice(0, 100)}.pdf`;
}
