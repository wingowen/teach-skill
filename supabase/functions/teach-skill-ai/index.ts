// supabase/functions/teach-skill-ai/index.ts
// 作用：把浏览器的提问转发给智谱 GLM，SSE 原样回传；密钥只放服务端 Secret。
// 部署：Dashboard → Edge Functions → 新建 teach-skill-ai → 粘贴本文件 →
//      Secret 里加 GLM_API_KEY → 关闭 Verify JWT（站点没有登录态）→ Deploy。

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ENDPOINT = "https://open.bigmodel.cn/api/paas/v4/chat/completions";
const MODELS = ["glm-4.7-flash", "glm-4.5-flash"]; // 主模型限流时自动降级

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

  let payload: { messages?: unknown; context?: string };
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

  const body = JSON.stringify({
    messages: [{ role: "system", content: system }, ...history],
    stream: true,
    temperature: 0.6,
    max_tokens: 1200,
  });

  let lastErr = "";
  for (const model of MODELS) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...JSON.parse(body), model }),
    });

    if (res.ok && res.body) {
      return new Response(res.body, {
        headers: { ...CORS, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" },
      });
    }
    lastErr = `${model} 返回 ${res.status}：${(await res.text()).slice(0, 200)}`;
    if (res.status !== 429 && res.status !== 403) break; // 非限流错误，换模型无意义
  }
  return json({ error: lastErr || "上游无响应" }, 502);
});
