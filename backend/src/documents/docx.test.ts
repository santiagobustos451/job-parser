import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { docxText, docxXmlText } from './docx.ts';

/** A zip with one file, the way Word stores it (deflated). */
function zipOf(name: string, content: string): Uint8Array {
  const data = deflateRawSync(Buffer.from(content, 'utf8'));
  const nameBytes = Buffer.from(name, 'utf8');
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(Buffer.byteLength(content), 22);
  local.writeUInt16LE(nameBytes.length, 26);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(data.length, 20);
  entry.writeUInt32LE(Buffer.byteLength(content), 24);
  entry.writeUInt16LE(nameBytes.length, 28);
  entry.writeUInt32LE(0, 42);
  const directoryAt = local.length + nameBytes.length + data.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(entry.length + nameBytes.length, 12);
  end.writeUInt32LE(directoryAt, 16);
  return Buffer.concat([local, nameBytes, data, entry, nameBytes, end]);
}

test('docxText reads the paragraphs of a Word file', () => {
  const xml =
    '<w:document><w:body><w:p><w:r><w:t>Ana Example</w:t></w:r></w:p>' +
    '<w:p><w:r><w:t>Tester</w:t><w:tab/><w:t>2021 &amp; on</w:t></w:r></w:p></w:body></w:document>';
  assert.equal(
    docxText(zipOf('word/document.xml', xml)),
    'Ana Example\nTester\t2021 & on',
  );
});

test('docxText refuses what is not a Word file', () => {
  assert.throws(() =>
    docxText(new TextEncoder().encode('not a zip at all, just some text here')),
  );
  assert.throws(
    () => docxText(zipOf('other.xml', '<a/>')),
    /not a Word document/,
  );
});

test('docxXmlText keeps breaks and decodes characters', () => {
  assert.equal(
    docxXmlText('<w:p><w:t>a</w:t><w:br/><w:t>&#233;&#x41;</w:t></w:p>'),
    'a\néA',
  );
});
