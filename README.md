<p align="center"><img src="icon/png/baja-icon-128.png" width="96" alt=""></p>

<h1 align="center">Baja Cutting Tool</h1>

<p align="center">A free, offline design tool for ScanNCut-compatible cutting machines.<br>
Make your design, export an FCM cut file to a USB stick, and cut. No account, no cloud, no internet.</p>

<p align="center">
  <a href="https://github.com/BajaBlastedjpg/baja-cutting-tool/releases/latest"><img alt="Download for Windows and Linux" src="https://img.shields.io/badge/Download-Windows_%7C_Linux-ff3f93?style=for-the-badge"></a>
  <a href="https://BajaBlastedjpg.github.io/baja-cutting-tool/"><img alt="Try it in your browser" src="https://img.shields.io/badge/Try_it-in_your_browser-2b3138?style=for-the-badge"></a>
  <a href="https://buymeacoffee.com/bajablasted"><img alt="Buy me a coffee" src="https://img.shields.io/badge/Buy_me_a_coffee-%E2%98%95-ffdd00?style=for-the-badge&labelColor=2b3138"></a>
</p>

![Baja Cutting Tool](docs/screenshot.png)

## Why

The official software moved sending designs behind a cloud account. Baja Cutting
Tool is a simple alternative that runs entirely on your computer and writes FCM
files you load from a USB stick.

## Features

- **True size:** SVG files keep their real size (Illustrator, Inkscape, Affinity, Figma, Canva and others).
- **Editing:** move, scale, rotate, flip, group, align and distribute, layers, undo.
- **Text:** built-in fonts plus any font installed on your PC, with live preview as you browse. Text on a curve or along a path.
- **Drawing:** shapes, pen tool, freehand, point editing.
- **Path tools:** weld, subtract, overlap, divide, offset/contour, weeding box.
- **Image trace:** turn a photo or logo into cut lines, with automatic removal of the photo's edge.
- **Mat tools:** auto layout to save material, and tiling for designs bigger than the mat.
- **Cut or draw:** set each line to the blade or the pen.
- **Your files:** open existing FCM files, and save projects to keep working later.
- **Units:** inches, millimetres, centimetres or feet. Dark and light themes.

## Getting started

1. **Install:** download `Baja-Cutting-Tool-Setup-x.y.z.exe` from
   [Releases](https://github.com/BajaBlastedjpg/baja-cutting-tool/releases/latest) and run it.
   Windows may say "Windows protected your PC" because the installer isn't code
   signed yet. Click **More info**, then **Run anyway**.
   **Linux:** download the `.deb` (Ubuntu, Debian, Mint, Pop!_OS) and open it, or
   run `sudo apt install ./baja-cutting-tool_x.y.z_amd64.deb`. For other distros,
   use the `.AppImage`: make it executable (`chmod +x`) and run it. On Ubuntu
   24.04 and newer the AppImage may refuse to start because of a system security
   setting. Use the `.deb` there, or start the AppImage with `--no-sandbox`.
2. **Design and export:** design on the mat, then click **Export FCM** and save to a USB stick.
3. **Cut:** on the machine, open the file from the USB stick.

The first time, cut a 1-inch square on scrap and measure it to confirm the scale.

There's also a **web version**: one HTML file that works in Chrome or Edge, online
or saved to your computer. It's attached to each release and hosted at the
"Try it in your browser" link above.

## Machines

Tested on the **ScanNCut SDX85C**. Other ScanNCut models that read FCM files from
USB should work too, but haven't been confirmed. If you try one, please
[open an issue](https://github.com/BajaBlastedjpg/baja-cutting-tool/issues) and
say whether it worked.

## Privacy

Nothing leaves your computer. No accounts, analytics or tracking, and the app
makes no internet connections. See [PRIVACY](legal/PRIVACY.txt).

## Building from source

Needs Node.js 20 or newer. Windows and Linux packages can both be built on Linux;
the GitHub workflow builds each on its own system.

```
npm install
npm run build:web   # dist-web/Baja-Cutting-Tool.html (the web version)
npm start           # run the desktop app without installing
npm run dist        # Windows installer in dist/
npm run dist:linux  # Linux AppImage and .deb in dist/
```

The editor lives in `src/` and the desktop shell in `desktop/`. `tools/build-web.mjs`
bundles everything into one HTML file. The image-trace engine is prebuilt
(`trace/baja_trace.wasm`); see [trace/README.md](trace/README.md) to rebuild it.
Pushing a `v*` tag builds the Windows and Linux packages on GitHub Actions and drafts a release.
See [RELEASING.md](RELEASING.md) for the release steps.

## Licence

MIT, see [LICENSE](LICENSE). The FCM reader/writer (`src/fcmcore.js`) is under
MPL-2.0. Bundled libraries and fonts keep their own licences, listed in
[THIRD-PARTY-NOTICES](legal/THIRD-PARTY-NOTICES.txt). The MIT licence covers the
code, not the "Baja Cutting Tool" name or logo; if you publish a modified
version, please give it its own name and icon. See [NOTICE](legal/NOTICE.txt).

Brother, ScanNCut and CanvasWorkspace are trademarks of Brother Industries, Ltd.
Baja Cutting Tool is an independent project, not made, endorsed or supported by
Brother.

## Support

If it saved you some time or a cloud login, you can
[buy me a coffee](https://buymeacoffee.com/bajablasted). ☕
Bug reports and ideas are welcome in
[Issues](https://github.com/BajaBlastedjpg/baja-cutting-tool/issues).
