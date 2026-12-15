# Job matches: assisted capture

A browser extension for Firefox (128 or newer) and Chrome. It reads the job pages you browse on LinkedIn, Indeed, Computrabajo and Bumeran, sends them to the local app (http://127.0.0.1:3001), and marks jobs you have already seen. The app must be running.

## Install

**Firefox:** open `about:debugging#/runtime/this-firefox`, press "Load Temporary Add-on…" and pick `extension/manifest.json`. Firefox removes temporary add-ons when it closes, so repeat this after a restart. If nothing is captured, open `about:addons` → Job matches → Permissions and allow the job sites.

**Chrome:** open `chrome://extensions`, turn on Developer mode, press "Load unpacked" and pick the `extension` folder.

## Use

- Open the app's **Launch pad** page and click a search, or press **Alt+Shift+N** for the next one.
- Every results page you open or scroll is saved; a badge on each job shows its score or that you have seen it.
- **Alt+Shift+A** starts auto-advance: it opens each new job so its description loads, then moves to the next page. Any key or click pauses it.
- **Alt+Shift+P** goes to the next page.
