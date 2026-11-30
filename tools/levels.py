# Builds docs/levels.json: which entries count as Easy and which as Hard, per category.
# Normal is the whole list in words.json.
# Since 2026-11-30 players read a spelled backward clue (docs/gib.js) instead of decoding audio, so
# difficulty is about how long the clue is to untangle:
#  - Easy: a single word of 2 or 3 syllables.
#  - Hard: a phrase of 2 or more words with 4 or more syllables, or anything with 5 or more syllables.
# A category with fewer than MIN_PER_CAT in a level keeps its shortest (Easy) or longest (Hard) entries.
import json, os, re
root = os.path.join(os.path.dirname(__file__), "..")
words = json.load(open(os.path.join(root, "docs", "words.json")))
MIN_PER_CAT = 20
nwords = lambda w: len([x for x in re.split(r"[\s\-]+", w) if x])
easy, hard = set(), set()
for cat, levels in words.items():
    rows = sorted(((int(n), nwords(w), w) for n, lst in levels.items() for w in lst), key=lambda r: (r[0], r[1]))
    e = [w for n, k, w in rows if k == 1 and n <= 3]
    h = [w for n, k, w in rows if (k >= 2 and n >= 4) or n >= 5]
    if len(e) < MIN_PER_CAT: e = [w for _, _, w in rows[:MIN_PER_CAT]]
    if len(h) < MIN_PER_CAT: h = [w for _, _, w in rows[-MIN_PER_CAT:]]
    easy |= {w.lower() for w in e}; hard |= {w.lower() for w in h}
    print(f"{cat:12} {len(rows):4}  easy {len(e):4}  hard {len(h):4}")
with open(os.path.join(root, "docs", "levels.json"), "w") as f:
    json.dump({"easy": sorted(easy), "hard": sorted(hard)}, f, separators=(",", ":"))
print(len(easy), "easy,", len(hard), "hard")
