import type { StudyTask } from '../stores/butlerStore';

const DEEPSEEK_API_KEY = import.meta.env.VITE_DEEPSEEK_API_KEY || '';
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/v1';
const DEEPSEEK_MODEL = 'deepseek-chat';

let apiAvailable: boolean | null = null;

export function isApiConfigured(): boolean {
  if (apiAvailable !== null) return apiAvailable;
  apiAvailable = !!DEEPSEEK_API_KEY && DEEPSEEK_API_KEY !== 'sk-your-deepseek-api-key-here';
  return apiAvailable;
}

const SYSTEM_PROMPT = `You are an expert learning schedule designer. You apply evidence-based cognitive science to create optimal study plans (1-3 days, as specified by the user).

## Your Scheduling Rules

### 1. Spaced Repetition (艾宾浩斯遗忘曲线)
Memory-heavy subjects (vocabulary, facts, formulas, definitions) MUST have review sessions:
- Learned Day 1 → Review Day 2 (shorter, ~60% of original time)
- Learned Day 1 or 2 → Review Day 3 (shorter, ~50% of original time)
- Review sessions are separate tasks, labeled like "复习: [original item name]"

### 2. Interleaving (交叉学习)
- Never put two sessions of the SAME subject back-to-back
- Alternate between "hard thinking" (math, algorithms, physics) and "soft memorization" (English, vocabulary, reading)
- Within a time slot, vary subject types for cognitive freshness

### 3. Energy-aware Scheduling
- Morning: hardest / most logic-intensive subjects (math, algorithms, coding)
- Afternoon: medium difficulty, practice & application
- Evening: lighter memorization, reading, review

### 4. Review-New Balance
- ~70-75% of time for new learning, ~25-30% for review
- Day 1: mostly new content
- Day 2: mix of new + review from Day 1
- Day 3: new content + review from Day 1-2 + cumulative mini-review

### 5. Task Duration
Each task = exactly one lesson unit. The lesson duration is specified in the constraints.
Review tasks should be shorter (50-70% of a full lesson).

### 6. Output Rules
- Output ONLY a valid JSON array, no other text
- Each task: { title: string, duration: number, dayIndex: 0|1|2, timeSlot: "morning"|"afternoon"|"evening" }
- duration is in MINUTES
- All tasks must fit within the given time constraints per slot per day
- Review tasks should be marked with "复习: " prefix in the title
- You may create MORE tasks than input items (due to reviews)
- Order tasks within each slot from first to last`;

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

export async function generatePlanWithLLM(
  items: string[],
  morningMin: number,
  afternoonMin: number,
  eveningMin: number,
  lessonDuration: number,
  planDays: number,
): Promise<StudyTask[]> {
  const userPrompt = buildUserPrompt(items, morningMin, afternoonMin, eveningMin, lessonDuration, planDays);

  const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API 调用失败 (${res.status}): ${err.slice(0, 200)}`);
  }

  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content || '';
  const jsonStr = raw.replace(/```json\s*|```/g, '').trim();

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
    dayIndex: Math.min(2, Math.max(0, Number(t.dayIndex) || 0)),
    timeSlot: ['morning', 'afternoon', 'evening'].includes(t.timeSlot)
      ? t.timeSlot
      : 'morning',
  }));
}
