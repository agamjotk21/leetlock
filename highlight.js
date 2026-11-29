// Tiny syntax highlighter for the lock-screen editor (Python + JavaScript).
// Colors follow VS Code Dark+, which is what NeetCode's editor uses.
const Highlight = (() => {
  const words = (s) => new Set(s.split(" "));
  const LANGS = {
    python: {
      comment: /#.*/,
      string: /[rbfu]{0,2}(?:"""[\s\S]*?(?:"""|$(?![\s\S]))|'''[\s\S]*?(?:'''|$(?![\s\S]))|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/,
      kw: words("if elif else while for in not and or is return break continue pass try except finally raise with as import from yield lambda del global nonlocal assert async await"),
      decl: words("def class True False None"),
      self: words("self cls"),
      type: words("int str float bool list dict set tuple List Dict Set Tuple Optional object deque defaultdict Counter heapq collections math"),
      builtin: words("len range min max print sorted reversed enumerate zip abs sum map filter any all ord chr isinstance divmod pow round iter next"),
    },
    javascript: {
      comment: /\/\/.*|\/\*[\s\S]*?(?:\*\/|$(?![\s\S]))/,
      string: /"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\.|[^`\\])*`?/,
      kw: words("if else while for of in return break continue switch case default try catch finally throw new delete typeof instanceof do yield await async"),
      decl: words("function const let var class true false null undefined"),
      self: words("this"),
      type: words("Math Map Set Array Object JSON Number String Boolean Infinity NaN BigInt"),
      builtin: words(""),
    },
  };

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const span = (cls, text) => `<span class="t-${cls}">${esc(text)}</span>`;
  const cache = {};

  function tokenRegex(lang) {
    if (cache[lang]) return cache[lang];
    const L = LANGS[lang];
    return (cache[lang] = new RegExp(
      `(${L.comment.source})|(${L.string.source})|(\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?\\b)|([A-Za-z_$][\\w$]*)`,
      "gm"
    ));
  }

  function render(src, lang) {
    const L = LANGS[lang] || LANGS.javascript;
    const re = tokenRegex(lang in LANGS ? lang : "javascript");
    re.lastIndex = 0;
    let html = "";
    let last = 0;
    let prevWord = "";
    let m;
    while ((m = re.exec(src))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      html += esc(src.slice(last, m.index));
      last = re.lastIndex;
      const [tok, com, str, num, id] = m;
      if (com) html += span("com", tok);
      else if (str) html += span("str", tok);
      else if (num) html += span("num", tok);
      else if (id) {
        let cls = null;
        if (L.kw.has(id)) cls = "kw";
        else if (L.decl.has(id)) cls = "decl";
        else if (L.self.has(id)) cls = "self";
        else if (L.type.has(id)) cls = "type";
        else if (prevWord === "def" || prevWord === "function" || prevWord === "class") cls = prevWord === "class" ? "type" : "fn";
        else if (L.builtin.has(id) || /^\s*\(/.test(src.slice(last, last + 40))) cls = "fn";
        html += cls ? span(cls, tok) : esc(tok);
        prevWord = id;
        continue;
      }
      prevWord = "";
    }
    html += esc(src.slice(last));
    // Trailing newline keeps the <pre> as tall as the textarea when the code ends in "\n".
    return html + "\n";
  }

  return { render };
})();

if (typeof module !== "undefined") module.exports = Highlight;
