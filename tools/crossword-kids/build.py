#!/usr/bin/env python3
"""Lays out the kids themes in words.py as criss-cross grids and writes crossword/puzzles/kids.json.

Each puzzle is an ipuz object. Squares that are not part of a word are null, so the app draws
nothing there. Words only touch where they cross, so the usual numbering rules find every word.

Run from the repository root:  python3 tools/crossword-kids/build.py
The layout uses a fixed random seed, so the output only changes when words.py changes."""
import json, os, random, sys

sys.path.insert(0, os.path.dirname(__file__))
from words import THEMES

MAX = 13          # largest grid side; bigger grids make the squares small on a tablet
TRIES = 600


def try_layout(words, rng):
    g = {}         # (r, c) -> letter
    dirs = {}      # (r, c) -> set of 'a'/'d'
    placed = []

    def fits(w, r, c, d):
        dr, dc = (0, 1) if d == 'a' else (1, 0)
        if (r - dr, c - dc) in g or (r + dr * len(w), c + dc * len(w)) in g:
            return -1
        cross = 0
        for k, ch in enumerate(w):
            p = (r + dr * k, c + dc * k)
            if p in g:
                if g[p] != ch or d in dirs[p]:
                    return -1
                cross += 1
            else:
                # the squares beside a new letter must be empty
                for s in (1, -1):
                    q = (p[0] + dc * s, p[1] + dr * s)
                    if q in g:
                        return -1
        return cross

    def box(extra=()):
        ps = list(g) + list(extra)
        rs = [p[0] for p in ps]; cs = [p[1] for p in ps]
        return min(rs), min(cs), max(rs), max(cs)

    def put(w, r, c, d):
        dr, dc = (0, 1) if d == 'a' else (1, 0)
        for k, ch in enumerate(w):
            p = (r + dr * k, c + dc * k)
            g[p] = ch
            dirs.setdefault(p, set()).add(d)
        placed.append((w, r, c, d))

    order = words[:]
    rng.shuffle(order)
    order.sort(key=lambda w: -len(w) + rng.random() * 3)
    first = order.pop(0)
    put(first, 0, 0, rng.choice('ad'))
    for _ in range(2):          # second pass picks up words that had nothing to cross yet
        left = []
        for w in order:
            best = None
            for (pr, pc), ch in list(g.items()):
                for k, wc in enumerate(w):
                    if wc != ch:
                        continue
                    for d in 'ad':
                        r, c = (pr, pc - k) if d == 'a' else (pr - k, pc)
                        x = fits(w, r, c, d)
                        if x < 1:
                            continue
                        dr, dc = (0, 1) if d == 'a' else (1, 0)
                        r0, c0, r1, c1 = box([(r + dr * i, c + dc * i) for i in range(len(w))])
                        hgt, wid = r1 - r0 + 1, c1 - c0 + 1
                        if hgt > MAX or wid > MAX:
                            continue
                        score = x * 10 - hgt * wid * 0.15 - abs(hgt - wid) * 0.6 + rng.random()
                        if best is None or score > best[0]:
                            best = (score, r, c, d)
            if best:
                put(w, *best[1:])
            else:
                left.append(w)
        order = left
    return g, placed


def layout(words, seed):
    rng = random.Random(seed)
    best = None
    for _ in range(TRIES):
        g, placed = try_layout(words, rng)
        rs = [p[0] for p in g]; cs = [p[1] for p in g]
        h, w = max(rs) - min(rs) + 1, max(cs) - min(cs) + 1
        crosses = sum(len(w_) for w_, *_ in placed) - len(g)
        key = (len(placed), -max(h, w), crosses, -h * w)
        if best is None or key > best[0]:
            best = (key, g, placed, min(rs), min(cs), h, w)
    return best[1:]


def to_ipuz(uid, title, clues, g, placed, r0, c0, h, w):
    sol = [[None] * w for _ in range(h)]
    for (r, c), ch in g.items():
        sol[r - r0][c - c0] = ch
    opn = lambda r, c: 0 <= r < h and 0 <= c < w and sol[r][c] is not None
    puzzle = [[None] * w for _ in range(h)]
    num, starts = 0, {}
    for r in range(h):
        for c in range(w):
            if not opn(r, c):
                continue
            a = not opn(r, c - 1) and opn(r, c + 1)
            d = not opn(r - 1, c) and opn(r + 1, c)
            puzzle[r][c] = 0
            if a or d:
                num += 1
                puzzle[r][c] = num
                if a: starts[(r, c, 'a')] = num
                if d: starts[(r, c, 'd')] = num
    across, down = [], []
    for word, r, c, d in placed:
        n = starts[(r - r0, c - c0, d)]
        (across if d == 'a' else down).append([n, clues[word]])
    across.sort(); down.sort()
    # every numbered run must be one of the placed words
    assert len(across) + len(down) == len(starts), uid
    return {
        "version": "http://ipuz.org/v2",
        "kind": ["http://ipuz.org/crossword#1"],
        "uniqueid": uid,
        "title": title,
        "author": "",
        "copyright": "Written for this app. Free to share under the repository licence.",
        "dimensions": {"width": w, "height": h},
        "block": "#",
        "empty": 0,
        "puzzle": puzzle,
        "solution": sol,
        "clues": {"Across": across, "Down": down},
    }


def main():
    out = []
    for k, (uid, title, items) in enumerate(THEMES):
        clues = dict(items)
        words = [w for w, _ in items]
        g, placed, r0, c0, h, w = layout(words, 1000 + k)
        missing = set(words) - {p[0] for p in placed}
        print(f"{title:22} {w:2}x{h:<2} {len(placed)}/{len(words)} words" + (f"  left out: {', '.join(sorted(missing))}" if missing else ""))
        out.append(to_ipuz(uid, title, clues, g, placed, r0, c0, h, w))
    root = os.path.join(os.path.dirname(__file__), '..', '..', 'crossword', 'puzzles', 'kids.json')
    with open(root, 'w') as f:
        json.dump({"name": "Kids puzzles", "intro": "Picture-free puzzles with easy clues, for ages 6 to 10.", "puzzles": out}, f, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main()
