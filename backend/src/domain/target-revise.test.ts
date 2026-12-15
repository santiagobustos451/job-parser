import assert from 'node:assert/strict';
import test from 'node:test';
import type { LLMProvider } from '../llm/provider.ts';
import { diffLists, diffTargets, reviseTarget } from './target-revise.ts';
import type { EditableTarget } from './target-revise.ts';

const current: EditableTarget = {
  name: 'PM',
  searchTerms: ['Project Manager'],
  preferredKeywords: ['Python'],
  excludedTitleKeywords: ['intern'],
  queries: ['project manager'],
  queriesEs: [],
};

function fakeLlm(content: string | null): LLMProvider {
  return {
    complete: async () => ({ content, finishReason: 'stop' }),
  } as unknown as LLMProvider;
}

test('diffLists ignores case and order', () => {
  assert.deepEqual(diffLists(['A', 'b'], ['B', 'c']), {
    added: ['c'],
    removed: ['A'],
  });
  assert.deepEqual(diffLists(['A'], ['a']), { added: [], removed: [] });
});

test('diffTargets reports a renamed target and only changed lists', () => {
  const changes = diffTargets(current, {
    ...current,
    name: 'Project Lead',
    queriesEs: ['gerente de proyectos'],
  });
  assert.deepEqual(changes, [
    { field: 'name', from: 'PM', to: 'Project Lead' },
    { field: 'queriesEs', added: ['gerente de proyectos'], removed: [] },
  ]);
});

test('reviseTarget keeps fields the model omits and cleans queries', async () => {
  const result = await reviseTarget(
    fakeLlm(
      JSON.stringify({
        searchTerms: ['Project Manager', 'Gerente de Proyectos'],
        queries: ['project manager', '\"PROJECT MANAGER\"', 'ab'],
        queriesEs: ['gerente de proyectos'],
      }),
    ),
    current,
    'add Spanish',
  );
  assert.equal(result.target.name, 'PM');
  assert.deepEqual(result.target.preferredKeywords, ['Python']);
  assert.deepEqual(result.target.excludedTitleKeywords, ['intern']);
  // The quoted duplicate and the too-short query are dropped.
  assert.deepEqual(result.target.queries, ['project manager']);
  assert.equal(result.changes.length, 2);
});

test('reviseTarget rejects unusable output', async () => {
  await assert.rejects(
    reviseTarget(fakeLlm('not json'), current, 'add Spanish'),
    /usable change/,
  );
  await assert.rejects(
    reviseTarget(fakeLlm(JSON.stringify({ queries: [] })), current, 'x y z'),
    /without job titles or queries/,
  );
});
