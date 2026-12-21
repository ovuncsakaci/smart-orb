"""Shrink a screenshot PNG with the standard library only.

Screenshots of the page have few colours, so 8-bit palette pixels are much
smaller than RGB. Up to 256 colours the result is exact. Above that, the rare
in-between shades (text edges) are moved to the closest palette colour.
"""
import struct, zlib
from collections import Counter


def _read(data):
    """Return width, height, bytes per pixel and unfiltered pixel rows."""
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG file")
    pos, idat = 8, b""
    while pos < len(data):
        size, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + size]
        if kind == b"IHDR":
            w, h, depth, colour, _, _, interlace = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        pos += 12 + size
    if depth != 8 or colour not in (2, 6) or interlace:
        raise ValueError("only 8-bit RGB or RGBA without interlace")
    bpp = 3 if colour == 2 else 4
    raw, stride = zlib.decompress(idat), w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        start = y * (stride + 1)
        mode, row = raw[start], bytearray(raw[start + 1:start + 1 + stride])
        if mode == 1:
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 255
        elif mode == 2:
            row = bytearray((a + b) & 255 for a, b in zip(row, prev))
        elif mode == 3:
            for i in range(stride):
                left = row[i - bpp] if i >= bpp else 0
                row[i] = (row[i] + (left + prev[i]) // 2) & 255
        elif mode == 4:
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b, c = prev[i], prev[i - bpp] if i >= bpp else 0
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                row[i] = (row[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(row)
        prev = row
    return w, h, bpp, rows


def _palette(count):
    """The most used colours, then the colours that are furthest from them."""
    ranked = [c for c, _ in count.most_common()]
    if len(ranked) <= 256:
        return ranked, {c: i for i, c in enumerate(ranked)}
    far = lambda a, b: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
    chosen = ranked[:128]
    best = {c: min((far(c, p), i) for i, p in enumerate(chosen)) for c in ranked}
    while len(chosen) < 256:
        new = max(ranked, key=lambda c: best[c][0] * count[c] ** 0.5)
        chosen.append(new)
        for c in ranked:
            best[c] = min(best[c], (far(c, new), len(chosen) - 1))
    return chosen, {c: best[c][1] for c in ranked}


def shrink(path):
    """Rewrite the PNG at path as a palette image. Return sizes before and after."""
    data = open(path, "rb").read()
    w, h, bpp, rows = _read(data)
    pixels = [list(zip(r[0::bpp], r[1::bpp], r[2::bpp])) for r in rows]
    count = Counter()
    for row in pixels:
        count.update(row)
    colours, index = _palette(count)
    raw = b"".join(b"\0" + bytes([index[p] for p in row]) for row in pixels)
    chunk = lambda kind, body: struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
    out = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 3, 0, 0, 0))
           + chunk(b"PLTE", b"".join(bytes(c) for c in colours))
           + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))
    if len(out) < len(data):
        open(path, "wb").write(out)
    return len(data), min(len(out), len(data))
