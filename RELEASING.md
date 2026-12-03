# Releasing Baja Cutting Tool

## One-time setup

1. **Links:** set your GitHub name and Buy Me a Coffee handle everywhere:
   `node tools/set-links.mjs --github YOUR-NAME --coffee YOUR-HANDLE`
2. **Push the repo** to GitHub as `baja-cutting-tool`.
3. **Web version:** in Settings › Pages, set Source to **GitHub Actions**. The
   web version then publishes on every push to `main`.
4. **Funding button:** GitHub shows a **Sponsor** button from
   `.github/FUNDING.yml` once the repo is public.

## Each release

1. Update `CHANGELOG.md`.
2. Bump `"version"` in `package.json` (the desktop app takes it from there).
3. Run `python tools/make-sidebar.py` so the installer art shows the new
   version (needs `pip install playwright pillow`).
4. Commit, then tag and push:
   ```
   git tag v1.2.0
   git push origin main --tags
   ```
5. GitHub Actions builds the Windows installer, the Linux AppImage and .deb,
   and the web file, and attaches them to a **draft** release. Check it, install it on a clean PC, do a test
   cut, then click **Publish**.

## After changing dependencies

- **JavaScript libraries or fonts:** run `npm install`, then
  `python tools/notices.py` to refresh `legal/THIRD-PARTY-NOTICES.txt` (needs
  Rust/cargo for the trace crate list).
- **Trace engine:** see `trace/README.md`.

## Optional later

- **Code signing:** removes the "Windows protected your PC" prompt. Azure
  Artifact Signing (about $10/month, open to US individuals) plugs into
  electron-builder through `win.azureSignOptions`.
- **Microsoft Store:** free account, and Microsoft signs and hosts the app.
  Fill in `build.appx` in `package.json` with the IDs from Partner Center, then
  run `npm run store` on Windows.
