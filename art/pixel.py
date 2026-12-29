"""Pixel art toolkit: shared palette, shapes and PNG export."""
import math, pathlib, struct, zlib

PAL = {'k': '#1a1c2c', 'w': '#f4f4f4', 's': '#94b0c2', 'o': '#ef7d57', 'O': '#b13e53',
       'y': '#ffcd75', 'b': '#41a6f6', 'B': '#3b5dc9', 'n': '#29366f', 'c': '#73eff7',
       'm': '#8b5a3c', 'M': '#5d3a2e', 'p': '#5d275d',
       'g': '#f2a93b', 'G': '#b8692e'}


def poly(*P):
    def test(x, y):
        inside = False
        for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                inside = not inside
        return inside
    return test


def ell(cx, cy, rx, ry):
    return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def star(cx, cy, r):
    return poly(*[(cx + (r if i % 2 == 0 else r * .45) * math.sin(i * math.pi / 5),
                   cy - (r if i % 2 == 0 else r * .45) * math.cos(i * math.pi / 5)) for i in range(10)])


def png(path, rows):
    """One letter of PAL per pixel, anything else is transparent."""
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    raw = b''.join(b'\0' + b''.join(bytes.fromhex(PAL[c][1:] + 'ff') if c in PAL else bytes(4) for c in r) for r in rows)
    pathlib.Path(path).write_bytes(
        b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', len(rows[0]), len(rows), 8, 6, 0, 0, 0))
        + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
