// Stamp the Windows exe with the Baja icon and version details (replaces rcedit, which needs wine).
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');
const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses');
exports.default = async function (ctx) {
  const info = ctx.packager.appInfo;
  const bin = ctx.electronPlatformName === 'win32' ? path.join(ctx.appOutDir, info.productFilename + '.exe')
    : ctx.electronPlatformName === 'darwin' ? path.join(ctx.appOutDir, info.productFilename + '.app')
    : path.join(ctx.appOutDir, ctx.packager.executableName);
  // lock the runtime down: no running as plain Node, no debugger flags, app code only from app.asar
  await flipFuses(bin, {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.EnableCookieEncryption]: true,
  });
  console.log('  • electron fuses set on', path.basename(bin));
  if (ctx.electronPlatformName !== 'win32') return;
  const exe = bin;
  const pe = ResEdit.NtExecutable.from(fs.readFileSync(exe));
  const res = ResEdit.NtExecutableResource.from(pe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, '..', 'build', 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const [ma, mi, pa] = info.version.split('.').map(Number);
  vi.setFileVersion(ma, mi, pa, 0, 1033); vi.setProductVersion(ma, mi, pa, 0, 1033);
  const strings = { CompanyName: 'Baja', ProductName: info.productName, FileDescription: info.productName, InternalName: info.productName,
    OriginalFilename: info.productFilename + '.exe', LegalCopyright: 'Copyright © 2026 Baja', LegalTrademarks: 'Baja', FileVersion: info.version, ProductVersion: info.version };
  for (const lang of (vi.getAllLanguagesForStringValues().length ? vi.getAllLanguagesForStringValues() : [{ lang: 1033, codepage: 1200 }])) vi.setStringValues(lang, strings);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log('  • stamped icon + version on', path.basename(exe));
};
