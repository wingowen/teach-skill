/* terms.js — 全站统一术语词典（单一数据源）
 * 规范：课程正文里术语只写纯文本，由 term-engine.js 自动渲染为浮层链接。
 * 新增术语只在本文件登记一条，全站自动生效；无需改动各页 HTML。
 *
 * 字段：
 *   term   要匹配的词（中文原样；英文可配 ci）
 *   def    浮层一句话释义
 *   href   跳转目标（相对课程页，如 ../reference/术语表.html#id）；留空则只显浮层不跳转
 *   repeat 同一术语一页是否重复标注，默认 false（只标首次）
 *   ci     英文词大小写不敏感，true 时启用
 */
window.TERM_DICT = [
  // 后端语言与运行时
  { term: "运行时", def: "执行代码并提供底层能力的环境（如 Node）；语言规范不等于运行时。", href: "../reference/术语表.html#runtime" },
  { term: "事件循环", def: "单线程调度任务、处理 I/O 完成回调的循环；主线程被同步长任务占住会阻塞。", href: "../reference/术语表.html#event-loop" },
  { term: "宏任务", def: "排队任务的一组（如 setTimeout）；在微任务清空后依次执行。", href: "../reference/术语表.html#macro-micro-task" },
  { term: "微任务", def: "排队任务的一组（如 Promise 回调）；在当前代码后、下一个宏任务前清空。", href: "../reference/术语表.html#macro-micro-task" },
  { term: "闭包", def: "函数记住并访问外层作用域变量，即使外层已执行完；可用于私有状态与工厂函数。", href: "../reference/术语表.html#closure" },
  { term: "ESM", def: "Node 模块规范之一：import / export；由后缀与 package.json 的 type 决定。", href: "../reference/术语表.html#esm-commonjs", ci: true },
  { term: "CommonJS", def: "Node 模块规范之一：require / module.exports。", href: "../reference/术语表.html#esm-commonjs", ci: true },
  { term: "Buffer", def: "操作原始二进制字节的容器（Uint8Array）；length 是字节数，非字符数。", href: "../reference/术语表.html#buffer", ci: true },
  { term: "背压", def: "下游消费慢时上游暂停，缓冲排空再继续，防止内存被灌爆。", href: "../reference/术语表.html#backpressure" },
  { term: "中间件", def: "访问 req/res 并转交 next 的函数，按顺序组成处理链；分全局 / 路由级。", href: "../reference/术语表.html#middleware" },
  { term: "协程", def: "可暂停 / 恢复的异步函数（Python async def）；由事件循环调度，await 让出控制权。", href: "../reference/术语表.html#coroutine" },
  { term: "动态类型", def: "类型绑在值上，变量运行期可换存不同类型，类型错误到运行时才暴露。", href: "../reference/术语表.html#dynamic-typing" },
  { term: "原型链", def: "对象找不到属性 / 方法时，沿 [[Prototype]] 向上查找直到 null；class 是语法糖。", href: "../reference/术语表.html#prototype-chain" },
  { term: "单线程", def: "JS 执行在一条主线程，同一时刻只跑一段代码，并发靠事件循环；底层另有 I/O 线程池。", href: "../reference/术语表.html#single-thread" },
  { term: "脚本语言", def: "运行时直接执行源码，无需开发者手动预编译成机器码；对照 C / Java 先编译。", href: "../reference/术语表.html#scripting-language" },
  { term: "Promise", def: "表示异步操作最终完成 / 失败及其结果值的对象；回调属微任务。", href: "", ci: true }
];
