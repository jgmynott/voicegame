// Candidate clues for the Daily answers, for tools/daily.py. A wider search than tools/clues.mjs
// (more random seeds, stronger noise), since the Daily picks its clue for difficulty, not just clarity.
// Run: node tools/dailyclues.mjs <words.json in> <candidates.json out>
import { readFileSync, writeFileSync } from "node:fs";
import "../docs/gib.js";
import { LEX, SYMBOLS, CHARS } from "../src/lexicon.js";
import { VOCAB } from "../src/vocab.js";
const G = globalThis.Gib, look = G.packedLookup(LEX, SYMBOLS, CHARS);
const [inp, outp] = process.argv.slice(2);
const out = {};
for (const w of JSON.parse(readFileSync(inp))) {
  const c = new Set([G.soundAlikeClue(w, look, VOCAB, SYMBOLS, CHARS)]);
  for (const spell of [1.2, 2, 3, 5]) for (const word of [0.5, 0.7, 1, 1.4]) for (let seed = 0; seed <= 8; seed++)
    c.add(G.soundAlikeClue(w, look, VOCAB, SYMBOLS, CHARS, { noise: seed ? 1.5 : 0, seed, word, spell }));
  out[w] = [...c];
}
writeFileSync(outp, JSON.stringify(out));
console.log(Object.keys(out).length, "entries,", Object.values(out).reduce((a, c) => a + c.length, 0), "candidates");
