import { api } from '../api.js';
import { fill, errorNotice, formatDate, h, toast } from '../dom.js';
import { builder } from './profile-builder.js';

const EXAMPLE = `{
  "identity": { "name": "", "location": "", "headline": "", "email": "", "phone": "", "linkedin": "" },
  "experience": [
    { "type": "employment", "organization": "", "role": "", "startDate": "2021-03", "endDate": null, "description": ["What you did"] }
  ],
  "education": [
    { "institution": "", "title": "", "status": "completed", "startDate": "2015", "endDate": "2019" }
  ],
  "skills": [{ "category": "Languages", "items": ["TypeScript"] }],
  "languages": [{ "language": "English", "level": "C1" }]
}`;

export async function render(root) {
  const page = h('div', { class: 'page' });
  root.append(page);

  async function draw(building = false) {
    let stored = null;
    try {
      stored = await api.getProfile();
    } catch (error) {
      if (error.code !== 'profile_missing') {
        fill(page, errorNotice(error));
        return;
      }
    }

    const feedback = h('div');
    const text = h('textarea', {
      rows: 8,
      spellcheck: 'false',
      placeholder: 'Or paste the JSON here',
      'aria-label': 'CV JSON',
    });

    async function save(raw) {
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        fill(
          feedback,
          h(
            'div',
            { class: 'notice error', role: 'alert' },
            'That is not valid JSON. Check for missing commas or quotes.',
          ),
        );
        return;
      }
      try {
        await api.putProfile(parsed);
        toast('CV saved');
        await draw();
      } catch (error) {
        fill(feedback, errorNotice(error));
      }
    }

    const file = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      'aria-label': 'Choose CV file',
      onchange: async () => file.files[0] && save(await file.files[0].text()),
    });

    const cv = stored?.masterCv;
    // Without a CV the builder is the page; with one it opens on request.
    const open = building || !cv;
    page.classList.toggle('wide', open);
    fill(
      page,
      h('h1', null, 'Your CV'),
      cv
        ? h(
            'div',
            { class: 'stack' },
            h('div', null, h('h2', null, cv.identity.name), h('p', { class: 'lead' }, cv.identity.headline)),
            h(
              'p',
              { class: 'help' },
              `${cv.experience.length} roles, ${cv.education.length} education entries, ${cv.skills.flatMap((g) => g.items).length} skills, ${cv.languages.length} languages. Last saved ${formatDate(stored.updatedAt)}.`,
            ),
          )
        : h(
            'p',
            { class: 'lead' },
            'Build your profile with AI: add an old CV, links or notes, answer a few questions, and check the result. It is what jobs are rated against and what your applications are written from.',
          ),
      open
        ? h(
            'section',
            { class: 'block' },
            cv
              ? h(
                  'div',
                  { class: 'row' },
                  h('h2', null, 'Update it with AI'),
                  h('button', { type: 'button', onclick: () => draw() }, 'Close without saving'),
                )
              : null,
            await builder({ current: cv ?? null, onSaved: () => draw() }),
          )
        : h(
            'div',
            { class: 'row' },
            h('button', { type: 'button', class: 'primary', onclick: () => draw(true) }, 'Update it with AI'),
            h('span', { class: 'help' }, 'Add a new job, a course or a document, or correct any field.'),
          ),
      cv && !open
        ? h(
            'p',
            { class: 'help' },
            'Answers for application forms, such as expected pay, are on their own page: ',
            h('a', { href: '#/answers' }, 'Form answers'),
            '.',
          )
        : null,
      h(
        'details',
        { class: 'options' },
        h('summary', null, 'Upload a JSON file instead'),
        h(
          'div',
          { class: 'stack' },
          h('label', { class: 'field' }, h('span', null, 'JSON file'), file),
          text,
          h(
            'div',
            { class: 'row' },
            h('button', { type: 'button', onclick: () => save(text.value) }, 'Save pasted CV'),
          ),
          feedback,
          h('p', { class: 'field-title' }, 'Expected format'),
          h('pre', { class: 'desc' }, EXAMPLE),
          h(
            'p',
            { class: 'help' },
            'Experience type: employment, freelance, project, teaching, internship or other. Education status: completed, paused or in_progress. Use null as endDate for current roles.',
          ),
        ),
      ),
    );
  }

  await draw();
}
