#!/usr/bin/env python3
"""Pick Snug Fit levels from gen.c's candidates and write them into ../../snug-fit/index.html.

Usage:
  gcc -O3 -march=native -o /tmp/gen gen.c
  /tmp/gen 101 1600 > /tmp/c1.txt & /tmp/gen 202 1600 > /tmp/c2.txt; wait
  python3 build.py /tmp/c1.txt /tmp/c2.txt

Each tier has 600 levels. A tier is set by how many pieces the player must place.
Inside a tier, levels go from easy to hard by search effort per solution.
Higher tiers prefer levels with fewer solutions, because those leave fewer ways out.
The last level is the empty board.
Changing the levels changes which level each saved number points to, so keep the
same candidate files and seeds unless you mean to replace the level set.
"""
import math, re, sys
from pathlib import Path

PER = 600
# tier name, {free pieces: how many to take}, largest solution count allowed
TIERS = [
    ('Starter', {3: 300, 4: 300}, 60),
    ('Easy',    {5: 300, 6: 300}, 60),
    ('Medium',  {7: 600}, 20),
    ('Hard',    {8: 600}, 8),
    ('Expert',  {9: 450, 10: 149}, 60),
]

def main(paths):
    cands, seen = {}, set()
    for p in paths:
        for line in open(p):
            k, sols, nodes, key, code = line.split()
            if key in seen:
                continue
            seen.add(key)
            cands.setdefault(int(k), []).append((int(sols), int(nodes), code))

    out, bounds, empty = [], [], None
    for name, takes, maxsol in TIERS:
        tier = []
        for k, n in takes.items():
            pool = [c for c in cands[k] if c[0] <= maxsol]
            # fewest solutions first, then the most search per solution, so the pick is the hardest of the pool
            pool.sort(key=lambda c: (c[0], -c[1]))
            if len(pool) < n:
                sys.exit(f'{name}: only {len(pool)} levels with {k} free pieces')
            tier += pool[:n]
        # inside the tier: easy to hard
        tier.sort(key=lambda c: math.log(c[1] + 1) - 0.7 * math.log(c[0]))
        out += [c[2] for c in tier]
        bounds.append((name, len(out)))
        empty = tier[-1][2]

    # last level: the empty board, all 12 pieces free (mask 4095 = "__")
    out.append(empty[:24] + '__')
    bounds[-1] = (bounds[-1][0], len(out))
    assert all(len(c) == 26 for c in out)

    page = Path(__file__).resolve().parents[2] / 'snug-fit' / 'index.html'
    html = page.read_text()
    tiers_js = ','.join(f"['{n}',{e}]" for n, e in bounds)
    lines = [out[i:i + 40] for i in range(0, len(out), 40)]
    block = ('/*LEVELS-START: written by tools/snug-fit/build.py, do not edit by hand */\n'
             f'const TIERS=[{tiers_js}];\n'
             'const LEVELS=(\n' + '+\n'.join("'" + ''.join(l) + "'" for l in lines) + ');\n'
             '/*LEVELS-END*/')
    html, n = re.subn(r'/\*LEVELS-START.*?/\*LEVELS-END\*/', lambda m: block, html, flags=re.S)
    if n != 1:
        sys.exit('markers not found in ' + str(page))
    page.write_text(html)
    print(f'{len(out)} levels written:', ', '.join(f'{n} to {e}' for n, e in bounds))

if __name__ == '__main__':
    main(sys.argv[1:])
