// electron-builder normally runs the NSIS uninstaller stub under wine to extract it.
// Wine doesn't run on this build box, so use electron-builder's own pure-JS extractor
// (the one it uses on macOS Catalina+) on every non-Windows host instead.
const fs = require('fs');
const f = require.resolve('app-builder-lib/out/targets/nsis/NsisTarget.js');
let s = fs.readFileSync(f, 'utf8');
const a = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
if (s.includes(a)) { s = s.replace(a, 'if (process.platform !== "win32" || (0, macosVersion_1.isMacOsCatalina)()) {'); fs.writeFileSync(f, s); console.log('patched', f); }
else console.log('already patched');
