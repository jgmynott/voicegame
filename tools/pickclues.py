# Step 2 of the clue build (after node tools/clues.mjs): picks one clue per entry and writes docs/clues.json.
# Each candidate is scored by tools/flipscore.py (how close the clue sounds to the answer once flipped),
# minus a little for every spelled (non-word) piece, and minus more when reading the clue's letters
# backward spells out the answer. Needs: pip install espeakng-loader.
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from flipscore import score
root = os.path.join(os.path.dirname(__file__), "..")
cands = json.load(open(os.path.join(root, "tools", "clue-candidates.json")))
vocab = set(l.split(" ")[0] for l in json.loads(open(os.path.join(root, "src", "vocab.js")).read().split("=", 1)[1].strip().rstrip(";")).split("\n"))
def lev(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1): c.append(min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]
def reveal(answer, clue):
    a = re.sub(r"[^a-z]", "", answer.lower()); r = re.sub(r"[^a-z]", "", clue.lower())[::-1]
    return 1 - lev(a, r) / max(len(a), len(r), 1)
out, report = {}, []
for ans, cs in cands.items():
    best = None
    for c in cs:
        fid = score(ans, c)[0]
        spelled = sum(1 for w in c.split() if w not in vocab)
        rv = reveal(ans, c)
        total = fid - 0.06 * spelled - 0.6 * max(0, rv - 0.55)
        if best is None or total > best[0]: best = (total, c, fid, rv)
    out[ans.lower()] = best[1]; report.append((best[2], ans, best[1], round(best[3], 2)))
json.dump(out, open(os.path.join(root, "docs", "clues.json"), "w"), separators=(",", ":"))
report.sort()
fids = [r[0] for r in report]
print(len(out), "clues. Flip score: mean", round(sum(fids) / len(fids), 3), "| below 0.6:", sum(f < 0.6 for f in fids))
print("Worst 15:"); [print(" ", r) for r in report[:15]]
