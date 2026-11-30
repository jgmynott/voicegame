// BackSlang clue maker: turns a word or phrase into a spelled-out "backward" version, written the way
// it sounds, not letter by letter. "pizza" (P IY T S AH) becomes "uh-STEEP": read it out loud, record
// it, flip the recording, and you hear "pizza".
//
// How: take the pronunciation (CMU dictionary phonemes), reverse the whole phrase sound by sound, then
// write the reversed sounds back out in plain English spelling, split into syllables, with the
// stressed syllable in capitals. Glides that run the wrong way when reversed are written out:
// "eye" (ah-ee) reversed is "yah", "go" (oh-oo) reversed is "woag", "ch" (t-sh) reversed is "sht".
//
// Used by the page (docs/index.html), the Worker (src/worker.js, /api/clue) and tools/clues.mjs.
// Plain script: it sets globalThis.Gib.
(function (root) {
  const VOWELS = new Set("AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW OH".split(" "));
  const LAX = new Set(["AE", "EH", "IH", "UH", "AH"]);
  const isV = p => VOWELS.has(p.replace(/\d/, ""));
  const base = p => p.replace(/\d/, "");

  // Consonant pairs and trios that can start an English syllable (sound based). Any of them can also
  // take a following Y or W glide ("kyahb", "swohk").
  const ONSETS = new Set(("P B T D K G F V TH DH S Z SH ZH HH M N L R W Y CH JH " +
    "P_L P_R B_L B_R T_R D_R K_L K_R G_L G_R F_L F_R TH_R SH_R " +
    "S_P S_T S_K S_M S_N S_L S_W S_P_L S_P_R S_T_R S_K_R S_K_W T_W D_W K_W G_W TH_W SH_W").split(" "));
  const okOnset = c => {
    if (!c.length) return true;
    if (ONSETS.has(c.join("_"))) return true;
    const last = c[c.length - 1];
    return (last === "Y" || last === "W") && c.length > 1 && ONSETS.has(c.slice(0, -1).join("_"));
  };

  // Reverse one word's phonemes (the caller reverses the word order). Two-part sounds are flipped too.
  function reverseWord(ph) {
    const out = [];
    for (const p of [...ph].reverse()) {
      const b = base(p), s = (p.match(/\d/) || ["0"])[0];
      if (b === "CH") out.push("SH", "T");
      else if (b === "JH") out.push("ZH", "D");
      else if (b === "AY") out.push("Y", "AA" + s);
      else if (b === "OY") out.push("Y", "AO" + s);
      else if (b === "EY") out.push("Y", "EH" + s);
      else if (b === "OW") out.push("W", "OH" + s);
      else if (b === "AW") out.push("W", "AA" + s);
      else out.push(p);
    }
    // A glide right after a glide or next to the same sound adds nothing readable: "Y Y", "W W".
    return out.filter((p, i) => !((p === "Y" || p === "W") && (out[i + 1] === p || out[i - 1] === p)));
  }

  // Split into syllables: as many consonants as possible start the next syllable ("uh-STEEP"), but a
  // short stressed-style vowel (a, e, i, u) keeps one, so "tub-AR" rather than "tu-BAR".
  function syllables(ph) {
    const vi = ph.map((p, i) => isV(p) ? i : -1).filter(i => i >= 0);
    if (!vi.length) return [{ on: ph, v: null, co: [] }];
    const syl = vi.map(i => ({ on: [], v: ph[i], co: [] }));
    syl[0].on = ph.slice(0, vi[0]);
    syl[syl.length - 1].co = ph.slice(vi[vi.length - 1] + 1);
    for (let k = 0; k < vi.length - 1; k++) {
      const c = ph.slice(vi[k] + 1, vi[k + 1]);
      let split = c.length;
      for (let j = 0; j <= c.length; j++) if (okOnset(c.slice(j))) { split = j; break; }
      const v = syl[k].v, lax = LAX.has(base(v)) && !(base(v) === "AH" && /0/.test(v));
      if (split === 0 && c.length && lax && c[0] !== "Y" && c[0] !== "W") split = 1;
      syl[k].co = c.slice(0, split); syl[k + 1].on = c.slice(split);
    }
    return syl;
  }

  const CONS = { B: "b", D: "d", DH: "th", F: "f", G: "g", HH: "h", K: "k", L: "l", M: "m", N: "n", NG: "ng", P: "p", R: "r",
    S: "s", SH: "sh", T: "t", TH: "th", V: "v", W: "w", Y: "y", Z: "z", ZH: "zh", CH: "ch", JH: "j" };
  function vowel(b, open, stressed) {
    switch (b) {
      case "AA": return "ah";
      case "AE": return open ? "ah" : "a";
      case "AH": return open || stressed ? (open ? "uh" : "u") : "u";
      case "AO": return "aw";
      case "EH": return open ? "eh" : "e";
      case "ER": return "er";
      case "IH": return open ? "ih" : "i";
      case "IY": return "ee";
      case "UH": return "oo";
      case "UW": return "oo";
      case "OH": return "oh";
      default: return b.toLowerCase();
    }
  }
  const RV = { AA: "ar", AE: "arr", EH: "air", IH: "eer", IY: "eer", UH: "oor", UW: "oor", AO: "or", OH: "ore", AH: "ur" };
  function spellSyl(s) {
    let on = s.on.map(c => CONS[c] || c.toLowerCase()).join("");
    if (!s.v) return on;
    const coda = s.co.filter((c, i) => !(c === "HH" && i === 0)); // a reversed "h" is just breath
    const b = base(s.v), v = vowel(b, !coda.length, /1/.test(s.v));
    if (on.endsWith("g") && !on.endsWith("ng") && /^[eiy]/.test(v)) on += "h";      // "ghee", not "gee"
    let co = coda.map(c => CONS[c] || c.toLowerCase()).join("");
    // A vowel before an "r" reads wrong with the plain spelling ("e" + "r" looks like "er"), so spell the pair.
    if (coda[0] === "R" && RV[b]) return on + RV[b] + co.slice(1);
    if ((coda[0] === "W" || coda[0] === "Y") && v.endsWith(co[0])) co = co.slice(1); // "zraw", not "zraww"
    return on + v + co;
  }
  function spellWord(ph) {
    const syl = syllables(reverseWord(ph));
    const stressAt = syl.length > 1 ? syl.findIndex(s => s.v && /1/.test(s.v)) : -1;
    return syl.map((s, i) => { const t = spellSyl(s); return i === stressAt ? t.toUpperCase() : t; }).join("-");
  }

  // ---------- Fallback when a word isn't in the dictionary: rough spelling-to-sound rules ----------
  const RULES = [
    [/^tch/, ["CH"]], [/^ch/, ["CH"]], [/^sh/, ["SH"]], [/^th/, ["TH"]], [/^ph/, ["F"]], [/^ck/, ["K"]], [/^ng/, ["NG"]],
    [/^qu/, ["K", "W"]], [/^wh/, ["W"]], [/^gh/, ["G"]], [/^x/, ["K", "S"]], [/^dg/, ["JH"]],
    [/^c(?=[eiy])/, ["S"]], [/^c/, ["K"]], [/^g(?=[ei])/, ["G"]], [/^j/, ["JH"]],
    [/^eau/, ["OW1"]], [/^ee/, ["IY1"]], [/^ea/, ["IY1"]], [/^oo/, ["UW1"]], [/^ou/, ["AW1"]], [/^ow$/, ["OW1"]], [/^ow/, ["AW1"]],
    [/^oi/, ["OY1"]], [/^oy/, ["OY1"]], [/^ai/, ["EY1"]], [/^ay/, ["EY1"]], [/^au/, ["AO1"]], [/^aw/, ["AO1"]], [/^oa/, ["OW1"]],
    [/^ie$/, ["IY1"]], [/^ie/, ["IY1"]], [/^ei/, ["EY1"]], [/^ey$/, ["IY1"]], [/^ue/, ["UW1"]], [/^ui/, ["UW1"]],
    [/^a(?=[bcdfgklmnpstvz]e$)/, ["EY1"]], [/^i(?=[bcdfgklmnpstvz]e$)/, ["AY1"]], [/^o(?=[bcdfgklmnpstvz]e$)/, ["OW1"]], [/^u(?=[bcdfgklmnpstvz]e$)/, ["UW1"]],
    [/^e$/, []], [/^y$/, ["IY1"]], [/^y(?=[aeiou])/, ["Y"]], [/^y/, ["IH1"]],
    [/^a/, ["AE1"]], [/^e/, ["EH1"]], [/^i/, ["IH1"]], [/^o/, ["AA1"]], [/^u/, ["AH1"]],
    [/^b/, ["B"]], [/^d/, ["D"]], [/^f/, ["F"]], [/^g/, ["G"]], [/^h/, ["HH"]], [/^k/, ["K"]], [/^l/, ["L"]], [/^m/, ["M"]],
    [/^n/, ["N"]], [/^p/, ["P"]], [/^r/, ["R"]], [/^s/, ["S"]], [/^t/, ["T"]], [/^v/, ["V"]], [/^w/, ["W"]], [/^z/, ["Z"]],
  ];
  function guessPhones(word) {
    let w = word.toLowerCase().replace(/[^a-z]/g, ""), out = [];
    w = w.replace(/(.)\1/g, "$1"); // doubled letters sound once
    while (w) {
      const r = RULES.find(([re]) => re.test(w));
      if (!r) { w = w.slice(1); continue; }
      out.push(...r[1]); w = w.replace(r[0], "");
    }
    // Only the first vowel keeps the stress.
    let seen = false;
    return out.map(p => { if (!/\d/.test(p)) return p; const q = p.replace(/\d/, seen ? "0" : "1"); seen = true; return q; });
  }

  // ---------- Numbers to words, so "Route 66" and "Apollo 13" can be spoken ----------
  const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  function numWords(n) {
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
    if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " + numWords(n % 100) : "");
    if (n < 10000 && n % 1000 && n >= 1100 && n < 2000 || (n >= 2010 && n < 2100)) return numWords(Math.floor(n / 100)) + " " + (n % 100 < 10 ? "oh " + ONES[n % 100] : numWords(n % 100));
    if (n < 1000000) return numWords(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? " " + numWords(n % 1000) : "");
    return String(n);
  }
  function words(text) {
    return String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/&/g, " and ").replace(/\d+/g, d => " " + numWords(+d) + " ")
      .split(/[^a-z']+/).map(w => w.replace(/^'+|'+$/g, "")).filter(Boolean);
  }

  // Names and newer words the CMU dictionary doesn't have.
  const EXTRA = {
    "pompeii": "P AA0 M P EY1", "czechia": "CH EH1 K IY0 AH0", "angkor": "AE1 NG K AO2 R", "machu": "M AA1 CH UW0",
    "trevi": "T R EH1 V IY0", "redeemer": "R IH0 D IY1 M ER0", "dogg": "D AO1 G", "lizzo": "L IH1 Z OW0",
    "elon": "IY1 L AA0 N", "bezos": "B EY1 Z OW0 S", "kanye": "K AA1 N Y EY0", "cardi": "K AA1 R D IY0",
    "doja": "D OW1 JH AH0", "usain": "Y UW0 S EY1 N", "cena": "S IY1 N AH0", "eilish": "AY1 L IH0 SH",
    "minaj": "M IH0 N AA1 ZH", "gosling": "G AA1 Z L IH0 NG", "tutankhamun": "T UW2 T AE0 NG K AA1 M AH0 N", "messi": "M EH1 S IY0",
    "timothee": "T IH1 M AH0 TH IY0", "chalamet": "SH AE1 L AH0 M EY2", "moana": "M OW0 AA1 N AH0", "mulan": "M UW1 L AA0 N",
    "chucky": "CH AH1 K IY0", "schrute": "SH R UW1 T", "tigger": "T IH1 G ER0", "tweety": "T W IY1 T IY0",
    "krabs": "K R AE1 B Z", "peppa": "P EH1 P AH0", "chewbacca": "CH UW0 B AA1 K AH0", "weasley": "W IY1 Z L IY0",
    "mufasa": "M UW0 F AA1 S AH0", "pikachu": "P IY1 K AH0 CH UW2", "wonka": "W AA1 NG K AH0", "cruella": "K R UW0 EH1 L AH0",
    "vil": "V IH1 L", "skellington": "S K EH1 L IH0 NG T AH0 N", "pumbaa": "P UW1 M B AA0", "obi": "OW1 B IY0",
    "encanto": "EH0 N K AA1 N T OW0", "icarly": "AY1 K AA1 R L IY0", "zootopia": "Z UW0 T OW1 P IY0 AH0", "mandalorian": "M AE2 N D AH0 L AO1 R IY0 AH0 N",
    "weeknd": "W IY1 K EH0 N D", "ymca": "W AY1 EH1 M S IY1 EY1", "weezer": "W IY1 Z ER0", "dmc": "D IY1 EH1 M S IY1",
    "fugees": "F UW1 JH IY0 Z", "kidz": "K IH1 D Z", "shania": "SH AH0 N AY1 AH0", "def": "D EH1 F",
    "ii": "T UW1", "syne": "S AY1 N", "despacito": "D EH2 S P AH0 S IY1 T OW0", "cheez": "CH IY1 Z",
    "eggo": "EH1 G OW0", "froot": "F R UW1 T", "cap'n": "K AE1 P AH0 N", "tiktok": "T IH1 K T AA2 K",
    "venmo": "V EH1 N M OW0", "jenga": "JH EH1 NG G AH0", "febreze": "F AH0 B R IY1 Z", "ziploc": "Z IH1 P L AA2 K",
    "krispy": "K R IH1 S P IY0", "kreme": "K R IY1 M", "agen": "AH0 G EH1 N", "mahomes": "M AH0 HH OW1 M Z",
    "tetris": "T EH1 T R IH0 S", "metroid": "M EH1 T R OY0 D", "frogger": "F R AA1 G ER0", "splatoon": "S P L AE0 T UW1 N",
    "spyro": "S P AY1 R OW0", "wordle": "W ER1 D AH0 L", "flappy": "F L AE1 P IY0", "kart": "K AA1 R T",
    "narwhal": "N AA1 R W AA0 L", "toucan": "T UW1 K AE0 N", "wildebeest": "W IH1 L D AH0 B IY2 S T", "capybara": "K AE2 P IY0 B AA1 R AH0",
    "pterodactyl": "T EH2 R AH0 D AE1 K T AH0 L", "smoothie": "S M UW1 DH IY0", "ramen": "R AA1 M AH0 N", "paella": "P AY0 EY1 AH0",
    "s'mores": "S M AO1 R Z", "bruschetta": "B R UW0 SH EH1 T AH0", "chimichanga": "CH IH2 M IY0 CH AA1 NG G AH0", "quesadilla": "K EY2 S AH0 D IY1 AH0",
    "tapioca": "T AE2 P IY0 OW1 K AH0", "meringue": "M ER0 AE1 NG", "sharpener": "SH AA1 R P AH0 N ER0", "dreidel": "D R EY1 D AH0 L",
    "oktoberfest": "AA0 K T OW1 B ER0 F EH2 S T", "o'lantern": "AH0 L AE1 N T ER0 N", "yahtzee": "Y AA1 T S IY0", "libs": "L IH1 B Z",
    "nerf": "N ER1 F", "sudoku": "S UW0 D OW1 K UW0", "pictionary": "P IH1 K SH AH0 N EH2 R IY0", "tamagotchi": "T AA2 M AH0 G AA1 CH IY0",
    "appetit": "AE2 P AH0 T IY1", "hakuna": "HH AA0 K UW1 N AA0", "bibbidi": "B IH1 B IH0 D IY0", "bobbidi": "B AA1 B IH0 D IY0",
    "peasy": "P IY1 Z IY0", "squeezy": "S K W IY1 Z IY0", "dokie": "D OW1 K IY0", "artichokie": "AA1 R T IH0 CH OW2 K IY0",
    "livin": "L IH1 V IH0 N", "believin": "B IH0 L IY1 V IH0 N", "cheeto": "CH IY1 T OW0", "twizzler": "T W IH1 Z L ER0", "hatchimal": "HH AE1 CH IH0 M AH0 L"
  };

  // Pronunciation of one word: the dictionary, then a possessive ("shepherd's"), then a compound made of
  // two dictionary words ("seahorse", "goosebumps"), then the spelling rules.
  function phonesOf(w, lookup) {
    const own = EXTRA[w]; if (own) return own.split(" ");
    if (!lookup) return guessPhones(w);
    let p = lookup(w) || lookup(w.replace(/'/g, ""));
    if (p) return p;
    if (/'s$/.test(w) && (p = phonesOf(w.slice(0, -2), lookup))) return [...p, "Z"];
    if (/[^s]s$/.test(w) && (p = lookup(w.slice(0, -1)) || EXTRA[w.slice(0, -1)]?.split(" "))) return [...p, /[PTKF]$/.test(p[p.length - 1]) ? "S" : "Z"];
    if (/z$/.test(w) && (p = lookup(w.slice(0, -1) + "s"))) return p;
    for (let i = 3; i <= w.length - 3; i++) {
      const a = lookup(w.slice(0, i)), b = a && lookup(w.slice(i));
      if (a && b) return [...a, ...b.map(x => x.replace(/1/, "2"))];
    }
    return guessPhones(w);
  }
  // lookup(word) returns an array of ARPAbet phonemes (with stress digits) or null.
  function clue(text, lookup) {
    const ws = words(text);
    if (!ws.length) return "";
    return ws.map(w => phonesOf(w, lookup)).reverse().map(spellWord).join(" ");
  }

  // Packed dictionary (src/lexicon.js) reader: "\nword codes\n" lines, one character per phoneme.
  function packedLookup(LEX, SYMBOLS, CHARS) {
    const map = {}; for (let i = 0; i < CHARS.length; i++) map[CHARS[i]] = SYMBOLS[i];
    return w => {
      const k = LEX.indexOf("\n" + w + " "); if (k < 0) return null;
      const s = k + w.length + 2, e = LEX.indexOf("\n", s);
      return [...LEX.slice(s, e)].map(c => map[c]);
    };
  }

  // True when a word's sound comes from the spelling rules (no dictionary entry or compound split).
  const isGuess = (w, lookup) => { const g = guessPhones(w); const p = phonesOf(w, lookup); return p.join() === g.join() && !EXTRA[w] && !lookup(w); };
  root.Gib = { clue, isGuess, words, guessPhones, spellWord, packedLookup };
})(typeof globalThis !== "undefined" ? globalThis : self);
