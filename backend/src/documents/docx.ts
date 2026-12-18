// The text of a Word file (.docx), with Node alone: a .docx is a zip holding word/document.xml.
import { inflateRawSync } from 'node:zlib';

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_HEADER = 0x04034b50;
const MAX_XML_BYTES = 20 * 1024 * 1024;

/** The bytes of one file inside a zip, or null when it is not there. */
function zipEntry(zip: Buffer, wanted: string): Buffer | null {
  // The directory's end record sits in the last 64 KB (after an optional comment).
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) {
    if (zip.readUInt32LE(i) === END_OF_DIRECTORY) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('not a zip file');
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(at) !== DIRECTORY_ENTRY)
      throw new Error('damaged zip file');
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    at += 46 + nameLength + extraLength + commentLength;
    if (name !== wanted) continue;
    if (size > MAX_XML_BYTES) throw new Error('file too large');
    if (zip.readUInt32LE(local) !== LOCAL_HEADER)
      throw new Error('damaged zip file');
    const start =
      local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + packed);
    if (method === 0) return Buffer.from(data);
    if (method === 8)
      return inflateRawSync(data, { maxOutputLength: MAX_XML_BYTES });
    throw new Error('unsupported compression');
  }
  return null;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** Word's XML as plain text: one line per paragraph, tabs and breaks kept. */
export function docxXmlText(xml: string): string {
  return xml
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<w:(br|cr)\b[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) =>
      code[0] === '#'
        ? String.fromCodePoint(
            code[1]?.toLowerCase() === 'x'
              ? parseInt(code.slice(2), 16)
              : Number(code.slice(1)),
          )
        : (ENTITIES[code] ?? whole),
    )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** The text of a .docx file. Throws when it is not one. */
export function docxText(bytes: Uint8Array): string {
  const xml = zipEntry(Buffer.from(bytes), 'word/document.xml');
  if (!xml) throw new Error('not a Word document');
  return docxXmlText(xml.toString('utf8'));
}
