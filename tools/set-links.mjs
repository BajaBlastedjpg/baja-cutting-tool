// Fill in your GitHub name and Buy Me a Coffee handle everywhere they're used.
//   node tools/set-links.mjs --github your-name --coffee your-handle
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const gh = arg('github'), coffee = arg('coffee');
if (!gh && !coffee) { console.log('usage: node tools/set-links.mjs --github NAME --coffee HANDLE'); process.exit(1); }
for (const f of ['package.json', 'package-lock.json', 'README.md', '.github/FUNDING.yml']) {
  const p = join(ROOT, f); let s = readFileSync(p, 'utf8'); const before = s;
  if (gh) s = s.split('YOUR-GITHUB-NAME').join(gh);
  if (coffee) s = s.split('YOUR-COFFEE-HANDLE').join(coffee);
  if (s !== before) { writeFileSync(p, s); console.log('updated', f); }
}
