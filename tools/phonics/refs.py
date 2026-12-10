"""Make ref.json: reference grapheme splits for the 25,000 most common English words.
Needs: pip install cmudict wordfreq"""
import json, os, wordfreq
from align import align, CMU
words = [w for w in wordfreq.top_n_list('en', 40000)
         if w.isalpha() and w.isascii() and 2 <= len(w) <= 14 and w in CMU][:25000]
ref = {}
for w in words:
    r = align(w)
    ref[w] = None if r == 'TRICKY' else {'s': r[0], 'p': r[1]}
json.dump({'words': words, 'ref': ref}, open(os.path.join(os.path.dirname(__file__) or '.', 'ref.json'), 'w'))
print(len(words), 'words,', sum(1 for w in words if ref[w] is None), 'tricky')
