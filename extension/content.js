// Reads the job board page the user is on, sends it to the local app, marks seen
// and high-scoring jobs, and runs auto-advance when the user asks for it.

(() => {
  const board = globalThis.JobBoards.current();
  if (!board) return;

  /** sourceId -> last result from the app. */
  const results = new Map();
  /** sourceIds already sent without / with a description. */
  const sentCard = new Set();
  const sentDetail = new Set();
  let cardInfo = new Map();
  let offline = false;

  const send = (jobs) =>
    chrome.runtime.sendMessage({ type: 'capture', source: board.source, jobs }).then((reply) => {
      offline = !reply?.ok;
      if (reply?.ok) for (const r of reply.results) results.set(r.sourceId, r);
      return reply;
    });

  // ---- overlay ----

  const STATUS_LABEL = { interested: 'Interested', applied: 'Applied', skipped: 'Skipped' };

  function badgeFor(result) {
    if (!result) return null;
    if (result.state === 'skipped') return { cls: 'jm-skip', label: 'Not a match' };
    const status = STATUS_LABEL[result.status];
    const score = result.rank === null ? '' : String(Math.round(result.rank));
    if (status) return { cls: 'jm-seen', label: `${status}${score ? ' · ' + score : ''}` };
    const cls = result.rank >= 70 ? 'jm-high' : result.rank >= 50 ? 'jm-mid' : 'jm-low';
    return { cls, label: `${result.state === 'new' ? 'New' : 'Saved'}${score ? ' · ' + score : ''}` };
  }

  function drawBadges(cards) {
    for (const card of cards) {
      const badge = badgeFor(results.get(card.job.sourceId));
      if (!badge || !card.title) continue;
      let el = card.el.querySelector(':scope .jm-badge');
      if (!el) {
        el = document.createElement('span');
        el.className = 'jm-badge';
        card.title.insertAdjacentElement('beforebegin', el);
      }
      el.className = `jm-badge ${badge.cls}`;
      el.textContent = badge.label;
      card.el.classList.toggle('jm-dim', badge.cls === 'jm-skip' || badge.cls === 'jm-seen');
    }
  }

  let banner = null;
  function showBanner(message) {
    if (!message) {
      banner?.remove();
      banner = null;
      return;
    }
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'jm-banner';
      document.body.append(banner);
    }
    banner.textContent = message;
  }

  // ---- reading the page ----

  async function scan() {
    const cards = board.cards();
    cardInfo = new Map(cards.map((c) => [c.job.sourceId, c.job]));
    const fresh = cards.filter((c) => !sentCard.has(c.job.sourceId));
    for (const c of fresh) sentCard.add(c.job.sourceId);
    for (let i = 0; i < fresh.length; i += 50) {
      await send(fresh.slice(i, i + 50).map((c) => ({ ...c.job, description: '' })));
    }
    drawBadges(cards);
    await readDetail();
    return cards;
  }

  /** Sends the description on screen once per job. Returns its sourceId or null. */
  async function readDetail() {
    const d = board.detail();
    if (!d || d.description.length < 150 || sentDetail.has(d.sourceId)) return d?.sourceId ?? null;
    sentDetail.add(d.sourceId);
    const fromCard = cardInfo.get(d.sourceId);
    await send([
      {
        ...fromCard,
        sourceId: d.sourceId,
        title: fromCard?.title || d.title,
        company: fromCard?.company ?? d.company,
        location: fromCard?.location ?? d.location,
        url: fromCard?.url ?? d.url,
        datePosted: fromCard?.datePosted ?? null,
        workMode:
          fromCard?.workMode ?? globalThis.JobBoards.modeIn(`${d.location ?? ''} ${d.description.slice(0, 600)}`),
        description: d.description,
      },
    ]);
    drawBadges(board.cards());
    return d.sourceId;
  }

  let timer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => scan().catch(() => {}), 700);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  scan().catch(() => {});

  // ---- auto-advance ----

  let running = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function waitForDetail(sourceId, ms = 7000) {
    const end = Date.now() + ms;
    while (Date.now() < end && running) {
      const d = board.detail();
      if (d && d.sourceId === sourceId && d.description.length >= 150) return true;
      await sleep(250);
    }
    return false;
  }

  function stop(reason) {
    if (!running) return;
    running = false;
    chrome.storage.local.set({ autoRun: false });
    showBanner(reason ? `Auto-advance paused: ${reason}` : null);
    if (reason) setTimeout(() => !running && showBanner(null), 4000);
  }

  // Any key press or click by the user pauses it. The extension's own clicks are not "trusted" events.
  for (const type of ['keydown', 'mousedown', 'wheel', 'touchstart']) {
    addEventListener(type, (e) => e.isTrusted && running && stop('you took over'), true);
  }

  /** Runs auto-advance; any error stops it with the reason on the banner. */
  function autoRun() {
    autoLoop().catch((error) => {
      console.error('Job matches auto-advance', error);
      stop(`error: ${error?.message ?? error}`);
    });
  }

  async function autoLoop() {
    if (running) return;
    running = true;
    chrome.storage.local.set({ autoRun: true });
    const visited = new Set();
    while (running) {
      showBanner('Auto-advance: reading jobs. Press any key or click to pause.');
      const cards = await scan();
      const todo = cards.filter((c) => !visited.has(c.job.sourceId));
      let step = 0;
      for (const listed of todo) {
        if (!running) return;
        step++;
        visited.add(listed.job.sourceId);
        // Boards redraw their lists (LinkedIn when more jobs load), so find the card again now.
        const card = board.cards().find((c) => c.job.sourceId === listed.job.sourceId) ?? listed;
        const known = results.get(card.job.sourceId);
        card.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        // Jobs no target wants and jobs already read in full are not opened.
        if (!card.open || known?.state === 'skipped' || sentDetail.has(card.job.sourceId)) {
          await sleep(150);
          continue;
        }
        showBanner(`Auto-advance: job ${step} of ${todo.length} on this page. Press any key or click to pause.`);
        card.open();
        if (await waitForDetail(card.job.sourceId)) await readDetail();
        await sleep(1200 + Math.random() * 800);
      }
      if (!running) return;
      // New cards may have loaded while scrolling (LinkedIn); read those first.
      if (board.cards().some((c) => !visited.has(c.job.sourceId))) continue;
      const moved = board.next();
      if (moved === 'clicked') {
        await sleep(2500);
        continue;
      }
      if (moved === 'navigated') return; // the next page resumes from storage
      const { chainSearches } = await chrome.storage.local.get('chainSearches');
      if (chainSearches) {
        showBanner('Auto-advance: opening the next search…');
        const reply = await chrome.runtime.sendMessage({ type: 'next-search' });
        if (reply?.ok) return;
      }
      stop('this search is done');
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message.type === 'auto-advance') {
      running ? stop('stopped') : autoRun();
      reply({ running });
    } else if (message.type === 'next-page') {
      const moved = board.next();
      reply({ moved });
    } else if (message.type === 'page-state') {
      reply({ board: board.source, cards: board.cards().length, read: sentDetail.size, running, offline });
    }
  });

  // Resume after the page changed under auto-advance.
  chrome.storage.local.get('autoRun').then(({ autoRun: resume }) => {
    if (resume) setTimeout(autoRun, 2000);
  });
})();
