// Builds docs/clues.json: the spelled backward clue for every entry in docs/words.json, so the page
// can show clues for list words without asking the server (and offline). Run: node tools/clues.mjs
import { readFileSync, writeFileSync } from "node:fs";
import "../docs/gib.js";
import { LEX, SYMBOLS, CHARS } from "../src/lexicon.js";
const root = new URL("../", import.meta.url);
const look = globalThis.Gib.packedLookup(LEX, SYMBOLS, CHARS);
const words = JSON.parse(readFileSync(new URL("docs/words.json", root)));
const out = {}, missing = new Set();
for (const levels of Object.values(words)) for (const list of Object.values(levels)) for (const w of list) {
  for (const x of globalThis.Gib.words(w)) if (globalThis.Gib.isGuess(x, look)) missing.add(x);
  out[w.toLowerCase()] = globalThis.Gib.clue(w, look);
}
writeFileSync(new URL("docs/clues.json", root), JSON.stringify(out));
console.log(Object.keys(out).length, "clues;", missing.size, "words spelled by rule (not in the dictionary):", [...missing].join(" "));
