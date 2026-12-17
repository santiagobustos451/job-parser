import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseTopCard } from '../jobs/sources/linkedin-parse.ts';
import {
  cutDescription,
  identifyLink,
  linkKey,
  pageText,
  readStructured,
  sharedText,
} from './posting.ts';

const LONG = 'You will build web pages and talk to customers. '.repeat(5);

const page = (...data: unknown[]) =>
  data
    .map(
      (d) =>
        `<script type="application/ld+json">${typeof d === 'string' ? d : JSON.stringify(d)}</script>`,
    )
    .join('\n');

test('links: the boards ids match the ones their readers use', () => {
  const id = (link: string) => {
    const { source, sourceId } = identifyLink(link);
    return `${source} ${sourceId}`;
  };
  for (const link of [
    'https://ar.linkedin.com/jobs/view/web-developer-at-acme-4502195578?trk=x',
    'https://www.linkedin.com/jobs/view/4502195578/',
    'https://www.linkedin.com/jobs/search/?currentJobId=4502195578&keywords=a',
  ]) {
    assert.equal(id(link), 'linkedin 4502195578');
  }
  assert.equal(
    id(
      'https://ar.computrabajo.com/ofertas-de-trabajo/oferta-de-trabajo-de-x-FA54E0D3C97EA48861373E686DCF3405#lc=1',
    ),
    'computrabajo FA54E0D3C97EA48861373E686DCF3405',
  );
  assert.equal(
    id('https://www.bumeran.com.ar/empleos/analista-acme-1118698753.html'),
    'bumeran 1118698753',
  );
  assert.equal(
    id('https://ar.indeed.com/jobs?q=php&vjk=289d7ac524c4ee18'),
    'indeed in-289d7ac524c4ee18',
  );
  assert.equal(
    id('https://careers.example/job?id=5&utm_source=mail#top'),
    'link https://careers.example/job?id=5',
  );
  assert.equal(
    linkKey('http://www.careers.example/job/5/?ref=a'),
    linkKey('https://careers.example/job/5'),
  );
  assert.notEqual(
    linkKey('https://careers.example/job?id=5'),
    linkKey('https://careers.example/job?id=6'),
  );
});

test('structured data: graph, remote countries, escaped markup, pay', () => {
  const read = readStructured(
    page(
      { '@type': 'Organization', name: 'Acme' },
      {
        '@graph': [
          {
            '@type': ['JobPosting'],
            title: 'Web &amp; App Developer',
            hiringOrganization: { name: 'Acme' },
            jobLocationType: 'TELECOMMUTE',
            applicantLocationRequirements: [
              { '@type': 'Country', name: 'Argentina' },
              { '@type': 'Country', name: 'Chile' },
            ],
            datePosted: '2026-12-14T13:18:39-03:00',
            validThrough: '2027-01-01',
            description: `&lt;p&gt;Se busca programaci&amp;oacute;n&lt;/p&gt;&lt;ul&gt;&lt;li&gt;${LONG}&lt;/li&gt;&lt;/ul&gt;`,
            baseSalary: {
              currency: 'USD',
              value: { minValue: 2000, maxValue: '2500', unitText: 'MONTH' },
            },
          },
        ],
      },
    ),
    'https://acme.example/1',
  );
  assert.ok(read);
  const { draft } = read;
  assert.equal(draft.title, 'Web & App Developer');
  assert.equal(draft.location, 'Remote (Argentina, Chile)');
  assert.equal(draft.workMode, 'remote');
  assert.equal(draft.datePosted, '2026-12-14');
  assert.match(draft.description, /^Se busca programación\n+- You will/);
  assert.deepEqual(draft.salary, {
    min: 2000,
    max: 2500,
    currency: 'USD',
    interval: 'monthly',
  });
  assert.equal(read.closesOn, '2027-01-01');
});

test('structured data: raw line breaks, lists of jobs, placeholder pay', () => {
  const broken = `{"@type":"JobPosting","title":"Analista","description":"${LONG}
${LONG}","jobLocation":{"address":{"addressLocality":"Córdoba","addressRegion":"Córdoba","addressCountry":{"name":"Argentina"}}},"baseSalary":{"currency":"ARS","value":{"value":2000,"unitText":"MONTH"}}}`;
  const draft = readStructured(page(broken), 'https://a.example/1')?.draft;
  assert.equal(draft?.location, 'Córdoba, Argentina');
  assert.equal(draft?.salary.max, null);

  const job = (n: number) => ({
    '@type': 'JobPosting',
    title: `Job ${n}`,
    url: `https://a.example/${n}`,
    description: LONG,
  });
  const listed = page([job(1), job(2)]);
  assert.equal(readStructured(listed, 'https://a.example/jobs'), null);
  assert.equal(
    readStructured(listed, 'https://a.example/2')?.draft.title,
    'Job 2',
  );
  assert.equal(readStructured('<p>No data</p>', 'https://a.example/'), null);
});

test('page text: menus are left out and the description is cut where told', () => {
  const text = pageText(
    `<head><title>x</title></head><nav>Home</nav><h1>Cook</h1><p>We need a cook. ${LONG}</p><p>Send your CV today please.</p><footer>Legal</footer>`,
  );
  assert.doesNotMatch(text, /Home|Legal/);
  const cut = cutDescription(
    `${text}\nRelated jobs`,
    'We need  a cook.',
    'Send your CV today please.',
  );
  assert.match(cut, /^We need a cook[\s\S]*today please\.$/);
  // Words that are not there leave the whole text.
  assert.match(cutDescription(text, 'not in here', null), /^Cook/);
});

test('reposts share most of their text; other jobs do not', () => {
  const words = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => `word${from + i}`).join(' ');
  const original = `${words(1000, 80)} ${words(0, 100)}`;
  assert.ok(sharedText(words(0, 100), original) > 0.95);
  assert.ok(sharedText(words(5000, 100), original) < 0.05);
  assert.equal(sharedText('too short', 'too short'), 0);
});

test('linkedin: title, company, place and age of one posting', () => {
  const html = readFileSync(
    join(
      import.meta.dirname,
      '../jobs/sources/__fixtures__/linkedin-detail.html',
    ),
    'utf8',
  );
  const top = parseTopCard(html);
  assert.match(top?.title ?? '', /^Project Manager/);
  assert.equal(top?.company, 'Canonical');
  assert.ok(top?.location);
  assert.match(top?.age ?? '', /\d+ \w+ ago|hace \d+/i);
});
