import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fakeCv, fakeJob, fakeTarget } from '../fixtures.ts';
import type { Job, StoredJob } from '../jobs/types.ts';
import { findCountry, inHomeCountry, setHomeCountry } from './countries.ts';
import { needsMove, remoteEligibility } from './filters/eligibility.ts';
import { passesLocation } from './filters/location.ts';
import { needsPresence } from './filters/presence.ts';
import { movePlaces } from './filters/regions.ts';
import { EMPTY_ANSWERS, matchForm } from './forms/match.ts';
import { payFacts } from './job-facts.ts';
import { buildApplicationMessages } from './prompts/application.ts';
import { withHomePlaces } from './targets.ts';

afterEach(() => setHomeCountry(null));

const remote = (location: string, description = 'Great team.') =>
  fakeJob({ isRemote: true, location, description, source: 'linkedin' });
const office = (location: string, description = 'Great team.') =>
  fakeJob({ isRemote: false, location, description });

test('countries are found by name, in either language, or by code', () => {
  assert.equal(findCountry(' méxico ')?.code, 'MX');
  assert.equal(findCountry('España')?.name, 'Spain');
  assert.equal(findCountry('UK')?.code, 'GB');
  assert.equal(findCountry('br')?.name, 'Brazil');
  assert.equal(findCountry('Atlantis'), null);
});

test('living in another city closes a remote job in any country', () => {
  const mexico = { onsiteCities: ['Puebla'], remoteRegions: ['Mexico'] };
  setHomeCountry('Mexico');
  assert.ok(
    needsPresence(remote('Mexico', '100% remoto. Residir en CDMX.'), mexico),
  );
  assert.ok(
    !needsPresence(remote('Mexico', '100% remoto. Residir en Puebla.'), mexico),
  );
  // No list of cities for this one: the job's own city counts.
  setHomeCountry('Poland');
  const poland = { onsiteCities: ['Gdansk'], remoteRegions: ['Poland'] };
  const job = remote(
    'Warsaw, Poland',
    'Fully remote. Must be based in Warsaw.',
  );
  assert.ok(needsPresence(job, poland));
});

test('in Spain, Spain and Europe are home and the rest of Europe is not', () => {
  setHomeCountry('Spain');
  const target = fakeTarget({
    onsiteCities: ['Madrid'],
    remoteRegions: ['Spain', 'Europe'],
  });
  const can = (job: Job) => remoteEligibility(job, target.remoteRegions);
  assert.equal(can(remote('Remote (Europe)')), 'eligible');
  assert.equal(can(remote('Remote (España)')), 'eligible');
  assert.equal(can(remote('Remote', 'Must be based in the EU.')), 'eligible');
  assert.equal(can(remote('Remote (Germany)')), 'away');
  assert.equal(can(remote('Remote (USA)')), 'not_eligible');
  assert.ok(!needsMove(office('Madrid, Spain'), target.remoteRegions));
  assert.ok(needsMove(office('Dublin, Ireland'), target.remoteRegions));
  assert.ok(passesLocation(office('Madrid, España'), target));
  assert.ok(!passesLocation(office('Barcelona, Spain'), target));
  assert.deepEqual(
    movePlaces(target.remoteRegions).map((p) => p.place),
    ['European Union'],
  );
});

test('in Brazil, jobs in Portuguese are kept and are no move', () => {
  const job = remote(
    'São Paulo, Brazil',
    'Trabalho remoto. Português fluente.',
  );
  assert.equal(remoteEligibility(job, ['Brazil']), 'not_eligible');
  setHomeCountry('Brazil');
  assert.equal(remoteEligibility(job, ['Brazil']), 'eligible');
  assert.deepEqual(movePlaces(['Brazil']), []);
});

test('"US only" is open to someone who lives there', () => {
  const only = remote('Remote (US only)', 'Join us.');
  assert.equal(remoteEligibility(only, ['Argentina']), 'not_eligible');
  setHomeCountry('United States');
  assert.equal(remoteEligibility(only, ['United States']), 'eligible');
  // "us" the word is not the country.
  assert.equal(
    remoteEligibility(remote('Remote', 'Join us.'), ['United States']),
    'unclear',
  );
});

test('letters say where the CV says the person lives', () => {
  const letter = (location: string) =>
    buildApplicationMessages(
      { ...fakeCv, identity: { ...fakeCv.identity, location } },
      { ...office('Dublin, Ireland'), id: 1, createdAt: '' } as StoredJob,
      'cover_letter',
    ).system.content as string;
  assert.match(letter('Lima, Peru'), /lives in Lima, Peru and is willing/);
  assert.match(letter(''), /the candidate is willing to relocate/);
});

test('pay is in the currency of the country', () => {
  setHomeCountry('Mexico');
  const job = { ...fakeJob(), description: 'Sueldo: 20,000 pesos' };
  assert.equal(payFacts(job).currency, 'MXN');

  const ask = (
    label: string,
    location: string,
    salaryCurrency: string,
    kind: 'text' | 'number' = 'text',
  ) => {
    setHomeCountry(location.split(', ')[1]!);
    const r = matchForm(
      [
        {
          key: 'k',
          kind,
          label,
          name: '',
          autocomplete: '',
          options: [],
          maxLength: null,
        },
      ],
      { ...fakeCv, identity: { ...fakeCv.identity, location } },
      {
        ...EMPTY_ANSWERS,
        salaryUsd: '2000',
        salaryLocal: '3000',
        salaryCurrency,
      },
      null,
    );
    return r.fills[0]?.value ?? r.left[0]?.reason;
  };
  const mx = 'Puebla, Mexico';
  assert.equal(ask('Sueldo pretendido', mx, 'MXN'), 'MXN 3000 por mes');
  assert.equal(ask('Sueldo mensual pretendido en pesos', mx, 'MXN'), '3000');
  assert.match(
    ask('Sueldo pretendido en pesos argentinos', mx, 'MXN') as string,
    /another currency/,
  );
  assert.equal(
    ask('What are your salary expectations?', mx, 'MXN'),
    'USD 2000 per month',
  );
  // Outside Latin America a form in English is a local one.
  const uk = 'Leeds, United Kingdom';
  assert.equal(ask('Salary expectations', uk, 'GBP'), 'GBP 3000 per month');
  assert.equal(ask('Expected annual salary (£)', uk, 'GBP', 'number'), '36000');
  assert.equal(
    ask('Expected salary in dollars', 'Toronto, Canada', 'CAD'),
    'CAD 3000 per month',
  );
  // Saved before moving: not in this country's currency.
  assert.match(
    ask('Sueldo pretendido', mx, 'ARS') as string,
    /no salary saved in that currency/,
  );
  // One currency, one amount.
  assert.equal(
    ask('Sueldo pretendido', 'Quito, Ecuador', 'USD'),
    'USD 2000 per month',
  );
});

test('a new target with no places starts from where the person lives', () => {
  const { id, createdAt, updatedAt, ...input } = fakeTarget({
    remoteRegions: [],
    onsiteCities: [],
  });
  setHomeCountry('Mexico');
  let placed = withHomePlaces(input, 'Guadalajara, México');
  assert.deepEqual(placed.remoteRegions, ['Mexico', 'LATAM']);
  assert.deepEqual(placed.onsiteCities, ['Guadalajara']);
  // A city in another country is not an office the person can reach.
  assert.deepEqual(withHomePlaces(input, 'Madrid, Spain').onsiteCities, []);
  setHomeCountry('Spain');
  placed = withHomePlaces(input, 'Madrid');
  assert.deepEqual(placed.remoteRegions, ['Spain']);
  assert.deepEqual(placed.onsiteCities, ['Madrid']);
  // Places the person set are kept as they are.
  const own = { ...input, onsiteCities: ['Sevilla'] };
  assert.equal(withHomePlaces(own, 'Madrid'), own);
});

test('inHomeCountry: the country, its code, its cities or the user’s city', () => {
  setHomeCountry('Argentina');
  assert.equal(inHomeCountry('Córdoba, Córdoba, Argentina'), true);
  assert.equal(inHomeCountry('Buenos Aires, AR'), true);
  assert.equal(inHomeCountry('Remote - Rosario'), true);
  assert.equal(inHomeCountry('Villa Example', 'Villa Example'), true);
  assert.equal(inHomeCountry('São Paulo, Brazil'), false);
  assert.equal(inHomeCountry('Remote'), false);
  assert.equal(inHomeCountry('Madrid, Spain'), false);
  setHomeCountry('Uruguay');
  assert.equal(inHomeCountry('Montevideo'), true);
  assert.equal(inHomeCountry('Córdoba, Argentina'), false);
  setHomeCountry(null);
});
