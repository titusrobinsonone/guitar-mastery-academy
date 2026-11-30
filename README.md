# Guitar Mastery Academy

**Open the app: <https://titusrobinsonone.github.io/guitar-mastery-academy/>**

A structured, mastery-based guitar curriculum that runs entirely in the browser: placement
assessment, adaptive daily plan, fretboard and theory labs, synthesized ear training,
backing tracks, metronome, examinations, journal and analytics.

It is a static site. There is no server and no account. Progress is saved in the browser
and, if you connect GitHub, in a private gist on your own GitHub account.

## Put it online with GitHub Pages

1. Create a new **public** repository on GitHub, for example `guitar-mastery-academy`.
2. Upload everything in this folder to it (Add file → Upload files, then drag the folder's
   contents in and commit). Keep the `icons` folder and the `.nojekyll` file.
3. In the repository open Settings → Pages. Under "Build and deployment" choose
   **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After about a minute the app is live at `https://YOUR-USERNAME.github.io/guitar-mastery-academy/`.

You can also copy this folder into an existing GitHub Pages site as a subfolder. All paths
are relative, so it works at any address.

Any other static host works too (Netlify, Cloudflare Pages, your own server). It must be
served over HTTPS for installing and offline use.

## Install it on each device

- **iPhone and iPad:** open the address in Safari, tap Share, then Add to Home Screen.
- **Android:** in Chrome, open the menu and choose Install app.
- **Mac and Windows:** in Chrome or Edge use the install icon in the address bar. In Safari
  on a Mac choose File → Add to Dock.

After the first visit the app works offline.

## Sync between devices

1. On GitHub create a personal access token (classic) with only the **gist** scope:
   <https://github.com/settings/tokens/new?scopes=gist&description=Guitar%20Mastery%20Academy%20sync>
2. In the app open Settings → Saving and sync, paste the token and press Connect.
3. Do the same on every other device with the same token.

The app creates one private gist called "Guitar Mastery Academy sync data" with one JSON
file per section. The token stays in that browser's storage and is sent only to
`api.github.com`. The newest edit of each section wins, so let one device finish syncing
before practising on another. GitHub keeps the gist's revision history.

## AI tutor

The AI Tutor page connects to Claude with your own Claude API key.

1. Create a key in the Claude Console: <https://platform.claude.com/settings/keys>. API usage is
   billed separately from a Claude subscription.
2. Open the AI Tutor page in the app, paste the key and choose a model.

The key is stored only in that browser and sent only to `api.anthropic.com`. It is never
written to the sync gist or to backups, so paste it once per device. Set a spending limit in
the Console. The tutor reads your practice record (levels, recent mistakes, ear-training
confusions, plan, journal) to decide what to teach, and can show fretboard diagrams, play
progressions, start quizzes and keep short notes about how you learn.

## Moving progress from the copy inside Claude

In the Claude copy open Settings → Export a backup. In this copy open Settings → Restore
from a file. The two copies do not sync with each other.

## Differences from the copy inside Claude

- Works here: installing, offline use, GitHub sync, file download of backups.
- Works only in Claude: reading a photo of a textbook's contents page. (The AI tutor works in
  both; inside Claude it needs no key.)
- Not built in either: microphone pitch detection, standard notation.

## Build from source

The source is in `src/` (TypeScript and React). With [Bun](https://bun.sh) installed:

```
bun install
bun run build
```

This rewrites `app.js`. `index.html`, `styles.css`, `sw.js` and `manifest.json` are written
by hand. When you change any of them, bump `VERSION` in `sw.js` so installed copies refresh.

## Third-party material

React (MIT licence). Fonts loaded from Google Fonts: Atkinson Hyperlegible Next, Atkinson
Hyperlegible Mono and Instrument Serif (SIL Open Font Licence). All lessons, exercises and
audio are original; no textbook content, lyrics or commercial tablature is included.
