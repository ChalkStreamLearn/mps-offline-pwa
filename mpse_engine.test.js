/* Tests for partial segmentation in mpse_engine.js.
 * Run from the repo root (next to mpse_engine.js):  node --test mpse_engine.test.js
 * No dependencies; uses the built-in node:test runner.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { spaceMyanmarText } = require("./mpse_engine.js");

// The starter dictionary from engine_dictionary.js, passed explicitly so
// these tests do not depend on the dictionary file being present.
const WORDS = ["ကျွန်တော်", "ဒီနေ့", "ရုံးကို", "သွားခဲ့တယ်"];
const space = (input, words = WORDS) => spaceMyanmarText(input, words);

test("fixture sentence is fully segmented", () => {
  const result = space("ကျွန်တော်ဒီနေ့ရုံးကိုသွားခဲ့တယ်။");
  assert.equal(result.text, "ကျွန်တော် ဒီနေ့ ရုံးကို သွားခဲ့တယ်။");
  assert.equal(result.uncertainBoundaries.length, 0);
  assert.equal(result.spacesAdded.length, 3);
  for (const index of result.spacesAdded) assert.equal(result.text[index], " ");
});

test("partial: known prefix separated, unknown remainder intact", () => {
  const result = space("ကျွန်တော်ကျောင်းကိုသွားတယ်။");
  assert.equal(result.text, "ကျွန်တော် ကျောင်းကိုသွားတယ်။");
  assert.equal(result.spacesAdded.length, 1);
  assert.equal(result.uncertainBoundaries.length, 1);
  assert.equal(result.uncertainBoundaries[0].reason, "unknown");
  const span = result.uncertainBoundaries[0];
  assert.equal(
    "ကျွန်တော်ကျောင်းကိုသွားတယ်။".slice(span.start, span.end),
    "ကျောင်းကိုသွားတယ်"
  );
});

test("partial: unknown span in the middle stays in one chunk", () => {
  const result = space("ဒီနေ့ကျောင်းရုံးကို");
  assert.equal(result.text, "ဒီနေ့ ကျောင်း ရုံးကို");
  assert.equal(result.uncertainBoundaries.length, 1);
  assert.equal(result.uncertainBoundaries[0].reason, "unknown");
});

test("unknown only: text unchanged, reported uncertain", () => {
  const result = space("ကျောင်းသားများ");
  assert.equal(result.text, "ကျောင်းသားများ");
  assert.equal(result.spacesAdded.length, 0);
  assert.equal(result.uncertainBoundaries.length, 1);
});

test("already-spaced fixture sentence is idempotent", () => {
  const once = space("ကျွန်တော်ဒီနေ့ရုံးကိုသွားခဲ့တယ်။").text;
  const twice = space(once);
  assert.equal(twice.text, once);
  assert.equal(twice.spacesAdded.length, 0);
  // Partial output is idempotent too.
  const partial = space("ကျွန်တော်ကျောင်းကိုသွားတယ်။").text;
  assert.equal(space(partial).text, partial);
});

test("punctuation ၊ and ။ are preserved", () => {
  const result = space("ကျွန်တော်ဒီနေ့၊ရုံးကိုသွားခဲ့တယ်။");
  assert.equal(result.text, "ကျွန်တော် ဒီနေ့၊ရုံးကို သွားခဲ့တယ်။");
  assert.equal(result.punctuationOk, true);
});

test("English and digits are preserved", () => {
  assert.equal(
    space("Word 123 ကျွန်တော်ဒီနေ့").text,
    "Word 123 ကျွန်တော် ဒီနေ့"
  );
  assert.equal(space("Wordကျွန်တော်ဒီနေ့").text, "Wordကျွန်တော် ဒီနေ့");
  assert.equal(space("hello 42").text, "hello 42");
});

test("line breaks are preserved", () => {
  assert.equal(
    space("ကျွန်တော်ဒီနေ့\nရုံးကိုသွားခဲ့တယ်").text,
    "ကျွန်တော် ဒီနေ့\nရုံးကို သွားခဲ့တယ်"
  );
});

test("empty input", () => {
  const result = space("");
  assert.equal(result.text, "");
  assert.deepEqual(result.spacesAdded, []);
  assert.deepEqual(result.uncertainBoundaries, []);
});

test("ambiguity: longer known word wins instead of refusing", () => {
  const result = space("ကျောင်းအုပ်", ["ကျောင်း", "အုပ်", "ကျောင်းအုပ်"]);
  assert.equal(result.text, "ကျောင်းအုပ်");
  assert.equal(result.uncertainBoundaries.length, 0);
});

test("ambiguity: equal-scoring split is chosen deterministically and flagged", () => {
  const result = space("ကကကကက", ["ကကက", "ကက"]);
  assert.equal(result.text, "ကကက ကက");
  assert.ok(result.uncertainBoundaries.some((span) => span.reason === "ambiguous"));
});

test("non-whitespace characters are never changed", () => {
  const samples = [
    "ကျွန်တော်ဒီနေ့ရုံးကိုသွားခဲ့တယ်။",
    "ကျွန်တော်ကျောင်းကိုသွားတယ်။",
    "ဒီနေ့ကျောင်းရုံးကို၊ Word 123",
    "ကျောင်းသားများ",
    "",
  ];
  for (const sample of samples) {
    const result = space(sample);
    assert.equal(result.preservationOk, true);
    assert.equal(
      result.text.replace(/[\s\u200b]/gu, ""),
      sample.replace(/[\s\u200b]/gu, "")
    );
  }
});
