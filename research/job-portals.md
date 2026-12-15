# Job portals for a full-stack dev in Córdoba, Argentina (research, 2026-12-14)

Scope: where tech jobs are posted for Córdoba and for remote-from-Argentina, how to scan each portal, and what to add after LinkedIn, Indeed and Computrabajo.

**Method and limits.** Web search only (a snippet-level search tool, no page fetching and no live requests against any portal). Many claims come from vendor blogs and scraper-marketplace pages (Apify, dev.to). Those are weak evidence and are flagged. Items marked **[unverified]** could not be confirmed from a primary source. Volume and quality judgments for this profile are my inference from the sources and the profile, not measured counts. Nothing here was tested against a live endpoint: before building any source, spend ten minutes with `curl` / the browser and confirm.

**How the tool scrapes today** (from `sources-plan.md`, `jobspy.ts`, `computrabajo.ts`):
- `ts-jobspy` `scrapeJobs` per query x location, with `sites`, `resultsWanted`, `hoursOld`, `country`, `dedupe: 'content'`. No proxy option is passed and no `linkedinFetchDescription` value is set in `jobspy.ts`. Errors are collected per query/location, so one blocked board does not stop the run.
- Computrabajo: a visible Chromium (search pages return 403 to fetch/curl/headless), cards parsed from `article.box_offer`, detail from the open JSON endpoint `oferta.computrabajo.com/offer/{id}/d/j` via plain `fetch`. Pages 3-5 s apart, page cap.
- `JobSource` registry: a new portal is one file in `src/jobs/sources/` plus one line in `source.ts`. API/JSON/RSS sources fit this without the browser.

---

## 1. Where the jobs are posted (ranked for this profile)

Ranking is for a full-stack web developer who wants (a) on-site/hybrid in Córdoba or (b) remote that accepts Argentina. "Pay" is the usual currency, from sources where I found any; otherwise [unverified].

| # | Portal | Córdoba on-site/hybrid | Remote open to AR/LatAm | Language | Pay currency | Notes |
|---|--------|------|------|------|------|-------|
| 1 | **LinkedIn** | High (software houses, multinationals) | High (largest by volume) | ES + EN | ARS local; USD for foreign cos. | Also where recruiters and agencies post. Weekly spam of "remote" roles that are US-only. |
| 2 | **Computrabajo** (ar.) | Medium-high; listings from local firms and staffing agencies | Low-medium | ES | ARS | Semrush Apr 2025 puts it #1 among Argentine HR sites ([Infozona](https://www.infozona.com.ar/portales-de-empleo-en-argentina-2025-las-plataformas-mas-utiles-para-conseguir-trabajo/), summary of Semrush data). Quality for dev roles is mixed. |
| 3 | **Indeed** (ar.indeed.com) | Medium-high (Córdoba tech employers appear, e.g. company pages for Córdoba software firms show up in results) | Medium | ES + EN | ARS, some USD | Aggregates company career pages. Hardest to scrape reliably (see section 3). |
| 4 | **Get on Board** (getonbrd.com) | Low for Córdoba specifically (Chile/Mexico/Colombia/Peru emphasised in their own blog; I found no Argentina-specific listings, [unverified](https://www.getonbrd.com/blog/posts?page=1)) | **High** for LatAm-remote tech roles; some "fully remote, reside anywhere", some LATAM-only | ES + EN | USD and local; salary ranges shown on postings | LatAm-focused tech-only board, claims 16,000+ companies ([home](https://www.getonbrd.com)). Has a documented public API. Best signal-to-noise of the candidates. |
| 5 | **Torre** (torre.ai) | Low | Medium-high; "trabajo remoto Argentina" community lists ~4.9K jobs ([Torre](https://torre.ai/t/trabajo-remoto-argentina)); many postings have compensation "to be defined" | ES + EN | USD freelance bands appear (e.g. USD 18-22k/yr in one listing); board average claimed ~USD 10/h | Mixed quality; includes staffing/outsourcing postings and low pay. Undocumented API [unverified]. |
| 6 | **Company ATS boards** (Greenhouse, Lever, Ashby, Workable) | Rare | **High quality** where the company hires in Argentina (e.g. Remote.com roles that say any location, [Greenhouse example](https://job-boards.greenhouse.io/remotecom/jobs/7815251003)) | EN | USD | Need a curated list of company slugs. Public JSON, no key. Best pay, but only for companies you name. |
| 7 | **Remote boards with a LatAm/Argentina filter**: WWR, RemoteOK, Himalayas, Remotive, Jobgether | None | Medium; mostly US/EU-timezone or "worldwide"; Argentina pages exist ([WWR Argentina](https://weworkremotely.com/jobs-in-remote-location-argentina), [RemoteOK Argentina](https://www.remoteok.com/remote-jobs-in-argentina), [Jobgether AR IT](https://jobgether.com/remote-jobs/argentina/it-engineering)) | EN | USD | Free feeds (see section 2). Higher noise from US-only roles. |
| 8 | **Nearshore agencies / staffing** (Coderio, EPAM Anywhere, Workana jobs, Revelo-style platforms, Jobgether) | Some (Córdoba has a large local software-services sector; [Perfil, Sep 2026](https://www.perfil.com/cordoba/el-nuevo-mapa-tech-de-cordoba-menos-codigo-mas-productos-y-una-apuesta-regional-aK2ER6e6FevV)) | Medium | EN + ES | USD contractor | Mostly post on LinkedIn and their own Lever/Workable boards ([Coderio on Lever](https://jobs.lever.co/coderio)). Contractor-vs-employee risk in Argentine labor law is real ([Revelo](https://www.revelo.com/blog/hire-software-developers-in-argentina)). |
| 9 | **Bumeran / ZonaJobs** (Jobint network) | Medium (Bumeran has a Córdoba "Tecnología, Sistemas y Telecomunicaciones" listing: [Bumeran](https://www.bumeran.com.ar/en-cordoba/empleos-area-tecnologia-sistemas-y-telecomunicaciones-full-time.html)) | Low | ES | ARS | Share much of their postings; Bumeran skews admin/commercial, ZonaJobs Buenos Aires ([iProUP](https://www.iproup.com/empleo/69766-mejores-plataformas-para-buscar-trabajo-en-argentina-aparte-de-linkedin.amp)). |
| 10 | **Workana** | None | Medium for freelance; some Workana-owned full-time remote roles | ES + EN | USD | Freelance marketplace, not salaried roles. Low priority. |
| 11 | **Hacker News "Who is hiring"** | None | Low-medium; few LatAm-eligible; monthly | EN | USD | Free data via Algolia (see below). Posters must be the hiring company; no recruiters ([threads](https://hn.nuxt.dev/item/49522897)). |
| 12 | **Wellfound, Welcome to the Jungle / Otta, Arc.dev, Turing, Working Nomads** | None | Low-medium, mostly US/EU startups; Arc/Turing are talent marketplaces (you apply to be matched, not to a job) | EN | USD | Wellfound is behind DataDome ([vendor case study](https://datadome.co/customers-stories/33-less-bot-traffic-lower-costs-how-wellfound-gains-time-tranquility-with-datadome/)). I found nothing usable on Hireline or WTTJ/Otta LatAm volume: **[unverified / not researched deeply]**. |
| 13 | **Local channels**: Córdoba Cluster, communities | Small but relevant | n/a | ES | ARS | The Córdoba Technology Cluster now operates as "Córdoba Cluster" (300+ member orgs, [Perfil, Sep 2026](https://www.perfil.com/cordoba/el-nuevo-mapa-tech-de-cordoba-menos-codigo-mas-productos-y-una-apuesta-regional-aK2ER6e6FevV)). A Kunan/HiringRoom board appeared under the cluster's address ([kunan.hiringroom.com/jobs](https://kunan.hiringroom.com/jobs)); whether it is the official cluster job board is **[unverified]**. I found no confirmed Telegram/Discord/Slack job channel for Córdoba. Many Córdoba firms post only on their own career pages or LinkedIn. |

Takeaways:
1. For **Córdoba on-site/hybrid**, the volume is on LinkedIn, Computrabajo, Indeed and Bumeran, plus company career pages. No niche portal clearly beats them. The marginal gain is in **company career pages** of Córdoba software firms (many use Workable/Lever/HiringRoom; [unverified](https://kunan.hiringroom.com/jobs)).
2. For **remote**, the best return is: Get on Board (LatAm-specific), ATS boards of known LatAm-hiring companies, then free remote feeds filtered for LatAm/worldwide.
3. USD pay almost only comes from remote/foreign employers. Argentine-site boards are ARS.

---

## 2. How to scan each one

Legend: **API** = documented, **JSON** = undocumented but public, **RSS**, **HTML** = parse pages. Anti-bot = what is known. All "works" claims from third parties are marked.

| Portal | Official API / feed | Anti-bot / access | Best access method for this tool | ToS note |
|---|---|---|---|---|
| **LinkedIn** | No self-serve job-search API. Guest HTML endpoints exist (below) | Rate-limits per IP, login wall past ~10 pages; reported cap ~1,000 results/query | `ts-jobspy` (guest endpoint). Plain `fetch` pacing. | User Agreement prohibits automation/scraping ([LinkedIn help](https://www.linkedin.com/help/linkedin/answer/90586), [prohibited software](https://www.linkedin.com/help/linkedin/answer/a1341387)). |
| **Indeed** | None for job seekers | Cloudflare; 403 and CAPTCHAs widely reported by scraper operators ([Apify issues](https://apify.com/misceres/indeed-scraper/issues/throwing-403-12tpwLbm9HUYw3V3F)) | `ts-jobspy` Indeed (uses its mobile/GraphQL path; reliability must be tested live). Fallback: the visible-browser pattern from Computrabajo. | ToS reportedly prohibits automated access ([ConductAtlas summary](https://conductatlas.com/platform/indeed/indeed-terms-of-service/provision/CA-P-028619/prohibition-on-scraping-automated-access-and-bot-activity/); secondary source). robots.txt reportedly disallows `/jobs?q=` ([ScrapeOps](https://scrapeops.io/websites/indeed), secondary). |
| **Computrabajo** | None found | Search 403 to scripts (per `sources-plan.md`); visible browser OK; detail JSON open | Existing approach | Terms not found in my search: **[unverified]**. |
| **Get on Board** | **Public REST API v0** (published jobs, companies, categories, tags, search), no key for public data; private endpoints need a paid company plan ([help](https://www.getonbrd.com/help/que-puedo-hacer-con-la-api-de-get-on-board?lang=en), [manual](https://www.getonbrd.com/user-manual/get-on-board-s-api), reference at api-doc.getonbrd.com). A third-party catalog lists `/api/v0/search/jobs` ([apis.io](https://apis.io/apis/get-on-board/get-on-board-search-api/)); remote/country filter parameters **[unverified]**. | None known | **Plain `fetch` against the API.** Check the reference for filters; fall back to parsing `getonbrd.com/jobs?remote=true` HTML. | Public data API offered by the site; read their terms for rate/attribution **[unverified]**. |
| **Torre** | No documented public API found | Unknown; the site is a JS app. Third-party scrapers exist ([Apify](https://apify.com/scrapers_lat/torre-scraper.md)). | Inspect network requests in a browser to find the JSON the site uses (undocumented, may change) **[unverified]** | **[unverified]** |
| **Greenhouse** | **Job Board API**: `GET boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true`, no key ([docs](https://developers.greenhouse.io/job-board.html)) | None | Plain `fetch`, curated token list | Public by design. |
| **Lever** | **Postings API**: `GET api.lever.co/v0/postings/{site}?mode=json` (EU accounts use `api.eu.lever.co`), no key ([dev.to overview](https://dev.to/zsevic/integration-with-lever-public-jobs-api-2mnn)) | None | Plain `fetch`, curated slugs | Public by design. |
| **Ashby** | **Posting API**: `GET api.ashbyhq.com/posting-api/job-board/{board}?includeCompensation=true`, no key ([docs](https://developers.ashbyhq.com/docs/public-job-posting-api)) | None | Plain `fetch`, curated slugs | Public by design. |
| **Workable** | Public account JSON: `workable.com/api/accounts/{subdomain}?details=true` and widget `apply.workable.com/api/v1/widget/accounts/{slug}` ([Workable help](https://help.workable.com/hc/en-us/articles/115012771647), [dev.to](https://dev.to/zsevic/integration-with-workable-public-jobs-api-3nk4)) | None reported | Plain `fetch`, curated slugs. Slug forms are inconsistent; normalise. | Public by design (widget). |
| **We Work Remotely** | **RSS**: `weworkremotely.com/remote-jobs.rss` plus per-category feeds ([page](https://weworkremotely.com/remote-job-rss-feed)). A separate API needs a token ([API page](https://weworkremotely.com/api)). | None reported | Plain `fetch` of RSS, filter by region text | RSS: attribute links back to WWR. API terms cover attribution, automation, "be gentle" ([terms](https://weworkremotely.com/api-terms-and-guidelines)). |
| **RemoteOK** | **JSON** `remoteok.com/api` (first element is a legal notice) | None reported; 24 h delay claimed by third parties | Plain `fetch`, one request per run | Third parties say a followable link and credit are required **[unverified]**; legal page: [remoteok.com/legal](https://www.remoteok.com/legal). |
| **Himalayas** | **Free public JSON API**, no key, 20 per page, offset paging, data refreshes ~24 h ([docs](https://himalayas.app/docs/remote-jobs-api)) | 429 on over-limit; limits unpublished | Plain `fetch`, polite | Asks not to submit its jobs to other job boards/aggregators/search engines ([API page](https://himalayas.app/api)). Fine for a personal single-user tool; do not redistribute. |
| **Remotive** | Public JSON API; GitHub README says jobs are delayed 24 h, do not over-poll ([repo](https://github.com/remotive-com/remote-jobs-api), [docs](https://remotive.com/remote-jobs/api)) | None reported | Plain `fetch`, once a day | Attribution and no redistribution. Free-vs-paid status conflicts between sources **[unverified]**. |
| **Jobgether** | None found | Unknown | HTML **[unverified]**; low priority | **[unverified]** |
| **HN Who is hiring** | Algolia HN API (`hn.algolia.com/api/v1/items/{id}`, search endpoint) returns the thread's comments as JSON ([example](https://hn.algolia.com/api/v1/items/49156683)). Docs/rate limits not seen: **[unverified]** | None | Plain `fetch`, once a month, text-match "LATAM/Argentina/worldwide" | Public. |
| **Bumeran / ZonaJobs** | None found | **[unverified]**: not tested. A `llms.txt` exists at bumeran.com.ar ([link](https://www.bumeran.com.ar/llms.txt)), content not read. | Try plain `fetch`, then visible browser, like Computrabajo | **[unverified]** |
| **Wellfound** | None | **DataDome**; third parties report blocks on fetch and headless ([DataDome case study](https://datadome.co/customers-stories/33-less-bot-traffic-lower-costs-how-wellfound-gains-time-tranquility-with-datadome/)) | Skip. Evading DataDome conflicts with the project's "no stealth/escalation" rule. | Skip. |
| **Workana, Bumeran, WTTJ, Arc, Turing** | None found | Not researched | Skip for now | n/a |

Practical notes:
- ATS boards need company slugs. Build a small curated list (companies known to hire in Argentina/LatAm: from LinkedIn hits, Get on Board companies, Torre companies, remote-board results). Each slug is one request.
- Remote feeds (WWR, RemoteOK, Himalayas, Remotive) are free to fetch, but are mostly worldwide/US; filter on location text (see section 4).
- Third-party aggregators exist (e.g. Jobgether, RemoteRocketship, devjobsscanner), but I did not evaluate their terms or APIs.

---

## 3. LinkedIn and Indeed specifically

### 3.1 LinkedIn guest endpoints

- The guest (no-login) job search is an HTML-fragment endpoint under `linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search` taking `keywords`, `location`, `geoId`, `start` (offset, steps of 25), `f_TPR`, `f_WT`. Sources: tutorials and scraper vendors ([dev.to 2026](https://dev.to/agenthustler/how-to-scrape-linkedin-job-listings-in-2026-public-data-without-login-5094), [Browserless skill](https://cloud.browserless.io/skills/linkedin.com/search-recent-jobs)). No LinkedIn documentation confirms it as supported or stable.
- Current reliability evidence is **thin and vendor-sourced**. One vendor reported 60 of 60 successful requests in September 2026 (single probe, self-reported). An Apify actor maintainer calls 429s "normal" after LinkedIn's security updates ([Apify issue](https://apify.com/curious_coder/linkedin-jobs-scraper/issues/http-error-429-vv9tckCUetA5sd7fV)). Treat it as "works at low volume from a residential IP, throttles quickly otherwise".
- JobSpy's own docs: LinkedIn is the most restrictive and usually rate-limits around the **10th page** from one IP; for more than ~100 results per run proxies are effectively required; fetching descriptions adds one request per job and raises the block risk ([JobSpy docs mirror](https://mintlify.wiki/speedyapply/JobSpy/job-boards/linkedin), [proxies](https://mintlify.wiki/speedyapply/JobSpy/guides/proxies), [troubleshooting](https://mintlify.wiki/speedyapply/JobSpy/troubleshooting)). Issue #129 (Mar 2024) asks for continuing on 429 instead of exiting ([Bunsly/JobSpy issues](https://github.com/Bunsly/JobSpy/issues)). I found no 2026-dated JobSpy issue threads: **[unverified for 2026]**. Missing descriptions when `linkedinFetchDescription` is false is by design (ts-jobspy README: "fetches full description and direct job url, slower", [alpharomercoma/ts-jobspy](https://github.com/alpharomercoma/ts-jobspy)).
- Missing here: whether the TypeScript port has the same limits and bugs as the Python original. **[unverified]**.

### 3.2 Parameters that matter

| Param | Value | Source / status |
|---|---|---|
| `f_TPR` | `r86400` (24 h), `r604800` (week) | vendor tutorials; `hoursOld` in JobSpy maps to this |
| `f_WT` | on-site / remote / hybrid (commonly 1 / 2 / 3) | listed by one vendor; **exact mapping [unverified]**, confirm in the browser URL |
| `geoId` | numeric per place. I could **not** verify the IDs for Argentina or Córdoba (a search for a commonly cited Argentina ID returned nothing). | Get them from the URL after picking the location in the LinkedIn jobs UI. JobSpy uses the free-text `location` and LinkedIn resolves it; "Córdoba, Córdoba, Argentina" is how LinkedIn lists the city on profiles ([example profile](https://ar.linkedin.com/in/noelia-centurion)). |
| Country for LinkedIn | none: "LinkedIn searches globally & uses only the location parameter" | ts-jobspy README. So Argentina is a location string, not a country option. |

Remote-from-Argentina on LinkedIn: use `location=Argentina` + `f_WT=2`, and also `location=Latin America` / `Worldwide` with remote, because many US-company roles set "Latin America" instead of a country. Treat the remote location filter as loose: LinkedIn "Remote, Argentina" results include roles needing other residency.

### 3.3 Indeed

- Argentina is a supported `countryIndeed` in JobSpy/ts-jobspy (README mirror). The project already passes `country`. Whether it is set to "argentina" in settings is not checked here.
- Indeed protection: Cloudflare, 403 and CAPTCHA reports from scraper operators across 2025-2026 ([Apify issue: 403](https://apify.com/misceres/indeed-scraper/issues/throwing-403-12tpwLbm9HUYw3V3F), [Apify issue: cookies](https://apify.com/misceres/indeed-scraper/issues/no-cookies-found-in-cpkdSdYnot4vofClu)). A vendor blog says curl_cffi-style TLS impersonation is the 2026 default for bypassing it ([Thunderbit](https://thunderbit.com/nb/blog/scrape-indeed-with-python)); that is evasion and goes against this project's rules, so I do not recommend it.
- I found no Indeed-specific JobSpy issue from 2026 via search: **[unverified]**. Expect intermittent failure and treat Indeed as best-effort: log failures per run and show a "source degraded" state rather than retrying hard.

### 3.4 Pacing (recommendation, not measured)

- LinkedIn: serial requests, 3-6 s jitter between pages, stop a query at ~5 pages (~125 jobs) rather than 10, no description fetch for jobs already stored, at most 2-4 queries per location per run, and at most one or two runs a day. If you get one 429, stop LinkedIn for that run and wait hours, not minutes (JobSpy docs say it can take several minutes; longer is safer).
- Indeed: same posture, plus abort on first 403.
- Use `f_TPR`/`hoursOld` of 24-72 h on daily runs so each run only requests new postings. Dedupe against stored `(source, source_id)` before any detail call (the tool already does this for Computrabajo through `knownJob`; JobSpy does not support it, so `linkedinFetchDescription` costs one request per job each run).
- Run from the home IP; datacenter IPs and shared VPNs are what get blocked ([DEV article on blocks after ~50 scrapes](https://dev.to/vhub_systems_ed5641f65d59/hitting-a-brick-wall-after-just-50-linkedin-job-scrapes-youre-not-alone-41o0), vendor blog).

### 3.5 Logged-in personal LinkedIn account

- LinkedIn states that automation violates the User Agreement and may lead to restrictions ([help](https://www.linkedin.com/help/linkedin/answer/90586)). Third-party posts describe warning, temporary restriction, then permanent ban, but the stages and percentages come from automation vendors and are unreliable ([dev.to](https://dev.to/dspv/linkedin-account-restricted-complete-recovery-guide-2025-1j7d)).
- JobSpy-js docs mention an authenticated fallback if credentials are configured ([jobspy-js](https://www.mintlify.com/borgius/jobspy-js/job-boards/linkedin)); I did not verify it works.
- Risk assessment: a banned account would cost the user their main job-search identity for little gain, since the guest endpoint already returns most listings. Recommendation: **do not automate a logged-in session**. If the user wants saved searches, use LinkedIn's own job alerts by email instead (see section 5), and use the app only for the scoring and tailoring.

---

## 4. Search tactics for this market

(Mostly my inference from the portal listings found; no portal-wide term statistics were available.)

**Language.** Computrabajo, Bumeran, ZonaJobs: Spanish titles dominate ("Desarrollador Full Stack", "Programador", "Analista Programador", "Desarrollador/a Web"). Get on Board: both (page language follows URL, `/jobs` English, `/empleos` Spanish; same inventory, [example](https://www.getonbrd.com/empleos/programacion/full-stack-developer-ignitvio-remote)). ATS and remote boards, LinkedIn remote roles: English ("Full Stack Engineer", "Software Engineer"). The existing `queries` / `queriesEs` split in the target already matches this.

**Wording of remote-for-Argentina roles seen in my results:**
- "Remote (Argentina)", "Remote - LATAM", "Latin America", "LATAM only", "Argentina Only – Remote", "Remote from Argentina" ([examples](https://sites.google.com/view/carryertech/home), [Coderio](https://jobs.lever.co/coderio), [Torre](https://torre.ai/t/trabajo-remoto-argentina)).
- "Contractor", "independent contractor", "B2B", "monotributo", "EOR", "paid in USD", "nearshore", "US time zone overlap" ([Remote.io](https://remote.io/argentina), [Revelo](https://www.revelo.com/blog/hire-software-developers-in-argentina)).
- Spanish: "remoto", "100% remoto", "híbrido", "trabajo desde casa", "freelance", "Latam".

**Suggested queries** (adapt to the user's stack; verify results by hand first):
- English: `full stack developer`, `software engineer node react`, `fullstack typescript`, plus location `Argentina`, `Latin America`, `Worldwide` with remote.
- Spanish: `desarrollador full stack`, `desarrollador web`, `programador node`, `desarrollador react`, with locations `Córdoba`, `Córdoba Argentina`, `Argentina`.
- Do not stack many words: boards do substring/AND matching, so `full stack node react typescript` returns few. Prefer 2-3 broad queries and let the scorer rank.

**False positives to filter deterministically** (extend `filters/location.ts`):
1. "Remote" in the US only: "US only", "must be located in the US", "authorized to work in the US", "EST/PST hours", "US citizens". A blog also warns that some Workable postings default to US-only ([RemoteStack](https://remotestack.in/blog/remote-jobs-for-argentinians-2026); single-blog claim).
2. "Remote" with residency in another country or region: EU/UK/Canada/India only, "EMEA", "within 3 hours of ...".
3. Roles whose location field says Argentina but are on-site in Buenos Aires (Córdoba profile should exclude).
4. Staffing posts titled "Remote" with no company, or "talent pool" listings; plus freelance marketplace gigs (Workana, Torre freelance) that are not employment.
5. Pay-currency traps: "USD 20-25k" labelled gross; Torre averages near USD 10/h ([Torre](https://torre.ai/t/trabajo-remoto-argentina)). Pay is rarely comparable across postings; do not filter on it without a currency/period field.

A cheap rule: accept a remote job if the text contains a positive signal (`argentina`, `latam`, `latin america`, `worldwide`, `anywhere`, `any location`, `global`) and no hard negative (`us only`, `united states only`, `must reside in`, `work authorization`) — otherwise mark "check eligibility" rather than reject.

---

## 5. Recommendation

Baseline stays LinkedIn + Indeed (via JobSpy) + Computrabajo (browser). Make that baseline resilient first:
- JobSpy: add a per-source failure log, abort-on-429/403, and a conservative page cap (see 3.4). Consider optional proxies only if LinkedIn blocking becomes frequent; a residential proxy costs money and adds a dependency, so decide with the user.
- Add **email job alerts** as a free fallback (LinkedIn, Indeed, Computrabajo all offer them): zero scraping risk, but needs a mailbox-parsing feature, which is out of scope for now.

Add, in this order (best return for effort first):

1. **Get on Board**: public API, tech-only, LatAm-oriented, with salary data and both languages. Likely the best new source for remote-from-LatAm and a decent Spanish-language alternative to LinkedIn. Access: `fetch` on the public API; confirm filters in api-doc.getonbrd.com. Effort: low. Risk: Argentina/Córdoba volume uncertain, so check the count by hand before building.
2. **Company ATS boards (Greenhouse, Lever, Ashby, Workable)**: one generic "ats" source taking a user-managed list of `{ats, slug}`. Plain `fetch` of public JSON, no anti-bot. Highest pay quality; value depends on the list. Effort: low-medium (4 tiny adapters). Seed the list with Córdoba software firms and LatAm-hiring remote companies.
3. **WWR RSS + RemoteOK JSON + Himalayas API (+ Remotive)**: one "remote-feeds" source (or four small ones). Plain `fetch`, no anti-bot. Must be paired with the eligibility filter in section 4. Effort: low. Value: moderate; remote roles open to Argentina are a minority, so expect a high discard rate. Include attribution link back in the UI.
4. **Torre**: only if the inspection of its search JSON shows a stable endpoint; otherwise skip. Medium volume of LatAm-remote roles, mixed quality. Effort: medium, with undocumented-API fragility.
5. **Bumeran** (and ZonaJobs via the same Jobint backend): only for Córdoba coverage, ES, ARS. Try fetch first; use the Computrabajo visible-browser pattern if blocked. Effort: medium. Low urgency while Computrabajo + Indeed + LinkedIn already cover most Córdoba listings.
6. **HN "Who is hiring"** (monthly, Algolia API) as a low-cost extra. Tiny effort, tiny yield for this profile.

Skip: Wellfound (DataDome), Workana, Arc/Turing/Toptal-style marketplaces (not job feeds), Hireline and WTTJ/Otta (no evidence found).

Also worth a manual look before coding anything (not scraping): the Córdoba Cluster job board and local software-company career pages, since local firms may post only there ([Perfil, Sep 2026](https://www.perfil.com/cordoba/el-nuevo-mapa-tech-de-cordoba-menos-codigo-mas-productos-y-una-apuesta-regional-aK2ER6e6FevV)).

### Open questions for the plan author
- Does the user want paid proxies (LinkedIn/Indeed) or accept best-effort with throttling and email alerts?
- How many Córdoba and AR-remote results do Get on Board and Torre actually return for the user's stack? (Ten minutes in a browser decides whether they are worth a source.)
- Who maintains the ATS slug list: a settings field in the UI, or a file?
- Do remote-feed jobs need an "eligibility unclear" state in the UI and scorer?

### Not verified / not covered
Primary ToS text for Computrabajo, Bumeran, Torre, Get on Board; LinkedIn `geoId` values and the `f_WT` mapping; any 2026 JobSpy/ts-jobspy issue evidence; Get on Board search parameters; Hireline, WTTJ/Otta, Arc, Turing, Working Nomads; Telegram/Discord/Slack channels for Córdoba; actual job counts on any portal.
