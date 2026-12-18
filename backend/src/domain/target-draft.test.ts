import assert from 'node:assert/strict';
import test from 'node:test';
import type { LLMProvider } from '../llm/provider.ts';
import { draftTarget } from './target-draft.ts';
import { broadQueries, safeExclusions } from './targets.ts';

function fakeLlm(content: string): LLMProvider {
  return {
    complete: async () => ({ content, finishReason: 'stop' }),
  } as unknown as LLMProvider;
}

test('broadQueries drops search words that only narrow a broader one in the list', () => {
  assert.deepEqual(
    broadQueries([
      'support',
      'technical support',
      'help desk',
      'soporte',
      'Soporte Técnico',
    ]),
    ['support', 'help desk', 'soporte'],
  );
  assert.deepEqual(
    broadQueries(['analista', 'analista funcional', 'líder de proyecto']),
    ['analista', 'líder de proyecto'],
  );
  // Without the broad word, the specific one stays.
  assert.deepEqual(broadQueries(['project manager', 'coordinator']), [
    'project manager',
    'coordinator',
  ]);
});

test('safeExclusions drops level words and words from the target own titles', () => {
  const titles = ['Data Analyst', 'Data Engineer', 'Analista de Datos'];
  assert.deepEqual(
    safeExclusions(
      [
        'Engineer',
        'Senior',
        'Lead',
        'Nurse',
        'Enfermero',
        'Analista',
        'Sales Manager',
      ],
      titles,
    ),
    ['Nurse', 'Enfermero', 'Sales Manager'],
  );
  assert.deepEqual(safeExclusions([], titles), []);
  const many = ['a1x', 'b2x', 'c3x', 'd4x', 'e5x', 'f6x', 'g7x', 'h8x'];
  assert.equal(safeExclusions(many, titles).length, 6);
});

test('draftTarget keeps queries broad-looking output, trims exclusions, and reads queriesEs', async () => {
  const draft = await draftTarget(
    fakeLlm(
      JSON.stringify({
        coreRole: 'Project Manager',
        name: 'Project Manager',
        searchTerms: ['Project Manager', 'Gerente de Proyectos'],
        preferredKeywords: ['Python'],
        excludedTitleKeywords: ['Manager', 'Senior', 'Nurse', 'Director'],
        queries: ['Project Manager', 'Project Lead'],
        queriesEs: ['Gerente de Proyectos'],
      }),
    ),
    'I want to lead technical projects',
    [],
  );
  assert.equal(draft.name, 'Project Manager');
  // "Manager" appears in the target's own titles and "Senior" is a level word.
  assert.deepEqual(draft.excludedTitleKeywords, ['Nurse', 'Director']);
  assert.deepEqual(draft.queries, ['Project Manager', 'Project Lead']);
  assert.deepEqual(draft.queriesEs, ['Gerente de Proyectos']);
});
