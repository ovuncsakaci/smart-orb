"""Take the README screenshots from docs/.

Usage (from the repo root, after `node build.mjs`):
    python3 tools/readme_shots.py            all images
    python3 tools/readme_shots.py settings   only the named ones

Writes docs/images/<name>.png, one per screen, 1600 px wide (1280 px page at
1.25x), plus a phone view of the Dashboard. Needs Firefox. A copy of docs/ and
the browser profiles live in a temporary folder that is deleted at the end, so
nothing from the user's own browser is used. The browser cannot reach the
internet (see bidi.py). Only the example vessel is shown, driven through the UI.
Dates in the forms are set here, so the images do not depend on today's date.
"""
import functools, http.server, os, shutil, socket, sys, tempfile, threading
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bidi import Browser
from pngopt import shrink

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
OUT = os.path.join(DOCS, "images")
WIDTH, DPR = 1280, 1.25
PHONE_WIDTH, PHONE_DPR = 390, 2  # the page in a frame of this width, so the phone layout is used

# Helpers that run inside the page
H = """const sleep=ms=>new Promise(r=>setTimeout(r,ms));const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const top_=e=>e.getBoundingClientRect().top+scrollY,bottom=e=>e.getBoundingClientRect().bottom+scrollY;
const ready=async()=>{for(let i=0;i<50&&!$('#navlinks button');i++)await sleep(100);await document.fonts.ready;await sleep(400)};
const nav=async v=>{$(`[data-nav="${v}"]`).click();await sleep(400)};
const section=t=>$$('.section-title').find(e=>e.textContent.trim().startsWith(t));
const set=(s,v)=>{const e=$(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
const crop=(from,to,above=20,below=24)=>{const y=Math.round(top_(from)-above);return [0,y,innerWidth,Math.round(bottom(to)+below-y)]};
await ready();
"""

# Name: page script that sets up a clear example state and returns the crop box.
SHOTS = {
    "dashboard": """await nav('dashboard');
        return crop(document.body,section('Tank Inventory').nextElementSibling,0);""",
    "rob-correction": """await nav('soundings');
        set('[name="when"]','2024-12-14T08:00');set('[name="officer"]','Training 4/E');
        set('[name="read_BSO"]','2.3');set('[name="read_SLT"]','1.85');
        set('[name="note"]','Routine accumulation from purifiers and drains');await sleep(300);
        const p=$('#soundForm').closest('.panel');return crop(p,p);""",
    "operations": """await nav('operations');
        set('[name="when"]','2024-12-14T10:00');set('[name="officer"]','Training 4/E');set('[name="recorded"]','2024-12-14T10:00');
        set('[name="source"]','BSO');set('[name="dest"]','WOT');set('[name="quantity"]','0.5');await sleep(300);
        const p=$('#operationForm').closest('.panel');return crop(p,p);""",
    # Row 30: the 0.75 m³ sludge transfer, BSO to WASTE OIL TANK NO. 1
    "transfer-to-draft": """await nav('operations');$('[data-review="row-0030"]').click();await sleep(600);
        const d=$('#detail');if(d.scrollHeight>d.clientHeight+1)throw Error('detail does not fit, make the window taller');
        const r=d.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top+scrollY),Math.round(r.width),Math.round(r.height)];""",
    "orb-draft": """await nav('records');
        set('[name="from"]','2024-12-11');set('[name="to"]','2024-12-11');set('[name="recordSearch"]','15 PPM');await sleep(300);
        return crop($('#printRecord').closest('.panel'),$('#recordContent'));""",
    "writing-reference": """await nav('learn');const all=$$('.reference-entry');all[2].open=true;await sleep(300);
        return crop(all[1],all[3]);""",
    "input-guide": """await nav('inputGuide');
        // Columns A to C stay in place. Scroll past the measured ROB to the operation details.
        const g=$('.guide-scroll'),th=$$('.guide-letters th');g.scrollLeft=th[10].offsetLeft-th[4].offsetLeft;
        await sleep(2500);return crop($('.guide-panel'),$$('.guide-table tbody tr')[9],20,0);""",
    "settings": """await nav('settings');
        const bar=section('Tank Register').closest('.actionbar');
        return crop(bar,bar.nextElementSibling.nextElementSibling);""",
    "dashboard-phone": """const f=document.createElement('iframe');f.style.cssText='position:fixed;inset:0 auto auto 0;border:0;z-index:99;width:%dpx;height:1400px';
        f.src='index.html';document.body.append(f);await new Promise(r=>f.onload=r);await sleep(3000);  // the scroll bar fades out
        const d=f.contentDocument;await d.fonts.ready;
        return [0,0,%d,Math.round(d.querySelector('#content .grid.three .panel').getBoundingClientRect().bottom+16)];""" % (PHONE_WIDTH, PHONE_WIDTH),
}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def take(name, base, tmp):
    path = os.path.join(OUT, name + ".png")
    b = Browser(os.path.join(tmp, "ff-" + name), size=(WIDTH, 1500), dpr=PHONE_DPR if name.endswith("-phone") else DPR, port=free_port())
    try:
        b.go(base + "index.html")
        b.shot(path, *b.js(H + SHOTS[name]))
    finally:
        b.close()
    before, after = shrink(path)
    return f"{name}.png: {before // 1024} KB -> {after // 1024} KB"


def main():
    if not shutil.which("firefox"):
        sys.exit("firefox not found")
    names = sys.argv[1:] or list(SHOTS)
    unknown = [n for n in names if n not in SHOTS]
    if unknown:
        sys.exit(f"unknown: {', '.join(unknown)}. Names: {', '.join(SHOTS)}")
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
            # Three browsers at a time: faster, without filling the memory.
            with ProcessPoolExecutor(3) as pool:
                for line in pool.map(take, names, [base] * len(names), [tmp] * len(names)):
                    print(line)
        finally:
            srv.shutdown()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
