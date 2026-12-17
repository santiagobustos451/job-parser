# Job matches

A job search that runs on your own computer. It reads the job boards for you, keeps the jobs
that fit what you want, ranks them against your CV, and helps you write each application.

- **Finds:** searches LinkedIn, Indeed, Computrabajo, Bumeran, Get on Board and several remote
  boards, or takes a job from a link you paste.
- **Filters and ranks:** by the roles you describe, where you can work, and how well each job
  fits your CV, with a short reason for every score.
- **Helps you apply:** a tailored CV and cover letter per job, a browser extension that fills
  application forms, and a list of what you sent and when.
- **Stays yours:** your CV, answers and jobs are kept in a file on your computer. The only
  things that leave it are what you send to the AI model you choose and the searches themselves.

It was built for one person looking for work from Argentina, so the job boards and defaults lean
that way; targets, regions and languages are yours to set.

## Install

1. Open the [latest release](../../releases/latest) and download the file for your system.
2. Unpack it wherever you keep programs (not inside Program Files).
3. **Windows:** open `Job matches.exe`. The first time, Windows says it does not know the
   publisher: choose **More info**, then **Run anyway**.
   **Linux:** run `./job-matches.sh`.
4. Press **Open the app**. It opens in your browser and walks you through four steps: connect
   an AI model, build your profile, say what jobs you want, run your first search.

Nothing else has to be installed. Some job boards are read through a browser window, so have
Chrome, Edge or Chromium on the computer.

To update, unpack a newer download over the same folder: your data stays. To remove the app,
delete the folder.

### The AI model

The app needs one AI model, and works with any provider that speaks the OpenAI format.

- **An API key:** the first step asks for a provider, a model and a key. Free tiers work, only
  slower on large searches.
- **No key, but a Claude subscription:** choose "Use your Claude subscription with the Claude
  bridge" in the same step. It works through [Claude Code](https://code.claude.com/docs/en/setup),
  which has to be installed and signed in; the app looks for it, and asks where it is when it
  cannot find it. Start the app from its own window, which runs the bridge.

### The browser extension

`job-matches-<version>.xpi` in the release is the Firefox extension: it marks jobs as you browse
the boards, adds them to the app, and fills application forms from your saved answers. Open the
file with Firefox to install it. For Chrome, load the `extension` folder as an unpacked extension.

## Run it from the source

For changing the code. Needs Node 24 or newer.

```
./setup.sh        # Linux        (Windows: powershell -ExecutionPolicy Bypass -File setup.ps1)
./start.sh        # then open http://localhost:5173
```

`AGENTS.md` describes the layout and the rules the code follows; `backend/API.md` is the API.

## Make a release

1. Push a tag: `git tag v1.2.0` then `git push origin v1.2.0`.
2. GitHub checks and packages the app for Windows and Linux, and attaches both files to a
   **draft** release.
3. Open the draft on GitHub, add the signed extension file if it changed, and press
   **Publish release**.

To try a package first, on your own computer: `node backend/scripts/make-release.ts` writes it
to `release/`.
