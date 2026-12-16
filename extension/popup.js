const $ = (id) => document.getElementById(id);
const send = (message) => chrome.runtime.sendMessage(message);

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function showNext(refresh = false) {
  const pad = await send({ type: 'launchpad', refresh });
  if (!pad?.ok) {
    $('next').textContent = '';
    return;
  }
  const link = pad.links[pad.index];
  $('next').textContent = link
    ? `Next (${pad.index + 1} of ${pad.links.length}): ${link.query} · ${link.location} · ${link.board}`
    : `All ${pad.links.length} searches done.`;
}

function formStatus(text, isError = false) {
  $('formStatus').textContent = text;
  $('formStatus').className = isError ? 'help err' : 'help';
}

async function showJobs() {
  const r = await send({ type: 'form-jobs' });
  if (!r?.ok) return;
  const options = r.jobs.map((job) => {
    const name = [job.title, job.company].filter(Boolean).join(' · ');
    return new Option(job.hasDrafts ? name : `${name} (no drafts yet)`, job.id);
  });
  $('job').replaceChildren(new Option('No job: contact details only', ''), ...options);
  $('job').value = r.jobId ?? '';
  $('sent').disabled = !$('job').value;
  if (r.matched) formStatus('This page belongs to the job above.');
}

async function init() {
  const stored = await chrome.storage.local.get(['chainSearches', 'boards', 'api']);
  $('chain').checked = !!stored.chainSearches;
  $('api').value = stored.api ?? '';
  const boards = stored.boards ?? ['linkedin', 'indeed'];
  for (const box of document.querySelectorAll('.board')) box.checked = boards.includes(box.value);

  const health = await send({ type: 'health' }).catch((error) => ({
    ok: false,
    error: String(error?.message ?? error),
  }));
  $('status').textContent = health?.ok
    ? 'Connected to the app.'
    : `Cannot reach the app at ${stored.api || 'http://127.0.0.1:3001'}: ${health?.error ?? 'no answer from the extension background'}. Is it running?`;
  $('status').className = health?.ok ? 'help' : 'help err';
  if (health?.ok) {
    await showNext();
    await showJobs();
  }
  $('fill').disabled = !health?.ok;

  const tab = await activeTab();
  const state = tab?.id ? await chrome.tabs.sendMessage(tab.id, { type: 'page-state' }).catch(() => null) : null;
  $('auto').disabled = !state;
  if (state?.running) $('auto').textContent = 'Stop auto-advance';
}

$('open').onclick = async () => {
  const r = await send({ type: 'next-search' });
  if (!r?.ok) $('next').textContent = r?.error ?? 'Could not open the next search';
  else window.close();
};
$('auto').onclick = async () => {
  const tab = await activeTab();
  if (tab?.id) await chrome.tabs.sendMessage(tab.id, { type: 'auto-advance' }).catch(() => {});
  window.close();
};
$('job').onchange = () => {
  $('sent').disabled = !$('job').value;
};
$('fill').onclick = async () => {
  const tab = await activeTab();
  const select = $('job');
  const r = await send({
    type: 'form-fill',
    tabId: tab.id,
    jobId: select.value ? Number(select.value) : null,
    jobTitle: select.value ? select.selectedOptions[0].text.replace(' (no drafts yet)', '') : '',
  });
  if (r?.ok) {
    window.close();
    return;
  }
  formStatus(r?.error ?? 'Could not fill in this page', true);
  if (r?.frameUrl) {
    const open = document.createElement('button');
    open.textContent = 'Open the form in its own tab';
    open.onclick = () => chrome.tabs.create({ url: r.frameUrl });
    $('formStatus').append(' ', open);
  }
};
$('sent').onclick = async () => {
  const r = await send({ type: 'form-sent', jobId: Number($('job').value) });
  formStatus(r?.ok ? 'Logged in Applications.' : (r?.error ?? 'Could not log it'), !r?.ok);
  if (r?.ok) $('sent').disabled = true;
};
$('restart').onclick = async () => {
  await send({ type: 'restart' });
  await showNext();
};
$('refresh').onclick = () => showNext(true);
$('chain').onchange = () => chrome.storage.local.set({ chainSearches: $('chain').checked });
$('api').onchange = () => chrome.storage.local.set({ api: $('api').value.trim() });
for (const box of document.querySelectorAll('.board')) {
  box.onchange = async () => {
    const boards = [...document.querySelectorAll('.board')].filter((b) => b.checked).map((b) => b.value);
    await chrome.storage.local.set({ boards });
    await showNext(true);
  };
}

init();
