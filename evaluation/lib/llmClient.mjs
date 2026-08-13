// llmClient.mjs
// 在线回归客户端：直接调用 DeepSeek（与 api/chat.ts 同模型、同 prompt 快照）。
// 仅在环境变量 DEEPSEEK_API_KEY 存在时启用；否则所有方法返回 null，
// 由 run.mjs 决定改用预录样本（离线）或跳过。
//
// 解析与字段映射逻辑复制自 src/services/planService.ts 的
// generatePlanWithLLM / modifyPlanWithLLM（2026-08-12 快照），以保证
// 评测对「AI 输出 → StudyTask[]」的契约判定与线上运行时一致。

import { SYSTEM_PROMPT, buildUserPrompt, extractJson } from './promptSnapshot.mjs';

const DEEPSEEK_MODEL = 'deepseek-chat';
const DEEPSEEK_URL = 'https://api.deepseek.com/v1/chat/completions';

export function onlineEnabled() {
  return Boolean(process.env.DEEPSEEK_API_KEY);
}

function mapTask(t, i, lessonDuration, planDays) {
  return {
    id: `task-llm-eval-${i}`,
    title: String(t.title || ''),
    duration: Math.max(1, Math.round(Number(t.duration) || lessonDuration)),
    dayIndex: Math.min(planDays - 1, Math.max(0, Number(t.dayIndex) || 0)),
    timeSlot: ['morning', 'afternoon', 'evening'].includes(t.timeSlot)
      ? t.timeSlot
      : 'morning',
  };
}

async function callDeepSeek(messages, temperature) {
  const res = await fetch(DEEPSEEK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages,
      temperature,
      max_tokens: 4096,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`DeepSeek ${res.status}: ${err.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// 生成计划（对应 planService.generatePlanWithLLM）
export async function generatePlan(
  items,
  morningMin,
  afternoonMin,
  eveningMin,
  lessonDuration,
  planDays,
) {
  if (!onlineEnabled()) return null;
  const userPrompt = buildUserPrompt(
    items,
    morningMin,
    afternoonMin,
    eveningMin,
    lessonDuration,
    planDays,
  );
  const raw = await callDeepSeek(
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
    0.2,
  );
  const tasks = JSON.parse(extractJson(raw));
  if (!Array.isArray(tasks)) throw new Error('AI 返回非数组');
  return tasks.map((t, i) => mapTask(t, i, lessonDuration, planDays));
}

// 修改计划（对应 planService.modifyPlanWithLLM）
export async function modifyPlan(
  currentTasks,
  conversationHistory,
  userInstruction,
  lessonDuration,
  planDays = 3,
) {
  if (!onlineEnabled()) return null;
  const currentPlanJson = JSON.stringify(
    currentTasks.map(({ id, ...rest }) => rest),
    null,
    2,
  );
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'assistant',
      content: `这是当前的课程表：\n\`\`\`json\n${currentPlanJson}\n\`\`\`\n请等待用户的修改指令。`,
    },
    ...(conversationHistory || []).slice(-12),
    { role: 'user', content: userInstruction },
  ];
  const raw = await callDeepSeek(messages, 0.4);
  const parsed = JSON.parse(extractJson(raw));
  let summary;
  let taskArray;
  if (Array.isArray(parsed)) {
    taskArray = parsed;
    summary = '已根据您的要求调整课程表';
  } else if (parsed.tasks && Array.isArray(parsed.tasks)) {
    taskArray = parsed.tasks;
    summary = String(parsed.summary || '已根据您的要求调整课程表');
  } else {
    throw new Error('AI 返回格式异常，请重试');
  }
  const tasks = taskArray.map((t, i) => mapTask(t, i, lessonDuration, planDays));
  return { summary, tasks };
}
