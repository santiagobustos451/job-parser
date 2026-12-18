import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeCv } from '../../fixtures.ts';
import type { LLMProvider, Message } from '../../llm/provider.ts';
import { answerable, prefillAnswers } from './prefill.ts';

function fakeLlm(
  answer: (asked: string[]) => unknown,
  seen: Message[][] = [],
): LLMProvider {
  return {
    model: 'fake',
    label: 'fake',
    async complete(messages) {
      seen.push(messages);
      const asked = JSON.parse(messages[1]!.content as string)
        .questions as string[];
      return { content: JSON.stringify(answer(asked)), finishReason: 'stop' };
    },
  };
}

test('answerable leaves pay, papers and personal traits to the person', () => {
  assert.equal(
    answerable('What is your current or most recent job title?'),
    true,
  );
  assert.equal(answerable('¿Cuál es tu nivel de Excel?'), true);
  assert.equal(answerable('¿Cuál es tu nacionalidad?'), false);
  assert.equal(answerable('What are your salary expectations?'), false);
  assert.equal(answerable('Do you require visa sponsorship?'), false);
  assert.equal(answerable('What is your gender?'), false);
});

test('prefillAnswers sends only answerable questions and keeps only real answers to them', async () => {
  const seen: Message[][] = [];
  const answers = await prefillAnswers(
    fakeLlm(
      () => ({
        answers: [
          {
            question: 'what is your current or most recent job title?',
            answer: 'Tester',
          },
          {
            question: 'How many years of professional experience do you have?',
            answer: 6,
          },
          { question: 'Are you willing to relocate?', answer: '' },
          { question: 'A question nobody asked', answer: 'Yes' },
        ],
      }),
      seen,
    ),
    fakeCv,
    [
      'What is your current or most recent job title?',
      'How many years of professional experience do you have?',
      'Are you willing to relocate?',
      '¿Cuál es tu nacionalidad?',
    ],
  );
  assert.deepEqual(answers.extra, []);
  assert.deepEqual(answers.answers, [
    {
      question: 'What is your current or most recent job title?',
      answer: 'Tester',
    },
    {
      question: 'How many years of professional experience do you have?',
      answer: '6',
    },
  ]);
  const sent = seen[0]![1]!.content as string;
  assert.ok(!sent.includes('nacionalidad'));
  assert.ok(!sent.includes(fakeCv.identity.email));
});

test('prefillAnswers asks nothing when no question is answerable', async () => {
  const seen: Message[][] = [];
  assert.deepEqual(
    await prefillAnswers(
      fakeLlm(() => ({}), seen),
      fakeCv,
      ['Expected salary?'],
    ),
    { answers: [], extra: [] },
  );
  assert.equal(seen.length, 0);
});

test("prefillAnswers adds questions for the person's field, never personal ones or repeats", async () => {
  const seen: Message[][] = [];
  const result = await prefillAnswers(
    fakeLlm(
      () => ({
        answers: [],
        extra: [
          {
            question: 'How many years have you worked with Python?',
            answer: '5',
          },
          { question: 'What is your level of SQL?', answer: '' },
          { question: 'What are your salary expectations?', answer: '2000' },
          { question: 'What is your time zone?', answer: 'UTC-3' },
          {
            question: 'How many years have you worked with Python?',
            answer: '5',
          },
        ],
      }),
      seen,
    ),
    fakeCv,
    ['What is your time zone?'],
    true,
  );
  assert.deepEqual(result.extra, [
    { question: 'How many years have you worked with Python?', answer: '5' },
    { question: 'What is your level of SQL?', answer: '' },
  ]);
  assert.equal(JSON.parse(seen[0]![1]!.content as string).suggest, true);
});
