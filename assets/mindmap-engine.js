/* mindmap-engine.js — 通用页面大纲思维导图引擎
 * 自动扫当前页 h1-h4 构建层级树，渲染为可折叠的分支导图；点节点定位到正文标题。
 * 纯静态、零依赖；页面无需手写大纲，挂脚本即生效。
 */
(function () {
  "use strict";

  var EXCLUDE_SEL = ".quiz, .src, details.recall .body, footer.ask, nav.links";
  var WIDTH_KEY = "teach.mindmap.width";
  var MIN_W = 240, MAX_W = 520;

  function readWidth() {
    try { return Number(localStorage.getItem(WIDTH_KEY)); } catch (e) { return NaN; }
  }
  function saveWidth(w) {
    try { localStorage.setItem(WIDTH_KEY, String(Math.round(w))); } catch (e) {}
  }

  // 拖拽手柄：面板在右侧，向左拖变宽
  function makeResizer(panel) {
    var bar = document.createElement("div");
    bar.className = "mm-resizer";
    bar.setAttribute("aria-label", "拖拽调整导图宽度");
    panel.appendChild(bar);

    bar.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      var startX = e.clientX;
      var startW = panel.offsetWidth;
      document.body.classList.add("mm-resizing");

      function onMove(ev) {
        var w = startW + (startX - ev.clientX);
        w = Math.min(MAX_W, Math.max(MIN_W, w));
        panel.style.width = w + "px";
      }
      function onUp() {
        document.body.classList.remove("mm-resizing");
        saveWidth(panel.offsetWidth);
        bar.removeEventListener("pointermove", onMove);
        bar.removeEventListener("pointerup", onUp);
        bar.removeEventListener("pointercancel", onUp);
      }
      bar.addEventListener("pointermove", onMove);
      bar.addEventListener("pointerup", onUp);
      bar.addEventListener("pointercancel", onUp);
    });
  }

  // 取标题可见文本：剔除术语浮层(.pop/.goto)等隐藏注入，避免释义混入节点
  function visibleText(el) {
    var clone = el.cloneNode(true);
    clone.querySelectorAll(".pop, .goto, script, style").forEach(function (n) { n.remove(); });
    return clone.textContent.replace(/\s+/g, " ").trim();
  }

  // 采集标题并按层级建树
  function collect(root) {
    var els = Array.prototype.slice.call(root.querySelectorAll("h1,h2,h3,h4"));
    var list = els.filter(function (el) {
      return !el.closest(EXCLUDE_SEL);
    });
    if (!list.length) return null;

    var rootNode = { el: list[0], label: visibleText(list[0]), children: [] };
    var stack = [{ level: 1, node: rootNode }];

    list.slice(1).forEach(function (el) {
      var level = parseInt(el.tagName.charAt(1), 10);
      var node = { el: el, label: visibleText(el), children: [] };
      while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
      stack[stack.length - 1].node.children.push(node);
      stack.push({ level: level, node: node });
    });
    return rootNode;
  }

  function renderNode(node, level) {
    var wrap = document.createElement("div");
    wrap.className = "mm-node l" + level;
    if (node.children.length) wrap.classList.add("has-kids");

    if (node.el) {
      if (node.children.length) {
        var caret = document.createElement("button");
        caret.className = "mm-caret";
        caret.setAttribute("aria-label", "折叠 / 展开");
        caret.addEventListener("click", function () {
          wrap.classList.toggle("collapsed");
        });
        wrap.appendChild(caret);
      }

      var label = document.createElement("button");
      label.className = "mm-label";
      label.textContent = node.label;
      label.addEventListener("click", function () {
        node.el.scrollIntoView({ behavior: "smooth", block: "center" });
        setActive(label);
      });
      wrap.appendChild(label);
      node.el.__mmLabel = label; // 供滚动高亮反查
    }

    if (node.children.length) {
      var kids = document.createElement("div");
      kids.className = "mm-children";
      node.children.forEach(function (c) { kids.appendChild(renderNode(c, level + 1)); });
      wrap.appendChild(kids);
    }
    return wrap;
  }

  function setActive(label) {
    var panel = document.querySelector(".mm-panel");
    if (!panel) return;
    panel.querySelectorAll(".mm-label.active").forEach(function (n) { n.classList.remove("active"); });
    label.classList.add("active");
  }

  // 滚动时高亮当前小节
  function observe(root) {
    var headings = Array.prototype.slice.call(root.querySelectorAll("h1,h2,h3,h4"))
      .filter(function (el) { return !el.closest(EXCLUDE_SEL) && el.__mmLabel; });
    if (!("IntersectionObserver" in window) || !headings.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) setActive(en.target.__mmLabel);
      });
    }, { rootMargin: "0px 0px -70% 0px", threshold: 0 });
    headings.forEach(function (el) { io.observe(el); });
  }

  function mount(tree) {
    var btn = document.createElement("button");
    btn.className = "mm-fab";
    btn.textContent = "导图";
    btn.setAttribute("aria-label", "打开本页大纲导图");

    var panel = document.createElement("aside");
    panel.className = "mm-panel";
    panel.setAttribute("aria-hidden", "true");

    var saved = readWidth();
    if (saved >= MIN_W && saved <= MAX_W) panel.style.width = saved + "px";
    makeResizer(panel);

    var head = document.createElement("div");
    head.className = "mm-panel-head";
    var title = document.createElement("span");
    title.textContent = "本页大纲";
    var close = document.createElement("button");
    close.className = "mm-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "关闭导图");
    head.appendChild(title);
    head.appendChild(close);
    panel.appendChild(head);

    var treeBox = document.createElement("div");
    treeBox.className = "mm-tree";
    treeBox.appendChild(renderNode(tree, 0));
    panel.appendChild(treeBox);

    document.body.appendChild(btn);
    document.body.appendChild(panel);

    function open() { panel.classList.add("open"); btn.classList.add("active"); panel.setAttribute("aria-hidden", "false"); }
    function closePanel() { panel.classList.remove("open"); btn.classList.remove("active"); panel.setAttribute("aria-hidden", "true"); }

    btn.addEventListener("click", function () {
      panel.classList.contains("open") ? closePanel() : open();
    });
    close.addEventListener("click", closePanel);
  }

  function init() {
    var root = document.querySelector(".wrap") || document.body;
    var tree = collect(root);
    if (!tree) return;
    mount(tree);
    observe(root);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
