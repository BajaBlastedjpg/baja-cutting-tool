"""Render the installer sidebar art with the version from package.json.
Run after changing the version:  python tools/make-sidebar.py   (needs: pip install playwright pillow; playwright install chromium)"""
import asyncio, json, pathlib
from playwright.async_api import async_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / 'build'
ver = json.loads((ROOT / 'package.json').read_text())['version']
html = (B / 'sidebar-template.html').read_text().replace('{{VERSION}}', ver)
async def main():
    async with async_playwright() as p:
        import os
        exe = os.environ.get('CHROME')
        b = await p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 164, 'height': 314}, device_scale_factor=1)
        await pg.set_content(html); await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(B / '_sidebar.png')); await b.close()
asyncio.run(main())
im = Image.open(B / '_sidebar.png').convert('RGB')
for n in ('installerSidebar.bmp', 'uninstallerSidebar.bmp'): im.save(B / n)
(B / '_sidebar.png').unlink()
print('sidebar art updated to version', ver)
