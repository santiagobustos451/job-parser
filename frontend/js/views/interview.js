// Interview practice for one job (#/interview?job=ID, or &practice=ID for a started one): choose, answer one
// question at a time, then a review. The questions and the review come from a model; this page only draws them.
import { api } from '../api.js';
import { copyText, errorNotice, fill, formatDateTime, h, toast } from '../dom.js';
import { getLanguage, mark, t, tn, tParts } from '../i18n.js';

const KINDS = [
  ['hr', mark('First call with HR')],
  ['technical', mark('Technical interview')],
  ['manager', mark('With the manager')],
];
const LANGUAGES = [
  ['posting', mark('As the posting')],
  ['en', 'English'],
  ['es', 'Español'],
  ['pt', 'Português'],
];
const kindName = (kind) => t(KINDS.find(([id]) => id === kind)?.[1] ?? kind);

// An answer being typed survives a reload or a look at another page.
const draftKey = (practice, index) =>
  `interview-${practice.id}-${index}${practice.questions[index].followUp ? 'f' : ''}`;

export async function render(root, { health }) {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const jobId = Number(params.get('job')) || null;
  const ready = health.setup.llmStrongConfigured || health.setup.llmCheapConfigured;
  let gone = false;

  const host = h('div', { class: 'interview' });
  const title = h('p', { class: 'lead' });
  fill(root, h('div', { class: 'page' }, h('div', null, h('h1', null, t('Interview practice')), title), host));
  const leave = () => {
    gone = true;
  };

  const card = (...children) => h('section', { class: 'card stack' }, children);

  if (!jobId) {
    fill(
      host,
      card(
        h('p', null, t('Practice is always for one job. Open a job and choose "Practice the interview".')),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/matches' }, t('Go to your matches'))),
      ),
    );
    return leave;
  }

  function drawTitle(job) {
    fill(title, h('a', { href: `#/matches?job=${job.id}` }, job.title), job.company ? `, ${job.company}` : null);
  }

  /** The address follows the practice, so a reload comes back to it. */
  function setAddress(practiceId) {
    history.replaceState(null, '', `#/interview?job=${jobId}${practiceId ? `&practice=${practiceId}` : ''}`);
  }

  /** Runs `work` with every control off and `label` on the pressed button. Draws what it returns, or the error. */
  async function busy(button, label, feedback, work) {
    const controls = [...host.querySelectorAll('button, textarea, select')].filter((el) => !el.disabled);
    const before = button.textContent;
    controls.forEach((el) => (el.disabled = true));
    button.textContent = label;
    fill(feedback);
    try {
      const practice = await work();
      if (!gone && practice) draw(practice);
      return true;
    } catch (error) {
      if (gone) return false;
      controls.forEach((el) => (el.disabled = false));
      button.textContent = before;
      fill(feedback, errorNotice(error));
      return false;
    }
  }

  function draw(practice, at) {
    setAddress(practice.id);
    drawTitle(practice.job);
    if (practice.review) drawReview(practice, at);
    else drawQuestion(practice);
  }

  // ---- Choose ----

  async function drawStart() {
    setAddress(null);
    const [{ job }, past] = await Promise.all([api.job(jobId), api.interviews(jobId)]);
    if (gone) return;
    drawTitle(job);
    const options = (items) => items.map(([value, label]) => h('option', { value }, t(label)));
    const kind = h('select', null, options(KINDS));
    const count = h(
      'select',
      null,
      [5, 10].map((n) => h('option', { value: String(n) }, tn(n, '{n} question', '{n} questions'))),
    );
    const language = h('select', null, options(LANGUAGES));
    const feedback = h('div', { role: 'status' });
    const start = h(
      'button',
      {
        class: 'primary',
        disabled: !ready,
        onclick: () =>
          busy(start, t('Writing the questions…'), feedback, () =>
            api.startInterview(jobId, {
              kind: kind.value,
              count: Number(count.value),
              language: language.value,
              feedbackLanguage: getLanguage(),
            }),
          ),
      },
      t('Start'),
    );
    fill(
      host,
      card(
        h(
          'p',
          { class: 'help' },
          t(
            'Likely questions for this job, written from the posting and your CV. Nobody knows what they will really ask, but your answers will be ready.',
          ),
        ),
        h(
          'div',
          { class: 'choices' },
          h('label', { class: 'field' }, h('span', null, t('Interview')), kind),
          h('label', { class: 'field' }, h('span', null, t('Length')), count),
          h('label', { class: 'field' }, h('span', null, t('Language')), language),
        ),
        feedback,
        h(
          'div',
          { class: 'row' },
          start,
          ready
            ? null
            : h(
                'p',
                { class: 'help' },
                tParts('It needs an AI model. {link}.', {
                  link: h('a', { href: '#/settings' }, t('Add one in Settings')),
                }),
              ),
        ),
      ),
      past.length ? pastList(past) : null,
    );
  }

  function pastList(past) {
    const row = (p) => {
      const remove = h(
        'button',
        {
          class: 'quiet',
          onclick: async () => {
            // A second press deletes: there is no way back.
            if (!remove.dataset.sure) {
              remove.dataset.sure = '1';
              remove.textContent = t('Delete for good?');
              return;
            }
            try {
              await api.deleteInterview(p.id);
              await drawStart();
            } catch (error) {
              toast(error.message, 'error');
            }
          },
        },
        t('Delete'),
      );
      const open = h(
        'button',
        {
          onclick: async () => {
            try {
              const practice = await api.interview(p.id);
              if (!gone) draw(practice);
            } catch (error) {
              toast(error.message, 'error');
            }
          },
        },
        p.finishedAt ? t('See the review') : t('Continue##a practice'),
      );
      return h(
        'li',
        null,
        h(
          'div',
          null,
          h('strong', null, kindName(p.kind)),
          h(
            'p',
            { class: 'help' },
            formatDateTime(p.createdAt.replace(' ', 'T') + 'Z'),
            ' · ',
            t('{done} of {total} answered', { done: p.answered, total: p.questions }),
            p.kept ? ` · ${tn(p.kept, '{n} answer kept', '{n} answers kept')}` : null,
          ),
        ),
        h('div', { class: 'row' }, open, remove),
      );
    };
    return card(h('h2', null, t('Your practices for this job')), h('ul', { class: 'past' }, past.map(row)));
  }

  // ---- Answer ----

  function drawQuestion(practice) {
    const { questions, current } = practice;
    const total = questions.length;
    const answered = questions.filter((q) => q.answer !== null).length;
    const feedback = h('div', { role: 'status' });

    const finish = (primary) => {
      const button = h(
        'button',
        {
          class: primary ? 'primary' : 'quiet',
          onclick: () =>
            busy(button, t('Reading your answers…'), feedback, async () => {
              const done = await api.finishInterview(practice.id);
              questions.forEach((_, i) => sessionStorage.removeItem(draftKey(practice, i)));
              return done;
            }),
        },
        primary ? t('See the review') : t('End now and see the review'),
      );
      return button;
    };
    const leaveLink = h('button', { class: 'quiet', onclick: () => drawStart().catch(fail) }, t('Leave for later'));

    if (current === null) {
      fill(
        host,
        card(
          h('h2', null, t('That was the last question')),
          h(
            'p',
            null,
            answered
              ? t('The review looks at each answer and at the interview as a whole. It can take a minute.')
              : t('You skipped every question, so there is nothing to review.'),
          ),
          feedback,
          h('div', { class: 'row' }, answered ? finish(true) : null, leaveLink),
        ),
      );
      return;
    }

    const q = questions[current];
    const key = draftKey(practice, current);
    const asking = q.followUp?.question ?? q.question;
    const box = h('textarea', {
      rows: 7,
      maxlength: 6000,
      'aria-labelledby': 'asking',
      placeholder: t('Answer as you would say it aloud'),
      value: sessionStorage.getItem(key) ?? '',
      oninput: () => {
        sessionStorage.setItem(key, box.value);
        send.disabled = !box.value.trim();
      },
      onkeydown: (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !send.disabled) send.click();
      },
    });
    const submit = (button, label, body) =>
      busy(button, label, feedback, async () => {
        const next = await api.answerInterview(practice.id, { index: current, ...body });
        sessionStorage.removeItem(key);
        return next;
      });
    const send = h(
      'button',
      {
        class: 'primary',
        disabled: !box.value.trim(),
        title: 'Ctrl+Enter',
        onclick: () => submit(send, t('Listening…'), { answer: box.value }),
      },
      t('Answer##verb'),
    );
    const skip = h('button', { onclick: () => submit(skip, t('Skip'), { skip: true }) }, t('Skip'));
    const hint = h('p', { class: 'hintbox', role: 'status', hidden: true }, q.hint);
    const hintButton = h(
      'button',
      {
        class: 'quiet',
        onclick: () => {
          hint.hidden = !hint.hidden;
          hintButton.setAttribute('aria-expanded', String(!hint.hidden));
        },
        'aria-expanded': 'false',
      },
      t('Give me a hint'),
    );

    fill(
      host,
      card(
        h(
          'div',
          { class: 'progress' },
          h(
            'span',
            { class: 'help' },
            q.followUp
              ? t('Question {n} of {total}, one more thing', { n: current + 1, total })
              : t('Question {n} of {total}', { n: current + 1, total }),
          ),
          h(
            'span',
            { class: 'dots', 'aria-hidden': 'true' },
            questions.map((_, i) => dot(questions[i], i === current)),
          ),
        ),
        q.followUp ? h('div', { class: 'said' }, h('p', { class: 'help' }, q.question), h('p', null, q.answer)) : null,
        h('h2', { class: 'asking', id: 'asking' }, asking),
        box,
        q.hint && !q.followUp ? hint : null,
        feedback,
        h(
          'div',
          { class: 'row' },
          send,
          skip,
          q.hint && !q.followUp ? hintButton : null,
          h('span', { class: 'grow' }),
          answered ? finish(false) : null,
          leaveLink,
        ),
      ),
    );
    box.focus();
  }

  const dot = (q, here) => h('i', { class: here ? 'here' : q.skipped ? 'skipped' : q.answer !== null ? 'done' : null });

  // ---- Review ----

  /** `at`: the question to open, or null for the interview as a whole. */
  function drawReview(practice, at = null) {
    const { questions, review } = practice;
    const detail = h('div', { class: 'reviewed stack' });
    const entry = (index, number, label) =>
      h(
        'button',
        { type: 'button', onclick: () => show(index), title: label },
        h('span', { class: 'n', 'aria-hidden': 'true' }, number),
        h('span', { class: 'label' }, label),
      );
    const entries = [
      entry(null, '★', t('The whole interview')),
      ...questions.map((q, i) => entry(i, i + 1, q.question)),
    ];
    questions.forEach((q, i) => {
      entries[i + 1].classList.toggle('skipped', q.answer === null);
      entries[i + 1].classList.toggle('kept', q.kept !== null);
    });

    function show(index) {
      entries.forEach((b, i) => b.setAttribute('aria-current', String(index === null ? i === 0 : i === index + 1)));
      fill(detail, index === null ? whole() : one(index));
    }

    const part = (label, ...children) => h('section', { class: 'part' }, h('h3', null, label), children);

    const whole = () => [
      review.workOn.length
        ? part(
            t('Work on this before the interview'),
            h(
              'ol',
              null,
              review.workOn.map((text) => h('li', null, text)),
            ),
          )
        : null,
      review.gaps.length
        ? part(
            t('What they may notice is missing'),
            h(
              'ul',
              { class: 'gaps' },
              review.gaps.map(({ gap, say }) => h('li', null, h('strong', null, gap), h('p', null, say))),
            ),
          )
        : null,
      !review.workOn.length && !review.gaps.length
        ? h('p', { class: 'help' }, t('No general comments. Open each question to see its review.'))
        : null,
    ];

    function one(index) {
      const q = questions[index];
      const feedback = h('div', { role: 'status' });
      const heading = [
        h('h2', { class: 'asking' }, q.question),
        q.why ? h('p', { class: 'help' }, t('What they want to know: {why}', { why: q.why })) : null,
      ];

      const tryAgain = h(
        'button',
        { onclick: () => fill(detail, heading, tryForm()) },
        q.answer === null ? t('Answer it now') : t('Try again'),
      );
      function tryForm() {
        const box = h('textarea', { rows: 7, maxlength: 6000, 'aria-label': t('Your answer'), value: q.answer ?? '' });
        const send = h(
          'button',
          {
            class: 'primary',
            onclick: () => {
              if (!box.value.trim()) return box.focus();
              busy(send, t('Reading your answer…'), feedback, async () => {
                const next = await api.retryInterview(practice.id, { index, answer: box.value });
                if (!gone) draw(next, index);
              });
            },
          },
          t('Review this answer'),
        );
        return [
          box,
          q.hint ? h('p', { class: 'hintbox' }, q.hint) : null,
          feedback,
          h('div', { class: 'row' }, send, h('button', { class: 'quiet', onclick: () => show(index) }, t('Cancel'))),
        ];
      }

      async function keep(text) {
        try {
          const next = await api.keepInterviewAnswer(practice.id, { index, text });
          toast(text === null ? t('No longer kept') : t('Kept for the day of the interview'));
          if (!gone) draw(next, index);
        } catch (error) {
          toast(error.message, 'error');
        }
      }
      const keepRow = (text) =>
        q.kept === text
          ? h('button', { class: 'quiet', onclick: () => keep(null) }, t('✓ Kept. Let it go'))
          : h('button', { class: 'quiet', onclick: () => keep(text) }, t('Keep this answer'));
      const said = q.followUp?.answer ? `${q.answer}\n\n${q.followUp.answer}` : q.answer;

      if (q.answer === null) {
        return [
          heading,
          h('p', null, t('You skipped this one.')),
          q.hint ? h('p', { class: 'hintbox' }, q.hint) : null,
          h('div', { class: 'row' }, tryAgain),
        ];
      }
      const r = q.review;
      return [
        heading,
        r?.good ? part(t('What worked'), h('p', null, r.good)) : null,
        r?.fix ? part(t('Change this first'), h('p', null, r.fix)) : null,
        r ? null : h('p', { class: 'help' }, t('The review left this answer out. Try it again to get one.')),
        r?.better
          ? part(
              t('Your answer, stronger'),
              h('p', { class: 'quote' }, r.better),
              h(
                'div',
                { class: 'row' },
                keepRow(r.better),
                h(
                  'button',
                  { class: 'quiet', onclick: async () => (await copyText(r.better)) && toast(t('Copied')) },
                  t('Copy'),
                ),
              ),
            )
          : null,
        h(
          'details',
          { class: 'part' },
          h('summary', null, t('What you said')),
          h('p', { class: 'quote' }, q.answer),
          q.followUp?.answer
            ? [h('p', { class: 'help' }, q.followUp.question), h('p', { class: 'quote' }, q.followUp.answer)]
            : null,
          keepRow(said),
        ),
        q.kept !== null && q.kept !== r?.better && q.kept !== said
          ? part(
              t('The answer you kept'),
              h('p', { class: 'quote' }, q.kept),
              h('button', { class: 'quiet', onclick: () => keep(null) }, t('Let it go')),
            )
          : null,
        h('div', { class: 'row' }, tryAgain),
      ];
    }

    fill(
      host,
      h(
        'section',
        { class: 'card reviewcard' },
        h(
          'header',
          { class: 'row' },
          h('h2', null, t('Your review')),
          h('span', { class: 'help' }, `${kindName(practice.kind)} · ${practice.model}`),
          h('span', { class: 'grow' }),
          h('button', { onclick: () => drawStart().catch(fail) }, t('Practice again')),
        ),
        h('div', { class: 'reviewgrid' }, h('nav', { 'aria-label': t('Questions') }, entries), detail),
      ),
    );
    show(at);
  }

  const fail = (error) => {
    if (!gone) fill(host, errorNotice(error));
  };

  try {
    const practiceId = Number(params.get('practice')) || null;
    const practice = practiceId
      ? await api.interview(practiceId).catch((error) => {
          // A deleted practice leads back to the start.
          if (error.status === 404) return null;
          throw error;
        })
      : null;
    if (gone) return leave;
    if (practice) draw(practice);
    else await drawStart();
  } catch (error) {
    fail(error);
  }
  return leave;
}
