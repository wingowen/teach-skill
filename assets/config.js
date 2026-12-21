/* config.js — 站点写入层配置（Supabase）
   填好下面两项，课程页就会出现「学完打个分」并把复习记录写到 Supabase。
   留空时站点保持纯只读，反馈区显示「后端未配置」。
   publishable / anon key 是公开密钥，配合 RLS 使用；不要把 service_role key 写进这里。 */
window.TEACH_SB = {
  url: "https://jztngmcskjdecbkltcvx.supabase.co",
  anonKey: "sb_publishable_lf9eaOItbCCvFHNwRtAFjg_Fx78H-eN"
};

/* AI 问答助手：地址指向已部署的 Edge Function（supabase/functions/teach-skill-ai）。
   模型密钥只存在函数的 GLM_API_KEY Secret 里，不落到前端。 */
window.TEACH_AI = {
  endpoint: "https://jztngmcskjdecbkltcvx.supabase.co/functions/v1/teach-skill-ai",
  anonKey: "sb_publishable_lf9eaOItbCCvFHNwRtAFjg_Fx78H-eN",
  model: "glm-4.7-flash"
};
