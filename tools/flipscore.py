# How well a clue flips into its answer, judged by machine: eSpeak NG reads the clue the way a person
# reading the text would (its own pronunciation rules), the sounds are reversed, and the result is
# compared with eSpeak's reading of the answer. 1.0 means the flipped clue has the same sounds.
import re, sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from espeak import phon
DI = {"oʊ": ["o", "ʊ"], "aɪ": ["a", "ɪ"], "eɪ": ["e", "ɪ"], "ɔɪ": ["ɔ", "ɪ"], "aʊ": ["a", "ʊ"], "tʃ": ["t", "ʃ"], "dʒ": ["d", "ʒ"], "iə": ["i", "ə"], "ɪɹ": ["ɪ", "ɹ"], "ɛɹ": ["ɛ", "ɹ"], "ʊɹ": ["ʊ", "ɹ"], "ɔːɹ": ["ɔ", "ɹ"], "ɑːɹ": ["ɑ", "ɹ"], "ɜː": ["ɚ"], "ɝ": ["ɚ"]}
V = set("aeiouɑɔəɛɪʊʌæɚɐɜ")
def toks(ipa):
    s = re.sub(r"[ˈˌ\s]", "", ipa)
    out = []; i = 0
    keys = sorted(DI, key=len, reverse=True)
    while i < len(s):
        for k in keys:
            if s.startswith(k, i): out += DI[k]; i += len(k); break
        else:
            c = s[i]; i += 1
            if c in "ːˑ": continue
            if c == "ᵻ": c = "ɪ"
            if c == "ɾ": c = "t"
            if c == "ɐ": c = "ə"
            out.append(c)
    return out
PAIRS = [set("pb"), set("td"), set("kg"), set("fv"), set("θð"), set("sz"), set("ʃʒ")]
def sub(a, b):
    if a == b: return 0
    if a in V and b in V: return 0.5
    if any(a in p and b in p for p in PAIRS): return 0.5
    return 1
def dist(a, b):
    m, n = len(a), len(b); d = [[0]*(n+1) for _ in range(m+1)]
    for i in range(m+1): d[i][0] = i
    for j in range(n+1): d[0][j] = j
    for i in range(1, m+1):
        for j in range(1, n+1):
            d[i][j] = min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1]+sub(a[i-1], b[j-1]))
    return d[m][n]
def score(answer, clue):
    a = toks(phon(answer)); c = toks(phon(clue))[::-1]
    return round(1 - dist(a, c) / max(len(a), 1), 2), "".join(a), "".join(c)
