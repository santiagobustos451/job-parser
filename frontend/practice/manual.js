// How to use each function in the checklist, by step id: what to press, in order.
// `tip` says what else is worth knowing about it.
export const MANUAL = {
  launch: {
    how: [
      'Open the job-parser folder and double-click "Job matches.exe".',
      'Wait until the three dots are green.',
      'Press Open the app. It opens in your browser.',
      'Close or minimize the window when it is in the way: it becomes an icon beside the clock and the app stays on. Click the icon to see the window again.',
    ],
    tip: 'Windows may keep the icon behind the small arrow beside the clock; drag it out to have it always in view. To have the program at hand, right-click its icon in the taskbar and pin it. Do not move the file out of the folder; use a shortcut instead. If the file is not there, run setup.ps1.',
  },
  log: {
    how: [
      'Put the launcher window where you can see it next to your browser.',
      'In Matches, open any job and go down to "Apply".',
      'Choose Cover letter only and press Write with API. The AI writes a letter for that job and saves it there; it is not sent to anyone.',
      'Watch the new lines in the launcher.',
      'Lines in red are problems. Press Copy log and paste it to Claude.',
    ],
    tip: 'Searches, forms and Telegram write there too. Scroll up to read older lines. The log of the last start is also saved as launcher.log in the same folder.',
  },
  stop: {
    how: [
      'Press Stop to turn the app off and keep the window, or Quit to turn off everything. Quit is also in the menu of the icon beside the clock: right-click it. Closing the window does not stop the app.',
      'Press Restart to turn it off and on again in one step: after an update, or when something stopped by itself.',
    ],
    tip: 'It asks first if a search is running. "Elsewhere" means the app was already running, for example in a terminal: the launcher leaves that copy alone.',
  },
  matches: {
    how: [
      'Start the app with its launcher and open Matches.',
      'The lists at the top hold your jobs by decision: To review (new ones), Shortlist (marked Interested) and Applied. The number beside each is how many it holds. "Just in" marks jobs found since your last visit.',
      'To find a job you remember, type part of its title, company or place in the search box. Esc clears it.',
      'Pick a target and an order at the top: Best match first, Newest first, Pay in USD/EUR first, or Remote first.',
      'Press a job. Its details open with your decision at the top, then the main facts, "Why it ranks here", the description, and the steps to apply.',
      'Press Next and Previous, or the up and down arrow keys in the list, to go through the jobs one by one.',
      'Keyboard: J opens the next job and K the previous one, I marks it Interested, S skips it, and / jumps to the search box. The keys do nothing while you type in a box.',
      'Press "Open the original posting" to see it on its site.',
    ],
    tip: 'The score goes from 0 to 100. It mixes keywords from your target and CV with how well the everyday model thinks you fit. Old jobs move to Archived; choose it under More, beside the lists, to see them.',
  },
  addlink: {
    how: [
      'In Matches, press "Add a job from a link" at the top.',
      'Paste the link of a job you found anywhere. You can paste several, one per line. Press Read.',
      'Check the title, company, place and the rest, and correct what is wrong. Read any notice above them: it tells you if the job looks repeated, old or outside your places.',
      'Press Save and rate. The job opens with its score, marked as Interested.',
    ],
    tip: 'Some sites, such as Indeed, block automatic reading. Then open the page, select all its text, copy it, paste it in the box and press Read this text. Jobs you add are always kept, even if no target asks for them.',
  },
  rate: {
    how: [
      'Open a job in Matches.',
      'At the top of the job, press Interested, Applied or Skipped to say what you will do with it.',
      'Press Good match or Poor match to say whether the app was right to show it. Press it again to take it off.',
      'Write anything you want to remember in the notes; they save when you click elsewhere.',
    ],
    tip: 'Interested puts the job in the extension’s list. Skipped hides it and opens the next job; press Undo in the corner if it was a mistake. A job you mark moves to its list and stays open; Next goes on from where it was. To see skipped jobs, choose Skipped under More.',
  },
  draft: {
    how: [
      'In Matches, open the job and go down to "Apply".',
      'Choose what to write: Resume and cover letter, Resume only, or Cover letter only.',
      'Press Write with API and wait. The AI adapts your CV to the job and writes a letter. Both appear in step 2, ready to download as PDF, and stay saved with the job.',
    ],
    tip: 'Copy prompt, under "Other ways", does the same without using your model: it copies your CV and the job so you can paste them into any AI site.',
  },
  download: {
    how: [
      'In Matches, open a job that already has a CV or a letter written and go down to "Apply".',
      'Press Download resume PDF or Download cover letter PDF. Each takes a few seconds.',
      'Open the files from your browser’s downloads and read them before sending.',
    ],
    tip: 'Those buttons give you the newest version. To get an older one, open it in the list below them and press its own Download PDF.',
  },
  targets: {
    how: [
      'Open Target jobs and pick one in the list on the left. It opens on the right.',
      'Under "What to search for", change the lists by hand, one item per line. "Job titles to keep" decides which jobs stay; "Search words" are what the boards are asked for. "Where you can work" has the places.',
      'Or open "Write it with AI", write what you want in "What should change?", press Suggest changes, and review what it lists. Undo takes it back.',
      'Press Save target at the top, or Ctrl+S. Nothing changes before that; "Not saved" beside the button tells you.',
    ],
    tip: 'To pause a target, press Pause beside it in the list; paused ones wait under "Paused" with their settings kept, and Resume brings one back. Each target shows how many of its jobs wait in your lists. "Delete this target" is at the bottom of the open target. To start a new one, press Add, describe it, press Suggest search settings, and save. With no model, or to use an AI chat of your own, press Copy the prompt, paste it there, paste its answer back and press Use this answer.',
  },
  profile: {
    how: [
      'Open Your CV. The chat is on the left and your profile on the right; on a narrow screen the Profile and Chat buttons switch between them.',
      'Add what you have in the message box: Add a file for a PDF, Add a link for a page, or paste. A pasted link or a long pasted text becomes an attachment that shows how much was read, or what went wrong. You can also drop files on the chat.',
      'Write a message or just press the arrow (Enter sends, Shift+Enter starts a new line). The assistant answers in the chat and the profile beside it changes. The top of the chat names the model that answers.',
      'Answer its questions one at a time, or write "skip". You can also ask for changes, such as "add my new job at…".',
      'In the profile, click a job or study to open it and correct any field by hand. + Add starts a new one and × removes one.',
      'Press Save profile. Nothing replaces your CV before that, and Undo changes goes back to what was saved.',
      'To set up a job search from here, tell it what you are looking for ("I am looking for…"). It shows the search under its answer; press Save this job search, then review it in Target jobs.',
    ],
    tip: 'The app reads PDFs, links and text itself, and what you add is not kept. By default the AI never sees your email, phone or links: the app takes them out and fills those fields itself, and pictures cannot be used. Settings, Privacy changes that. A scanned PDF has no text to read: add its pages as pictures or paste the text. "Upload a JSON file instead", at the bottom of the profile, is still there for a ready-made file.',
  },
  settings: {
    how: [
      'Open Settings.',
      'Under the models, choose the everyday model (rates jobs, reads forms) and the writing model (CVs, letters, open answers, the Your CV chat). Test checks that one answers.',
      'Tick the job boards to search.',
      'Press Save at the end of that section. Each section of Settings saves by itself.',
    ],
    tip: 'If searches take too long, lower "Search words per board, per search". If you want older jobs, raise "Only jobs from the last (hours)". With a Claude plan and no API key, press Add a model, then "Claude Code (your Claude plan)". Test also tells you whether a model reads pictures. Privacy decides whether the profile builder may show the AI your contact details. Appearance sets how much glass, light and motion the app shows: choose "Plain" if it feels slow.',
  },
  answers: {
    how: [
      'Open Form answers in the side menu.',
      'Under Your details, fill in pay (per month), when you can start, and the countries where you can work without a visa. Each group shows how many of its answers are filled in.',
      'Open Suggested questions and answer the ones you can. Under Your questions, use Add a question for others, such as DNI.',
      'Press Save answers at the top (or Ctrl+S). "Not saved" beside it means there are changes to save.',
    ],
    tip: 'Permit and visa questions are answered from your countries: a country that is not on the list gets "No".',
  },
  search: {
    how: [
      'Open Search, and choose one target or leave All active targets.',
      'Press Search for new jobs. You can leave the page; the search goes on while the app is running.',
      'Leave the browser window that opens alone. Some boards are read through it.',
      'When it finishes, look at each board’s result, then open Matches.',
    ],
    tip: 'The side menu shows how the search is going on every page, and a message tells you when it ends. Under More options, Rate saved jobs scores what you already have without asking the boards (use it after changing a target), and Replace the ratings asks your model to rate your best jobs again (use it after changing your model or your CV).',
  },
  place: {
    how: [
      'Open Matches and look at the place under each title.',
      'If it names a city other than yours, open the job and look for "remote" in the description.',
      'To add a city where you would go to an office, open Target jobs, press Edit, and add it under "Cities for office jobs".',
    ],
    tip: 'Jobs listed in another Argentine city stay only if they say they are remote. Office days there, or having to live there, rule them out.',
  },
  away: {
    how: [
      'Open Matches and look for the tags. "Requires moving" is an office job abroad. "May require living there" is a remote job for people in that region.',
      'Open the job and read whether the company helps with moving or asks for local experience.',
      'If you want to keep one, press Interested.',
      'To stop seeing them, open Target jobs, press Edit, and remove Europe or Brazil from the regions.',
    ],
    tip: 'Below 75 points they go to Archived by themselves, unless you marked, rated or noted them. Cover letters for office jobs abroad say that you would relocate.',
  },
  passport: {
    how: [
      'Check that Form answers has Italian under "EU citizenship".',
      'Open a European job in Matches, go down to "Apply", choose Cover letter only, and press Write with API.',
    ],
    tip: 'CVs get it too, under your name. Applications outside Europe never mention it.',
  },
  learn: {
    how: [
      'Mark at least 10 jobs as Good match (or Interested, or Applied) and 10 as Poor match (or Skipped).',
      'Open Stats, go to Learning, and press Learn from my ratings.',
      'Look at Matches: the order follows what you liked.',
    ],
    tip: 'Back to the default weights undoes it. The Boards and Search words views show what brings jobs you like; under Search words, choose "Candidates to drop" to see the words that are not worth a search.',
  },
  digest: {
    how: [
      'The daily search sends this by itself. To get one now, open a terminal in the backend folder and run the command.',
      'Read the jobs on your phone: each one is its own message with its score and how to apply.',
      'Use the buttons below each job: Prepare application, Skip, or Open posting.',
    ],
    tip: 'A job is sent only once. In Settings, "Most jobs per digest" and "Lowest score to include" change what arrives.',
  },
  skip: {
    how: ['Press Skip below a job you do not want.', 'Changed your mind? Press "Skipped. Undo" on the same message.'],
    tip: 'It is the same as Skipped in Matches, and counts as a "no" when the app learns from you.',
  },
  queue: {
    how: [
      'Press Prepare application below a job.',
      'Press it on more jobs if you like. They are written one at a time.',
      'Follow the pinned message at the top of the chat.',
    ],
    tip: 'The app must be running on the computer. If you close it halfway, it goes on when you start it again.',
  },
  pdf: {
    how: [
      'Wait for the two PDFs in the chat.',
      'Open each one and read it.',
      'Then use Approve, Redo or Change… below them.',
    ],
    tip: 'They are also saved with the job in Matches, and the extension can attach them to a form.',
  },
  change: {
    how: [
      'Press Change… below the PDFs.',
      'Pick In Spanish, In English, or one of your targets to stress that kind of experience.',
      'Wait for the new PDFs. ‹ Back leaves everything as it was.',
    ],
    tip: 'Redo writes them again with the same language and focus.',
  },
  approve: {
    how: [
      'Press Approve when you like both PDFs.',
      'Press "Open where to apply" and apply there yourself.',
      'Come back and press "I sent it".',
    ],
    tip: '"I sent it" marks the job as applied and remembers which CV and letter you used.',
  },
  connected: {
    how: [
      'Open about:debugging#/runtime/this-firefox in Firefox.',
      'First time: press "Load Temporary Add-on…" and pick extension/manifest.json. After an update: press Reload on Job matches.',
      'Press the puzzle icon in the toolbar, then Job matches.',
    ],
    tip: 'If it says the app is not running, start the app. Once the extension is signed, it stays installed and you skip this.',
  },
  spanish: {
    how: [
      'Open the form.',
      'Press Alt+Shift+F, or press the extension button and Fill in this form.',
      'Read the panel at the bottom right.',
    ],
    tip: 'Green is from your details. Orange needs a check. Red is left for you. Press a name in the panel to jump to that field.',
  },
  english: {
    how: [
      'Press the extension button.',
      'Under "For this job", choose a job. The list has jobs marked Interested, and jobs with a CV or letter already written.',
      'Press Fill in this form.',
    ],
    tip: 'Choosing the job is what lets it use that job’s cover letter, write drafts and attach your CV.',
  },
  drafts: {
    how: [
      'Fill in the form with a job chosen.',
      'Press Write drafts in the panel. It can take a minute.',
      'Read and edit each answer in the form.',
    ],
    tip: 'Some companies forbid AI answers. If the page says so, the panel warns you first.',
  },
  blocks: {
    how: [
      'Open the form, choose a job in the extension and press Alt+Shift+F. Wait until the panel says how many fields it filled in.',
      '"Different from your CV" lists dates on the page that do not match your CV. Press Use my CV’s dates to correct them.',
      '"Already written here" lists texts that were there before, often from the site’s own CV import. Press Rewrite for new ones, in the language of the form and within its limit.',
      'To steer one answer, press "Change it…" under it, say what you want ("talk about my other project instead", "shorter", "more about SQL") and press Write it again.',
      'Press Write drafts for the descriptions that are still empty.',
    ],
    tip: 'If a site offers to import your CV, you can skip that and fill in the form by hand: imports often get dates wrong and shorten your text.',
  },
  tricky2: {
    how: [
      'Open the form and press Alt+Shift+F.',
      'Look at "⚠ Not sure about these": the app guessed, and says what it thinks each field asks for.',
      'Use Copy next to a value that the page refused, and paste it yourself.',
    ],
    tip: 'If you correct a guess and the panel shows "Save this answer", press it: next time that question gets your answer.',
  },
  again: {
    how: ['Type something different in a filled field.', 'Press Fill again in the panel.'],
    tip: 'Use Fill again whenever a page shows new fields after you answer something.',
  },
  onefield: {
    how: [
      'Fill in the form first, so the panel is open.',
      'Click into the answer box on the page, the one the extension got wrong or left empty.',
      'Press "Answer one field…" at the bottom of the panel.',
      'Paste or type the question as you read it, for example "What is your English level?", and press Answer it.',
    ],
    tip: 'It answers from your details and saved answers first. If they do not cover the question, the AI writes an answer from your CV; that needs a job chosen in the extension. What was in the field is replaced. While the box is open, clicking into another field moves it to that field and keeps what you typed. Passwords and personal questions are still left to you.',
  },
  capture: {
    how: [
      'Open the Launch pad and press a search, or press Alt+Shift+N for the next one.',
      'Scroll through the results as you normally would.',
      'Click a job to open it, so its full description is saved too.',
    ],
    tip: 'Badges: "New" was just saved, "Saved" was already in the app, "Not a match" was dropped by your targets. The number is the score.',
  },
  advance: {
    how: [
      'Open a page of results on LinkedIn or Indeed.',
      'Press Alt+Shift+A. A banner shows which job it is reading.',
      'Press any key or click to pause. Press Alt+Shift+A to go on.',
    ],
    tip: 'Alt+Shift+P goes to the next page. Tick "When a search ends, open the next one" in the extension to go through the whole list.',
  },
  'real-choose': {
    how: ['Open Matches and press jobs until "Apply" says "On the company’s site".', 'Press Interested.'],
    tip: 'Jobs that apply inside LinkedIn (Easy Apply) use LinkedIn’s own window, not a company form.',
  },
  'real-write': {
    how: [
      'In the same job, go down to "Apply", choose "Resume and cover letter" and press Write with API.',
      'Read both drafts. If something is off, write them again or correct it in the form later.',
    ],
    tip: 'From the phone: Prepare application in Telegram does the same.',
  },
  'real-open': {
    how: ['Press "Open the posting" or "Open the form".', 'On LinkedIn, press Apply. The company’s site opens.'],
    tip: 'If the form sits inside another site’s page, the extension offers "Open the form in its own tab".',
  },
  'real-fill': {
    how: [
      'Press the extension button and check that the right job is chosen.',
      'Press Fill in this form. The first time, it takes a few seconds while the model reads unclear fields.',
    ],
    tip: 'It never presses the form’s own buttons and never ticks boxes such as terms and conditions.',
  },
  'real-check': {
    how: [
      'Go through "⚠ Not sure about these" and "Check these" in the panel, pressing each name to jump to it.',
      'Correct what is wrong directly in the form.',
      'Answer what is under "Needs you", and press "Save this answer" on the ones that will come up again.',
      'If a field was read wrongly or not at all, click into it, press "Answer one field…" in the panel and paste its question.',
    ],
    tip: 'Pay counts as monthly, and in gross pesos when a Spanish form names no currency.',
  },
  'real-drafts': {
    how: ['Press Write drafts in the panel.', 'Read each answer and make it yours.'],
    tip: 'They use only your CV, your cover letter and the posting. If your CV does not answer a question, it is left to you.',
  },
  'real-attach': {
    how: [
      'Press Attach CV in the panel.',
      'Press Attach cover letter if it is there.',
      'Check that the form shows both file names.',
    ],
    tip: 'The buttons appear only when the form has a place for the file and you chose a job.',
  },
  'real-steps': {
    how: ['Press the form’s own Next button.', 'When the new page shows, press Alt+Shift+F.'],
    tip: 'Going back is safe: fields that have something in them are never changed.',
  },
  'real-send': {
    how: [
      'Read the whole form.',
      'Press the company’s own Send or Apply button.',
      'Press the extension button, then I sent it.',
    ],
    tip: 'If you sent it somewhere else, mark the job Applied in Matches instead.',
  },
  stages: {
    how: [
      'In Matches, open the Applied list. Each job shows how long you have been waiting, or the stage it reached.',
      'When a company answers, open the job, go down to step 4 of "Apply" and change the stage: They replied, Interview, Offer or Rejected.',
    ],
    tip: 'Step 4 also lets you correct the date and which CV and letter you sent.',
  },
  setup: {
    how: [
      'Install Node 24 or newer, and copy or clone the project.',
      'Open a terminal in the project folder and run the command, with the time you want.',
      'To stop the daily search later, run ./setup.sh --remove-daily.',
    ],
    tip: 'It is safe to run again: it never deletes your data.',
  },
  start: {
    how: [
      'Open the Mint menu, type "Job matches" and press Enter. The setup adds it there.',
      'Wait for the green dots and press Open the app.',
      'Press Quit to stop the app. Closing the window only hides it as an icon beside the clock; on a desktop with no place for such icons, closing the window stops the app.',
    ],
    tip: 'Prefer the terminal? Run ./start.sh and open http://localhost:5173. To keep your jobs and answers, close the app on both computers and copy backend/data/jobs.db over before the first start.',
  },
  daily: {
    how: [
      'Leave the computer on at the time you chose.',
      'Keep the app running too: the Telegram buttons work only while it is.',
    ],
    tip: 'Two copies of the app cannot listen to the same Telegram bot, so close the one on the other computer.',
  },
};
