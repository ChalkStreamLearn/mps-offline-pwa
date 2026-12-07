/* Conservative dictionary segmenter for the offline PWA.
 * The starter dictionary is experimental and is not a production language model.
 */

const ENGINE_NAME = "mpse-dictionary";
const ENGINE_VERSION = "0.2.0-experimental";
const DEFAULT_WORDS =
  typeof module !== "undefined" && module.exports
    ? require("./engine_dictionary.js").words
    : window.MPSE_DICTIONARY.words;

function isMyanmarWordCharacter(character) {
  const code = character.codePointAt(0);
  const inMyanmarBlock =
    (code >= 0x1000 && code <= 0x109f) ||
    (code >= 0xa9e0 && code <= 0xa9ff) ||
    (code >= 0xaa60 && code <= 0xaadf);
  return inMyanmarBlock && code !== 0x104a && code !== 0x104b;
}

function removeWhitespace(text) {
  return text.replace(/[\s\u200b]/gu, "");
}

function punctuationOnly(text) {
  return Array.from(text).filter((character) => /\p{P}/u.test(character)).join("");
}

function buildTrie(words) {
  const root = { next: new Map(), terminal: false };
  for (const word of words) {
    if (typeof word !== "string" || !word || /\s/u.test(word)) continue;
    let node = root;
    for (const character of Array.from(word)) {
      if (!node.next.has(character)) {
        node.next.set(character, { next: new Map(), terminal: false });
      }
      node = node.next.get(character);
    }
    node.terminal = true;
  }
  return root;
}

function segmentRun(text, trie) {
  const characters = Array.from(text);
  const paths = Array(characters.length + 1);
  paths[characters.length] = [[]];

  for (let start = characters.length - 1; start >= 0; start -= 1) {
    const matches = [];
    let node = trie;

    for (let end = start; end < characters.length; end += 1) {
      node = node.next.get(characters[end]);
      if (!node) break;
      if (node.terminal) matches.push(end + 1);
    }

    const candidates = [];
    for (const end of matches) {
      for (const tail of paths[end] || []) {
        const path = [characters.slice(start, end).join(""), ...tail];
        if (!candidates.some((candidate) => candidate.join("\u0000") === path.join("\u0000"))) {
          candidates.push(path);
          if (candidates.length === 2) break;
        }
      }
      if (candidates.length === 2) break;
    }
    paths[start] = candidates;
  }

  if (paths[0].length === 1) return { words: paths[0][0], reason: null };
  return {
    words: null,
    reason: paths[0].length > 1 ? "ambiguous" : "unknown",
  };
}

function spaceMyanmarText(value, dictionary = DEFAULT_WORDS) {
  const input = String(value ?? "");
  const trie = buildTrie(dictionary);
  const spacesAdded = [];
  const uncertainBoundaries = [];
  let output = "";
  let run = "";
  let inputOffset = 0;

  function flushRun() {
    if (!run) return;

    const segmented = segmentRun(run, trie);
    if (segmented.words) {
      for (let index = 0; index < segmented.words.length; index += 1) {
        if (index > 0) {
          spacesAdded.push(output.length);
          output += " ";
        }
        output += segmented.words[index];
      }
    } else {
      uncertainBoundaries.push({
        start: inputOffset - run.length,
        end: inputOffset,
        reason: segmented.reason,
      });
      output += run;
    }
    run = "";
  }

  for (const character of input) {
    if (isMyanmarWordCharacter(character)) {
      run += character;
    } else {
      flushRun();
      output += character;
    }
    inputOffset += character.length;
  }
  flushRun();

  const preservationOk = removeWhitespace(input) === removeWhitespace(output);
  const punctuationOk = punctuationOnly(input) === punctuationOnly(output);
  if (!preservationOk || !punctuationOk) output = input;

  const warning =
    "စမ်းသပ်အဆင့် dictionary ဖြစ်ပြီး စကားလုံးစာရင်းမှာ အလွန်ကန့်သတ်ထားသည်။ ရလဒ်ကို ကူးမီ လူကိုယ်တိုင် စစ်ဆေးပါ။";

  return {
    text: output,
    engineAttached: true,
    warning,
    spacesAdded,
    uncertainBoundaries,
    preservationOk,
    punctuationOk,
    charsChanged: [],
  };
}

if (typeof window !== "undefined") {
  window.spaceMyanmarText = spaceMyanmarText;
  window.MPSEngine = { name: ENGINE_NAME, version: ENGINE_VERSION, spaceMyanmarText };
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { spaceMyanmarText, ENGINE_NAME, ENGINE_VERSION };
}
