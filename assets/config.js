/* config.js — 站点写入层配置（Supabase）
   填好下面两项，课程页就会出现「学完打个分」并把复习记录写到 Supabase。
   留空时站点保持纯只读，反馈区显示「后端未配置」。
   anon key 是公开密钥，配合 RLS 使用；不要把 service_role key 写进这里。 */
window.TEACH_SB = {
  url: "",        // 例：https://jztngmcskjdecbkltcvx.supabase.co
  anonKey: ""     // Dashboard → Project Settings → API → anon public
};
