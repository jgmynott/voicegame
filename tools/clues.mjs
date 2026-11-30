// Step 1 of the clue build: candidate clues for every entry in docs/words.json, written to
// tools/clue-candidates.json. Step 2 (python3 tools/pickclues.py) reads each candidate with a speech
// synthesizer, flips it, keeps the one that sounds most like the answer and writes docs/clues.json.
// Run: node tools/clues.mjs && python3 tools/pickclues.py
import { readFileSync, writeFileSync } from "node:fs";
import "../docs/gib.js";
import { LEX, SYMBOLS, CHARS } from "../src/lexicon.js";
import { VOCAB } from "../src/vocab.js";
const G = globalThis.Gib, root = new URL("../", import.meta.url);
const look = G.packedLookup(LEX, SYMBOLS, CHARS);
const words = JSON.parse(readFileSync(new URL("docs/words.json", root)));
const out = {};
for (const levels of Object.values(words)) for (const list of Object.values(levels)) for (const w of list) {
  const c = new Set([G.soundAlikeClue(w, look, VOCAB, SYMBOLS, CHARS)]);
  for (const spell of [1.2, 2, 3]) for (const word of [0.7, 1, 1.4]) for (let seed = 0; seed <= 3; seed++)
    c.add(G.soundAlikeClue(w, look, VOCAB, SYMBOLS, CHARS, { noise: seed ? 1 : 0, seed, word, spell }));
  out[w] = [...c];
}
writeFileSync(new URL("tools/clue-candidates.json", root), JSON.stringify(out));
console.log(Object.keys(out).length, "entries,", Object.values(out).reduce((a, c) => a + c.length, 0), "candidates");
