"""Take the README screenshots from docs/.

Usage (from the repo root, after `node build.mjs`):
    python3 tools/readme_shots.py

Writes docs/images/tank-inventory.png and docs/images/transfer-to-draft.png,
1600 px wide (1280 px page at 1.25x). Needs Firefox. A copy of docs/ and the
browser profiles live in a temporary folder that is deleted at the end, so
nothing from the user's own browser is used. The browser cannot reach the
internet (see bidi.py). Only the example vessel is shown, driven through the UI.
"""
import functools, http.server, os, shutil, socket, sys, tempfile, threading

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bidi import Browser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
OUT = os.path.join(DOCS, "images")
WIDTH, DPR = 1280, 1.25
TRANSFER = "row-0030"  # the 0.75 m³ sludge transfer, BSO to WASTE OIL TANK NO. 1

# Helpers that run inside the page
H = """const sleep=ms=>new Promise(r=>setTimeout(r,ms));const $=s=>document.querySelector(s);
const top_=e=>e.getBoundingClientRect().top+scrollY,bottom=e=>e.getBoundingClientRect().bottom+scrollY;
const ready=async()=>{for(let i=0;i<50&&!$('#navlinks button');i++)await sleep(100);await sleep(400)};
const nav=async v=>{$(`[data-nav="${v}"]`).click();await sleep(400)};
const section=t=>[...document.querySelectorAll('.section-title')].find(e=>e.textContent.trim().startsWith(t));
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def tank_inventory(base, tmp):
    """Dashboard: the Tank Inventory heading and table."""
    b = Browser(os.path.join(tmp, "ff-dash"), size=(WIDTH, 900), dpr=DPR, port=free_port())
    try:
        b.go(base + "index.html")
        box = b.js(H + """await ready();await nav('dashboard');const t=section('Tank Inventory'),w=t.nextElementSibling;
          const y=Math.round(top_(t)-20);return [0,y,%d,Math.round(bottom(w)+24-y)]""" % WIDTH)
        b.shot(os.path.join(OUT, "tank-inventory.png"), *box)
    finally:
        b.close()


def transfer_to_draft(base, tmp):
    """Operations: details of the 0.75 m³ transfer, with tank ROB before/after and the ORB draft."""
    b = Browser(os.path.join(tmp, "ff-op"), size=(WIDTH, 1500), dpr=DPR, port=free_port())
    try:
        b.go(base + "index.html")
        box = b.js(H + """await ready();await nav('operations');$('[data-review="%s"]').click();await sleep(600);
          const d=$('#detail');if(d.scrollHeight>d.clientHeight+1)throw Error('detail does not fit, make the window taller');
          const r=d.getBoundingClientRect(),p=0;return [Math.round(r.left-p),Math.round(r.top+scrollY-p),Math.round(r.width+2*p),Math.round(r.height+2*p)]""" % TRANSFER)
        b.shot(os.path.join(OUT, "transfer-to-draft.png"), *box)
    finally:
        b.close()


def main():
    if not shutil.which("firefox"):
        sys.exit("firefox not found")
    tmp = tempfile.mkdtemp(prefix="smart-orb-shots-")
    try:
        site = os.path.join(tmp, "site")
        shutil.copytree(DOCS, site, ignore=shutil.ignore_patterns("images", "Smart-ORB-offline.html"))
        port = free_port()
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Quiet, directory=site))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{port}/"
        try:
            os.makedirs(OUT, exist_ok=True)
            tank_inventory(base, tmp)
            transfer_to_draft(base, tmp)
            print("written:", sorted(os.listdir(OUT)))
        finally:
            srv.shutdown()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
