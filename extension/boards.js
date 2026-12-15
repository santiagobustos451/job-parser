// Page readers for each job board. Each returns plain data; nothing here talks to the app.
// Loaded before content.js, which uses globalThis.JobBoards.

(() => {
  const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const longText = (el) => (el?.innerText ?? '').replace(/\n{3,}/g, '\n\n').trim();
  const iso = (d) => d.toISOString().slice(0, 10);

  /** "Hace 3 días", "Publicado ayer", "2 weeks ago", "Just posted" -> YYYY-MM-DD, or null. */
  function relativeDate(value) {
    const t = (value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const now = new Date();
    if (/\b(hoy|today|just posted|recien|hace instantes|minut|moment)/.test(t)) return iso(now);
    if (/\b(ayer|yesterday)\b/.test(t)) return iso(new Date(now - 864e5));
    const m = t.match(/(\d+)\+?\s*(hora|hour|dia|day|semana|week|mes|month)/);
    if (!m) return null;
    const unit = { hora: 1 / 24, hour: 1 / 24, dia: 1, day: 1, semana: 7, week: 7, mes: 30, month: 30 }[m[2]];
    return iso(new Date(now - Number(m[1]) * unit * 864e5));
  }

  /** Work mode named in a card's text. */
  function modeIn(value) {
    const t = (value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (/\b(hibrido|hybrid)\b/.test(t)) return 'hybrid';
    if (/\b(remoto|remote|teletrabajo)\b/.test(t)) return 'remote';
    if (/\b(presencial|on-site|onsite|en el sitio)\b/.test(t)) return 'onsite';
    return null;
  }

  /**
   * A full mouse press (pointer and mouse down/up, then click). Some boards (Indeed)
   * ignore a bare element.click(). These events are not "trusted", so they never
   * count as the user taking over from auto-advance.
   */
  function press(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 40);
    const y = r.top + r.height / 2;
    // Press what a real mouse would hit at that point, when it is inside the element.
    const hit = document.elementFromPoint(x, y);
    const target = hit && el.contains(hit) ? hit : el;
    const o = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0,
      detail: 1,
    };
    const p = { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    target.dispatchEvent(new PointerEvent('pointerover', p));
    target.dispatchEvent(new PointerEvent('pointerdown', { ...p, buttons: 1 }));
    target.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
    target.dispatchEvent(new PointerEvent('pointerup', p));
    target.dispatchEvent(new MouseEvent('mouseup', o));
    target.dispatchEvent(new MouseEvent('click', o));
  }

  /** Enter on a focusable element, as a keyboard user would activate it. */
  function pressEnter(el) {
    el.focus?.();
    const o = { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter', keyCode: 13, which: 13 };
    el.dispatchEvent(new KeyboardEvent('keydown', o));
    el.dispatchEvent(new KeyboardEvent('keypress', o));
    el.dispatchEvent(new KeyboardEvent('keyup', o));
  }

  /** The job id the LinkedIn panel shows (2026 layout), or null. */
  const linkedinPanelId = () =>
    document
      .querySelector('[componentkey^="JobDetailsPeopleWhoCanHelpSlot_"], [componentkey^="JobMatchRef_"]')
      ?.getAttribute('componentkey')
      ?.match(/_(\d+)$/)?.[1] ?? null;

  /** Drops the "… more" / "… ver más" toggle text LinkedIn leaves at the end. */
  const withoutMore = (t) => t.replace(/\n*…\s*(more|ver más|más)\s*$/i, '').trim();

  const absolute = (href) => (href ? new URL(href, location.href).href : null);

  const linkedin = {
    source: 'linkedin',
    test: () => /(^|\.)linkedin\.com$/.test(location.hostname),
    /** Result cards: signed-out search page and signed-in search page. */
    cards() {
      const guest = [...document.querySelectorAll('.base-card[data-entity-urn*="jobPosting"]')].map((el) => {
        const id = el.getAttribute('data-entity-urn').split(':').pop();
        return {
          el,
          title: el.querySelector('.base-search-card__title'),
          job: {
            sourceId: id,
            title: text(el.querySelector('.base-search-card__title')),
            company: text(el.querySelector('.base-search-card__subtitle')) || null,
            location: text(el.querySelector('.job-search-card__location')) || null,
            url: `https://www.linkedin.com/jobs/view/${id}`,
            datePosted: el.querySelector('time')?.getAttribute('datetime')?.slice(0, 10) ?? null,
            workMode: modeIn(text(el.querySelector('.job-search-card__location'))),
          },
          open: () => press(el.querySelector('a.base-card__full-link')),
        };
      });
      const signed = [...document.querySelectorAll('li[data-occludable-job-id]')].map((el) => {
        const id = el.getAttribute('data-occludable-job-id');
        const titleEl = el.querySelector(
          '.job-card-list__title, .job-card-list__title--link, a[class*="job-card"] strong',
        );
        const meta = text(el.querySelector('.job-card-container__metadata-wrapper, .artdeco-entity-lockup__caption'));
        return {
          el,
          title: titleEl,
          job: {
            sourceId: id,
            title: text(titleEl?.querySelector('span[aria-hidden="true"]') ?? titleEl) || text(el.querySelector('a')),
            company: text(el.querySelector('.artdeco-entity-lockup__subtitle')) || null,
            location: meta || null,
            url: `https://www.linkedin.com/jobs/view/${id}`,
            datePosted: el.querySelector('time')?.getAttribute('datetime')?.slice(0, 10) ?? null,
            workMode: modeIn(meta),
          },
          open: () => press(el.querySelector('a[href*="/jobs/view/"]') ?? el.querySelector('div[data-job-id]')),
        };
      });
      // Signed-in layout from 2026: cards are role="button" elements keyed
      // "job-card-component-ref-<id>"; title, company, place and age are plain paragraphs.
      const signed2026 = [...document.querySelectorAll('[role="button"][componentkey^="job-card-component-ref-"]')].map(
        (el) => {
          const id = el.getAttribute('componentkey').replace('job-card-component-ref-', '');
          const paras = [...el.querySelectorAll('p')];
          const titleP = paras.find((p) => p.querySelector('span[aria-hidden="true"]')) ?? paras[0];
          const rest = paras.filter((p) => p !== titleP && !p.closest('button')).map(text);
          const age = rest.find((t) => /\b(posted|ago|hace|publicad|reposted)\b/i.test(t)) ?? '';
          const place = rest[1] ?? '';
          return {
            el,
            title: titleP,
            job: {
              sourceId: id,
              title: text(titleP?.querySelector('span[aria-hidden="true"]') ?? titleP),
              company: rest[0] || null,
              location: place || null,
              url: `https://www.linkedin.com/jobs/view/${id}`,
              datePosted: relativeDate(age),
              workMode: modeIn(place),
            },
            open: () => {
              press(el);
              // If the click did not switch the panel, try the keyboard (the card is role="button").
              setTimeout(() => linkedinPanelId() !== id && pressEnter(el), 1500);
            },
          };
        },
      );
      return [...guest, ...signed, ...signed2026].filter((c) => c.job.sourceId && c.job.title);
    },
    /** The job whose description is on screen: { sourceId, description, title?... } or null. */
    detail() {
      const params = new URLSearchParams(location.search);
      // 2026 layout: the panel's own components carry the job id; prefer it over the address.
      const panelId = linkedinPanelId();
      const id =
        panelId ?? params.get('currentJobId') ?? location.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)/)?.[1];
      const aboutHeading = [...document.querySelectorAll('h2')].find((h) =>
        /^(about the job|acerca del empleo)$/i.test(text(h)),
      );
      const body =
        document.querySelector('.show-more-less-html__markup, #job-details, .jobs-description__content') ??
        aboutHeading?.parentElement?.parentElement?.querySelector('[data-testid="expandable-text-box"]');
      if (!id || !body) return null;
      const title = text(
        document.querySelector('.top-card-layout__title, .job-details-jobs-unified-top-card__job-title, h1'),
      );
      return {
        sourceId: id,
        description: withoutMore(longText(body)),
        title,
        company:
          text(document.querySelector('.topcard__org-name-link, .job-details-jobs-unified-top-card__company-name')) ||
          null,
        location:
          text(
            document.querySelector(
              '.topcard__flavor--bullet, .job-details-jobs-unified-top-card__primary-description-container span',
            ),
          ) || null,
        url: `https://www.linkedin.com/jobs/view/${id}`,
      };
    },
    next() {
      const button = document.querySelector(
        'button.infinite-scroller__show-more-button--visible, button[aria-label="View next page"], button.jobs-search-pagination__button--next, button[data-testid="pagination-controls-next-button"]',
      );
      if (button && !button.disabled) {
        press(button);
        return 'clicked';
      }
      return null;
    },
  };

  const computrabajo = {
    source: 'computrabajo',
    test: () => /(^|\.)computrabajo\.com$/.test(location.hostname),
    cards() {
      return [...document.querySelectorAll('article.box_offer[data-id]')]
        .map((el) => {
          const link = el.querySelector('h2 a.js-o-link');
          const spans = [...el.querySelectorAll('span')].map(text).join(' · ');
          const age = [...el.querySelectorAll('p, span, div')]
            .map(text)
            .find((t) => /^(hace \d+ \S+|ayer|hoy)$/i.test(t));
          return {
            el,
            title: link,
            job: {
              sourceId: el.getAttribute('data-id'),
              title: text(link),
              company: text(el.querySelector('[offer-grid-article-company-url]')) || null,
              location: text(el.querySelector('p.fs16.fc_base.mt5:not(.dFlex) span')) || null,
              url: absolute(link?.getAttribute('href'))?.split('#')[0] ?? location.href,
              datePosted: relativeDate(age),
              workMode: modeIn(spans),
            },
            open: () => press(link),
          };
        })
        .filter((c) => c.job.title);
    },
    detail() {
      const pane =
        document.querySelector('[data-offers-grid-detail-container]') ?? document.querySelector('.box_detail');
      const id =
        location.hash.replace(/^#/, '').match(/^[0-9A-F]{32}$/)?.[0] ?? location.pathname.match(/([0-9A-F]{32})$/)?.[1];
      const body = pane?.querySelector('.fs16.t_word_wrap, div[div-link="oferta"]');
      if (!id || !body) return null;
      return {
        sourceId: id,
        description: longText(body),
        title: text(pane.querySelector('p.title_offer, h1')),
        company: text(pane.querySelector('a[offer-grid-detail-company-url], a[href*="/empresas/"]')) || null,
        location: null,
        url: location.href.split('#')[0],
      };
    },
    next() {
      const path = document.querySelector('[title="Siguiente"][data-path]')?.getAttribute('data-path');
      if (!path) return null;
      location.href = path;
      return 'navigated';
    },
  };

  const bumeran = {
    source: 'bumeran',
    test: () => location.hostname === 'www.bumeran.com.ar',
    cards() {
      const seen = new Set();
      return [...document.querySelectorAll('a[href*="/empleos/"]')]
        .map((el) => {
          const id = el.getAttribute('href').match(/-(\d+)\.html/)?.[1];
          if (!id || seen.has(id) || !el.querySelector('h2')) return null;
          seen.add(id);
          const heads = [...el.querySelectorAll('h3')].map(text);
          return {
            el,
            title: el.querySelector('h2'),
            job: {
              sourceId: id,
              title: text(el.querySelector('h2')),
              company: heads.find((h, i) => i > 0 && !/^publicad/i.test(h) && h !== 'Confidencial') ?? null,
              location: heads.find((h) => /,/.test(h)) ?? null,
              url: absolute(el.getAttribute('href')),
              datePosted: relativeDate(heads.find((h) => /^publicad/i.test(h))),
              workMode: modeIn(heads.join(' ')),
            },
            // Cards link to separate pages; auto-advance reads the cards only.
            open: null,
          };
        })
        .filter(Boolean);
    },
    detail() {
      const id = location.pathname.match(/\/empleos\/.*-(\d+)\.html$/)?.[1];
      if (!id) return null;
      // The longest text block in the page body is the job description.
      const blocks = [...document.querySelectorAll('main div, #root div')].filter((d) => d.children.length < 40);
      const best = blocks
        .map((d) => longText(d))
        .filter((t) => t.length < 20000)
        .sort((a, b) => b.length - a.length)[0];
      if (!best) return null;
      return {
        sourceId: id,
        description: best,
        title: text(document.querySelector('h1')),
        company: null,
        location: null,
        url: location.href,
      };
    },
    next() {
      const link = document.querySelector('a[aria-label="Ir a la página siguiente"][aria-disabled="false"]');
      if (!link) return null;
      link.click();
      return 'navigated';
    },
  };

  const indeed = {
    source: 'indeed',
    test: () => location.hostname === 'ar.indeed.com',
    cards() {
      return [...document.querySelectorAll('a[data-jk]')]
        .map((link) => {
          const el = link.closest('.job_seen_beacon, li, td') ?? link;
          const jk = link.getAttribute('data-jk');
          const loc = text(el.querySelector('[data-testid="text-location"]'));
          return {
            el,
            title: link,
            job: {
              sourceId: `in-${jk}`,
              title: text(link.querySelector('span[title]') ?? link),
              company: text(el.querySelector('[data-testid="company-name"]')) || null,
              location: loc || null,
              url: `https://ar.indeed.com/viewjob?jk=${jk}`,
              datePosted: relativeDate(text(el.querySelector('[data-testid="myJobsStateDate"], .date'))),
              workMode: modeIn(`${loc} ${text(el.querySelector('[data-testid="attribute_snippet_testid"]'))}`),
            },
            open: () => press(link),
          };
        })
        .filter((c) => c.job.title);
    },
    detail() {
      const jk = new URLSearchParams(location.search).get('vjk') ?? new URLSearchParams(location.search).get('jk');
      // Older layout: #jobDescriptionText. Newer (2026): the block under the
      // "full job description" heading, with title and company in vj-* test ids.
      const heading = document.querySelector('[data-testid="vj-job-description-heading"]');
      const body = document.querySelector('#jobDescriptionText') ?? heading?.parentElement;
      if (!jk || !body) return null;
      let description = longText(body);
      if (!document.querySelector('#jobDescriptionText') && heading) {
        const head = longText(heading);
        if (description.startsWith(head)) description = description.slice(head.length).trim();
      }
      const meta = (document.querySelector('[data-testid="company-info-metadata"]')?.innerText ?? '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      return {
        sourceId: `in-${jk}`,
        description,
        title: text(
          document.querySelector(
            '[data-testid="vj-job-title"], [data-testid="jobsearch-JobInfoHeader-title"], h2.jobsearch-JobInfoHeader-title',
          ),
        ).replace(/ - job post$/i, ''),
        company: text(document.querySelector('[data-testid="inlineHeader-companyName"]')) || meta[0] || null,
        location:
          text(document.querySelector('[data-testid="inlineHeader-companyLocation"], [data-testid="job-location"]')) ||
          meta[1] ||
          null,
        url: `https://ar.indeed.com/viewjob?jk=${jk}`,
      };
    },
    next() {
      const link = document.querySelector('a[data-testid="pagination-page-next"]');
      if (!link) return null;
      press(link);
      return 'navigated';
    },
  };

  globalThis.JobBoards = {
    current: () => [linkedin, computrabajo, bumeran, indeed].find((b) => b.test()) ?? null,
    relativeDate,
    modeIn,
  };
})();
