// supabase/functions/teach-skill-ai/index.ts
// 作用：把浏览器的提问转发给智谱 GLM，SSE 原样回传；密钥只放服务端 Secret GLM_API_KEY。
// 设计要点：
//   1. 默认关闭 thinking —— 4.7-flash 带思考时先想数秒才吐字，免费档也更容易 429；
//   2. 兜底换成 glm-4-flash（实测首字 0.6s），不再用排队严重的 4.5-flash；
//   3. 每次上游调用 20s 超时，避免整条链路卡住二十多秒。

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ENDPOINT = "https://open.bigmodel.cn/api/paas/v4/chat/completions";
const MODELS = ["glm-4.7-flash", "glm-4-flash"];
const TIMEOUT_MS = 20000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const key = Deno.env.get("GLM_API_KEY");
  if (!key) return json({ error: "未配置 GLM_API_KEY" }, 500);

  let payload: { messages?: unknown; context?: string; thinking?: boolean };
  try {
    // 前端用 text/plain 发（免预检），这里按文本读再解析
    payload = JSON.parse(await req.text());
  } catch {
    return json({ error: "请求体不是 JSON" }, 400);
  }

  const history = Array.isArray(payload.messages) ? payload.messages.slice(-12) : [];
  if (!history.length) return json({ error: "messages 为空" }, 400);

  const system = [
    "你是这个学习站点的答疑老师，面对的是备考雅思的成年学习者。",
    "要求：先给结论，再给必要的解释；不超过 200 字；能举例就举一个自己的例子，不要照抄课本原文；",
    "被问到页面里没有的内容，直说没有，不要编造；不代跑练习，只解释和提示思路。",
    payload.context ? `当前页面内容（供你参考，不要整段复述）：\n${String(payload.context).slice(0, 3000)}` : "",
  ].filter(Boolean).join("\n");

  const base = {
    messages: [{ role: "system", content: system }, ...history],
    stream: true,
    temperature: 0.6,
    max_tokens: 900,
    ...(payload.thinking === true ? {} : { thinking: { type: "disabled" } }),
  };

  const errors: string[] = [];
  for (const model of MODELS) {
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...base, model }),
        signal: ctrl.signal,
      });

      if (res.ok && res.body) {
        clearTimeout(timer);
        return new Response(res.body, {
          headers: {
            ...CORS,
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache",
            "X-Model": model,
            "X-Elapsed": String(Date.now() - started),
          },
        });
      }

      errors.push(`${model}: HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
    } catch (e) {
      const name = (e as Error).name === "AbortError" ? "超时" : String(e).slice(0, 120);
      errors.push(`${model}: ${name}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return json({ error: errors.join(" | ") || "上游无响应" }, 502);
});
