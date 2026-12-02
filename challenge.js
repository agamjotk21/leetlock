// Runs inside a sandboxed extension page (no chrome.* APIs, eval allowed).
const params = new URLSearchParams(location.hash.slice(1));
if (params.get("mode") === "settings") {
  const lock = document.querySelector(".lock");
  lock.textContent = "🔒 To ";
  const what = document.createElement("b");
  what.textContent = params.get("reason") || "change your settings";
  lock.append(what, ", solve this first.");
} else {
  document.getElementById("site").textContent = params.get("site") || "This site";
  document.getElementById("mins").textContent = params.get("minutes") || "30";

  // Buttons for your Always allowed entries on this site (e.g. a YouTube channel).
  // Clicking sends only the button's index; the page looks up the real URL itself.
  let offered = [];
  try { offered = JSON.parse(params.get("shortcuts") || "[]"); } catch {}
  if (offered.length) {
    const list = document.getElementById("sc-list");
    offered.forEach((label, index) => {
      const b = document.createElement("button");
      b.textContent = `${label} →`;
      b.onclick = () => parent.postMessage({ type: "leetlock-go", index }, "*");
      list.appendChild(b);
    });
    document.getElementById("shortcuts").hidden = false;
  }
}

const $ = (id) => document.getElementById(id);
const code = $("code");
const out = $("out");
const langSel = $("lang");
const TIMEOUT_MS = 3000;
const PY_TIMEOUT_MS = 5000;
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let problem = null;
let lang = params.get("lang") === "python" ? "python" : "javascript";
langSel.value = lang;

// ---------- Problem display ----------

// camelCase -> snake_case, keeping acronyms together (evalRPN -> eval_rpn, lengthOfLIS -> length_of_lis).
const snake = (s) => s
  .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
  .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
  .toLowerCase();
const fnName = () => (lang === "python" ? snake(problem.fn) : problem.fn);

function starterFor(p) {
  if (lang === "javascript") return p.starter;
  const argList = (p.starter.match(/\(([^)]*)\)/) || [, ""])[1]
    .split(",").map((a) => snake(a.trim())).filter(Boolean).join(", ");
  return `def ${snake(p.fn)}(${argList}):\n    pass`;
}

// Turn JS-style examples like `twoSum([2,7], 9) → true` into Python-style ones.
function exampleFor(ex) {
  if (lang === "javascript") return ex;
  return ex
    .replace(/^(\w+)\(/, (_, f) => snake(f) + "(")
    .replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False");
}

function descFor(p) {
  if (lang === "javascript") return p.description;
  return p.description
    .replace(/<code>true<\/code>/g, "<code>True</code>")
    .replace(/<code>false<\/code>/g, "<code>False</code>");
}

function pick(excludeId) {
  const pool = PROBLEMS.filter((p) => p.id !== excludeId);
  problem = pool[Math.floor(Math.random() * pool.length)];
  show();
}

function show() {
  $("title").textContent = problem.title;
  $("diff").textContent = problem.difficulty;
  $("diff").className = "diff " + problem.difficulty;
  $("desc").innerHTML = "<p>" + descFor(problem) + "</p>";
  $("examples").replaceChildren(...problem.examples.map((e) => {
    const d = document.createElement("div");
    d.className = "ex";
    d.textContent = exampleFor(e);
    return d;
  }));
  code.value = starterFor(problem);
  paint();
  idle();
  // Sites like YouTube block focusing an iframe without a click, so only focus
  // after the user has interacted (New problem / language switch).
  if (navigator.userActivation && navigator.userActivation.isActive) code.focus();
}

function idle() {
  out.innerHTML = lang === "python" && !pyReady
    ? '<span class="muted">Loading Python… (first load takes a few seconds)</span>'
    : '<span class="muted">Write your function, then run the tests.</span>';
}

langSel.onchange = () => {
  lang = langSel.value;
  if (lang === "python") ensurePython();
  show();
};

// ---------- JavaScript runner ----------

const jsWorkerSrc = `
self.onmessage = (e) => {
  const { src, fn, tests } = e.data;
  const logs = [];
  const fmt = (a) => typeof a === "string" ? a : JSON.stringify(a);
  console.log = (...a) => logs.push(a.map(fmt).join(" "));
  let f;
  try {
    f = new Function(src + "\\n;return typeof " + fn + " === 'function' ? " + fn + " : undefined;")();
  } catch (err) {
    self.postMessage({ error: "Syntax error: " + err.message });
    return;
  }
  if (typeof f !== "function") {
    self.postMessage({ error: "Couldn't find a function named " + fn + "." });
    return;
  }
  const results = tests.map((t) => {
    try {
      const got = f(...JSON.parse(JSON.stringify(t.args)));
      return { got: got === undefined ? null : got, shown: got === undefined ? "undefined" : JSON.stringify(got) };
    } catch (err) {
      return { threw: "Error: " + err.message };
    }
  });
  self.postMessage({ results, stdout: logs.join("\\n") });
};`;
const jsWorkerUrl = URL.createObjectURL(new Blob([jsWorkerSrc], { type: "text/javascript" }));

function runJs() {
  return new Promise((resolve) => {
    const worker = new Worker(jsWorkerUrl);
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ error: `Timed out after ${TIMEOUT_MS / 1000}s. Infinite loop?` });
    }, TIMEOUT_MS);
    worker.onmessage = (e) => { clearTimeout(timer); worker.terminate(); resolve(e.data); };
    worker.onerror = (e) => { clearTimeout(timer); worker.terminate(); resolve({ error: e.message }); };
    worker.postMessage({ src: code.value, fn: problem.fn, tests: problem.tests });
  });
}

// ---------- Python runner (Pyodide in a long-lived worker) ----------

const pyWorkerSrc = `
importScripts("${PYODIDE_URL}pyodide.js");
let py;
const ready = loadPyodide({ indexURL: "${PYODIDE_URL}" }).then((p) => { py = p; self.postMessage({ ready: true }); })
  .catch((err) => self.postMessage({ loadError: String(err) }));
const HARNESS = \`
import json, traceback
_out = []
def _print(*a, sep=" ", end="\\\\n", **k):
    _out.append(sep.join(str(x) for x in a) + end)
_ns = {"print": _print, "__name__": "__main__"}
_res = {}
try:
    exec(compile(__src, "solution.py", "exec"), _ns)
except BaseException as e:
    _res = {"error": "".join(traceback.format_exception_only(type(e), e)).strip()}
else:
    _f = _ns.get(__fn)
    if not callable(_f):
        _res = {"error": "Couldn't find a function named " + __fn + "."}
    else:
        _rows = []
        for _args in json.loads(__tests):
            try:
                _got = _f(*_args)
                try:
                    _rows.append({"got": json.loads(json.dumps(_got)), "shown": repr(_got)})
                except TypeError:
                    _rows.append({"got": None, "shown": repr(_got) + " (not JSON-serializable)"})
            except BaseException as e:
                _rows.append({"threw": type(e).__name__ + ": " + str(e)})
        _res = {"results": _rows}
_res["stdout"] = "".join(_out)
json.dumps(_res)
\`;
self.onmessage = async (e) => {
  await ready;
  const { src, fn, tests } = e.data;
  const g = py.toPy({});
  g.set("__src", src); g.set("__fn", fn); g.set("__tests", JSON.stringify(tests.map((t) => t.args)));
  try {
    self.postMessage(JSON.parse(py.runPython(HARNESS, { globals: g })));
  } catch (err) {
    self.postMessage({ error: String(err.message || err) });
  } finally {
    g.destroy();
  }
};`;
const pyWorkerUrl = URL.createObjectURL(new Blob([pyWorkerSrc], { type: "text/javascript" }));
let pyWorker = null;
let pyReady = false;
let pyReadyWaiters = [];

function ensurePython() {
  if (pyWorker) return;
  pyReady = false;
  pyWorker = new Worker(pyWorkerUrl);
  pyWorker.onmessage = (e) => {
    if (e.data.ready) {
      pyReady = true;
      pyReadyWaiters.forEach((r) => r(null));
      pyReadyWaiters = [];
      if (lang === "python" && /Loading Python/.test(out.textContent)) idle();
    } else if (e.data.loadError) {
      const msg = "Couldn't load Python. Python needs an internet connection the first time. " + e.data.loadError;
      pyReadyWaiters.forEach((r) => r(msg));
      pyReadyWaiters = [];
      pyWorker.terminate();
      pyWorker = null;
      out.innerHTML = '<span class="fail"></span>';
      out.firstChild.textContent = msg;
    }
  };
}

function pythonReady() {
  ensurePython();
  return pyReady ? Promise.resolve(null) : new Promise((r) => pyReadyWaiters.push(r));
}

async function runPython() {
  out.innerHTML = `<span class="muted">${pyReady ? "Running…" : "Loading Python…"}</span>`;
  const loadErr = await pythonReady();
  if (loadErr) return { error: loadErr };
  out.innerHTML = '<span class="muted">Running…</span>';
  return new Promise((resolve) => {
    const w = pyWorker;
    const timer = setTimeout(() => {
      // Kill the stuck interpreter and start a fresh one in the background.
      w.terminate();
      pyWorker = null;
      ensurePython();
      resolve({ error: `Timed out after ${PY_TIMEOUT_MS / 1000}s. Infinite loop?` });
    }, PY_TIMEOUT_MS);
    const prev = w.onmessage;
    w.onmessage = (e) => {
      if (e.data.ready || e.data.loadError) return prev(e);
      clearTimeout(timer);
      w.onmessage = prev;
      resolve(e.data);
    };
    w.postMessage({ src: code.value, fn: fnName(), tests: problem.tests });
  });
}

// ---------- Shared ----------

const norm = (v) => (problem.sortResult && Array.isArray(v) ? [...v].sort((a, b) => a - b) : v);

async function runTests() {
  $("run").disabled = true;
  out.innerHTML = '<span class="muted">Running…</span>';
  const data = await (lang === "python" ? runPython() : runJs());
  $("run").disabled = false;
  finish(data);
}

function line(cls, text) {
  const d = document.createElement("div");
  d.className = cls;
  d.textContent = text;
  return d;
}

function finish(data) {
  out.textContent = "";
  if (data.error) {
    out.append(line("fail", data.error));
    if (data.stdout) out.append(line("muted", "\nOutput:\n" + data.stdout));
    return;
  }
  const show = (v) => lang === "python"
    ? JSON.stringify(v).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None")
    : JSON.stringify(v);
  const rows = data.results.map((r, i) => {
    const t = problem.tests[i];
    const pass = !r.threw && JSON.stringify(norm(r.got)) === JSON.stringify(norm(t.expected));
    const call = `${fnName()}(${t.args.map(show).join(", ")})`;
    return { pass, el: line(pass ? "pass" : "fail", pass
      ? `✓ ${call}`
      : `✗ ${call}\n    expected ${show(t.expected)}, got ${r.threw || r.shown}`) };
  });
  const passed = rows.filter((r) => r.pass).length;
  const head = line("", `${passed}/${rows.length} tests passed\n`);
  out.append(head, ...rows.map((r) => r.el));
  if (data.stdout) out.append(line("muted", "\nOutput:\n" + data.stdout));

  if (passed === rows.length) {
    head.className = "win";
    head.textContent = "All tests passed. Unlocking…\n";
    setTimeout(() => parent.postMessage({ type: "leetlock-solved" }, "*"), 900);
  }
}

// ---------- Editor painting ----------

const hl = $("hl");
const gutter = $("gutter");
let lineCount = 0;

function paint() {
  hl.innerHTML = Highlight.render(code.value, lang);
  const n = code.value.split("\n").length;
  if (n !== lineCount) {
    lineCount = n;
    gutter.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join("") + "<div>&nbsp;</div>";
  }
  markCurrentLine();
  syncScroll();
}

function markCurrentLine() {
  const cur = code.value.slice(0, code.selectionStart).split("\n").length - 1;
  [...gutter.children].forEach((el, i) => el.classList.toggle("cur", i === cur));
}

function syncScroll() {
  hl.scrollTop = gutter.scrollTop = code.scrollTop;
  hl.scrollLeft = code.scrollLeft;
}

code.addEventListener("input", paint);
code.addEventListener("scroll", syncScroll);
document.addEventListener("selectionchange", markCurrentLine);

// ---------- Editor keys ----------

// execCommand keeps the native undo stack (⌘Z) working and fires "input".
function insert(text) {
  if (!document.execCommand("insertText", false, text)) {
    code.setRangeText(text, code.selectionStart, code.selectionEnd, "end");
    paint();
  }
}

code.addEventListener("keydown", (e) => {
  const unit = lang === "python" ? "    " : "  ";
  if (e.key === "Tab") {
    e.preventDefault();
    insert(unit);
  } else if (e.key === "Backspace" && !e.metaKey && !e.altKey && code.selectionStart === code.selectionEnd) {
    // If only spaces sit before the cursor, delete back to the previous indent stop.
    const s = code.selectionStart;
    const lineStart = code.value.lastIndexOf("\n", s - 1) + 1;
    const before = code.value.slice(lineStart, s);
    if (before.length > 0 && /^ +$/.test(before)) {
      e.preventDefault();
      const n = before.length % unit.length || unit.length;
      code.setSelectionRange(s - n, s);
      if (!document.execCommand("delete")) {
        code.setRangeText("", s - n, s, "end");
        paint();
      }
    }
  } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    runTests();
  } else if (e.key === "Enter") {
    e.preventDefault();
    const s = code.selectionStart;
    const lineStart = code.value.lastIndexOf("\n", s - 1) + 1;
    const before = code.value.slice(lineStart, s);
    const indent = before.match(/^\s*/)[0];
    const opens = lang === "python" ? /:\s*$/ : /[{[(]\s*$/;
    insert("\n" + indent + (opens.test(before) ? unit : ""));
  }
});

// ---------- No copy, paste, cut or drag ----------
// You have to type your own solution, and the problem can't be copied out to look up elsewhere.

let toastTimer = null;
function nudge(text) {
  let t = document.getElementById("nope-toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "nope-toast";
    document.body.appendChild(t);
  }
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1600);
}

const BLOCKED = {
  paste: "Pasting is disabled. Type it out.",
  copy: "Copying is disabled.",
  cut: "Cutting is disabled.",
  drop: "Dropping text in is disabled.",
  dragstart: "Dragging text is disabled.",
};
for (const [type, msg] of Object.entries(BLOCKED)) {
  document.addEventListener(type, (e) => { e.preventDefault(); e.stopPropagation(); nudge(msg); }, true);
}
// Belt and braces: catch paste/drop/cut that arrive as input events (e.g. the Edit menu).
code.addEventListener("beforeinput", (e) => {
  if (/^(insertFromPaste|insertFromPasteAsQuotation|insertFromDrop|insertFromYank|deleteByCut|deleteByDrag)$/.test(e.inputType)) {
    e.preventDefault();
    nudge(BLOCKED.paste);
  }
});

$("run").onclick = runTests;
$("skip").onclick = () => pick(problem && problem.id);
if (lang === "python") ensurePython();
pick();
