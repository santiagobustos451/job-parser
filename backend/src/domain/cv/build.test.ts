import assert from 'node:assert/strict';
import { test } from 'node:test';
import { picturesOf, streamResult, toPrompt } from '../../cli/claude-bridge.ts';
import { pdfText } from '../../documents/pdf.ts';
import { redSquare } from '../llm-models.ts';
import type { LLMProvider, Message } from '../../llm/provider.ts';
import { readMaterial } from '../../runs/profile-build.ts';
import type { MaterialReaders } from '../../runs/profile-build.ts';
import { buildProfile, normalizeProfile } from './build.ts';
import { emptyContacts, redactContacts } from './redact.ts';

/** A model that answers with `reply` and records what it was sent. */
function model(reply: unknown) {
  const asked: Message[][] = [];
  const llm: LLMProvider = {
    model: 'fake',
    label: 'Fake / fake',
    complete: async (messages) => {
      asked.push(messages);
      return { content: JSON.stringify(reply), finishReason: 'stop' };
    },
  };
  return { llm, asked };
}

/** A one-page PDF that says `text`. */
function tinyPdf(text: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${offsets
    .map((n) => `${String(n).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const answer = {
  profile: {
    identity: {
      name: 'Ana Example',
      location: 'Testville',
      headline: 'Tester',
      email: '[email]',
      phone: '',
    },
    experience: [
      {
        type: 'Employment',
        organization: 'Example Corp',
        role: 'QA Analyst',
        startDate: '2020-03',
        endDate: 'Present',
        description: '- Tested apps\n- Wrote reports',
      },
      {},
    ],
    education: [
      {
        institution: 'Test University',
        title: 'Degree',
        status: 'in progress',
      },
    ],
    skills: [{ category: 'Tools', items: 'Jira, Postman' }],
    languages: [{ language: 'English', level: 'C1' }, { level: 'B2' }],
  },
  reply: 'Added your job at Example Corp. When did you start your degree?',
};

test('redact: emails, phones and links leave; years and dates stay', () => {
  const found = emptyContacts();
  const text = redactContacts(
    'Ana Example, ana@example.com, +54 9 351 555-0101, linkedin.com/in/ana-example. ' +
      'Worked 2019 - 2023, born 12/05/1990, see https://example.org/work.',
    found,
  );
  assert.equal(
    text,
    'Ana Example, [email], [phone], [link]. Worked 2019 - 2023, born 12/05/1990, see [link].',
  );
  assert.deepEqual(found, {
    emails: ['ana@example.com'],
    phones: ['+54 9 351 555-0101'],
    links: ['linkedin.com/in/ana-example', 'https://example.org/work'],
  });
});

test('normalizeProfile: any shape becomes a profile, junk is dropped', () => {
  const profile = normalizeProfile(answer.profile);
  assert.equal(profile.experience.length, 1);
  assert.deepEqual(profile.experience[0], {
    type: 'employment',
    organization: 'Example Corp',
    role: 'QA Analyst',
    startDate: '2020-03',
    endDate: null,
    description: ['Tested apps', 'Wrote reports'],
  });
  assert.equal(profile.education[0]?.status, 'in_progress');
  assert.deepEqual(profile.skills[0]?.items, ['Jira', 'Postman']);
  assert.equal(profile.languages.length, 1);
  assert.deepEqual(normalizeProfile('nonsense').experience, []);
});

test('buildProfile: contact details stay out of the model and are filled by code', async () => {
  const { llm, asked } = model(answer);
  const result = await buildProfile(llm, {
    draft: null,
    materials: [
      {
        kind: 'text',
        name: 'Old CV',
        text: 'Ana Example. ana@example.com, +54 9 351 555-0101, linkedin.com/in/ana-example. QA Analyst at Example Corp.',
      },
    ],
    messages: [{ role: 'user', content: 'My other mail is work@example.com' }],
    contacts: emptyContacts(),
    shareContacts: false,
  });
  const sent = JSON.stringify(asked[0]);
  for (const secret of ['ana@example.com', '351 555', 'ana-example', 'work@']) {
    assert.ok(!sent.includes(secret), secret);
  }
  assert.equal(result.draft.identity.email, 'ana@example.com');
  assert.equal(result.draft.identity.phone, '+54 9 351 555-0101');
  assert.equal(result.draft.identity.linkedin, 'linkedin.com/in/ana-example');
  assert.match(result.reply, /Example Corp/);
  // What is still missing is listed for the review form.
  assert.ok(result.issues.some((i) => i.path === 'education[0].startDate'));

  // The next turn keeps what the user had, without showing it to the model.
  const next = model(answer);
  const again = await buildProfile(next.llm, {
    draft: {
      ...result.draft,
      identity: { ...result.draft.identity, phone: '555 000 111' },
    },
    materials: [],
    messages: [{ role: 'user', content: 'Skip that' }],
    contacts: result.contacts,
    shareContacts: false,
  });
  assert.ok(!JSON.stringify(next.asked[0]).includes('555 000 111'));
  assert.equal(again.draft.identity.phone, '555 000 111');
});

test('buildProfile: with sharing on everything is sent, pictures included', async () => {
  const { llm, asked } = model({
    ...answer,
    profile: {
      ...answer.profile,
      identity: { ...answer.profile.identity, email: 'ana@example.com' },
    },
  });
  const result = await buildProfile(llm, {
    draft: null,
    materials: [
      { kind: 'text', name: 'CV', text: 'ana@example.com' },
      { kind: 'image', name: 'Diploma', text: '', image: redSquare(4) },
    ],
    messages: [],
    contacts: emptyContacts(),
    shareContacts: true,
  });
  const content = asked[0]?.[1]?.content;
  assert.ok(Array.isArray(content));
  assert.equal(content[1]?.type, 'image_url');
  assert.ok(JSON.stringify(content[0]).includes('ana@example.com'));
  assert.equal(result.draft.identity.email, 'ana@example.com');
  await assert.rejects(
    buildProfile(model({ reply: 'hello' }).llm, {
      draft: null,
      materials: [],
      messages: [{ role: 'user', content: 'hi' }],
      contacts: emptyContacts(),
      shareContacts: true,
    }),
    /usable profile/,
  );
});

test('buildProfile: details the model leaves out stay as the person had them', async () => {
  const draft = normalizeProfile({
    identity: {
      name: 'Ana Prueba',
      location: 'Rosario, Argentina',
      headline: 'Support analyst',
      email: 'ana@example.com',
      phone: '+54 341 555 0100',
      linkedin: 'https://www.linkedin.com/in/ana-prueba',
    },
  });
  for (const shareContacts of [true, false]) {
    // The model answers with the new course only, and no details at all.
    const { llm } = model({
      profile: {
        identity: { name: '', email: '[email]' },
        education: [{ institution: 'Platzi', title: 'Playwright' }],
      },
      reply: 'Added the course.',
    });
    const result = await buildProfile(llm, {
      draft,
      materials: [],
      messages: [{ role: 'user', content: 'Add my Playwright course' }],
      contacts: emptyContacts(),
      shareContacts,
    });
    assert.deepEqual(result.draft.identity, draft.identity);
    assert.equal(result.draft.education.length, 1);
  }
});

test('readMaterial: text, a PDF, a scan, a picture and a link', async () => {
  const page = `<html><body><main>${'Ana Example builds test tools. '.repeat(30)}</main></body></html>`;
  const readers: MaterialReaders = {
    fetchPage: async (url) => {
      if (url.includes('blocked')) throw new Error('HTTP 403');
      return { html: page, url };
    },
    renderPage: async () => {
      throw new Error('no browser in tests');
    },
    pdfText,
  };
  const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

  const pasted = await readMaterial({ kind: 'text', text: ' Hello ' }, readers);
  assert.deepEqual(
    [pasted.name, pasted.text, pasted.chars, pasted.problem],
    ['Pasted text', 'Hello', 5, null],
  );

  const sentence =
    'Ana Example worked as a QA Analyst at Example Corp from 2020 to 2023 and tested apps.';
  const pdf = await readMaterial(
    { kind: 'pdf', name: 'cv.pdf', base64: base64(tinyPdf(sentence)) },
    readers,
  );
  assert.equal(pdf.text, sentence);
  assert.equal(pdf.problem, null);
  const scan = await readMaterial(
    { kind: 'pdf', name: 'scan.pdf', base64: base64(tinyPdf('x')) },
    readers,
  );
  assert.match(scan.problem ?? '', /looks like a scan/);
  const broken = await readMaterial(
    { kind: 'pdf', base64: base64(new TextEncoder().encode('not a pdf')) },
    readers,
  );
  assert.match(broken.problem ?? '', /could not be read/);

  const picture = await readMaterial(
    { kind: 'image', type: 'image/png', base64: redSquare(4).split(',')[1] },
    readers,
  );
  assert.match(picture.image ?? '', /^data:image\/png;base64,/);
  await assert.rejects(
    readMaterial(
      { kind: 'image', type: 'image/svg+xml', base64: 'AAAA' },
      readers,
    ),
    /PNG, JPEG/,
  );

  const link = await readMaterial(
    { kind: 'link', url: 'example.org/about' },
    readers,
  );
  assert.equal(link.name, 'example.org');
  assert.match(link.text, /builds test tools/);
  const blocked = await readMaterial(
    { kind: 'link', url: 'https://blocked.example.org' },
    readers,
  );
  assert.match(blocked.problem ?? '', /could not read this page/);
  await assert.rejects(
    readMaterial({ kind: 'link', url: 'file:///etc' }, readers),
    /link/,
  );
  await assert.rejects(readMaterial({ kind: 'video' }, readers), /kind/);
});

test('claude bridge: pictures are passed on, text parts become the prompt', () => {
  const messages = [
    { role: 'system', content: 'Be brief.' },
    {
      role: 'user',
      content: [
        { type: 'text' as const, text: 'What is this?' },
        { type: 'image_url' as const, image_url: { url: redSquare(4) } },
      ],
    },
  ];
  assert.deepEqual(toPrompt(messages), {
    system: 'Be brief.',
    prompt: 'What is this?',
  });
  const [picture] = picturesOf(messages);
  assert.equal(picture?.source.media_type, 'image/png');
  assert.ok(picture?.source.data.length);
  assert.equal(
    streamResult(
      '{"type":"system"}\n{"type":"assistant"}\n{"type":"result","result":"A red square"}\n',
    ).result,
    'A red square',
  );
});
