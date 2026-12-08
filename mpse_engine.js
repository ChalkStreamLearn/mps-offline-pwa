/* Conservative dictionary segmenter for the offline PWA.
 * The starter dictionary is experimental and is not a production language model.
 *
 * Partial segmentation: known dictionary spans are separated with spaces
 * even when the rest of a run is unknown. Unknown spans are preserved
 * unchanged and reported in uncertainBoundaries.
 */

const ENGINE_NAME = "mpse-dictionary";
const ENGINE_VERSION = "0.3.0-experimental";

function loadDefaultWords() {
  if (typeof module !== "undefined" && module.exports) {
    try {
      return require("./engine_dictionary.js").words || [];
    } catch {
      return [];
    }
  }
  if (typeof window !== "undefined" && window.MPSE_DICTIONARY) {
    return window.MPSE_DICTIONARY.words || [];
  }
  return [];
}

const DEFAULT_WORDS = loadDefaultWords();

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
  for (const word of words || []) {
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

/*
 * Segment one Myanmar run with dynamic programming and backpointers.
 *
 * Scoring, in order:
 *   1. maximise the number of characters covered by known dictionary words;
 *   2. minimise the number of known words (prefer longer known words);
 *   3. prefer a known word over an unknown character, then a longer step,
 *      so ties resolve deterministically instead of refusing to segment.
 *
 * A step is either a known dictionary word or a single unknown character.
 * Consecutive unknown characters are merged back into one chunk during
 * reconstruction, so an unknown span is never split internally and no
 * space is inserted inside it. Spaces are only inserted between chunks.
 *
 * Returns chunks: [{ text, known, start, end, ambiguous }] where start/end
 * are code-point indices into the run. `ambiguous` is true when another
 * segmentation scored exactly as well as the chosen one at that position.
 */
function segmentRun(text, trie) {
  const characters = Array.from(text);
  const length = characters.length;

  // best[i] describes the best segmentation of characters[i..].
  const best = new Array(length + 1);
  best[length] = { coverage: 0, words: 0, next: length, known: false, ambiguous: false };

  for (let start = length - 1; start >= 0; start -= 1) {
    const candidates = [];

    // Unknown single character: always available, so a run can always be
    // segmented partially instead of failing as a whole.
    candidates.push({
      coverage: best[start + 1].coverage,
      words: best[start + 1].words,
      next: start + 1,
      known: false,
      ambiguous: false,
    });

    // Known dictionary words starting here.
    let node = trie;
    for (let end = start; end < length; end += 1) {
      node = node.next.get(characters[end]);
      if (!node) break;
      if (node.terminal) {
        candidates.push({
          coverage: end + 1 - start + best[end + 1].coverage,
          words: 1 + best[end + 1].words,
          next: end + 1,
          known: true,
          ambiguous: false,
        });
      }
    }

    candidates.sort((a, b) => {
      if (b.coverage !== a.coverage) return b.coverage - a.coverage;
      if (a.words !== b.words) return a.words - b.words;
      if (a.known !== b.known) return a.known ? -1 : 1;
      return b.next - a.next;
    });

    const chosen = candidates[0];
    const tied = candidates.some(
      (candidate) =>
        candidate !== chosen &&
        candidate.coverage === chosen.coverage &&
        candidate.words === chosen.words &&
        (candidate.next !== chosen.next || candidate.known !== chosen.known)
    );
    best[start] = { ...chosen, ambiguous: tied };
  }

  const chunks = [];
  for (let index = 0; index < length; ) {
    const step = best[index];
    const chunkText = characters.slice(index, step.next).join("");
    const last = chunks[chunks.length - 1];
    if (!step.known && last && !last.known) {
      last.text += chunkText;
      last.end = step.next;
      last.ambiguous = last.ambiguous || step.ambiguous;
    } else {
      chunks.push({
        text: chunkText,
        known: step.known,
        start: index,
        end: step.next,
        ambiguous: step.ambiguous,
      });
    }
    index = step.next;
  }
  return chunks;
}

function spaceMyanmarText(value, dictionary = DEFAULT_WORDS) {
  const input = String(value ?? "");
  const trie = buildTrie(dictionary);
  let spacesAdded = [];
  const uncertainBoundaries = [];
  let output = "";
  let run = "";
  let inputOffset = 0;

  function flushRun() {
    if (!run) return;

    const runStart = inputOffset - run.length;
    // UTF-16 offset of each code-point index within the run, so reported
    // spans keep the same offset semantics as before.
    const offsets = [0];
    for (const character of run) offsets.push(offsets[offsets.length - 1] + character.length);

    const chunks = segmentRun(run, trie);
    chunks.forEach((chunk, index) => {
      if (index > 0) {
        spacesAdded.push(output.length);
        output += " ";
      }
      output += chunk.text;
      if (!chunk.known) {
        uncertainBoundaries.push({
          start: runStart + offsets[chunk.start],
          end: runStart + offsets[chunk.end],
          reason: "unknown",
        });
      } else if (chunk.ambiguous) {
        uncertainBoundaries.push({
          start: runStart + offsets[chunk.start],
          end: runStart + offsets[chunk.end],
          reason: "ambiguous",
        });
      }
    });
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
  if (!preservationOk || !punctuationOk) {
    output = input;
    spacesAdded = [];
  }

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
