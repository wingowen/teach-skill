/* ai.js — 页面内的 AI 问答助手
   圆形「AI」按钮 → 右侧对话面板；请求经 Supabase Edge Function 转发到 GLM，流式输出。
   配置在 assets/config.js 的 window.TEACH_AI。 */

(() => {
  const CFG = window.TEACH_AI || {};
  const MODEL = CFG.model || "glm-4.7-flash";
  const SUGGEST = ["这句话主干怎么拆？", "这个词和近义词差在哪？", "这个搭配还能怎么用？"];

  function pageContext() {
    const meta = document.querySelector('meta[type="lesson"]');
    const parts = [];
    const h1 = document.querySelector(".wrap h1");
    if (h1) parts.push("标题：" + h1.textContent.trim());
    const lead = document.querySelector(".wrap header .lead");
    if (lead) parts.push("导语：" + lead.textContent.trim());
    if (meta) {
      const subject = meta.getAttribute("subject") || "";
      const objective = meta.getAttribute("objective") || "";
      if (subject) parts.push("学科：" + subject);
      if (objective) parts.push("本课目标：" + objective);
    }
    const body = document.querySelector(".wrap");
    if (body) {
      const text = body.innerText.replace(/\n{2,}/g, "\n").trim();
      parts.push("正文节选：\n" + text.slice(0, 2200));
    }
    return parts.join("\n");
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function mount() {
    const fab = el("button", "ai-fab", "AI");
    fab.setAttribute("aria-label", "打开 AI 问答助手");

    const panel = el("aside", "ai-panel");
    panel.setAttribute("aria-hidden", "true");

    // 头部
    const head = el("div", "ai-head");
    const headMain = el("div", "ai-head-main");
    headMain.append(el("span", "ai-title", "AI 问答助手"), el("span", "ai-model", MODEL));
    const actions = el("div", "ai-actions");
    const reset = el("button", "ai-reset", "新对话");
    const close = el("button", "ai-close", "×");
    close.setAttribute("aria-label", "关闭");
    actions.append(reset, close);
    head.append(headMain, actions);

    const log = el("div", "ai-log");

    const chips = el("div", "ai-chips");
    SUGGEST.forEach((s) => {
      const c = el("button", "ai-chip", s);
      c.addEventListener("click", () => {
        if (busy) return;
        input.value = s;
        submit();
      });
      chips.append(c);
    });

    const composer = el("div", "ai-composer");
    const input = el("textarea", "ai-input");
    input.rows = 1;
    input.placeholder = "问句子结构、词义差别、搭配……";
    const send = el("button", "ai-send", "发送");
    composer.append(input, send);

    panel.append(head, log, chips, composer);
    document.body.append(fab, panel);

    let history = [];
    let busy = false;
    let controller = null;
    let composing = false;

    function autoGrow() {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 120) + "px";
    }

    function toBottom(force) {
      if (force || log.scrollHeight - log.scrollTop - log.clientHeight < 80) {
        log.scrollTop = log.scrollHeight;
      }
    }

    function greet() {
      if (log.childElementCount) return;
      const m = el("div", "ai-msg assistant");
      m.append(el("div", "ai-body", "我是这一页的答疑老师。句子为什么这么写、两个词差在哪、搭配怎么用，都可以问。"));
      log.append(m);
    }

    function push(role, text) {
      const m = el("div", "ai-msg " + role);
      const body = el("div", "ai-body", text);
      m.append(body);
      log.append(m);
      chips.hidden = true;
      toBottom(true);
      return { root: m, body };
    }

    function parse(raw, onReasoning, onContent) {
      raw.split("\n").forEach((line) => {
        const s = line.trim();
        if (!s.startsWith("data:")) return;
        const data = s.slice(5).trim();
        if (!data || data === "[DONE]") return;
        try {
          const j = JSON.parse(data);
          const d = j.choices && j.choices[0] && j.choices[0].delta;
          if (!d) return;
          if (d.reasoning_content) onReasoning(d.reasoning_content);
          if (d.content) onContent(d.content);
        } catch (e) {}
      });
    }

    async function ask(text) {
      if (!CFG.endpoint) {
        push("assistant", "AI 后端还没配置：请在 assets/config.js 填好 endpoint。");
        return;
      }

      push("user", text);
      history.push({ role: "user", content: text });

      const bubble = push("assistant", "");
      const think = el("div", "ai-think");
      const status = el("div", "ai-status", "思考中…");
      bubble.body.before(think);
      bubble.body.after(status);

      let answer = "";
      let thinkText = "";
      const t0 = performance.now();
      const tick = setInterval(() => {
        if (!answer) status.textContent = `思考中… ${((performance.now() - t0) / 1000).toFixed(1)}s`;
      }, 100);

      busy = true;
      send.textContent = "停止";
      send.classList.add("stop");
      controller = new AbortController();

      try {
        const res = await fetch(CFG.endpoint, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=UTF-8", apikey: CFG.anonKey || "" },
          body: JSON.stringify({ messages: history.slice(-10), context: pageContext() }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const detail = (await res.text()).slice(0, 200);
          bubble.body.textContent = res.status === 404
            ? "找不到 AI 后端（404）：函数名或地址不对。"
            : `AI 返回 ${res.status}：${detail}`;
          answer = bubble.body.textContent;
          return;
        }

        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let idx;
          while ((idx = buf.indexOf("\n\n")) >= 0) {
            parse(
              buf.slice(0, idx),
              (t) => {
                thinkText += t;
                think.textContent = thinkText.slice(-400);
                think.classList.add("visible");
                toBottom();
              },
              (t) => {
                if (!answer) {
                  think.classList.remove("visible");
                  status.textContent = "";
                }
                answer += t;
                bubble.body.textContent = answer;
                toBottom();
              },
            );
            buf = buf.slice(idx + 2);
          }
        }

        const secs = ((performance.now() - t0) / 1000).toFixed(1);
        if (!answer) {
          bubble.body.textContent = "模型这次没吐内容，再问一次或换个说法。";
          answer = bubble.body.textContent;
        } else {
          history.push({ role: "assistant", content: answer });
        }
        status.textContent = `用时 ${secs}s`;
      } catch (err) {
        if (err.name === "AbortError") {
          status.textContent = "已停止";
        } else {
          bubble.body.textContent = `连不上 AI 后端（${err.message}）：检查函数是否部署、地址是否正确。`;
          answer = bubble.body.textContent;
        }
      } finally {
        clearInterval(tick);
        controller = null;
        busy = false;
        send.textContent = "发送";
        send.classList.remove("stop");
        if (thinkText && answer) think.classList.remove("visible");
        toBottom(true);
      }
    }

    function submit() {
      const text = input.value.trim();
      if (!text || busy) return;
      input.value = "";
      autoGrow();
      input.focus();
      ask(text);
    }

    send.addEventListener("click", () => {
      if (busy) {
        if (controller) controller.abort();
        return;
      }
      submit();
    });

    input.addEventListener("compositionstart", () => {
      composing = true;
    });
    input.addEventListener("compositionend", () => {
      composing = false;
      setTimeout(autoGrow, 0);
    });
    input.addEventListener("input", autoGrow);
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey) return;
      // 中文输入法：回车是选词，不是发送
      if (composing || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      submit();
    });

    reset.addEventListener("click", () => {
      history = [];
      log.innerHTML = "";
      chips.hidden = false;
      greet();
      input.focus();
    });

    function open() {
      greet();
      panel.classList.add("open");
      panel.setAttribute("aria-hidden", "false");
      fab.classList.add("active");
      setTimeout(() => input.focus(), 220);
    }
    function hide() {
      if (controller) controller.abort();
      panel.classList.remove("open");
      panel.setAttribute("aria-hidden", "true");
      fab.classList.remove("active");
    }

    fab.addEventListener("click", () => {
      panel.classList.contains("open") ? hide() : open();
    });
    close.addEventListener("click", hide);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panel.classList.contains("open")) hide();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
