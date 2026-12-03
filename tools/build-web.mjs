// Builds Baja Cutting Tool into one self-contained HTML file, then prepares the desktop app.
//
//   node tools/build-web.mjs
//
// Outputs
//   dist-web/Baja-Cutting-Tool.html   the whole app in one file (web version)
//   desktop/index.html                 the same file, loaded by the desktop app
//   desktop/package.json               app metadata, synced from the root package.json
//   build/extra/*.txt                  licence files copied into the install folder
//   build/license.txt                  the licence page shown by the installer
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(ROOT, 'package.json'));
const P = (...p) => join(ROOT, ...p);
const read = (f) => readFileSync(f, 'utf8');
const b64 = (f) => readFileSync(f).toString('base64');
const mod = (spec) => require.resolve(spec);
const ver = (pkg) => require(pkg + '/package.json').version;
const pkg = JSON.parse(read(P('package.json')));
const all = (s, token, value) => s.split(token).join(value); // literal replace, every occurrence
const noScriptEnd = (s, what) => { if (/<\/script/i.test(s)) throw new Error(what + ' contains </script'); return s; };
const jsString = (s) => JSON.stringify(s).replace(/<\//g, '<\\/');

// ---- links (set these in package.json: homepage, bugs.url, funding) ----
const links = { home: pkg.homepage || '', issues: (pkg.bugs && pkg.bugs.url) || '', coffee: typeof pkg.funding === 'string' ? pkg.funding : (pkg.funding && pkg.funding.url) || '' };
for (const [k, v] of Object.entries(links)) if (!v || /YOUR-/.test(v)) { console.warn(`! package.json link "${k}" is not set yet; that Help menu item will be hidden.`); links[k] = ''; }

// ---- libraries ----
const libs = [
  [`Paper.js ${ver('paper')} (MIT)`, mod('paper/dist/paper-core.min.js')],
  [`opentype.js ${ver('opentype.js')} (MIT)`, mod('opentype.js/dist/opentype.min.js')],
  [`Clipper ${ver('clipper-lib')} by Angus Johnson (Boost Software License)`, mod('clipper-lib/clipper.js')],
  ['fcmcore: FCM reader/writer (MPL-2.0)', P('src', 'fcmcore.js')],
];
let lib = '';
for (const [name, file] of libs) lib += `\n/* ---- ${name} ---- */\n` + noScriptEnd(read(file), name) + '\n';

// ---- built-in text fonts (shipped as data, parsed by opentype.js) ----
const fontFile = (p, w, ext) => mod(`@fontsource/${p}/files/${p}-latin-${w}-normal.${ext}`);
const textFonts = [['Montserrat Bold', 'montserrat', 700], ['Archivo Black', 'archivo-black', 400], ['Bebas Neue', 'bebas-neue', 400], ['Alfa Slab One', 'alfa-slab-one', 400], ['Permanent Marker', 'permanent-marker', 400]]
  .map(([name, p, w]) => ({ name, data: b64(fontFile(p, w, 'woff')) }));

// ---- licence documents ----
const licence = read(P('legal', 'LICENSE.txt')) + '\n\n' + '='.repeat(78) + '\n\n' + read(P('legal', 'NOTICE.txt'));
const privacy = all(read(P('legal', 'PRIVACY.txt')), '{{ISSUES}}', links.issues || 'the project page');
const notices = read(P('legal', 'THIRD-PARTY-NOTICES.txt'));

let data = '/* Built-in fonts: SIL Open Font License 1.1 / Apache 2.0 (via Fontsource) */\nwindow.BAJA_FONTS=' + JSON.stringify(textFonts) + ';';
data += '\nwindow.BAJA_LICENSE=' + jsString(licence) + ';';
data += '\nwindow.BAJA_PRIVACY=' + jsString(privacy) + ';';
data += '\nwindow.BAJA_NOTICES=' + jsString(notices) + ';';
data += '\nwindow.BAJA_LINKS=' + JSON.stringify(links) + ';';

// ---- image trace engine (prebuilt WebAssembly, see trace/README.md) ----
const vcMit = all(read(P('trace', 'LICENSE-VECTORCRAFT-MIT')), '*/', '* /');
const wasm = gzipSync(readFileSync(P('trace', 'baja_trace.wasm')), { level: 9 });
const trace = '/* Image tracing: VectorCraft Image Trace (crates/trace, github.com/storytold/vectorcraft), compiled to WebAssembly\n   with a small C-ABI wrapper. Used under the MIT licence:\n\n' + vcMit + '\n*/\nwindow.BAJA_TRACE_WASM=' + JSON.stringify(wasm.toString('base64')) + ';';

// ---- the app itself ----
const parts = ['01-util.js', '02-view.js', '03-model.js', '04-text.js', '05-io.js', '06-ops.js', '07-tools.js', '08-ui.js'];
const app = '{\n' + noScriptEnd(parts.map((f) => read(P('src', f))).join('\n'), 'app') + '\n}';

// ---- interface fonts ----
let faces = '/* Archivo and Chakra Petch: SIL Open Font License 1.1 (via Fontsource) */\n';
for (const [fam, p, w] of [['Archivo', 'archivo', 400], ['Archivo', 'archivo', 600], ['Archivo', 'archivo', 700], ['Archivo', 'archivo', 800], ['Chakra Petch', 'chakra-petch', 500], ['Chakra Petch', 'chakra-petch', 600], ['Chakra Petch', 'chakra-petch', 700]])
  faces += `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64(fontFile(p, w, 'woff2'))}) format('woff2')}\n`;
const css = all(read(P('src', 'style.css')), '/*FONTFACES*/', faces);

// ---- assemble ----
let html = read(P('src', 'shell.html'));
html = all(html, '/*LOGO*/', 'data:image/svg+xml;base64,' + b64(P('icon', 'icon_B_blade_small.svg')));
html = all(html, '/*FAVICON*/', 'data:image/png;base64,' + b64(P('icon', 'png', 'baja-icon-64.png')));
html = all(html, '/*STYLE*/', css);
html = all(html, '<script>/*LIBS*/</script>', '<script>' + lib + '</script>');
html = all(html, '/*FONTS*/', data);
html = all(html, '/*TRACEWASM*/', trace);
html = all(html, '/*APP*/', app);

mkdirSync(P('dist-web'), { recursive: true });
writeFileSync(P('dist-web', 'Baja-Cutting-Tool.html'), html);
writeFileSync(P('desktop', 'index.html'), html);

// ---- desktop app metadata + files for the install folder ----
writeFileSync(P('desktop', 'package.json'), JSON.stringify({
  name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description,
  author: pkg.author, license: pkg.license, homepage: pkg.homepage, main: 'main.js',
}, null, 2) + '\n');
mkdirSync(P('build', 'extra'), { recursive: true });
writeFileSync(P('build', 'extra', 'LICENSE.txt'), read(P('legal', 'LICENSE.txt')));
writeFileSync(P('build', 'extra', 'NOTICE.txt'), read(P('legal', 'NOTICE.txt')));
writeFileSync(P('build', 'extra', 'PRIVACY.txt'), privacy);
writeFileSync(P('build', 'extra', 'THIRD-PARTY-NOTICES.txt'), notices);
writeFileSync(P('build', 'extra', 'FCM-SOURCE.txt'), read(P('src', 'fcmcore.js')));
writeFileSync(P('build', 'license.txt'), licence);

console.log(`Baja Cutting Tool ${pkg.version}: dist-web/Baja-Cutting-Tool.html (${Math.round(html.length / 1024)} KB) and desktop/index.html`);
