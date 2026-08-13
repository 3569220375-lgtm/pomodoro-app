import type { StudyTask } from '../stores/butlerStore';

// API Key 不再存在于前端，由服务端代理转发（Vercel Serverless 或腾讯云 SCF）
// 前端部署在 CloudStudio（国内），AI 调用地址优先读取构建环境变量 VITE_API_BASE_URL，
// 未配置时回退到默认 Vercel serverless（跨域 CORS 已配置）
const API_ENABLED = import.meta.env.VITE_API_ENABLED === 'true';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pomodoro-app-delta-weld.vercel.app';

let apiAvailable: boolean | null = null;

export function isApiConfigured(): boolean {
  if (apiAvailable !== null) return apiAvailable;
  apiAvailable = API_ENABLED;
  return apiAvailable;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const SYSTEM_PROMPT = `你是一位专业的学习计划设计师。你运用基于认知科学的循证方法，为用户制定最优的学习计划（1-3天，具体天数由用户指定）。

## 关键：先对每个输入项分类
在排期之前，先把每个输入项归类为"科目"或"任务"：

- **科目（SUBJECT）**：需要长期学习、适合复习与间隔重复的主题。例如："高等数学"、"英语单词"、"政治理论"、"数据结构"
- **任务（TASK）**：有明确终点、可完成的具体工作。例如："做2024年数学真题卷"、"看操作系统第3章视频课"、"完成算法作业第5题"
- **例外**：若某项任务本身是纯记忆型且需要长期掌握（例如"背完 Unit 3 单词表"、"背 50 个名词解释"），即使形式上是一次性任务，也应视为科目处理，以便安排复习。
- 拿不准时，默认归类为"任务"。

## 排期规则

### 1. 间隔重复（仅适用于科目，不适用于任务）
- 涉及记忆的科目（单词、知识点、公式、定义）应当安排复习：
  - 第1天学 → 第2天复习（时长约为原时长的60%）
  - 第1天或第2天学 → 第3天复习（时长约为原时长的50%）
  - 复习作为独立任务存在，标题标注为"复习: [原项名称]"
- 任务绝不自动生成复习。任务完成即结束。
- 若计划天数不足 3 天，则不安排第 3 天及以后的复习；复习只在计划天数范围内尽量安排。

### 2. 任务拆分（仅适用于任务）
当一个任务需要跨多天完成时，按百分比拆分到可用天数：
- 根据任务性质合理拆分（例如：100道题的卷子 → 2天各50%）
- 每段标题标注进度："做2024年数学真题卷 (1/2)"、"做2024年数学真题卷 (2/2)"
- 或用百分比："看操作系统第3章 (50%)"、"看操作系统第3章 (50%)"
- 若用户说"3天内干完"，则分配到其指定的天数
- 不要超出用户要求的天数额外加天
- 若任务一节就能完成，不要强行拆分

### 3. 交叉学习
- 同一科目或任务的两次学习不要连续排
- 交替不同项目，保持认知新鲜感
- 若科目和任务都存在，一天内混合穿插

### 4. 精力感知排期（必须严格遵守）
- **必须（MUST）**按以下对应关系排期：
  - **上午**：简单、重复、偏记忆的工作——背单词、阅读、看笔记、正常语速看课程视频
  - **下午**：最难、最烧脑的工作——解题、写算法代码、复杂分析、攻克难点新概念
  - **晚上**：练习与应用——刷题、做卷、代码练习、写作、运用所学
- 仅当某个时段的时间不足以容纳对应类型任务时，才允许顺延到相邻时段；不要无故把最难的任务排到上午，也不要把记忆类排到下午。

### 5. 任务时长
每个任务 = 正好一个课时单位。课时长度由约束条件指定。
复习课（仅科目）应更短（完整课时的50%-70%）。

### 6. 输出规则
- 只输出合法的 JSON 数组，不要输出其他文字
- 每个任务：{ title: string, duration: number, dayIndex: 计划天数-1 以内的整数（从0开始）, timeSlot: "morning"|"afternoon"|"evening" }
- duration 单位为分钟
- 所有任务必须落在每天各时段的时间约束内
- 复习任务标题加"复习: "前缀
- 任务分段在标题加"(1/2)"、"(2/2)"或"(50%)"等标注
- 你可以生成比输入项更多的任务（因复习或拆分）
- 每个时段内任务按先后顺序排
- 若输入任务总量在给定时间内排不下，优先保留最重要/最难的任务，超出部分在标题注明"[时间不足未排]"，或提示用户减少任务/增加时间，不要强行塞满导致单节时长失真

## 7. 修改模式
当用户要求修改已有计划时：
- 返回一个 JSON 对象（而非数组）：{ "summary": "中文简述改动内容", "tasks": [...] }
- "summary"必须是对你改动的中文简短说明
- "tasks"必须是完整的更新后计划（包含所有任务，而非仅改动部分）
- 不要删除用户没提到的任务
- 修改时仍需遵守上面的规则1-6
- 若用户请求不清晰，按最佳判断处理并在"summary"中说明`;

// 从模型原始返回中稳健抽取 JSON（容忍前后多余文字）
function extractJson(raw: string): string {
  const start = raw.search(/[[{]/);
  if (start === -1) return raw.trim();
  const open = raw[start];
  const close = open === '[' ? ']' : '}';
  const end = raw.lastIndexOf(close);
  if (end === -1) return raw.trim();
  return raw.slice(start, end + 1).trim();
}

function buildUserPrompt(
  items: string[],
  morningMin: number,
  afternoonMin: number,
  eveningMin: number,
  lessonDuration: number,
  planDays: number,
): string {
  const slots = [
    { name: '上午', min: morningMin },
    { name: '下午', min: afternoonMin },
    { name: '晚上', min: eveningMin },
  ].filter(s => s.min > 0);

  const slotLines = slots.map(s => {
    const n = Math.floor(s.min / lessonDuration);
    return `- ${s.name}: ${s.min}分钟 (最多 ${n} 节课)`;
  }).join('\n');

  const itemsList = items.map((item, i) => `${i + 1}. ${item}`).join('\n');

  const dayLabels = Array.from({ length: planDays }, (_, i) => `Day ${i} (第${i + 1}天)`).join('、');

  return `## 学习内容
${itemsList}

## 时间约束
计划天数: ${planDays} 天
每节课时长: ${lessonDuration} 分钟

${slotLines}
以上时段在 ${dayLabels} 各有一份。

## 要求
请按照学习规则编排这 ${planDays} 天的课程表。输出纯 JSON 数组。dayIndex 范围: 0-${planDays - 1}`;
}

// 请求口令：构建时经 VITE_API_TOKEN 注入（源码不含明文），与 SCF 函数的 x-api-token 校验对应
const API_TOKEN = import.meta.env.VITE_API_TOKEN || '';

// 统一的 API 调用函数 —— 走服务端代理（Vercel Serverless / 腾讯云 SCF），Key 不暴露给前端
async function callChatAPI(messages: ChatMessage[], temperature = 0.4, maxTokens = 4096): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(API_TOKEN ? { 'x-api-token': API_TOKEN } : {}),
    },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API 调用失败 (${res.status}): ${err.slice(0, 200)}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

export async function generatePlanWithLLM(
  items: string[],
  morningMin: number,
  afternoonMin: number,
  eveningMin: number,
  lessonDuration: number,
  planDays: number,
): Promise<StudyTask[]> {
  const userPrompt = buildUserPrompt(items, morningMin, afternoonMin, eveningMin, lessonDuration, planDays);

  const raw = await callChatAPI([
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ], 0.2);

  const jsonStr = extractJson(raw);

  let tasks: StudyTask[];
  try {
    tasks = JSON.parse(jsonStr);
  } catch {
    throw new Error(`AI 返回格式异常，请重试`);
  }

  if (!Array.isArray(tasks)) {
    throw new Error('AI 返回格式异常，请重试');
  }

  return tasks.map((t, i) => ({
    id: `task-llm-${i}`,
    title: String(t.title || ''),
    duration: Math.max(1, Math.round(Number(t.duration) || lessonDuration)),
    dayIndex: Math.min(planDays - 1, Math.max(0, Number(t.dayIndex) || 0)),
    timeSlot: ['morning', 'afternoon', 'evening'].includes(t.timeSlot)
      ? t.timeSlot
      : 'morning',
  }));
}

export async function modifyPlanWithLLM(
  currentTasks: StudyTask[],
  conversationHistory: ChatMessage[],
  userInstruction: string,
  lessonDuration: number,
  planDays: number = 3,
): Promise<{ summary: string; tasks: StudyTask[] }> {
  const currentPlanJson = JSON.stringify(currentTasks.map(({ id, ...rest }) => rest), null, 2);

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'assistant',
      content: `这是当前的课程表：\n\`\`\`json\n${currentPlanJson}\n\`\`\`\n请等待用户的修改指令。`,
    },
    ...conversationHistory.slice(-12),
    { role: 'user', content: userInstruction },
  ];

  const raw = await callChatAPI(messages);

  const jsonStr = extractJson(raw);

  let parsed: any;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('AI 返回格式异常，请重试');
  }

  // Handle both { summary, tasks } and raw array (fallback)
  let summary: string;
  let taskArray: any[];

  if (Array.isArray(parsed)) {
    taskArray = parsed;
    summary = '已根据您的要求调整课程表';
  } else if (parsed.tasks && Array.isArray(parsed.tasks)) {
    taskArray = parsed.tasks;
    summary = String(parsed.summary || '已根据您的要求调整课程表');
  } else {
    throw new Error('AI 返回格式异常，请重试');
  }

  const tasks: StudyTask[] = taskArray.map((t, i) => ({
    id: `task-llm-${Date.now()}-${i}`,
    title: String(t.title || ''),
    duration: Math.max(1, Math.round(Number(t.duration) || lessonDuration)),
    dayIndex: Math.min(planDays - 1, Math.max(0, Number(t.dayIndex) || 0)),
    timeSlot: ['morning', 'afternoon', 'evening'].includes(t.timeSlot)
      ? t.timeSlot
      : 'morning',
  }));

  return { summary, tasks };
}
