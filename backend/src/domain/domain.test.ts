import assert from 'node:assert/strict';
import { buildApplicationMessages } from './prompts/application.ts';
import type { Job, StoredJob } from '../jobs/types.ts';
import { needsMove, remoteEligibility } from './filters/eligibility.ts';
import { titleMatches, wantsTitle } from './filters/title.ts';
import { payFacts, workMode } from './job-facts.ts';
import { learnWeights } from './scoring/learn.ts';
import { sweepRequest } from '../runs/search-run.ts';
import { test } from 'node:test';
import { fakeCv, fakeJob, fakeTarget } from '../fixtures.ts';
import { validateMasterProfile } from './cv/validate.ts';
import { filterJobs } from './filters/index.ts';
import { passesLocation } from './filters/location.ts';
import { computeRank, scoreJob } from './scoring/deterministic.ts';
import { parseTargetInput, searchLocations } from './targets.ts';
import { containsTerm } from './text.ts';

test('containsTerm matches whole terms, ignoring case and accents', () => {
  assert.equal(containsTerm('Jefe de Administración', 'administracion'), true);
  assert.equal(containsTerm('Internal tools engineer', 'intern'), false);
  assert.equal(containsTerm('We use C++ daily', 'c++'), true);
  assert.equal(containsTerm('Node.js developer', 'node.js'), true);
});

test('location: on-site jobs need an allowed city', () => {
  const target = fakeTarget();
  assert.equal(
    passesLocation(
      fakeJob({ isRemote: false, location: 'Cordoba, Argentina' }),
      target,
    ),
    true,
  );
  assert.equal(
    passesLocation(
      fakeJob({ isRemote: false, location: 'Madrid, Spain' }),
      target,
    ),
    false,
  );
});

test('location: remote jobs need an allowed region or a generic label', () => {
  const target = fakeTarget();
  assert.equal(passesLocation(fakeJob({ location: 'Remote' }), target), true);
  assert.equal(
    passesLocation(fakeJob({ location: 'Remote, LATAM' }), target),
    true,
  );
  assert.equal(
    passesLocation(fakeJob({ location: 'Berlin, Germany' }), target),
    false,
  );
  assert.equal(
    passesLocation(
      fakeJob({ location: null }),
      fakeTarget({ allowUnspecifiedRemote: false }),
    ),
    false,
  );
});

test('location: policies restrict remote vs on-site', () => {
  const remote = fakeJob({ location: 'Remote' });
  const onsite = fakeJob({ isRemote: false, location: 'Córdoba' });
  assert.equal(
    passesLocation(remote, fakeTarget({ remotePolicy: 'onsite_only' })),
    false,
  );
  assert.equal(
    passesLocation(onsite, fakeTarget({ remotePolicy: 'remote_only' })),
    false,
  );
  assert.equal(
    passesLocation(onsite, fakeTarget({ remotePolicy: 'onsite_only' })),
    true,
  );
});

test('filterJobs separates location and title rejections', () => {
  const result = filterJobs(
    [
      fakeJob({ sourceId: 'a' }),
      fakeJob({ sourceId: 'b', location: 'Paris, France' }),
      fakeJob({ sourceId: 'c', title: 'Frontend Intern' }),
    ],
    fakeTarget(),
  );
  assert.deepEqual(
    [
      result.kept.length,
      result.rejectedByLocation.length,
      result.rejectedByTitle.length,
    ],
    [1, 1, 1],
  );
});

test('scoring: relevant jobs outrank irrelevant ones, and weights sum to 100', () => {
  const target = fakeTarget();
  const skills = ['TypeScript', 'React', 'SQL'];
  const good = scoreJob(fakeJob(), target, skills);
  const bad = scoreJob(
    fakeJob({
      title: 'Warehouse Operator',
      description: 'Lift boxes.',
      datePosted: '2020-01-01',
    }),
    target,
    skills,
  );
  assert.ok(good.score > bad.score + 40, `${good.score} vs ${bad.score}`);
  assert.ok(good.score <= 100);
});

test('rank blends scores only when an LLM score exists', () => {
  assert.equal(computeRank(50, null), 50);
  assert.equal(computeRank(50, 100), 90);
  // Strong keywords do not save a job the model rates poorly.
  assert.ok(computeRank(81, 22) < computeRank(50, 50));
});

test('master CV validation reports field paths', () => {
  assert.equal(validateMasterProfile(fakeCv).ok, true);
  const result = validateMasterProfile({
    ...fakeCv,
    skills: [{ category: '', items: 'x' }],
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.some((e) => e.path === 'skills[0].category'));
    assert.ok(result.errors.some((e) => e.path === 'skills[0].items'));
  }
});

test('target input: defaults, validation, and search locations', () => {
  const input = parseTargetInput({
    name: 'X',
    searchTerms: ['Dev A', 'dev a', 'Dev B'],
  });
  assert.deepEqual(input.queries, ['Dev A', 'Dev B']);
  assert.equal(input.remotePolicy, 'remote_ok');
  assert.throws(
    () => parseTargetInput({ name: 'X', searchTerms: [] }),
    /searchTerms/,
  );
  assert.throws(
    () =>
      parseTargetInput({
        name: 'X',
        searchTerms: ['abc'],
        remotePolicy: 'onsite_only',
      }),
    /onsiteCities/,
  );
  assert.deepEqual(searchLocations(fakeTarget()), ['Córdoba', 'Remote']);
  assert.deepEqual(
    searchLocations(fakeTarget({ remotePolicy: 'onsite_only' })),
    ['Córdoba'],
  );
});

test('title matching: one term as a phrase; no terms accepts all', () => {
  const terms = ['full stack', 'analista funcional', 'PHP'];
  assert.equal(titleMatches('Desarrollador Full Stack Sr', terms), true);
  assert.equal(
    titleMatches('Stack Overflow Full Time Moderator', terms),
    false,
  );
  assert.equal(titleMatches('Analista de Soporte Funcional', terms), false);
  assert.equal(titleMatches('Analista Funcional SAP', terms), true);
  assert.equal(titleMatches('Analista Contable', terms), false);
  assert.equal(titleMatches('Programador PHP/Symfony', terms), true);
  assert.equal(titleMatches('Anything', []), true);
  assert.equal(
    wantsTitle('Full Stack Intern', {
      searchTerms: terms,
      excludedTitleKeywords: ['intern'],
    }),
    false,
  );
});

test('remote eligibility: open, restricted, mixed and silent postings', () => {
  const regions = ['Argentina', 'LATAM'];
  const remote = (location: string, description: string) =>
    fakeJob({ isRemote: true, location, description });
  assert.equal(
    remoteEligibility(
      remote('Remote', 'Open to candidates in Latin America.'),
      regions,
    ),
    'eligible',
  );
  assert.equal(
    remoteEligibility(
      remote('Buenos Aires, Argentina', 'Remote role.'),
      regions,
    ),
    'eligible',
  );
  assert.equal(
    remoteEligibility(remote('Remote', 'Work from anywhere.'), regions),
    'eligible',
  );
  assert.equal(
    remoteEligibility(
      remote('Remote', 'You must be located in the United States.'),
      regions,
    ),
    'not_eligible',
  );
  assert.equal(
    remoteEligibility(remote('Remote (US)', 'Great team.'), regions),
    'not_eligible',
  );
  assert.equal(
    remoteEligibility(
      remote('Remote', 'US-based preferred, LATAM considered.'),
      regions,
    ),
    'unclear',
  );
  assert.equal(
    remoteEligibility(remote('Remote', 'Great team.'), regions),
    'unclear',
  );
  // Not remote: the location rules decide, not this check.
  assert.equal(
    remoteEligibility(
      fakeJob({ isRemote: false, description: 'US only' }),
      regions,
    ),
    'eligible',
  );

  const kept = filterJobs(
    [
      remote('Remote', 'Must reside in the United States.'),
      fakeJob({
        sourceId: 'ok',
        isRemote: true,
        location: 'Remote',
        description: 'LATAM welcome',
      }),
    ],
    fakeTarget(),
  );
  assert.deepEqual([kept.kept.length, kept.rejectedByLocation.length], [1, 1]);
});

test('sweepRequest: targets share one request, words taken in turns', () => {
  const request = sweepRequest([
    fakeTarget({ queries: ['developer', 'php'], queriesEs: ['desarrollador'] }),
    fakeTarget({
      id: 'b',
      queries: ['analyst', 'Developer'],
      queriesEs: [],
      remotePolicy: 'onsite_only',
      remoteRegions: ['Europe'],
    }),
  ]);
  assert.deepEqual(request.queries.base, ['developer', 'analyst', 'php']);
  assert.deepEqual(request.queries.es, ['desarrollador']);
  assert.deepEqual(request.locations, ['Córdoba', 'Remote']);
  assert.deepEqual(request.remoteRegions, ['Argentina', 'LATAM']);
});

test('remote eligibility: a remote location naming only other places is closed', () => {
  const regions = ['Argentina', 'LATAM'];
  const remote = (location: string) =>
    fakeJob({ isRemote: true, location, description: 'Great team.' });
  assert.equal(
    remoteEligibility(remote('Remote (USA)'), regions),
    'not_eligible',
  );
  assert.equal(
    remoteEligibility(remote('Remote (Europe)'), regions),
    'not_eligible',
  );
  // US and LATAM together is a mixed message: kept, flagged.
  assert.equal(
    remoteEligibility(remote('Remote (USA, LATAM)'), regions),
    'unclear',
  );
  assert.equal(
    remoteEligibility(remote('Remote (Worldwide)'), regions),
    'eligible',
  );
  assert.equal(
    remoteEligibility(
      remote('Remote, open to Argentina and 9 more countries'),
      regions,
    ),
    'eligible',
  );
});

test('job facts: work mode and pay', () => {
  assert.equal(
    workMode(fakeJob({ isRemote: true, location: 'Remote' })),
    'remote',
  );
  assert.equal(
    workMode(fakeJob({ isRemote: false, location: 'Hybrid, Córdoba' })),
    'hybrid',
  );
  assert.equal(
    workMode(
      fakeJob({
        isRemote: false,
        location: 'Córdoba',
        description: 'Modalidad híbrida, 3 días.',
      }),
    ),
    'hybrid',
  );
  assert.equal(
    workMode(
      fakeJob({
        isRemote: false,
        location: 'Córdoba',
        description: 'Office job.',
      }),
    ),
    'onsite',
  );
  assert.equal(
    workMode(
      fakeJob({
        isRemote: null,
        location: 'Córdoba',
        description: 'Trabajo 100% remoto.',
      }),
    ),
    'remote',
  );
  assert.equal(
    workMode(
      fakeJob({
        isRemote: null,
        location: 'Córdoba',
        description: 'Nothing here.',
      }),
    ),
    null,
  );

  const usd = payFacts(
    fakeJob({
      salary: { min: 2300, max: 2500, currency: 'USD', interval: 'monthly' },
    }),
  );
  assert.deepEqual(usd, {
    currency: 'USD',
    foreign: true,
    text: 'USD 2,300-2,500 / month',
  });
  const ars = payFacts(
    fakeJob({
      description: 'Sueldo en pesos.',
      salary: { min: null, max: null, currency: null, interval: null },
    }),
  );
  assert.deepEqual(ars, { currency: 'ARS', foreign: false, text: null });
  assert.equal(
    payFacts(
      fakeJob({
        description: 'Pago en dólares.',
        salary: { min: null, max: null, currency: null, interval: null },
      }),
    ).foreign,
    true,
  );
});

test('learning from ratings: weights move toward what separates liked jobs', () => {
  const sample = (title: number, recency: number, positive: boolean) => ({
    breakdown: { title, keywords: 10, skills: 7.5, recency, location: 5 },
    positive,
  });
  assert.equal(
    learnWeights([sample(35, 20, true), sample(0, 20, false)]),
    null,
  );

  const samples = [
    ...Array.from({ length: 10 }, () => sample(35, 10, true)),
    ...Array.from({ length: 10 }, () => sample(7, 10, false)),
  ];
  const learned = learnWeights(samples);
  assert.ok(learned);
  assert.equal(learned.positives, 10);
  assert.equal(learned.separation.title, 0.8);
  assert.equal(learned.separation.recency, 0);
  // Title doubles (capped), the rest keep their ratios, and the total stays 100.
  assert.ok(learned.weights.title > 35);
  assert.ok(learned.weights.recency < 20);
  const total = Object.values(learned.weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 100) < 0.5);
});

test('remote eligibility: Europe and Brazil are accepted when asked for, and flagged', () => {
  const regions = ['Argentina', 'LATAM', 'Europe', 'Brazil'];
  const check = (location: string, description = 'Great team.') =>
    remoteEligibility(
      fakeJob({ isRemote: true, location, description }),
      regions,
    );
  for (const place of ['Remote (Europe)', 'Remote (Spain, Germany)', 'Brazil'])
    assert.equal(check(place), 'away', place);
  assert.equal(check('Remote', 'You must be located in the EU.'), 'away');
  assert.equal(check('Remote', 'EU only.'), 'away');
  // Open to home as well: nothing to flag.
  assert.equal(check('Remote (Argentina, Brazil)'), 'eligible');
  // Other places stay closed, also next to a rule about Europe.
  assert.equal(check('Remote (UK)'), 'not_eligible');
  assert.equal(check('Remote (USA)'), 'not_eligible');
  assert.equal(
    check('Remote', 'EU only. US citizen required.'),
    'not_eligible',
  );
  // Not asked for: as before.
  assert.equal(
    remoteEligibility(
      fakeJob({ isRemote: true, location: 'Remote (Europe)' }),
      ['Argentina'],
    ),
    'not_eligible',
  );
  // Both filters agree, so a country alone is enough.
  const kept = filterJobs(
    [fakeJob({ isRemote: true, location: 'Remote (Portugal)' })],
    fakeTarget({ remoteRegions: regions }),
  );
  assert.equal(kept.kept.length, 1);
});

test('remote eligibility: jobs in Brazil or Europe that need another language are dropped', () => {
  const check = (description: string, location = 'Remote (Brazil)') =>
    remoteEligibility(fakeJob({ isRemote: true, location, description }), [
      'LATAM',
      'Europe',
      'Brazil',
    ]);
  for (const text of [
    'Fluent in English and Portuguese.',
    'Portuguese: native or C2.',
    'You must speak Portuguese.',
    'SQL is preferred.\n- Fluency in English and Portuguese required.',
    'Buscamos um Engenheiro para atuar na automação e integração de soluções. Formação superior. Contratação remota.',
    'Você vai integrar nossa equipe. Não é preciso experiência: uma vaga com trabalho remoto e conhecimento de SQL. Envie seu CV.',
  ])
    assert.equal(check(text), 'not_eligible', text);
  for (const text of [
    'Fluent English. Portuguese is a plus.',
    'Nice to have: fluent Portuguese.',
    'You can be in São Paulo. Our office is near the São João station.',
    'Fluent English required. We have an office in Brazil.',
  ])
    assert.equal(check(text), 'away', text);
  assert.equal(
    check('Fluent German required.', 'Remote (Germany)'),
    'not_eligible',
  );
  assert.equal(
    remoteEligibility(
      fakeJob({
        isRemote: true,
        title: 'Junior Java Developer with German',
        location: 'Remote (Spain)',
      }),
      ['Europe'],
    ),
    'not_eligible',
  );
  // Only for jobs limited to those regions.
  assert.equal(
    check('Fluent Portuguese required.', 'Remote (LATAM)'),
    'eligible',
  );
});

test('application prompt: EU citizenship is stated for jobs in Europe only', () => {
  const prompt = (overrides: Partial<Job>, euCitizenship = 'Italian') =>
    buildApplicationMessages(
      fakeCv,
      { ...fakeJob(overrides), id: 1, createdAt: '' } as StoredJob,
      'cover_letter',
      { euCitizenship },
    ).system.content as string;
  const stated = /EU citizen \(Italian passport\)/;
  assert.match(prompt({ location: 'Remote (Germany)' }), stated);
  assert.match(prompt({ location: 'Madrid, Spain', isRemote: false }), stated);
  assert.match(
    prompt({ location: 'Remote', description: 'Must be based in the EU.' }),
    stated,
  );
  for (const location of ['Remote (Argentina)', 'Remote (USA)', 'Remote (UK)'])
    assert.doesNotMatch(prompt({ location }), /EU citizen/, location);
  assert.doesNotMatch(prompt({ location: 'Remote (Italy)' }, ''), /EU citizen/);
});

test('office jobs in Europe and Brazil are kept as needing a move', () => {
  const target = fakeTarget({
    onsiteCities: ['Córdoba'],
    remoteRegions: ['Argentina', 'Europe', 'Brazil'],
  });
  const office = (location: string, description = 'Great team.') =>
    fakeJob({ isRemote: null, location, description });
  const move = (job: Job) => remoteEligibility(job, target.remoteRegions);

  assert.equal(move(office('Madrid, Community of Madrid, Spain')), 'move');
  assert.equal(move(office('São Paulo, São Paulo, Brazil')), 'move');
  assert.ok(passesLocation(office('Dublin, County Dublin, Ireland'), target));
  assert.ok(needsMove(office('Madrid, Spain'), target.remoteRegions));
  // Another language, another country, or no wish to move.
  assert.equal(
    move(office('Berlin, Germany', 'Fluent German is required.')),
    'not_eligible',
  );
  assert.ok(!passesLocation(office('Austin, Texas, United States'), target));
  assert.ok(!passesLocation(office('Buenos Aires, Argentina'), target));
  assert.ok(
    !passesLocation(
      office('Madrid, Spain'),
      fakeTarget({ onsiteCities: ['Córdoba'], remoteRegions: ['Argentina'] }),
    ),
  );
  assert.ok(!needsMove(office('Córdoba, Argentina'), target.remoteRegions));

  const written = (location: string) => {
    const { system, user } = buildApplicationMessages(
      fakeCv,
      { ...office(location), id: 1 } as StoredJob,
      'cover_letter',
    );
    return `${system.content}${user.content}`;
  };
  assert.match(written('Madrid, Spain'), /willing to relocate/);
  assert.doesNotMatch(written('Córdoba, Argentina'), /willing to relocate/);
});

test('countries written in Spanish count as Europe', () => {
  for (const location of ['Dublín, Dublín, Irlanda', 'Ámsterdam, Países Bajos'])
    assert.equal(
      remoteEligibility(fakeJob({ isRemote: null, location }), ['Europe']),
      'move',
    );
});
