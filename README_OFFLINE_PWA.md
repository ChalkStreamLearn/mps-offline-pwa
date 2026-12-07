# MPSE Offline iPhone PWA

Standalone iPhone Safari app for local Myanmar spacing suggestions. Text processing is in JavaScript on the iPhone. There is no backend, text upload, analytics, external font, or user-text storage.

## Important engine limitation

The current engine is an **experimental dictionary segmenter**, not a production Myanmar language model. The checked-in starter words come from one synthetic example in `corpus_tool/tests/test_api.py`. Local JSONL exports were empty when checked, so there is no approved corpus from which to learn or validate more words.

The engine only inserts spaces when the entire unspaced Myanmar run has exactly one segmentation using its local dictionary. Unknown or ambiguous runs are left unchanged and flagged for review. Review every proposed result before copying it back. Add words only after human review; run the tests after changing the lexicon in `engine_dictionary.js`.

## First install and offline use

Safari requires a secure HTTPS origin for service workers. A genuinely first-ever PWA launch on a fresh iPhone with no prior file transfer or network is not supported by Safari. The supported workflow is:

1. Publish or serve **only this `offline_pwa/` static folder** at a trusted HTTPS URL. Do not expose the Corpus Tool or its database.
2. On iPhone Safari, open that URL while online and wait for the page to finish loading and service-worker registration to complete.
3. Use Share → **Add to Home Screen**, then open the installed icon once.
4. Turn on Airplane Mode and reopen the Home Screen app. Confirm the UI and spacing engine load.
5. After that, the static app and text processing work without a network connection. The app does not send text requests; the service worker serves cached files and blocks uncached same-origin requests.

If the initial cache install fails, the service worker install fails rather than reporting a false offline success. Reopen the HTTPS URL online and retry.

## Use

1. Copy text from Pages, Notes, or another iPhone app.
2. Paste into the input field (the Paste button may require Safari permission; manual long-press → Paste is supported).
3. Tap **Spacing အကြံပြုရန်** and review the result and all warnings.
4. Copy the result and paste it into the original app.

The PWA cannot directly edit another app's text. **Input text is not stored**; clearing or closing the page loses it. Copy/export anything needed before leaving. If an older version left a saved draft in Safari storage, the app offers a separate button to remove that old draft.

## Tests

From the workspace root:

```sh
node offline_pwa/tests/engine_test.js
node offline_pwa/tests/validation_test.js
```

Tests cover the existing fixture, unknown and ambiguous input, punctuation, and non-whitespace character preservation. They do not establish broad Myanmar spacing accuracy or replace iPhone/Safari testing.

## Updating

Update the static files at the HTTPS origin. Increment `CACHE_NAME` in `service-worker.js` for a release so the next successful install precaches the new asset set. Then open the app online once and repeat the Airplane Mode check.
