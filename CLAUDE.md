# Smart ORB

Offline learning tool for Oil Record Book Part I. Plain HTML, CSS and JS, no
framework, no server. Published at https://orb.saltshell.dev by GitHub Pages
from the `docs/` folder.

## Map

```
src/shell.html           Page skeleton with build placeholders (__STYLE__, __CORE__, __APP__, __OFFLINE_LINK__)
src/style.css            Styles; fonts are __FONT_n__ placeholders filled by the build
src/engine.js            Replay and ORB draft logic (no DOM)
src/excel.js             Excel export: patches the template's SETTINGS and INPUT sheets
src/guide-data.js        Input Guide, a copy of the workbook's INPUT GUIDE sheet
src/example-vessel.js    Example vessel with training records
src/app.js               UI
assets/fonts/            Inter WOFF2 and its licence
assets/workbook/         Smart-ORB-Template.xlsx (original) and Smart-ORB-Template-packed.xlsx (small copy for the site, generated)
build.mjs                Builds docs/ from src/ and assets/
docs/                    Published site. Generated, never edit by hand.
docs/images/             README screenshots, written by tools/readme_shots.py
tests/smoke.test.cjs     Replay, views and draft checks on docs/index.html
tools/shareform.py       Writes the packed template from the original one
tools/readme_shots.py    Retakes docs/images/ (uses tools/bidi.py, headless Firefox)
tools/pngopt.py          Shrinks the screenshots to palette PNGs, standard library only
```

## Workflow

1. Edit `src/` (or `build.mjs`).
2. `node build.mjs` writes `docs/index.html`, `docs/assets/`, `CNAME`,
   `.nojekyll` and `LICENSE`. Fonts and workbook are separate files there;
   the workbook is fetched only on Export Excel.
3. `node build.mjs --release` also rewrites `docs/Smart-ORB-offline.html`
   (single file, everything embedded). Use it only when the offline file
   should change, so normal commits stay small.
4. `node tests/smoke.test.cjs`
5. Check locally: `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`
6. If the UI changed, `python3 tools/readme_shots.py` and look at the images.
   One image per screen, plus the transfer detail and a phone view. Add a name
   to retake only that one: `python3 tools/readme_shots.py settings`.
7. Commit source and rebuilt `docs/` together.

The build is reproducible: same input, same bytes. Check with `sha256sum`
on two builds after changing `build.mjs`.

## Code notes

- The page makes no external requests. Favicon and offline assets are inline.
- Any change to the workbook must be tested in Microsoft Excel: Export the example
  vessel and open it. It must open without a repair message. LibreOffice is not
  enough: it accepts files that Excel repairs by removing the formulas.
- The site and the offline file carry the packed template. Excel cannot open it
  correctly, because its shared formulas refer to other sheets. `src/excel.js` writes
  them out in full on Export Excel. After changing the original template, run
  `tools/shareform.py` (command in the file). The smoke test compares both.
- Export must never write into a formula cell.
- Input Guide text and ORB draft wording follow the V12 workbook. Do not
  restyle them unless the workbook changes too.
- Keep the example vessel id `example-vessel` and the storage key
  `saltshell.smart-orb.v1`: stored browser data is matched by them.
- After changing `src/example-vessel.js`, raise its `exampleVersion`. Browsers with an
  older stored example then get the new one; the user's own vessels stay as they are.
- User text that goes into `innerHTML` passes through `esc()`.
- The icon is drawn twice in `src/shell.html`: header mark (`currentColor`,
  `var(--pink)`) and favicon (`data:` URL, fixed colours). Change both together.

## Writing rules (UI text, README, commit messages)

- Short, plain, factual. No marketing words, no em dash, no "not only X but also Y".
- ORB Part I terms as in MEPC.1/Circ.736/Rev.2: code letters and item numbers,
  ROB, OWS, bunkering, sludge, bilge water. Never translate or rename them.
- Capital letter after a colon. Empty values show `-`.
- Page title: `Smart ORB · saltshell`.
- Commit messages in English.
- No Co-Authored-By or Claude-Session lines in commit messages.

## Rules

- Ask the owner before `git push`, creating the GitHub repo, changing GitHub
  settings (Pages, domain, branches) or installing anything.
- Never commit personal data, real vessel names or records, JSON backups
  (`smart-orb-backup*.json`) or secrets.
- Do not delete `docs/CNAME` or change the site address: browser data is tied to it.
- Test browsers run with a temporary profile and no internet access.
