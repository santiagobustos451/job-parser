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
  if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: command }).catch(() => {});
});
