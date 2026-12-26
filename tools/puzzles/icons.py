"""Makes the icons for the puzzle games from the small picture on each setup screen.

Run from the repository root:   python3 tools/puzzles/icons.py [folder ...]
With no folders it makes the icons for every game that uses shared/puzzle.js.
Needs Playwright for Python with Chromium (pip install playwright, playwright install chromium).
"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
folders = sys.argv[1:] or sorted(p.parent.name for p in ROOT.glob('*/index.html') if 'shared/puzzle.js' in p.read_text())


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()

# file name, size in pixels, share of the width that the picture fills, corner radius
ICONS = [('icon-192', 192, .76, '22%'), ('icon-512', 512, .76, '22%'), ('maskable-512', 512, .62, '0')]

with sync_playwright() as p:
    browser = p.chromium.launch()
    for name in folders:
        page = browser.new_page(service_workers='block')
        page.goto(f'http://127.0.0.1:{server.server_port}/{name}/', wait_until='domcontentloaded')
        page.wait_for_function('window.PuzzleDebug')
        for file, size, share, radius in ICONS:
            page.set_viewport_size({'width': size, 'height': size})
            page.evaluate('''([size, share, radius]) => {
              applyScheme('midnight');
              document.getElementById('icon')?.remove();
              const d = document.createElement('div'); d.id = 'icon';
              d.style.cssText = `position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#0b1020;border-radius:${radius}`;
              d.innerHTML = PuzzleDebug.icon(); d.firstChild.style.cssText = `width:${size * share}px;height:${size * share}px`;
              document.body.append(d);
              document.documentElement.style.background = document.body.style.background = 'transparent';
              for (const e of document.querySelectorAll('main,.modal')) e.style.display = 'none';
            }''', [size, share, radius])
            page.evaluate('document.fonts.ready')
            page.screenshot(path=ROOT / name / 'icons' / f'{file}.png', omit_background=True)
        page.close()
        print(name)
    browser.close()
