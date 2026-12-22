# Write Smart-ORB-Template-packed.xlsx, the small copy of the workbook template that the
# page downloads. Filled-down formulas become shared formulas (6.75 MB -> 1.19 MB).
#
# The packed file is not a finished workbook. Microsoft Excel removes shared formulas that
# refer to another sheet, so src/excel.js writes them out in full again during Export Excel.
# Groups made here are numbered from PACKED up. Excel's own groups keep their numbers and
# are not touched, so the export has the same formulas as the original template.
#
# When to run: after assets/workbook/Smart-ORB-Template.xlsx changes, before `node build.mjs`:
#
#   python3 -I tools/shareform.py assets/workbook/Smart-ORB-Template.xlsx assets/workbook/Smart-ORB-Template-packed.xlsx
#
# Optional arguments: [sheets] [zip level], default "sheet4,sheet6,sheet7" and 9.
# A cell joins a shared group only if shifting the group's first formula gives
# exactly its own text, so anything unusual is left as it was.
# Same input gives the same bytes (zip dates are copied from the input).
import re, sys, zipfile, html

src, dst = sys.argv[1], sys.argv[2]
sheets = (sys.argv[3] if len(sys.argv) > 3 else 'sheet4,sheet6,sheet7').split(',')
level = int(sys.argv[4]) if len(sys.argv) > 4 else 9
if src == dst:
    sys.exit('Write to a new file, not over the input.')

PACKED = 100000  # first group number, the same as in src/excel.js

REF = re.compile(r"(?<![A-Za-z0-9_.$])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])")
ROWRANGE = re.compile(r"(?<![A-Za-z0-9_.])\$?\d+:\$?\d+(?![A-Za-z0-9_])")

def shift(f, k):
    """Move every relative row reference in formula f down by k rows. None = cannot share."""
    parts = f.split('"')          # even indexes are outside string literals
    if len(parts) % 2 == 0:
        return None
    out = []
    for i, p in enumerate(parts):
        if i % 2:
            out.append(p); continue
        if ROWRANGE.search(p) or '[' in p:   # whole-row ranges, structured refs: skip
            return None
        out.append(REF.sub(lambda m: m.group(0) if m.group(3) else
                           f"{m.group(1)}{m.group(2)}{m.group(3)}{int(m.group(4)) + k}", p))
    return '"'.join(out)

CELL = re.compile(r'<c r="([A-Z]+)(\d+)"([^>]*?)(?:/>|>(.*?)</c>)', re.S)
PLAIN_F = re.compile(r'^<f>(.*?)</f>(.*)$', re.S)

def optimise(xml):
    if any(int(x) >= PACKED for x in re.findall(r'<f t="shared"[^>]*\bsi="(\d+)"', xml)):
        sys.exit('The input is already packed. Use the original template.')
    si = PACKED
    cols = {}
    for m in CELL.finditer(xml):
        body = m.group(4) or ''
        p = PLAIN_F.match(body)
        if p:
            cols.setdefault(m.group(1), []).append((int(m.group(2)), html.unescape(p.group(1))))
    new = {}   # "A10" -> replacement <f> element
    for col, cells in cols.items():
        cells.sort()
        i = 0
        while i < len(cells):
            r0, f0 = cells[i]
            j = i + 1
            while j < len(cells) and cells[j][0] == r0 + (j - i) and shift(f0, j - i) == cells[j][1]:
                j += 1
            if j - i >= 2:
                last = cells[j - 1][0]
                new[f'{col}{r0}'] = f'<f t="shared" ref="{col}{r0}:{col}{last}" si="{si}">'
                for r, _ in cells[i + 1:j]:
                    new[f'{col}{r}'] = f'<f t="shared" si="{si}"/>'
                si += 1
            i = j
    def rep(m):
        key = m.group(1) + m.group(2)
        if key not in new:
            return m.group(0)
        p = PLAIN_F.match(m.group(4))
        tag = new[key]
        f = tag + p.group(1) + '</f>' if tag.endswith('">') else tag
        return f'<c r="{key}"{m.group(3)}>{f}{p.group(2)}</c>'
    return CELL.sub(rep, xml), len(new)

with zipfile.ZipFile(src) as zi, zipfile.ZipFile(dst, 'w') as zo:
    for info in zi.infolist():
        data = zi.read(info)
        name = info.filename.rsplit('/', 1)[-1].replace('.xml', '')
        if name in sheets:
            data, n = optimise(data.decode('utf-8'))
            print(info.filename, 'shared cells added:', n, 'size', len(data))
            data = data.encode('utf-8')
        out = zipfile.ZipInfo(info.filename, date_time=info.date_time)  # keep original dates
        out.compress_type = zipfile.ZIP_DEFLATED
        out.external_attr = info.external_attr
        zo.writestr(out, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=level)
