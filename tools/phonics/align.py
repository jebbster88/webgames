"""Reference grapheme segmentation by aligning spelling to pronunciation (CMUdict).

The grapheme set follows the Little Wandle Letters and Sounds Revised phases 2-5.
A word is split into graphemes so that each grapheme maps to an allowed phoneme
sequence for that grapheme. Split digraphs (a-e, e-e, i-e, o-e, u-e) are allowed
when the final 'e' is silent. If no split matches the pronunciation, the word is
treated as a 'tricky' word (no sound buttons), as schools do.

Output for a word: list of (start, end) letter spans, and list of split pairs
(index of vowel grapheme, index of e grapheme).
"""
import functools, re
import cmudict

CMU = cmudict.dict()
V = 'aeiou'

def P(*seqs):
    return [tuple(s.split()) for s in seqs]

SCHWA = ['AH', 'IH']  # reduced vowels any vowel grapheme may take
G = {
 # single consonants
 'b':P('B'), 'c':P('K','S','SH','CH'), 'd':P('D','T','JH'), 'f':P('F','V'), 'g':P('G','JH','ZH'),
 'h':P('HH'), 'j':P('JH','Y','HH'), 'k':P('K'), 'l':P('L'), 'm':P('M'), 'n':P('N','NG'), 'p':P('P'),
 'q':P('K'), 'r':P('R'), 's':P('S','Z','SH','ZH'), 't':P('T','SH','CH'), 'v':P('V'), 'w':P('W'),
 'x':P('K S','G Z','Z','K SH'), 'y':P('Y','IY','AY','IH'), 'z':P('Z','S','ZH'),
 # single vowels
 'a':P('AE','EY','AA','AO','AH','IH','EH'), 'e':P('EH','IY','IH','AH','EY'), 'i':P('IH','AY','IY','AH','Y'),
 'o':P('AA','OW','AH','UW','UH','AO','W AH'), 'u':P('AH','UH','UW','Y UW','Y AH','Y UH','IH','EH','W'),
 # consonant digraphs and trigraphs
 'ch':P('CH','K','SH'), 'sh':P('SH'), 'th':P('TH','DH'), 'ng':P('NG','NG G'), 'nk':P('NG K'), 'ck':P('K'),
 'ph':P('F','V'), 'wh':P('W','HH'), 'qu':P('K W','K'), 'kn':P('N'), 'wr':P('R'), 'gn':P('N'), 'mb':P('M'),
 'tch':P('CH'), 'dge':P('JH'), 'gh':P('G','F'),
 'ff':P('F'), 'll':P('L'), 'ss':P('S','Z','SH'), 'zz':P('Z'), 'bb':P('B'), 'dd':P('D'), 'gg':P('G'),
 'mm':P('M'), 'nn':P('N'), 'pp':P('P'), 'rr':P('R'), 'tt':P('T'),
 'ti':P('SH','CH'), 'ci':P('SH'), 'ssi':P('SH'), 'si':P('ZH','SH'), 'sc':P('S'), 'st':P('S'),
 # vowel digraphs and trigraphs
 'ai':P('EY','EH','AH','IH'), 'ay':P('EY','IY'), 'ee':P('IY','IH'), 'ea':P('IY','EH','EY','IH','AH'),
 'ie':P('AY','IY','IH'), 'igh':P('AY'), 'eigh':P('EY','AY'), 'aigh':P('EY'), 'oa':P('OW','AO'),
 'oo':P('UW','UH','AH','OW'), 'oe':P('OW','UW'), 'ue':P('UW','Y UW'), 'ui':P('UW','IH'),
 'ew':P('UW','Y UW','OW'), 'ow':P('AW','OW'), 'ou':P('AW','UW','AH','OW','UH'), 'oi':P('OY'),
 'oy':P('OY'), 'au':P('AO','AA','AE'), 'aw':P('AO','AA'), 'ey':P('IY','EY'), 'augh':P('AO','AA','AE F'),
 'ough':P('AO','OW','UW','AH F','AO F','AW'), 'al':P('AO','AA'), 'oul':P('UH'),
 # r-controlled (CMU writes the r; UK speech usually does not, so allow both)
 'ar':P('AA R','AA','ER','AO R'), 'or':P('AO R','ER','AO'), 'ur':P('ER'), 'ir':P('ER'), 'er':P('ER'),
 'ear':P('IH R','ER','EH R','IY R'), 'air':P('EH R'), 'are':P('EH R'), 'ere':P('IH R','EH R','IY R'),
 'eer':P('IH R','IY R'), 'ore':P('AO R'), 'oar':P('AO R'), 'oor':P('AO R','UH R'),
 'our':P('AO R','AW ER','AW R','ER'), 'ure':P('UH R','Y UH R','ER','Y ER'), 'aur':P('AO R'),
 'ture':P('CH ER','CH UH R'),
 # word-final e graphemes (Little Wandle phase 5)
 'ge':P('JH','ZH'), 'ce':P('S'), 'se':P('S','Z'), 'ze':P('Z'), 've':P('V'), 'le':P('AH L','L'),
 're':P('ER','AH R'), 'que':P('K'),
 # suffixes taught in Little Wandle phase 4 (-ed) and endings like -es
 'ed':P('D','T'), 'es':P('Z','S'),
 # other common graphemes
 'gu':P('G'), 'gue':P('G'), 'dg':P('JH'), 'gg':P('G','G JH','JH'), 'mn':P('M'), 'uy':P('AY'), 'eir':P('IH R','EH R'),
}
G['al'] += P('AE')            # half (al as /ar/ in Little Wandle)
G['ear'] += P('AA R')         # heart
SUFFIX_ONLY = {'ed','es'}
FINAL_ONLY = {'ge','ce','se','ze','ve','le','mb','re','que','gue'}
START_ONLY = {'kn','wr'}
G['er'] += P('R')             # ev(e)ry, diff(e)rent
G['cc'] = P('K'); G['r'] += P('ER')   # account; fire = f-i-r-e with i-e split
# rarer graphemes cost a little more, so a common reading wins a tie
RARE = {'cc','le','ti','ci','si','ssi','st','sc','gu','gue','dg','gg','mn','eir','gh','ough','augh','oul','uy','que','re'}
SUFFIXES = ('s','d','ly','ment','ful','less','ness')
for g in list(G):
    if all(c in V + 'yw' for c in g) and len(g) > 1:
        G[g] = G[g] + [tuple([s]) for s in SCHWA if tuple([s]) not in G[g]]
SPLIT = {'a':P('EY'), 'e':P('IY'), 'i':P('AY','IY'), 'o':P('OW','AH'), 'u':P('UW','Y UW'), 'y':P('AY')}
MAXG = max(len(g) for g in G)

def strip(pr): return tuple(re.sub(r'\d', '', p) for p in pr)

def align_one(w, ph):
    n, m = len(w), len(ph)
    @functools.lru_cache(None)
    def go(i, j, silent):
        """best (count, segs, splits) from letter i, phoneme j; silent = frozenset of letter
        indexes reserved as the silent e of a split digraph"""
        if i == n: return (0, (), ()) if j == m else None
        if i in silent:
            r = go(i + 1, j, silent - {i})
            return None if r is None else (r[0], ((i, i + 1, 'E'),) + r[1], r[2])
        best = None
        def consider(r, add_segs, add_splits=()):
            nonlocal best
            if r is None: return
            cost = sum(1.3 if g in RARE else 1 for a, b, g in add_segs) - 0.4 * len(add_splits)
            cand = (r[0] + cost, add_segs + r[1], add_splits + r[2])
            if best is None or cand[0] < best[0]: best = cand
        for L in range(MAXG, 0, -1):
            g = w[i:i + L]
            if len(g) < L or g not in G: continue
            if g in FINAL_ONLY and i + L != n and not (g in ('ve','ge','ce','se','ze') and w[i + L:] in SUFFIXES): continue
            if g in SUFFIX_ONLY and (i + L != n or i < 2): continue
            if g in START_ONLY and i != 0: continue
            if g == 'al' and w[i + 2:i + 3] == 'l': continue          # all, call: a-ll
            if g == 'st' and w[i + 2:i + 4] not in ('le', 'en'): continue  # whistle, listen
            for p in G[g]:
                if g == 'ar' and p == ('ER',) and i + L != n: continue  # dollar, not around
                if ph[j:j + len(p)] == p:
                    consider(go(i + L, j + len(p), silent), ((i, i + L, g),))
        # split digraph: vowel, one consonant letter, silent e
        if w[i] in SPLIT and i + 2 < n and w[i + 1] not in V + 'wxy' and w[i + 2] == 'e' and w[i + 3:i + 4] != 'r':
            for p in SPLIT[w[i]]:
                if ph[j:j + len(p)] != p: continue
                if p == ('AH',) and w[i + 1] == 'v': continue   # love, glove: l-o-ve
                c = w[i + 1]
                for pc in G[c]:
                    if ph[j + len(p):j + len(p) + len(pc)] == pc:
                        consider(go(i + 2, j + len(p) + len(pc), silent | {i + 2}),
                                 ((i, i + 1, w[i] + '_e'), (i + 1, i + 2, c)), ((i, i + 2),))
        return best
    return go(0, 0, frozenset())

# words whose first dictionary pronunciation is the less likely one for a child
PREFER = {'live': ('L','IH1','V'), 'read': ('R','IY1','D'), 'wind': ('W','IH1','N','D'),
          'close': ('K','L','OW1','S'), 'tear': ('T','IH1','R'), 'bow': ('B','OW1'), 'row': ('R','OW1'), 'lead': ('L','IY1','D')}

@functools.lru_cache(None)
def align(word):
    w = word.lower()
    if w in PREFER:
        best = None
        for q in expand(strip(PREFER[w])):
            r = align_one(w, q)
            if r and (best is None or r[0] < best[0]): best = r
        if best:
            segs = [(a, b) for a, b, g in best[1]]
            return segs, [(segs.index((a, a + 1)), segs.index((b, b + 1))) for a, b in best[2]]
    if not w.isalpha() or w not in CMU: return None
    # use the first (standard) pronunciation that aligns; later ones are often casual
    for pr in CMU[w]:
        best = None
        for q in expand(strip(pr)):
            r = align_one(w, q)
            if r and (best is None or r[0] < best[0]): best = r
        if best: break
    if not best: return 'TRICKY'
    segs = [(a, b) for a, b, g in best[1]]
    splits = [(segs.index((a, a + 1)), segs.index((b, b + 1))) for a, b in best[2]]
    return segs, splits

def expand(pr):
    """US 'ER' may be a vowel + r in British speech: try both readings"""
    out = []
    for _ in [0]:
        k = [i for i, p in enumerate(pr) if p == 'ER']
        for mask in range(1 << min(len(k), 3)):
            q = list(pr)
            for b, i in enumerate(k[:3]):
                if mask >> b & 1: q[i] = 'AH R'
            out.append(tuple(' '.join(q).split()))
    return out

def show(word, res):
    if res is None: return f'{word}: (not in dictionary)'
    if res == 'TRICKY': return f'{word}: tricky'
    segs, splits = res
    parts = [word[a:b] for a, b in segs]
    for x, y in splits: parts[x] += '*'; parts[y] += '*'
    return f'{word}: ' + '-'.join(parts)

if __name__ == '__main__':
    import sys
    for w in sys.argv[1:]: print(show(w, align(w)))
