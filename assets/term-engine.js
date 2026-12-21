/* term-engine.js — 词典驱动的术语标注引擎（A 方案）
 * 读取 window.TERM_DICT，扫描正文文本节点，把命中术语自动包成 <a class="term"> 浮层链接。
 * 纯静态、无框架；不在代码、已有链接、测验块、导航等区域二次包裹。
 */
(function () {
  "use strict";

  var DICT = window.TERM_DICT || [];
  if (!DICT.length) return;

  // 长词优先，避免短词截断长词（如「原型」先于「原型链」）
  var entries = DICT.slice().sort(function (a, b) { return b.term.length - a.term.length; });
  var seen = Object.create(null); // 一页去重：repeat=false 的术语只标首次

  var SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, PRE: 1, CODE: 1, A: 1,
    NAV: 1, HEADER: 1, INPUT: 1, BUTTON: 1, SELECT: 1, TEXTAREA: 1
  };
  var SKIP_SELECTOR = ".quiz, .src, nav.links, .lesson-head, footer.ask, details.recall .body";

  function escapeReg(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function inSkip(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el) {
      if (SKIP_TAGS[el.tagName]) return true;
      if (el.matches && el.matches(SKIP_SELECTOR)) return true;
      el = el.parentElement;
    }
    return false;
  }

  // 预编译正则（非全局，命中即返回首个匹配）
  var patterns = entries.map(function (e) {
    var flags = e.ci ? "i" : "";
    return { entry: e, re: new RegExp(escapeReg(e.term), flags) };
  });

  function buildTerm(hit) {
    // 词条本体：span，不挂跳转，避免移动端误触；仅聚焦 / 悬停显浮层
    var span = document.createElement("span");
    span.className = "term";
    span.tabIndex = 0;

    var pop = document.createElement("span");
    pop.className = "pop";
    pop.textContent = hit.entry.def;
    if (hit.entry.href) {
      var goto = document.createElement("a");
      goto.className = "goto";
      goto.href = hit.entry.href;
      goto.textContent = "查看术语表 →";
      pop.appendChild(goto);
    }

    span.appendChild(document.createTextNode(hit.match));
    span.appendChild(pop);
    return span;
  }

  function processText(node) {
    var text = node.nodeValue;
    if (!text) return;

    var hits = [];
    patterns.forEach(function (p) {
      p.re.lastIndex = 0;
      var m = p.re.exec(text);
      if (m) hits.push({ index: m.index, length: m[0].length, entry: p.entry, match: m[0] });
    });
    if (!hits.length) return;

    // 位置升序、长词优先；重叠区域只保留最先 / 最长的一条
    hits.sort(function (a, b) { return a.index - b.index || b.length - a.length; });
    var picked = [];
    var cursor = -1;
    hits.forEach(function (h) {
      if (h.index < cursor) return;
      if (!h.entry.repeat && seen[h.entry.term]) return;
      picked.push(h);
      cursor = h.index + h.length;
      if (!h.entry.repeat) seen[h.entry.term] = true;
    });
    if (!picked.length) return;

    var frag = document.createDocumentFragment();
    var last = 0;
    picked.forEach(function (h) {
      if (h.index > last) frag.appendChild(document.createTextNode(text.slice(last, h.index)));
      frag.appendChild(buildTerm(h));
      last = h.index + h.length;
    });
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));

    node.parentNode.replaceChild(frag, node);
  }

  function walk(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (inSkip(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(processText);
  }

  function init() {
    var root = document.querySelector(".wrap") || document.body;
    walk(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
