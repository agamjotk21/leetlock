const sitesEl = document.getElementById("sites");
const minsEl = document.getElementById("mins");
const langEl = document.getElementById("lang");
const alwaysEl = document.getElementById("always");
const allowedEl = document.getElementById("allowed");
const statusEl = document.getElementById("saved");
const DEFAULT_ALWAYS_BLOCKED = ["youtube.com/shorts", "instagram.com/reel"];

const clean = (text) => [...new Set(
  text.split("\n")
    .map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/+$/, ""))
    .filter(Boolean)
)];

// What's currently saved. Anything that weakens it needs a solved problem first.
let saved = null;
// True once a problem has been solved on this page: edits are free until the next save.
let editPass = false;

function readForm() {
  const alwaysBlocked = clean(alwaysEl.value);
  // An entry can't be both: if it's always blocked, drop it from the unlockable list.
  const sites = clean(sitesEl.value).filter((s) => !alwaysBlocked.includes(s));
  const unlockMinutes = Math.max(1, Math.min(1440, parseInt(minsEl.value, 10) || 30));
  const allowed = clean(allowedEl.value);
  return { sites, alwaysBlocked, unlockMinutes, allowed };
}

// Returns a description of how `form` loosens the saved settings, or "" if it doesn't.
// While typing we only guard removals; unlock time and new allowed entries are checked at Save.
function loosening(form, { checkMinutes = true, checkAllowed = true } = {}) {
  const reasons = [];
  const stillBlocked = new Set([...form.sites, ...form.alwaysBlocked]);
  const removed = saved.sites.filter((s) => !stillBlocked.has(s));
  const removedAlways = saved.alwaysBlocked.filter((s) => !form.alwaysBlocked.includes(s));
  if (removed.length) reasons.push(`unblock ${removed.join(", ")}`);
  if (removedAlways.length) reasons.push(`remove ${removedAlways.join(", ")} from Always blocked`);
  if (checkMinutes && form.unlockMinutes > saved.unlockMinutes) {
    reasons.push(`raise the unlock time to ${form.unlockMinutes} min`);
  }
  const newlyAllowed = form.allowed.filter((s) => !saved.allowed.includes(s));
  if (checkAllowed && newlyAllowed.length) reasons.push(`always allow ${newlyAllowed.join(", ")}`);
  return reasons.join(" and ");
}

chrome.storage.sync.get(["sites", "unlockMinutes", "language", "alwaysBlocked", "allowed"]).then(
  ({ sites = [], unlockMinutes = 30, language = "javascript", alwaysBlocked = DEFAULT_ALWAYS_BLOCKED, allowed = [] }) => {
    saved = { sites, alwaysBlocked, unlockMinutes, allowed };
    allowedEl.value = allowed.join("\n");
    sitesEl.value = sites.join("\n");
    alwaysEl.value = alwaysBlocked.join("\n");
    minsEl.value = unlockMinutes;
    langEl.value = language;
    lastGood.set(sitesEl, sitesEl.value);
    lastGood.set(alwaysEl, alwaysEl.value);
    handleUnblockRequest();
  }
);

// The popup's "Unblock this site" opens options.html#unblock=<entry>.
function handleUnblockRequest() {
  const entry = new URLSearchParams(location.hash.slice(1)).get("unblock");
  history.replaceState(null, "", location.pathname);
  if (!entry || !saved.sites.includes(entry)) return;
  challenge(`unblock ${entry}`, () => {
    sitesEl.value = saved.sites.filter((s) => s !== entry).join("\n");
    commit();
  });
}

// ---------- Guard the lists as you type ----------

const lastGood = new Map();

for (const el of [sitesEl, alwaysEl]) {
  el.addEventListener("input", () => {
    if (!saved || editPass) return lastGood.set(el, el.value);
    const why = loosening(readForm(), { checkMinutes: false, checkAllowed: false });
    if (!why) return lastGood.set(el, el.value);

    // Undo the edit and ask for a solve. If solved, re-apply exactly what was typed.
    const attempted = el.value;
    const caret = el.selectionStart;
    el.value = lastGood.get(el);
    challenge(why, () => {
      el.value = attempted;
      lastGood.set(el, attempted);
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  });
}

// ---------- Save ----------

async function commit() {
  const form = readForm();
  await chrome.storage.sync.set({ ...form, language: langEl.value });
  saved = form;
  editPass = false;
  sitesEl.value = form.sites.join("\n");
  alwaysEl.value = form.alwaysBlocked.join("\n");
  allowedEl.value = form.allowed.join("\n");
  minsEl.value = form.unlockMinutes;
  lastGood.set(sitesEl, sitesEl.value);
  lastGood.set(alwaysEl, alwaysEl.value);
  flash("Saved ✓", "#16a34a");
}

document.getElementById("save").onclick = () => {
  if (!saved) return;
  const why = editPass ? "" : loosening(readForm());
  if (why) challenge(why, commit);
  else commit();
};

function flash(text, color) {
  statusEl.textContent = text;
  statusEl.style.color = color;
  setTimeout(() => (statusEl.textContent = ""), 2500);
}

// ---------- The challenge overlay ----------

let modal = null;

function challenge(why, onSolved) {
  if (modal) return;
  modal = document.createElement("div");
  modal.className = "challenge";
  const frame = document.createElement("iframe");
  const params = new URLSearchParams({ mode: "settings", reason: why, lang: langEl.value });
  frame.src = "challenge.html#" + params.toString();
  const cancel = document.createElement("button");
  cancel.className = "cancel";
  cancel.textContent = "Cancel";
  modal.append(frame, cancel);
  document.body.appendChild(modal);

  const close = () => {
    window.removeEventListener("message", onMessage);
    modal.remove();
    modal = null;
  };
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || !e.data || e.data.type !== "leetlock-solved") return;
    close();
    editPass = true;
    onSolved();
  };
  window.addEventListener("message", onMessage);
  cancel.onclick = () => {
    close();
    flash("Not changed. Solve the problem to remove blocks.", "#dc2626");
  };
}
