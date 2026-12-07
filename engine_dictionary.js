const MPSE_DICTIONARY = {
  version: "0.1.0-experimental",
  provenance:
    "Synthetic sentence fixture in corpus_tool/tests/test_api.py; not a reviewed production lexicon.",
  words: ["ကျွန်တော်", "ဒီနေ့", "ရုံးကို", "သွားခဲ့တယ်"],
};

if (typeof window !== "undefined") window.MPSE_DICTIONARY = MPSE_DICTIONARY;
if (typeof module !== "undefined" && module.exports) module.exports = MPSE_DICTIONARY;
