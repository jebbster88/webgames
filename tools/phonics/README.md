# Sound buttons for Chase the Face

Chase the Face marks the secret word the way UK phonics teaching does: a dot under each
single-letter sound, a bar under a digraph or trigraph (`sh`, `igh`), and a curve joining a
split digraph (`a-e` in *cake*). The grapheme set follows Little Wandle Letters and Sounds
Revised, phases 2 to 5.

The page uses two things:

1. **Rules** (in `chase-the-face/index.html`, the `sound buttons (phonics)` block): word
   endings first (`-ing`, `-ed`, `-s`), then the longest graphemes first across the word,
   then split digraphs and final `ce ge se ze ve le`.
2. **A word list** (`PHON_FIX` and `PHON_TRICKY` in the same page) for common words. It is
   built from a pronunciation dictionary, so it covers words the rules get wrong. Tricky
   words, whose letters don't match their sounds (*said*, *people*), get no buttons.

## How the word list is made

`align.py` splits each word into graphemes so that every grapheme matches the word's sounds
in CMUdict. It allows each grapheme only the sounds it can make (for example `igh` = /ai/).
CMUdict is American, so r-sounds may be read with or without the r. If no split matches, the
word is tricky.

```bash
pip install cmudict wordfreq
python3 refs.py        # reference splits for the 25,000 most common words -> ref.json
node build.js 40       # score the rules, show 40 misses, rewrite the word list in the page
```

When you change the rules in the page, run `node build.js` again so the word list only holds
the words the new rules still get wrong.
