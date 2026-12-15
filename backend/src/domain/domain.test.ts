import assert from 'node:assert/strict';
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
  assert.equal(computeRank(50, 100), 80);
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
