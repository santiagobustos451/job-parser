import assert from 'node:assert/strict';
import { test } from 'node:test';
import { postingLanguage } from './interview.ts';

test('practice questions follow the language the posting is written in', () => {
  assert.equal(
    postingLanguage(
      'Location: Remote, open to candidates in Honduras and Argentina. You will work with our team on the QA of the product.',
    ),
    'en',
  );
  assert.equal(
    postingLanguage(
      'Buscamos un analista para el equipo de soporte. Trabajarás con los clientes de la empresa en Córdoba.',
    ),
    'es',
  );
  assert.equal(
    postingLanguage(
      'Procuramos uma pessoa para o time de suporte. Você vai trabalhar com os clientes da empresa em São Paulo.',
    ),
    'pt',
  );
  assert.equal(postingLanguage(''), 'en');
});
