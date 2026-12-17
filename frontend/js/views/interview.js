// Interview practice for one job (#/interview?job=ID, or &practice=ID for a started one): a conversation with an
// interviewer, laid out like the CV chat. When it ends, the review opens beside it and any answer can be tried again
// in the same message box. The questions and the review come from a model; this page only draws them.
import { api } from '../api.js';
import { copyText, errorNotice, fill, formatDateTime, h, toast } from '../dom.js';
import { getLanguage, mark, t, tn, tParts } from '../i18n.js';

const KINDS = [
  ['hr', mark('First call with HR'), mark('Your background, why this job, what you expect')],
  ['technical', mark('Technical interview'), mark('How you used what they ask for, and what you decided')],
  ['manager', mark('With the manager'), mark('How you work, and what you would do in the role')],
];
const LANGUAGES = [
  ['posting', mark('As the posting')],
  ['en', 'English'],
  ['es', 'Español'],
  ['pt', 'Português'],
];
const kindName = (kind) => t(KINDS.find(([id]) => id === kind)?.[1] ?? kind);

/** Words a minute in an unhurried answer, for the time an answer would take aloud. */
const SPOKEN_WORDS = 140;
const LONG_SECONDS = 150;

/** The gaps a stronger answer leaves for the person, "[number]", stand out so none is said as it is. */
const withBlanks = (text) =>
  text.split(/(\[[^\]\n]{1,80}\])/).map((part, i) => (i % 2 ? h('mark', { class: 'blank' }, part.slice(1, -1)) : part));

const whole = (q) => (q.followUp?.answer ? `${q.answer}\n\n${q.followUp.answer}` : q.answer);

export async function render(root, { health }) {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const jobId = Number(params.get('job')) || null;
  const ready = health.setup.llmStrongConfigured || health.setup.llmCheapConfigured;
  let gone = false;
  const leave = () => {
    gone = true;
  };

  let job = null;
  /** The practice on screen, or null while choosing one. */
  let practice = null;
  let past = [];
  const choice = { kind: 'hr', count: 5, language: 'posting' };
  /** What the model is doing: 'questions', 'listening', 'review', 'retry', or null. */
  let busy = null;
  /** The answer just sent, shown before the app has it back. */
  let sending = null;
  /** The note open under the question: 'hint', 'why' or null. */
  let note = null;
  /** The question being answered again after the review, or null. */
  let trying = null;
  /** The question whose review is open; null is the interview as a whole. */
  let open = null;
  let problem = null;
  /** The page of the review on screen, so only another one moves in. */
  let pageShown;
  /** Where the practice was ended early: what was not asked stays out of the conversation. */
  let endedAt = null;
  /** Messages already on screen, so only a new one moves in. */
  let seen = new Set();

  // ---- Pieces that stay ----

  const studio = h('div', { class: 'studio practice solo', 'data-show': 'chat' });
  const heading = h('div', { class: 'practicehead' });
  const progress = h('div', { class: 'practicebar', role: 'img' });
  const listButton = h(
    'button',
    { type: 'button', class: 'quiet topractices', title: t('Your answers are saved'), onclick: () => start() },
    t('All practices'),
  );
  const toReview = h(
    'button',
    { type: 'button', class: 'switch', onclick: () => (studio.dataset.show = 'profile') },
    t('Review##noun'),
  );
  const thread = h('div', { class: 'thread' });
  const spoken = h('p', { class: 'offscreen', role: 'status' });
  const reviewBody = h('div', { class: 'panelbody' });
  const steps = h('nav', { class: 'stepper', 'aria-label': t('Questions') });

  const box = h('textarea', {
    rows: 1,
    maxlength: 6000,
    'aria-label': t('Your answer'),
    oninput: () => {
      sessionStorage.setItem(draftKey(), box.value);
      drawBox();
    },
    onkeydown: (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        if (!send.disabled) answer();
      }
      if (event.key === 'Escape' && trying !== null && !busy) stopTrying();
    },
  });
  const length = h('span', { class: 'aloud', title: t('One to two minutes is a good length for most answers.') });
  const send = h(
    'button',
    { type: 'button', class: 'send', 'aria-label': t('Answer##verb'), title: t('Answer (Enter)'), onclick: answer },
    '↑',
  );
  const composer = h(
    'div',
    { class: 'composerwrap', hidden: true },
    h('div', { class: 'composer' }, box, h('div', { class: 'tools' }, length, h('span', { class: 'grow' }), send)),
    h('p', { class: 'fineprint' }, t('Enter to answer, Shift+Enter for a new line. Every answer is saved.')),
  );

  fill(
    studio,
    h(
      'section',
      { class: 'chatpane', 'aria-label': t('Conversation') },
      h(
        'header',
        { class: 'panehead' },
        heading,
        h('span', { class: 'grow' }),
        progress,
        jobId ? listButton : null,
        toReview,
      ),
      thread,
      composer,
      spoken,
    ),
    h(
      'aside',
      { class: 'profilepane', 'aria-label': t('Your review') },
      h(
        'header',
        { class: 'panehead' },
        h('h2', null, t('Your review')),
        h('span', { class: 'grow' }),
        h(
          'button',
          { type: 'button', class: 'switch', onclick: () => (studio.dataset.show = 'chat') },
          t('Conversation'),
        ),
      ),
      steps,
      reviewBody,
    ),
  );
  fill(root, h('div', { class: 'page wide' }, studio));

  // ---- Small parts ----

  /** A quiet button under a message. `icon` names one of the drawings in glass.css. */
  const act = (icon, label, onclick, props = {}) =>
    h('button', { type: 'button', class: `act i-${icon}`, onclick, ...props }, label);

  const interviewer = (...extra) =>
    h('div', { class: 'who' }, h('img', { src: 'logo.svg', alt: '', width: 16, height: 16 }), t('Interviewer'), extra);

  const theirs = (key, who, ...children) =>
    h('div', { class: `msg theirs${isNew(key) ? ' fresh' : ''}` }, interviewer(who), children);
  const mine = (key, text) =>
    h('div', { class: `msg mine${isNew(key) ? ' fresh' : ''}` }, h('p', { class: 'said' }, text));
  function isNew(key) {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }
  const working = (label) =>
    h(
      'p',
      { class: label ? 'working' : 'working bare' },
      h('span', { class: 'typing', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      label ?? h('span', { class: 'offscreen' }, t('The interviewer is thinking')),
    );

  /** The question waiting for an answer: the next one, or the one being tried again. */
  const asked = () => (trying !== null ? trying : practice?.review ? null : (practice?.current ?? null));
  // An answer being typed survives a reload or a look at another page.
  function draftKey(index = asked()) {
    const part = trying !== null ? 'again' : practice.questions[index].followUp ? 'more' : '';
    return `interview-${practice.id}-${index}${part}`;
  }

  // ---- Drawing ----

  function draw({ scroll = 'end' } = {}) {
    drawHead();
    drawThread();
    drawBox();
    const review = practice?.review;
    studio.classList.toggle('solo', !review);
    if (review) drawReview();
    if (scroll === 'end') toEnd();
    else if (scroll === 'open') toOpen();
  }

  const gently = () =>
    document.documentElement.dataset.fx === 'full' && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'smooth'
      : 'auto';
  const toEnd = () =>
    requestAnimationFrame(() => thread.scrollTo({ top: thread.scrollHeight, behavior: seen.size ? gently() : 'auto' }));
  function toOpen() {
    const at = thread.querySelector('.exchange.open');
    requestAnimationFrame(() =>
      thread.scrollTo({ top: at ? at.offsetTop - thread.offsetTop - 16 : 0, behavior: gently() }),
    );
  }

  function drawHead() {
    fill(
      heading,
      h('h2', null, job ? h('a', { href: `#/matches?job=${job.id}` }, job.title) : t('Interview practice')),
      h(
        'span',
        { class: 'help' },
        [practice ? kindName(practice.kind) : job ? t('Interview practice') : null, job?.company]
          .filter(Boolean)
          .join(' · '),
      ),
    );
    listButton.hidden = !practice;
    toReview.hidden = !practice?.review;
    progress.hidden = !practice || !!practice.review;
    if (progress.hidden) return;
    const { questions, current } = practice;
    progress.setAttribute(
      'aria-label',
      current === null
        ? t('That was the last question')
        : t('Question {n} of {total}', { n: current + 1, total: questions.length }),
    );
    fill(
      progress,
      questions.map((q, i) =>
        h('i', { class: i === current ? 'here' : q.skipped ? 'skipped' : q.answer !== null ? 'done' : null }),
      ),
    );
  }

  function drawBox() {
    const index = asked();
    composer.hidden = index === null || busy === 'review';
    if (composer.hidden) return;
    box.placeholder =
      trying !== null && practice.questions[trying].answer !== null
        ? t('Say it again, better')
        : t('Answer as you would say it aloud');
    box.readOnly = !!busy;
    send.disabled = !!busy || !box.value.trim();
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 240)}px`;
    const words = box.value.trim().split(/\s+/).filter(Boolean).length;
    const seconds = (words / SPOKEN_WORDS) * 60;
    length.textContent =
      words < 12
        ? ''
        : seconds < 58
          ? t('About {n} s aloud', { n: Math.round(seconds / 5) * 5 })
          : t('About {n} min aloud', { n: Math.round(seconds / 30) / 2 });
    length.classList.toggle('long', seconds > LONG_SECONDS);
  }

  /** Puts back what was being typed for the question on screen. */
  function restoreBox() {
    box.value = asked() === null ? '' : (sessionStorage.getItem(draftKey()) ?? '');
    // On a phone the keyboard would cover the question before it is read.
    if (asked() !== null && matchMedia('(hover: hover)').matches) requestAnimationFrame(() => box.focus());
  }

  function drawThread() {
    const inner = h('div', { class: 'threadinner' });
    if (busy === 'questions') {
      inner.append(theirs('start', null, working(t('Reading the posting and your CV. This can take a minute.'))));
    } else if (practice) {
      practice.questions.forEach((q, i) => {
        const asked =
          endedAt === null ? i <= (practice.current ?? Infinity) : i < endedAt || (i === endedAt && q.answer !== null);
        if (practice.review || asked) inner.append(exchange(q, i));
      });
      if (trying !== null) inner.append(anotherTry());
      else if (practice.current === null && !practice.review) inner.append(theEnd());
    } else {
      inner.append(welcome());
    }
    if (problem) inner.append(h('div', { class: 'threadproblem' }, errorNotice(problem)));
    fill(thread, inner);
  }

  /** One question, what was answered, and what can be done about it. */
  function exchange(q, i) {
    const total = practice.questions.length;
    const now = !practice.review && i === practice.current && trying === null;
    const first = now && !q.followUp && q.answer === null;
    const parts = [
      theirs(
        `q${i}`,
        h('span', { class: 'place' }, t('{n} of {total}', { n: i + 1, total })),
        h('p', { class: 'question' }, q.question),
        first && !sending ? underQuestion(q, i) : null,
      ),
    ];
    if (q.answer !== null) parts.push(mine(`a${i}`, q.answer));
    else if (!now && (!practice.review || trying !== null))
      parts.push(h('p', { class: 'skippedline' }, t('Skipped##question')));
    if (q.followUp) {
      parts.push(
        theirs(
          `f${i}`,
          null,
          h('p', { class: 'question' }, q.followUp.question),
          now && !sending ? underFollowUp() : null,
        ),
      );
      if (q.followUp.answer !== null) parts.push(mine(`g${i}`, q.followUp.answer));
    }
    if (now && sending) parts.push(mine(q.followUp ? `g${i}` : `a${i}`, sending));
    if (now && busy === 'listening' && sending) parts.push(theirs(`t${i}${!!q.followUp}`, null, working()));
    if (practice.review && trying === null) parts.push(afterwards(q, i));
    return h('div', { class: `exchange${practice.review && open === i ? ' open' : ''}` }, parts);
  }

  const anyAnswered = () => practice.questions.some((q) => q.answer !== null);
  const endButton = () =>
    anyAnswered()
      ? act('finish', t('Finish##practice'), finish, { disabled: !!busy, title: t('See the review') })
      : null;

  function notes(q) {
    const toggle = (which) => () => {
      note = note === which ? null : which;
      draw();
    };
    return {
      buttons: [
        q.hint ? act('hint', t('Hint'), toggle('hint'), { 'aria-expanded': String(note === 'hint') }) : null,
        q.why ? act('why', t('Why they ask'), toggle('why'), { 'aria-expanded': String(note === 'why') }) : null,
      ],
      body: note ? h('p', { class: 'sidenote', role: 'status' }, q[note]) : null,
    };
  }

  function underQuestion(q) {
    const { buttons, body } = notes(q);
    return [
      h('div', { class: 'acts' }, buttons, act('skip', t('Skip'), skip, { disabled: !!busy }), endButton()),
      body,
    ];
  }
  const underFollowUp = () =>
    h('div', { class: 'acts' }, act('skip', t('Skip'), skip, { disabled: !!busy }), endButton());

  function theEnd() {
    if (busy === 'review') {
      return theirs('reading', null, working(t('Reading your answers. This can take a minute.')));
    }
    return theirs(
      'end',
      null,
      h(
        'p',
        { class: 'question' },
        anyAnswered()
          ? t('That was my last question. Shall we look at how it went?')
          : t('You skipped every question, so there is nothing to review.'),
      ),
      h(
        'div',
        { class: 'acts' },
        anyAnswered()
          ? h('button', { type: 'button', class: 'primary', onclick: finish }, t('See the review'))
          : h('button', { type: 'button', onclick: () => start() }, t('Practice again')),
      ),
    );
  }

  /** After the review: the open question can be answered again, the others lead to their feedback. */
  function afterwards(q, i) {
    const skipped = q.answer === null ? h('span', { class: 'skippedline' }, t('Skipped##question')) : null;
    const row = `acts mine${skipped ? ' none' : ''}`;
    if (open !== i) {
      return h(
        'div',
        { class: `${row} faint` },
        skipped,
        act('open', t('Feedback'), () => show(i)),
      );
    }
    return h(
      'div',
      { class: row },
      skipped,
      act('again', q.answer === null ? t('Answer it now') : t('Try again##answer'), () => tryAgain(i)),
      q.answer === null ? null : keepButton(i, whole(q), t('Keep my answer')),
    );
  }

  function anotherTry() {
    const q = practice.questions[trying];
    const { buttons, body } = notes(q);
    return h(
      'div',
      { class: 'exchange' },
      h('p', { class: 'divider' }, h('span', null, q.answer === null ? t('Answering it now') : t('Another try'))),
      theirs(
        `again${trying}`,
        null,
        h('p', { class: 'question' }, q.question),
        sending ? null : [h('div', { class: 'acts' }, buttons, act('cancel', t('Cancel'), stopTrying)), body],
      ),
      sending ? mine('againanswer', sending) : null,
      busy === 'retry' ? theirs('againreading', null, working(t('Reading your answer…'))) : null,
    );
  }

  // ---- Choosing ----

  function welcome() {
    if (!jobId) {
      return h(
        'div',
        { class: 'hello' },
        h('img', { src: 'logo.svg', alt: '', width: 44, height: 44 }),
        h('h1', null, t('Interview practice')),
        h('p', { class: 'help' }, t('Practice is always for one job. Open a job and choose "Practice the interview".')),
        h('div', { class: 'suggest' }, h('a', { class: 'btn primary', href: '#/matches' }, t('Go to your matches'))),
      );
    }
    const pick = (key, value) => () => {
      choice[key] = value;
      drawThread();
      thread.querySelector(`[data-pick="${key}-${value}"]`)?.focus();
    };
    const option = (key, value, label) =>
      h(
        'button',
        {
          type: 'button',
          'data-pick': `${key}-${value}`,
          'aria-pressed': String(choice[key] === value),
          onclick: pick(key, value),
        },
        label,
      );
    const language = h(
      'select',
      { value: choice.language, onchange: () => (choice.language = language.value) },
      LANGUAGES.map(([value, label]) => h('option', { value }, t(label))),
    );
    return h(
      'div',
      { class: 'hello choosing' },
      h('img', { src: 'logo.svg', alt: '', width: 44, height: 44 }),
      h('h1', null, t('Who are you meeting?')),
      h(
        'p',
        { class: 'help' },
        t('It asks likely questions for this job, one at a time, then shows you how to answer them better.'),
      ),
      h(
        'div',
        { class: 'kinds', role: 'group', 'aria-label': t('Interview') },
        KINDS.map(([value, label, about]) =>
          option('kind', value, [h('strong', null, t(label)), h('span', { class: 'help' }, t(about))]),
        ),
      ),
      h(
        'div',
        { class: 'setupline' },
        h(
          'div',
          { class: 'seg', role: 'group', 'aria-label': t('Length') },
          [5, 10].map((n) => option('count', n, tn(n, '{n} question', '{n} questions'))),
        ),
        h('label', { class: 'inlinefield' }, h('span', { class: 'help' }, t('Language')), language),
        h('span', { class: 'grow' }),
        h('button', { type: 'button', class: 'primary', disabled: !ready, onclick: begin }, t('Start')),
      ),
      ready
        ? null
        : h(
            'p',
            { class: 'help' },
            tParts('It needs an AI model. {link}.', {
              link: h('a', { href: '#/settings' }, t('Add one in Settings')),
            }),
          ),
      past.length ? pastList() : null,
    );
  }

  function pastList() {
    const row = (p) => {
      const remove = h(
        'button',
        {
          type: 'button',
          class: 'x',
          'aria-label': t('Delete'),
          title: t('Delete'),
          onclick: async () => {
            // A second press deletes: there is no way back.
            if (!remove.dataset.sure) {
              remove.dataset.sure = '1';
              remove.textContent = t('Delete for good?');
              remove.removeAttribute('aria-label');
              return;
            }
            try {
              await api.deleteInterview(p.id);
              await start();
            } catch (error) {
              toast(error.message, 'error');
            }
          },
          onblur: () => {
            delete remove.dataset.sure;
            remove.textContent = '×';
            remove.setAttribute('aria-label', t('Delete'));
          },
        },
        '×',
      );
      return h(
        'li',
        null,
        h(
          'button',
          { type: 'button', class: 'pastopen', onclick: () => resume(p.id) },
          h('strong', null, kindName(p.kind)),
          h(
            'span',
            { class: 'help' },
            formatDateTime(p.createdAt.replace(' ', 'T') + 'Z'),
            ' · ',
            t('{done} of {total} answered', { done: p.answered, total: p.questions }),
            p.kept ? ` · ${tn(p.kept, '{n} answer kept', '{n} answers kept')}` : null,
          ),
          h('span', { class: 'go' }, p.finishedAt ? t('See the review') : t('Continue##a practice')),
        ),
        remove,
      );
    };
    return h(
      'section',
      { class: 'pastlist' },
      h('h2', { class: 'field-title' }, t('Your practices for this job')),
      h('ul', null, past.map(row)),
    );
  }

  // ---- What happens ----

  /** The address follows the practice, so a reload comes back to it. */
  function setAddress() {
    const at = practice ? `&practice=${practice.id}` : '';
    history.replaceState(null, '', `#/interview?job=${jobId}${at}`);
  }

  async function start() {
    const [found, list] = await Promise.all([job ?? api.job(jobId).then((d) => d.job), api.interviews(jobId)]);
    if (gone) return;
    job = found;
    past = list;
    practice = null;
    Object.assign(studio.dataset, { show: 'chat' });
    reset();
    setAddress();
    draw({ scroll: null });
    thread.scrollTop = 0;
  }

  function reset() {
    busy = sending = note = trying = open = problem = endedAt = null;
    seen = new Set();
  }

  /** Opens a practice as it was left, with nothing moving in. */
  function enter(next) {
    practice = next;
    job = next.job;
    reset();
    setAddress();
    if (next.review) studio.dataset.show = 'profile';
    restoreBox();
    draw({ scroll: next.review ? null : 'end' });
    for (const el of thread.querySelectorAll('.fresh')) el.classList.remove('fresh');
  }

  async function resume(id) {
    try {
      const next = await api.interview(id);
      if (!gone) enter(next);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function begin() {
    busy = 'questions';
    problem = null;
    draw();
    try {
      const next = await api.startInterview(jobId, { ...choice, feedbackLanguage: getLanguage() });
      if (gone) return;
      practice = next;
      reset();
      setAddress();
      restoreBox();
      say();
    } catch (error) {
      if (gone) return;
      busy = null;
      problem = error;
    }
    draw();
  }

  /** Reads the new question out to a screen reader. */
  function say() {
    const at = practice.current;
    const q = at === null ? null : practice.questions[at];
    spoken.textContent = q ? (q.followUp?.question ?? q.question) : t('That was the last question');
  }

  async function answer() {
    if (trying !== null) return retry();
    const index = practice.current;
    const key = draftKey();
    const text = box.value.trim();
    sending = text;
    box.value = '';
    await move('listening', { index, answer: text }, () => sessionStorage.removeItem(key), text);
  }
  const skip = () => move('listening', { index: practice.current, skip: true });

  /** Sends an answer or a skip and draws what comes next. A failure gives the text back. */
  async function move(what, body, done, text) {
    const id = practice.id;
    busy = what;
    problem = null;
    draw();
    try {
      const next = await api.answerInterview(id, body);
      done?.();
      if (gone || practice?.id !== id) return;
      practice = next;
      note = null;
      busy = sending = null;
      restoreBox();
      say();
    } catch (error) {
      if (gone || practice?.id !== id) return;
      busy = sending = null;
      problem = error;
      if (text) box.value = text;
    }
    draw();
  }

  async function finish() {
    const id = practice.id;
    const { questions, current } = practice;
    busy = 'review';
    problem = note = null;
    endedAt = current;
    practice = { ...practice, current: null };
    seen.delete('reading');
    draw();
    try {
      const next = await api.finishInterview(id);
      questions.forEach((_, i) => ['', 'more'].forEach((p) => sessionStorage.removeItem(`interview-${id}-${i}${p}`)));
      if (gone || practice?.id !== id) return;
      practice = next;
      busy = endedAt = null;
      studio.dataset.show = 'profile';
      spoken.textContent = t('Your review');
      draw({ scroll: null });
      thread.scrollTo({ top: 0, behavior: gently() });
    } catch (error) {
      if (gone || practice?.id !== id) return;
      practice = { ...practice, current };
      busy = endedAt = null;
      problem = error;
      draw();
    }
  }

  function tryAgain(index) {
    trying = index;
    open = index;
    note = problem = null;
    for (const key of [`again${index}`, 'againanswer', 'againreading']) seen.delete(key);
    studio.dataset.show = 'chat';
    restoreBox();
    draw();
  }
  function stopTrying() {
    trying = note = problem = null;
    draw({ scroll: 'open' });
  }

  async function retry() {
    const id = practice.id;
    const index = trying;
    const key = draftKey();
    const text = box.value.trim();
    sending = text;
    box.value = '';
    busy = 'retry';
    problem = null;
    draw();
    try {
      const next = await api.retryInterview(id, { index, answer: text });
      sessionStorage.removeItem(key);
      if (gone || practice?.id !== id) return;
      practice = next;
      busy = sending = trying = note = null;
      studio.dataset.show = 'profile';
      spoken.textContent = t('Your review');
      draw({ scroll: 'open' });
      reviewBody.scrollTop = 0;
    } catch (error) {
      if (gone || practice?.id !== id) return;
      busy = sending = null;
      problem = error;
      box.value = text;
      draw();
    }
  }

  async function keep(index, text) {
    try {
      const next = await api.keepInterviewAnswer(practice.id, { index, text });
      toast(text === null ? t('No longer kept') : t('Kept for the day of the interview'));
      if (gone || practice?.id !== next.id) return;
      practice = next;
      draw({ scroll: null });
    } catch (error) {
      toast(error.message, 'error');
    }
  }
  function keepButton(index, text, label) {
    const kept = practice.questions[index].kept === text;
    return act('keep', kept ? t('Kept##answer') : label, () => keep(index, kept ? null : text), {
      'aria-pressed': String(kept),
      title: kept ? t('Press to let it go') : t('Keep it for the day of the interview'),
    });
  }

  // ---- The review, one page at a time ----

  function show(index) {
    open = index;
    studio.dataset.show = 'profile';
    draw({ scroll: trying === null ? 'open' : null });
    reviewBody.scrollTop = 0;
  }

  function drawReview() {
    const { questions } = practice;
    const step = (index, text, label) => {
      const q = questions[index];
      return h(
        'button',
        {
          type: 'button',
          class: [q && q.answer === null ? 'skipped' : '', q && q.kept !== null ? 'kept' : ''].join(' ').trim(),
          'aria-current': String(open === index),
          'aria-label': label,
          title: label,
          onclick: () => show(index),
        },
        text,
      );
    };
    fill(
      steps,
      step(null, t('Overview'), t('The whole interview')),
      questions.map((q, i) => step(i, i + 1, q.question)),
    );
    fill(
      reviewBody,
      h(
        'div',
        { class: open === pageShown ? 'reviewpage' : 'reviewpage turned' },
        open === null ? overview() : feedback(open),
      ),
    );
    pageShown = open;
  }

  const part = (label, ...children) => h('section', { class: 'part' }, h('h3', null, label), children);
  const onward = (index, label) =>
    h('div', { class: 'onward' }, h('button', { type: 'button', onclick: () => show(index) }, label));

  function overview() {
    const { workOn, gaps } = practice.review;
    return [
      workOn.length
        ? part(
            t('Work on this before the interview'),
            h(
              'ol',
              { class: 'workon' },
              workOn.map((text) => h('li', null, text)),
            ),
          )
        : null,
      gaps.length
        ? part(
            t('What they may notice is missing'),
            h(
              'ul',
              { class: 'gaps' },
              gaps.map(({ gap, say: words }) => h('li', null, h('strong', null, gap), h('p', null, withBlanks(words)))),
            ),
          )
        : null,
      !workOn.length && !gaps.length
        ? h('p', { class: 'help' }, t('No general comments. Open each question to see its review.'))
        : null,
      onward(0, t('Go through the answers')),
    ];
  }

  function feedback(index) {
    const q = practice.questions[index];
    const r = q.review;
    const last = index === practice.questions.length - 1;
    return [
      h('h2', null, q.question),
      q.why ? h('p', { class: 'help' }, t('What they want to know: {why}', { why: q.why })) : null,
      q.answer === null
        ? [h('p', null, t('You skipped this one.')), q.hint ? h('p', { class: 'sidenote' }, q.hint) : null]
        : null,
      q.answer !== null && !r
        ? h('p', { class: 'help' }, t('The review left this answer out. Try it again to get one.'))
        : null,
      r?.good ? h('div', { class: 'verdict good' }, h('h3', null, t('What worked')), h('p', null, r.good)) : null,
      r?.fix ? h('div', { class: 'verdict fix' }, h('h3', null, t('Change this first')), h('p', null, r.fix)) : null,
      r?.better
        ? h(
            'section',
            { class: 'better' },
            h('h3', null, t('Your answer, stronger')),
            h('p', null, withBlanks(r.better)),
            h(
              'div',
              { class: 'acts' },
              keepButton(index, r.better, t('Keep this answer')),
              act('copy', t('Copy'), async () => (await copyText(r.better)) && toast(t('Copied'))),
            ),
          )
        : null,
      q.kept !== null && q.kept !== r?.better && q.kept !== whole(q)
        ? h(
            'section',
            { class: 'better' },
            h('h3', null, t('The answer you kept')),
            h('p', null, withBlanks(q.kept)),
            h('div', { class: 'acts' }, keepButton(index, q.kept, t('Keep this answer'))),
          )
        : null,
      h(
        'div',
        { class: 'onward' },
        h(
          'button',
          { type: 'button', disabled: !!busy, onclick: () => tryAgain(index) },
          q.answer === null ? t('Answer it now') : t('Try again##answer'),
        ),
        h(
          'button',
          { type: 'button', class: 'quiet', onclick: () => show(last ? null : index + 1) },
          last ? t('Back to the overview') : t('Next question'),
        ),
      ),
    ];
  }

  // ---- Opening ----

  try {
    if (!jobId) {
      draw({ scroll: null });
      return leave;
    }
    const practiceId = Number(params.get('practice')) || null;
    const found = practiceId
      ? await api.interview(practiceId).catch((error) => {
          // A deleted practice leads back to the start.
          if (error.status === 404) return null;
          throw error;
        })
      : null;
    if (gone) return leave;
    if (found) enter(found);
    else await start();
  } catch (error) {
    if (!gone) {
      problem = error;
      fill(thread, h('div', { class: 'threadinner' }, errorNotice(error)));
    }
  }
  return leave;
}
