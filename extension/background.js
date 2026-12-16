// Talks to the local app and keeps the launch pad position.

const DEFAULT_API = 'http://127.0.0.1:3001';

async function apiBase() {
  const { api } = await chrome.storage.local.get('api');
  return api || DEFAULT_API;
}

async function call(method, path, body) {
  const res = await fetch(`${await apiBase()}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? `The app answered ${res.status}`);
  return data;
}

/** Loads the launch pad from the app, keeping the position when the list is unchanged. */
async function launchpad(refresh) {
  const stored = await chrome.storage.local.get(['links', 'index']);
  if (!refresh && stored.links?.length) return { links: stored.links, index: stored.index ?? 0 };
  const { links } = await call('GET', '/api/launchpad');
  const { boards } = await chrome.storage.local.get('boards');
  const wanted = boards?.length ? links.filter((l) => boards.includes(l.board)) : links;
  const same = JSON.stringify(wanted.map((l) => l.url)) === JSON.stringify((stored.links ?? []).map((l) => l.url));
  const index = same ? (stored.index ?? 0) : 0;
  await chrome.storage.local.set({ links: wanted, index });
  return { links: wanted, index };
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function openNext() {
  const { links, index } = await launchpad(false);
  if (index >= links.length) return { ok: false, error: 'All searches on the launch pad are done' };
  const link = links[index];
  await chrome.storage.local.set({ index: index + 1 });
  const tab = await activeTab();
  if (tab?.id) await chrome.tabs.update(tab.id, { url: link.url });
  else await chrome.tabs.create({ url: link.url });
  return { ok: true, link, index: index + 1, total: links.length };
}

/** Puts the form filler in the tab and starts it in the frame that holds the form. */
async function fillForm({ tabId, jobId, jobTitle }) {
  let results;
  try {
    results = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['form-fill.js'] });
  } catch {
    throw new Error('The browser does not let extensions work on this page');
  }
  const frames = results.filter((r) => r?.result).sort((a, b) => b.result.fields - a.result.fields);
  const [best] = frames;
  if (!best || best.result.fields < 2) {
    // A form from another site inside this page is out of reach: open it on its own.
    const frameUrl = frames.flatMap((r) => r.result.frames)[0];
    return frameUrl
      ? { ok: false, frameUrl, error: `The form seems to be inside a frame from ${new URL(frameUrl).hostname}` }
      : { ok: false, error: 'No form was found here. If the application has steps, go to the one with the questions' };
  }
  await chrome.tabs.sendMessage(tabId, { type: 'form-start', jobId, jobTitle }, { frameId: best.frameId });
  return { ok: true };
}

/** The job whose application page this is, else the one last chosen. */
async function jobForTab(tab) {
  const { jobId, jobs } = await call('POST', '/api/forms/jobs', { url: tab?.url ?? '' });
  const { formJob } = await chrome.storage.local.get('formJob');
  return { jobs, matched: jobId, jobId: jobId ?? (jobs.some((j) => j.id === formJob) ? formJob : null) };
}

/** Marks the job applied and records the drafts that were there to send. */
async function markSent(jobId) {
  const { documents } = await call('GET', `/api/jobs/${jobId}`);
  const latest = (kind) => documents.find((d) => d.kind === kind)?.id ?? null;
  await call('PATCH', `/api/jobs/${jobId}`, { status: 'applied' });
  await call('PATCH', `/api/jobs/${jobId}/application`, {
    resumeDocumentId: latest('resume'),
    coverLetterDocumentId: latest('cover_letter'),
  });
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  const run = async () => {
    switch (message.type) {
      case 'capture':
        return { ok: true, ...(await call('POST', '/api/capture', { source: message.source, jobs: message.jobs })) };
      case 'next-search':
        return openNext();
      case 'launchpad':
        return { ok: true, ...(await launchpad(message.refresh)) };
      case 'restart':
        await chrome.storage.local.set({ index: 0 });
        return { ok: true };
      case 'form-jobs':
        return { ok: true, ...(await jobForTab(await activeTab())) };
      case 'form-fill':
        await chrome.storage.local.set({ formJob: message.jobId });
        return fillForm(message);
      case 'form-match':
        return {
          ok: true,
          ...(await call('POST', '/api/forms/match', {
            jobId: message.jobId,
            fields: message.fields,
            filled: message.filled,
          })),
        };
      case 'form-recognize':
        return { ok: true, ...(await call('POST', '/api/forms/recognize', { fields: message.fields })) };
      case 'form-save':
        await call('POST', '/api/forms/answers', { question: message.question, answer: message.answer });
        return { ok: true };
      case 'form-draft':
        return {
          ok: true,
          ...(await call('POST', '/api/forms/draft', {
            jobId: message.jobId,
            questions: message.questions,
            language: message.language,
          })),
        };
      case 'form-files':
        return { ok: true, ...(await call('POST', `/api/jobs/${Number(message.jobId)}/files`, {})) };
      case 'form-sent':
        await markSent(Number(message.jobId));
        return { ok: true };
      case 'health':
        return { ok: true, ...(await call('GET', '/api/health')) };
      default:
        return { ok: false, error: 'unknown message' };
    }
  };
  run().then(reply, (error) => reply({ ok: false, error: String(error?.message ?? error) }));
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'next-search') {
    await openNext();
    return;
  }
  const tab = await activeTab();
  if (!tab?.id) return;
  if (command === 'fill-form') {
    const { jobs, jobId } = await jobForTab(tab);
    const job = jobs.find((j) => j.id === jobId);
    await fillForm({ tabId: tab.id, jobId: job?.id ?? null, jobTitle: job?.title ?? '' });
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: command }).catch(() => {});
});
