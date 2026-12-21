# AI 应用开发 Resources

> 高可信源清单。课上引用的事实回溯到这里；Knowledge 用于学知识，Wisdom 用于在真实世界检验技能，Gaps 标记还缺的资料。营销包装的内容不收录。

## Knowledge

### 后端与模型调用
- [Node.js 官方文档 · 入门与运行时](https://nodejs.org/en/learn/getting-started/introduction-to-nodejs)
  定位、构成、与浏览器 JS 异同。用于：Node 基础定位课。
- [Node.js 官方文档 · ESM / CommonJS](https://nodejs.org/api/esm.html)
  模块语法、解析规则、import.meta 与互操作。用于：模块系统课。
- [Node.js 官方 · Event Loop / 阻塞事件循环](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
  循环阶段、宏微任务、阻塞与线程池边界。用于：事件循环课。
- [Node.js 官方文档 · fs / events / process / stream / buffer](https://nodejs.org/api/)
  内置模块、流与背压、进程与信号。用于：核心模块、流与 Buffer 课。
- [Python 官方教程](https://docs.python.org/zh-cn/3/tutorial/)
  语法、类型、控制流、函数与类。用于：Python 语法地基课。
- [Python 官方文档 · asyncio](https://docs.python.org/zh-cn/3/library/asyncio.html)
  协程、事件循环、gather/wait、超时与取消。用于：异步课。
- [Python 官方 · 标准库参考](https://docs.python.org/zh-cn/3/library/)
  collections、json、pathlib、datetime、functools、itertools、hashlib。用于：标准库课。
- [uv 官方文档](https://docs.astral.sh/uv/)
  隔离环境、依赖锁定、脚本与 lock。用于：Python 工程化课。
- [Express 官方文档](https://expressjs.com/)
  路由、中间件、错误处理与请求/响应 API。用于：后端框架课。
- [Node.js 官方文档 · Fetch](https://nodejs.org/api/globals.html#fetch)
  全局 `fetch`、`Response.body` 流式读取、`AbortSignal` 超时行为。用于：Node 侧调模型、流式 SSE。
- [Node.js 官方文档 · HTTP](https://nodejs.org/api/http.html)
  `req`/`res` 字段与流语义。用于：起后端服务、读请求体、路由分发。
- [Python httpx 官方文档](https://www.python-httpx.org/)
  异步客户端、并发、流式响应。用于：Python 侧调模型。
- [OpenAI API · Chat Completions](https://platform.openai.com/docs/api-reference/chat)
  请求/响应字段、`message`/`delta`、`[DONE]` 流式格式，是兼容接口事实标准。用于：非流式与流式解析。

### 提示工程
- [Prompt Engineering Guide](https://www.promptingguide.ai/techniques)
  提示技术分类与示例。用于：角色/约束/结构化输出、few-shot、避免格式漂移。

### RAG 与向量库
- [LangChain · Retrieval 概念](https://docs.langchain.com/oss/javascript/langchain/retrieval)
  检索为何存在、两步 RAG 链路。用于：理解 RAG 在解决什么问题。
- [AWS Prescriptive Guidance · RAG options and architectures (PDF)](https://docs.aws.amazon.com/pdfs/prescriptive-guidance/latest/retrieval-augmented-generation-options/retrieval-augmented-generation-options.pdf)
  企业级 RAG 流程与架构权衡。用于：切分、嵌入、入库、检索的工程决策。
- [Microsoft Learn · RAG overview](https://learn.microsoft.com/zh-cn/azure/search/retrieval-augmented-generation-overview)
  RAG 挑战与经典/现代检索模式。用于：排查检索不到、答偏等问题。
- [Qdrant 官方文档 · Search](https://qdrant.tech/documentation/concepts/search/)
  collection/point/payload、距离度量、HNSW、稠密/稀疏检索。用于：向量库写入与检索、过滤。
- [Pinecone · Semantic search](https://docs.pinecone.io/guides/search/semantic-search)
  稠密向量语义检索概念。用于：理解相似度搜索与维度/度量匹配。

### Agent 与工具调用
- [Anthropic · Building Effective Agents](https://www.anthropic.com/engineering/building-effective-agents)
  workflow 与 agent 的架构区分、常见编排模式。用于：判断什么时候用工作流、什么时候用自主 Agent。
- [OpenAI Function Calling 指南](https://platform.openai.com/docs/guides/function-calling)
  工具描述格式、多轮调用流程。用于：封装 Skill、解析 `tool_calls`。
- [Claude API · Implement tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use)
  工具系统提示、参数约定、结果回喂。用于：工具执行闭环与失败兜底。
- [Hugging Face · Agents and tools](https://huggingface.co/docs/agents/index)
  Agent 组成、工具规划与逐步执行。用于：ReAct 循环设计。

### 协议
- [AG-UI 官方文档 · Events](https://docs.ag-ui.com/sdk/python/core/events)
  事件类型枚举（文本/工具/状态/推理/子 Agent）。用于：设计后端到前端的标准事件流。
- [CopilotKit · Developer's Guide to the AG-UI Protocol](https://www.copilotkit.ai/blog/developers-guide-to-the-ag-ui-protocol)
  事件分组与前端渲染含义。用于：理解事件如何落到界面。

### 模型微调与原理
- [Hugging Face TRL · SFTTrainer](https://huggingface.co/docs/trl/sft_trainer)
  监督微调样本格式与流程。用于：SFT 入门。
- [Hugging Face · PEFT / 参数高效微调](https://huggingface.co/docs/transformers/main/zh/peft)
  LoRA / QLoRA / 适配器原理与集成。用于：理解参数高效微调的成本与适用。
- [PyTorch Blog · Finetune LLMs on consumer hardware](https://pytorch.org/blog/finetune-llms/)
  消费级硬件 LoRA/QLoRA 实操与显存权衡。用于：微调可行性判断。

### 工程部署
- [Docker 官方 Docs · Dockerfile 参考](https://docs.docker.com/reference/dockerfile/)
  指令语义与最佳实践。用于：写镜像、缓存分层、排除敏感文件。
- [Linux Command Library](https://linuxcommand.org/)
  基础命令与环境操作。用于：开发排障。

## Wisdom (Communities)
- [mattpocock/skills · research（技能）](https://skills.sh/mattpocock/skills/research)
  取证流程参考：回一手权威源取证、结论落 Markdown 并逐条标出处。与本站点 teach 技能同源；仅吸收方法，不安装技能包。
- [garethmanning/education-agent-skills（技能集）](https://github.com/garethmanning/education-agent-skills)
  课程结构与练习设计参考：课程知识架构、范围序列、学习阶梯、提取练习生成、间隔排期；部分技能带学习科学实证文献。仅吸收方法，不安装。
- [r/LangChain](https://www.reddit.com/r/LangChain/)
  RAG / Agent 实践讨论，注意甄别低质量建议。用于：排错、看别人怎么踩坑。
- [OpenAI Developer Forum](https://community.openai.com/)
  官方开发者社区，工具调用与 RAG 实战经验。用于：疑难问题与接口行为确认。
- [Hugging Face Forums](https://discuss.huggingface.co/)
  模型与微调相关讨论。用于：微调样本、PEFT 问题。
- 本地：深圳线下 AI / 开发者 meetup（待补充具体活动）。用于：真实项目反馈与同行评审。

## Gaps
- **A2-UI 规范原文**：目前只掌握 AG-UI；A2-UI 的正式规范与边界需补权威来源。
- **AI Harness 记忆设计的系统综述**：缺一份对比上下文记忆 / 外部记忆 / 结构化记忆的权威资料。
- **RAG 评估方法**：检索召回率、答案忠实度（faithfulness）的指标与评测流程尚无专门高可信源。
- **多 Agent 协作模式**：handoffs、agents-as-tools、子 Agent 编排的实战对比资料待补。
- **流式传输选型**：SSE 与 WebSocket 在 AI 对话场景的官方对比资料待补。
