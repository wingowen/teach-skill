/* ai.js — 页面内的 AI 问答助手
   一个圆形「AI」按钮，点击弹出对话面板；请求经 Supabase Edge Function 转发到 GLM。
   配置在 assets/config.js 的 window.TEACH_AI；未配置时按钮仍在，点开给出提示。 */

(() => {
  const CFG = window.TEACH_AI || {};
  const MODEL_LABEL = CFG.model || "glm-4.7-flash";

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
      const mission = meta.getAttribute("mission_link") || "";
      if (subject) parts.push("学科：" + subject);
      if (objective) parts.push("本课目标：" + objective);
      if (mission) parts.push("学科使命：" + mission);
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

    const head = el("div", "ai-head");
    head.append(el("span", "ai-title", "AI 问答助手"));
    const tag = el("span", "ai-model", MODEL_LABEL);
    const close = el("button", "ai-close", "×");
    close.setAttribute("aria-label", "关闭 AI 助手");
    head.append(tag, close);

    const log = el("div", "ai-log");
    const hint = el("p", "ai-hint", "问句子结构、词义差别、搭配、出题思路都行；回答基于本页内容。");

    const composer = el("div", "ai-composer");
    const input = el("textarea", "ai-input");
    input.rows = 2;
    input.placeholder = "输入问题，Enter 发送，Shift+Enter 换行";
    const send = el("button", "ai-send", "发送");
    composer.append(input, send);

    panel.append(head, log, hint, composer);
    document.body.append(fab, panel);

    let history = [];
    let busy = false;

    function bubble(role, text) {
      const b = el("div", "ai-msg " + role);
      b.textContent = text;
      log.append(b);
      log.scrollTop = log.scrollHeight;
      return b;
    }

    function greet() {
      if (log.childElementCount) return;
      bubble(
        "assistant",
        "我是这一页的答疑老师。句子为什么这么写、两个词差在哪、搭配怎么用，都可以问。",
      );
    }

    function parseChunk(raw, onText) {
      raw.split("\n").forEach((line) => {
        const s = line.trim();
        if (!s.startsWith("data:")) return;
        const data = s.slice(5).trim();
        if (!data || data === "[DONE]") return;
        try {
          const j = JSON.parse(data);
          const delta = j.choices && j.choices[0] && j.choices[0].delta;
          if (delta && delta.content) onText(delta.content);
        } catch (e) {}
      });
    }

    async function ask(text) {
      if (!CFG.endpoint) {
        bubble("assistant", "AI 后端还没部署：先建好 Edge Function，再把地址填进 assets/config.js。");
        return;
      }
      bubble("user", text);
      history.push({ role: "user", content: text });
      const answer = bubble("assistant", "思考中…"); // 4.7 会先思考，避免空白气泡
      answer.classList.add("streaming");
      busy = true;
      send.disabled = true;

      let got = "";
      try {
        const res = await fetch(CFG.endpoint, {
          method: "POST",
          // text/plain 属「简单请求」，预检不会要求 content-type，避免被网关拦成 Failed to fetch
          headers: {
            "Content-Type": "text/plain;charset=UTF-8",
            apikey: CFG.anonKey || "",
          },
          body: JSON.stringify({ messages: history.slice(-10), context: pageContext() }),
        });

        if (!res.ok) {
          const detail = (await res.text()).slice(0, 200);
          answer.textContent =
            res.status === 404
              ? "找不到 AI 后端（404）：函数名或地址不对。"
              : `AI 返回 ${res.status}：${detail}`;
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
            const chunk = buf.slice(0, idx);
            buf = buf.slice(idx + 2);
            parseChunk(chunk, (t) => {
              got += t;
              answer.textContent = got;
              log.scrollTop = log.scrollHeight;
            });
          }
        }
        if (!got) answer.textContent = "模型这次没吐内容（可能还在思考），再问一次或换个说法。";
        else history.push({ role: "assistant", content: got });
      } catch (err) {
        answer.textContent =
          "连不上 AI 后端（" + err.message + "）：多半是 Edge Function 还没部署，或函数名不是 teach-skill-ai。";
      } finally {
        answer.classList.remove("streaming");
        busy = false;
        send.disabled = false;
      }
    }

    function submit() {
      const text = input.value.trim();
      if (!text || busy) return;
      input.value = "";
      ask(text);
    }

    send.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });

    function open() {
      greet();
      panel.classList.add("open");
      panel.setAttribute("aria-hidden", "false");
      fab.classList.add("active");
      setTimeout(() => input.focus(), 200);
    }
    function hide() {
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
