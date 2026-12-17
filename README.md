# Job matches

A job search that runs on your own computer. It reads the job boards for you, keeps the jobs
that fit what you want, ranks them against your CV, and helps you write each application.

- **Finds:** searches LinkedIn, Indeed, Computrabajo, Bumeran, Get on Board and several remote
  boards, or takes a job from a link you paste.
- **Filters and ranks:** by the roles you describe, where you can work, and how well each job
  fits your CV, with a short reason for every score.
- **Helps you apply:** a tailored CV and cover letter per job, a browser extension that fills
  application forms, and a list of what you sent and when.
- **Gets you ready:** practice interviews for one job, with likely questions and a review of your
  answers.
- **Stays yours:** your CV, answers and jobs are kept in a file on your computer. The only
  things that leave it are what you send to the AI model you choose and the searches themselves.

It was built for one person looking for work from Argentina, and that is where it has been tried.
It asks for your country and adapts to it, but Computrabajo is untested elsewhere, Bumeran only
covers Argentina, and the search words are in English and Spanish.

## Set it up

### 1. Download

Open the [latest release](../../releases/latest) and take the file for your computer:

| Your computer | File |
| --- | --- |
| **Windows** 10 or 11 | `job-matches-<version>-windows-x64.zip` |
| **Linux** (64-bit) | `job-matches-<version>-linux-x64.tar.gz` |

There is nothing else to install first. Some job boards are read through a browser window, so
have Chrome, Edge or Chromium on the computer.

### 2. Unpack and start

**Windows**

1. Right-click the zip, choose **Extract All**, and pick a folder of yours, such as Documents
   (not Program Files: the app saves its data in its own folder).
2. Open `Job matches.exe` in the new `job-matches` folder. The first time, Windows says it does
   not know the publisher: choose **More info**, then **Run anyway**.

**Linux**

```
tar -xzf job-matches-*-linux-x64.tar.gz
cd job-matches
./job-matches.sh
```

This opens a small window, which needs Python 3 with GTK 3 (Linux Mint and most desktops have
it). Without it the app starts in the terminal: open http://localhost:5173 yourself.

A small window shows that the app is running. Press **Open the app** there. Closing that window
keeps the app on, as an icon beside the clock; **Quit** stops it. (On a Linux desktop without such
icons, closing the window stops the app.)

### 3. Follow the first steps

The app opens in your browser and guides you through five steps:

1. **Say where you live.** It decides which job boards can be used and the currency you are paid in.
2. **Connect an AI model.** It reads your CV, rates the jobs and writes your applications.
   - *With an API key:* pick a provider, paste a key and type the name of a model. The page links
     to where each provider gives them. Free tiers work, only slower on large searches. Any
     provider that speaks the OpenAI format works, and so does a model on your own computer.
   - *With a Claude subscription and no key:* choose **Use your Claude subscription with the
     Claude bridge**. Install [Claude Code](https://code.claude.com/docs/en/setup) and sign in to
     it once; the app looks for it, and asks where it is if it cannot find it. Start the app from
     its own window, which runs the bridge.
3. **Build your profile** from an old CV, a link or a few notes.
4. **Say what jobs you want** and where you can work.
5. **Run your first search.** It takes a while; the jobs then appear on the Matches page.

The language (English, Spanish or Portuguese) is under **Settings > Appearance**.

### 4. Add the browser extension (optional)

It marks jobs as you browse the boards, adds them to the app, and fills application forms from
your saved answers. The app has to be running.

- **Firefox** (140 or newer): download `job-matches-<version>.xpi` from the release, when it has
  one, and open it with Firefox.
- **Chrome:** open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and
  pick the `extension` folder inside the app's folder.

[How to use it](extension/README.md).

### Update or remove

To update, quit the app and unpack the newer download over the same folder: your data stays. Your
data is in `backend/data`; copy that folder to keep a backup. To remove the app, quit it and
delete its folder.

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
   It starts each package once before accepting it; the release text is
   `.github/release-notes.md`.
3. Open the draft on GitHub, add the signed extension file (`extension/dist/*.xpi`), and press
   **Publish release**.

To try a package first, on your own computer: `node backend/scripts/make-release.ts` writes it
to `release/`.

## Licence

[MIT](LICENSE): use it, change it and share it freely; it comes with no warranty.
