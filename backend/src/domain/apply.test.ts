import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeJob } from '../fixtures.ts';
import { parseDetail } from '../jobs/sources/linkedin-parse.ts';
import { applyEmail, applyInfo } from './apply.ts';

test('apply: only addresses that invite applications count', () => {
  for (const text of [
    'Send your resume to jobs@acme.example.',
    'Envianos tu CV a rrhh@acme.com.ar',
    'Interesados enviar CV con remuneración pretendida: busquedas@acme.example',
    'To apply: hello@acme.example',
    'Training is provided. Thank you Ana ana@acme.example',
  ]) {
    assert.match(applyEmail(text) ?? '', /@acme/, text);
  }
  for (const text of [
    'If you need assistance or accommodation to apply, contact help@acme.example',
    'For a disability request, send an email with your application number to x@acme.example',
    'Beware of fraud. We never ask for your CV from other@acme.example',
    'You will manage the support@acme.example inbox.',
    'No address here.',
  ]) {
    assert.equal(applyEmail(text), null, text);
  }
});

test('apply: method from links, board and text', () => {
  const form = applyInfo(
    fakeJob({ directUrl: 'https://boards.greenhouse.io/acme/jobs/1' }),
  );
  assert.equal(form.method, 'company_form');
  assert.equal(form.system, 'Greenhouse');
  assert.equal(
    applyInfo(fakeJob({ directUrl: 'https://himalayas.app/x' })).method,
    'board',
  );
  // A look-alike host is not the form system.
  assert.equal(
    applyInfo(fakeJob({ directUrl: 'https://notlever.co/x' })).system,
    null,
  );
  assert.equal(
    applyInfo(fakeJob({ directUrl: 'javascript:alert(1)' })).method,
    'board',
  );
  const linkedin = { source: 'linkedin' };
  assert.equal(applyInfo(fakeJob(linkedin)).method, 'unknown');
  assert.equal(
    applyInfo(fakeJob({ ...linkedin, applyOnBoard: true })).method,
    'board',
  );
  assert.equal(
    applyInfo(fakeJob({ ...linkedin, applyOnBoard: false })).method,
    'company_form',
  );
  assert.equal(
    applyInfo(fakeJob({ description: 'Send your CV to a@acme.example' }))
      .method,
    'email',
  );
});

test('apply: LinkedIn pages say where the button leads', () => {
  const page = (kind: string) =>
    `<button data-tracking-control-name="public_jobs_apply-link-${kind}">Apply</button>
     <div class="show-more-less-html__markup">Text</div>`;
  assert.equal(parseDetail(page('onsite'))?.applyOnBoard, true);
  assert.equal(parseDetail(page('simple_onsite'))?.applyOnBoard, true);
  assert.equal(parseDetail(page('offsite_sign-up-modal'))?.applyOnBoard, false);
  assert.equal(parseDetail(page('other'))?.applyOnBoard, undefined);
});
