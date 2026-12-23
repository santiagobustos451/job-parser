# Job matches: assisted capture and form filling

A browser extension for Firefox (140 or newer) and Chrome. It reads the job pages you browse on LinkedIn, Indeed, Computrabajo and Bumeran, sends them to the local app (http://127.0.0.1:3001), and marks jobs you have already seen. The app must be running.

## Install

**Firefox:** open `about:debugging#/runtime/this-firefox`, press "Load Temporary Add-on…" and pick `extension/manifest.json`. Firefox removes temporary add-ons when it closes, so repeat this after a restart. If nothing is captured, open `about:addons` → Job matches → Permissions and allow the job sites.

**Firefox, permanent:** sign it once with Mozilla (free, unlisted: it never appears on the add-ons site). Create an API key at https://addons.mozilla.org/developers/addon/api/key/, then run `npm run extension:sign` in `backend/` and paste the issuer and secret when asked (they are not saved). Open the resulting `extension/dist/job-matches-<version>.xpi` in Firefox and press Add. Raise `version` in `manifest.json` before signing a changed extension again.

**Chrome:** open `chrome://extensions`, turn on Developer mode, press "Load unpacked" and pick the `extension` folder.

## Use

- Open the app's **Launch pad** page and click a search, or press **Alt+Shift+N** for the next one.
- Every results page you open or scroll is saved; a badge on each job shows its score or that you have seen it.
- **Alt+Shift+A** starts auto-advance: it opens each new job so its description loads, then moves to the next page. Any key or click pauses it.
- **Alt+Shift+P** goes to the next page.

### Filling in application forms

1. Save your answers once in the app: **Your CV** page, "Answers for application forms".
2. On a page with an application form, press the extension's button, check the job, and press **Fill in this form** (or **Alt+Shift+F**).
   Dropdowns and search lists are opened and picked from too. Permit and visa questions are answered from the countries you saved: "No" for one that is not on your list.
3. Green fields come from your details. Orange ones need a check, and a dashed orange line with a ⚠ in the panel means the app had to guess. Red ones are left for you, and the panel says why.
4. **Write drafts** asks the writing model to answer the open questions. **Attach CV** and **Attach cover letter** add the PDFs written for that job. **Use my CV's dates** and **Rewrite** change dates and texts that were already on the page, such as those from a site's own CV import; nothing already filled in changes without one of them.
5. When you answer a question yourself, **Save this answer** keeps it for other forms. It is offered only for questions other companies may ask too.
6. When a field was read wrongly or not at all, click into it on the page, press **Answer one field…** in the panel and paste or type its question. It is answered like any other field: from your details and saved answers, else by the everyday model, else with a draft by the writing model (which needs a job chosen). What was in the field is replaced, and **Fill again** keeps using your question for it.
7. Read everything and send it yourself, then press **I sent it** in the extension to log it.

When a form has steps, as HiringRoom's do, fill each one in turn (**Alt+Shift+F** again). Pay counts as monthly unless the question says otherwise; a question in Spanish that names no currency is answered in gross pesos.

When a form adds past jobs and studies one at a time, with buttons such as **Add position** and **Add education** (Breezy HR forms do), it presses them until there is a block for each one in your CV (eight at most), and fills them on the same run. It never submits, never presses any other button of the form, never ticks boxes, never changes a field that has something in it, and leaves visas, passwords and payment details alone. ID numbers, gender and other personal questions are filled only when you saved an answer for them. The extension can only read a page when you ask it to fill that page. A form inside a frame from another site has to be opened in its own tab; the extension offers a button for that.
