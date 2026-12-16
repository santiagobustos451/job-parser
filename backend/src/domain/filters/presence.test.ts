import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Job } from '../../jobs/types.ts';
import { needsPresence } from './presence.ts';

const rules = {
  onsiteCities: ['Córdoba'],
  remoteRegions: ['Argentina', 'LATAM', 'Europe', 'Brazil'],
};
const BA = 'Buenos Aires, Provincia de Buenos Aires, Argentina';

/** A job its board flagged as remote. */
function needs(
  location: string,
  description: string,
  title = 'Analista Funcional',
  source = 'linkedin',
): boolean {
  const job: Job = {
    source,
    sourceId: '1',
    title,
    company: 'Acme',
    location,
    url: 'https://example.com/1',
    directUrl: null,
    datePosted: null,
    description,
    isRemote: true,
    salary: { min: null, max: null, currency: null, interval: null },
  };
  return needsPresence(job, rules);
}

test('office and hybrid jobs in another city are not remote', () => {
  assert.ok(needs(BA, 'Vacante 100% presencial.'));
  assert.ok(needs('Argentina', 'Lugar: Villa Crespo. Modalidad: híbrida.'));
  assert.ok(needs(BA, 'Esquema: Full time - Híbrido 3x2'));
  assert.ok(needs('Argentina', 'We offer a hybrid work model.'));
  assert.ok(needs(BA, 'Great team.', 'Analista Jr | Híbrido - Zárate'));
});

test('a city with no word about remote work counts as that city', () => {
  assert.ok(needs(BA, 'Buscamos un analista con experiencia en SQL.'));
  assert.ok(needs(BA, 'Collaborate with remote and distributed teams.'));
  // The whole country, or a board whose flag can be trusted, says nothing against it.
  assert.ok(!needs('Argentina', 'Buscamos un analista.'));
  assert.ok(!needs(BA, 'Buscamos un analista.', 'Analista', 'himalayas'));
});

test('remote jobs listed under another city stay', () => {
  assert.ok(!needs(BA, 'Work setup: Fully Remote'));
  assert.ok(!needs(BA, 'Lugar de trabajo: Remoto'));
  assert.ok(!needs(BA, 'Working remotely from Latin America.'));
  assert.ok(!needs(BA, 'Great team.', 'Support Specialist | Remote'));
  assert.ok(!needs(`${BA} (Remote)`, ''));
  assert.ok(!needs('Argentina', 'Flexible: hybrid, remote, or in-office.'));
  assert.ok(!needs('Argentina', '100% remote. Experience with hybrid work.'));
});

test('having to live in another city closes a remote job', () => {
  assert.ok(needs('Argentina', 'Based in the Buenos Aires area. Remote.'));
  assert.ok(needs('Argentina', '100% remoto. Residir en CABA o GBA.'));
  assert.ok(!needs('Argentina', 'We are a company based in Buenos Aires.'));
  assert.ok(!needs('Argentina', 'Candidates based in CABA, Córdoba, Rosario.'));
});

test('the own city and places worth moving to are left alone', () => {
  assert.ok(!needs('Córdoba, Córdoba, Argentina', 'Modalidad híbrida.'));
  assert.ok(!needs('Argentina', 'Modalidad: híbrida en Córdoba.'));
  assert.ok(!needs('Madrid, Spain', 'Hybrid work model.'));
});
