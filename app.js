const els = {
  input: document.getElementById("input-text"),
  output: document.getElementById("output-text"),
  btnSpace: document.getElementById("btn-space"),
  btnCopy: document.getElementById("btn-copy"),
  btnUndo: document.getElementById("btn-undo"),
  btnClear: document.getElementById("btn-clear"),
  btnPaste: document.getElementById("btn-paste"),
  status: document.getElementById("status"),
  engineWarning: document.getElementById("engine-warning"),
  review: document.getElementById("review"),
  preservation: document.getElementById("preservation"),
  punctuation: document.getElementById("punctuation"),
  charCount: document.getElementById("char-count"),
  spaceCount: document.getElementById("space-count"),
  legacyDraft: document.getElementById("legacy-draft"),
  btnClearLegacyDraft: document.getElementById("btn-clear-legacy-draft"),
};

const LEGACY_DRAFT_KEY = "mpse_pwa_draft";
let originalText = "";

function setStatus(message, kind = "info") {
  els.status.textContent = message;
  els.status.className = `status ${kind}`;
}

function countSpaces(text) {
  return (text.match(/\s/g) || []).length;
}

function updateMetrics(text) {
  els.charCount.textContent = Array.from(text).length;
  els.spaceCount.textContent = countSpaces(text);
}

function setBadge(element, valid, label) {
  element.textContent = `${label}: ${valid ? "✓" : "✗"}`;
  element.className = `badge ${valid ? "good" : "bad"}`;
}

async function doPaste() {
  if (!navigator.clipboard?.readText) {
    setStatus(
      "Clipboard ကို Safari က ခွင့်မပြုပါ။ စာသားနေရာကို ဖိထားပြီး Paste ကိုရွေးပါ။",
      "warn"
    );
    els.input.focus();
    return;
  }

  try {
    els.input.value = await navigator.clipboard.readText();
    updateMetrics(els.input.value);
    setStatus("Clipboard မှ စာသားထည့်ပြီးပါပြီ။", "ok");
  } catch {
    setStatus(
      "Clipboard ဖတ်ခွင့်မရပါ။ စာသားနေရာကို ဖိထားပြီး Paste ကိုရွေးပါ။",
      "warn"
    );
    els.input.focus();
  }
}

async function doCopy() {
  const text = els.output.value;
  if (!text) {
    setStatus("ကူးယူရန် ရလဒ်မရှိသေးပါ။", "warn");
    return;
  }

  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(text);
    setStatus("ရလဒ်ကို Clipboard သို့ ကူးပြီးပါပြီ။", "ok");
  } catch {
    els.output.focus();
    els.output.select();
    els.output.setSelectionRange(0, els.output.value.length);
    setStatus("ရလဒ်ကို ရွေးထားပါပြီ။ ဖိထားပြီး Copy ကိုရွေးပါ။", "warn");
  }
}

function doSpace() {
  const input = els.input.value;
  if (!input.trim()) {
    setStatus("အရင်ဆုံး မြန်မာစာကို ထည့်ပါ။", "warn");
    return;
  }

  originalText = input;
  const result = spaceMyanmarText(input);
  els.output.value = result.preservationOk ? result.text : input;
  updateMetrics(els.output.value);

  setBadge(els.preservation, result.preservationOk, "စာလုံးမပြောင်း");
  setBadge(els.punctuation, result.punctuationOk, "ပုဒ်ဖြတ်မပြောင်း");
  els.engineWarning.textContent = result.warning || "";
  els.engineWarning.hidden = !result.warning;

  const reviewCount = result.uncertainBoundaries.length;
  els.review.textContent = reviewCount
    ? `မသေချာ၍ မပြင်ထားသော မြန်မာစာအပိုင်း ${reviewCount} ခုရှိသည်။ မူရင်းနှင့် ရလဒ်ကို ပြန်စစ်ပါ။`
    : "မသေချာသော boundary မတွေ့ပါ။ စမ်းသပ်အဆင့် dictionary ဖြစ်သဖြင့် ရလဒ်ကို အမြဲပြန်စစ်ပါ။";

  if (!result.preservationOk || !result.punctuationOk) {
    setStatus("ထိန်းသိမ်းမှုစစ်ဆေးချက် မအောင်မြင်ပါ။ ရလဒ်ကို မူရင်းအတိုင်းထားသည်။", "error");
  } else if (reviewCount) {
    setStatus("အချို့နေရာများ မသေချာပါ။ ထည့်ထားသော spacing ကို ပြန်စစ်ပါ။", "warn");
  } else {
    setStatus("စမ်းသပ်အဆင့် spacing ပြီးပါပြီ။ ကူးမီ ရလဒ်ကို စစ်ဆေးပါ။", "ok");
  }
}

function doUndo() {
  if (!originalText) {
    setStatus("ပြန်ယူရန် မူရင်းစာသား မရှိသေးပါ။", "warn");
    return;
  }

  els.input.value = originalText;
  els.output.value = "";
  els.review.textContent = "";
  els.engineWarning.hidden = true;
  updateMetrics(els.input.value);
  originalText = "";
  setStatus("မူရင်းစာသားကို ပြန်ထားပါပြီ။", "ok");
}

function doClear() {
  els.input.value = "";
  els.output.value = "";
  originalText = "";
  els.review.textContent = "";
  els.engineWarning.hidden = true;
  updateMetrics("");
  setStatus("စာသားများကို ရှင်းပြီးပါပြီ။", "ok");
}

function checkLegacyDraft() {
  try {
    els.legacyDraft.hidden = localStorage.getItem(LEGACY_DRAFT_KEY) === null;
  } catch {
    els.legacyDraft.hidden = false;
    els.legacyDraft.textContent =
      "အရင်ဗားရှင်းမှ စာသားကျန်ရှိ/မရှိ စစ်ဆေးမရပါ။ Safari website data ကို စစ်ဆေးပါ။";
    els.btnClearLegacyDraft.hidden = true;
  }
}

function clearLegacyDraft() {
  if (!confirm("အရင် MPSE ဗားရှင်းက သိမ်းထားခဲ့သော draft ကို ဖယ်ရှားမလား?")) return;
  try {
    localStorage.removeItem(LEGACY_DRAFT_KEY);
    els.legacyDraft.hidden = true;
    setStatus("အရင်ဗားရှင်းမှ သိမ်းထားသော draft ကို ဖယ်ရှားပြီးပါပြီ။", "ok");
  } catch {
    setStatus("အရင် draft ကို ဖယ်ရှားမရပါ။ Safari website data ကို ကိုယ်တိုင်ရှင်းပါ။", "error");
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    setStatus(
      "Offline သုံးရန် Safari ၏ ယုံကြည်ရသော HTTPS လိပ်စာမှ ပထမဆုံးဖွင့်ရပါမည်။",
      "error"
    );
    return;
  }

  navigator.serviceWorker
    .register("./service-worker.js", { scope: "./" })
    .then(() => {
      setStatus("အဆင်သင့်ဖြစ်ပါပြီ။ ပထမဆုံးဖွင့်ပြီးနောက် Airplane Mode ဖြင့် စမ်းပါ။", "ok");
    })
    .catch(() => {
      setStatus(
        "Offline ဖိုင်များကို မှတ်ပုံတင်မရပါ။ HTTPS လိပ်စာနှင့် Safari setting ကို စစ်ပါ။",
        "error"
      );
    });
}

function init() {
  els.btnSpace.addEventListener("click", doSpace);
  els.btnCopy.addEventListener("click", doCopy);
  els.btnUndo.addEventListener("click", doUndo);
  els.btnClear.addEventListener("click", doClear);
  els.btnPaste.addEventListener("click", doPaste);
  els.btnClearLegacyDraft.addEventListener("click", clearLegacyDraft);
  els.input.addEventListener("input", () => updateMetrics(els.input.value));
  checkLegacyDraft();
  updateMetrics("");
  registerServiceWorker();
}

document.addEventListener("DOMContentLoaded", init);
