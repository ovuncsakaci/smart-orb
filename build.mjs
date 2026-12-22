// Builds the published site in docs/ from src/ and assets/.
//   node build.mjs            -> docs/index.html, docs/assets/, docs/CNAME, docs/.nojekyll
//   node build.mjs --release  -> the same, plus docs/Smart-ORB-offline.html (single file, ~2 MB)
// Same input gives the same bytes: no dates, random values or file listings go into the output.
import { readFile, writeFile, mkdir, copyFile, access, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const docs = path.join(root, 'docs');
const release = process.argv.includes('--release');
const CNAME = 'orb.saltshell.dev'; // custom domain, GitHub Pages reads it from docs/CNAME

const text = file => readFile(path.join(root, file), 'utf8');
const b64 = async file => (await readFile(path.join(root, file))).toString('base64');

// Fonts in the order of the __FONT_n__ placeholders in src/style.css.
const FONTS = ['inter-bold.woff2', 'inter-regular.woff2'];
const FONT_LICENSES = ['Inter-LICENSE.txt'];
const FONT_TYPE = { mime: 'font/woff2', format: 'woff2' };
// Small copy of the template, written by tools/shareform.py. Export Excel restores its formulas.
const WORKBOOK = 'Smart-ORB-Template-packed.xlsx';

const OFFLINE_LINK = ' · <a href="Smart-ORB-offline.html" download>Download offline version</a>';

// online: fonts and workbook are separate files in docs/assets/.
// offline: fonts and workbook are embedded, so the file works without internet.
// Licence texts for the end of the offline file, so a downloaded copy carries them.
// "--" is not allowed inside an HTML comment, so it is written as "- -" here only;
// the files in docs/ keep the original text.
async function licenceComment() {
  const parts = [];
  for (const [title, file] of [['Smart ORB', 'LICENSE'],
    ['Inter font (SIL Open Font License 1.1)', 'assets/fonts/Inter-LICENSE.txt']]) {
    parts.push(`${title}\n\n${(await text(file)).trim()}`);
  }
  let body = parts.join('\n\n' + '='.repeat(72) + '\n\n');
  while (body.includes('--')) body = body.replaceAll('--', '- -');
  return `<!--\n${body}\n-->\n`;
}

async function page(offline) {
  let css = await text('src/style.css');
  for (const [i, font] of FONTS.entries()) {
    const src = offline
      ? `url(data:${FONT_TYPE.mime};base64,${await b64(`assets/fonts/${font}`)})`
      : `url(assets/fonts/${font})`;
    css = css.replace(`__FONT_${i}__`, () => `${src} format('${FONT_TYPE.format}')`);
  }
  const core = (await Promise.all(
    ['engine.js', 'excel.js', 'guide-data.js', 'example-vessel.js'].map(name => text(`src/${name}`))
  )).join('');
  const workbook = offline ? await b64(`assets/workbook/${WORKBOOK}`) : '';
  const app = (await text('src/app.js')).replace('__WORKBOOK_BASE64__', () => workbook);
  return (await text('src/shell.html'))
    .replace('__STYLE__', () => css)
    .replace('__CORE__', () => core)
    .replace('__APP__', () => app)
    .replace('__OFFLINE_LINK__', () => (offline ? '' : OFFLINE_LINK));
}

await mkdir(path.join(docs, 'assets', 'fonts'), { recursive: true });
for (const f of [...FONTS, ...FONT_LICENSES]) {
  await copyFile(path.join(root, 'assets/fonts', f), path.join(docs, 'assets/fonts', f));
}
await copyFile(path.join(root, 'assets/workbook', WORKBOOK), path.join(docs, 'assets', WORKBOOK));
await rm(path.join(docs, 'assets/Smart-ORB-Template.xlsx'), { force: true }); // full template, published before
await writeFile(path.join(docs, 'index.html'), await page(false));
await copyFile(path.join(root, 'LICENSE'), path.join(docs, 'LICENSE'));
await writeFile(path.join(docs, 'CNAME'), CNAME);
await writeFile(path.join(docs, '.nojekyll'), '');
console.log('Built docs/index.html and docs/assets/');

const offlineFile = path.join(docs, 'Smart-ORB-offline.html');
if (release) {
  const html = await page(true);
  const end = html.lastIndexOf('</body>'); // the licence comment goes just before </body>
  if (end < 0) throw Error('shell.html has no </body>');
  await writeFile(offlineFile, html.slice(0, end) + (await licenceComment()) + html.slice(end));
  console.log('Built docs/Smart-ORB-offline.html');
} else {
  try { await access(offlineFile); console.log('Kept docs/Smart-ORB-offline.html (use --release to rebuild it)'); }
  catch { console.log('Note: docs/Smart-ORB-offline.html is missing. Run: node build.mjs --release'); }
}
