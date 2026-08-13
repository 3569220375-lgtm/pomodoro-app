// checker.mjs
// ─────────────────────────────────────────────────────────────────────────────
// 确定性检查器集合 + 被测纯函数快照。
//
// 被测纯函数（复制自 src，2026-08-12 快照）：
//   - diffPlans           ← src/stores/butlerStore.ts
//   - generatePlanLocally ← src/stores/butlerStore.ts
//   - simulateEnsurePlanTodo / simulateIncrement ← 复刻 src/stores/todoStore.ts 规则
//
// 检查器约定：
//   每个 chk* 函数返回 { pass: boolean, level: 'error'|'warn', msg: string }
//   - level 'error'：不通过即视为样本失败（退出码非零）
//   - level 'warn' ：不通过仅作提示，不计入失败（例如「应有复习」这类需人工确认的弱约束）
// ─────────────────────────────────────────────────────────────────────────────

export function normalizeTitle(t) {
  return t.trim().replace(/\s+/g, ' ');
}

// ── diffPlans（快照自 butlerStore.ts）──────────────────────────────────────
export function diffPlans(oldTasks, newTasks) {
  const oldByTitle = new Map();
  const newByTitle = new Map();
  for (const t of oldTasks) {
    const k = normalizeTitle(t.title);
    const arr = oldByTitle.get(k);
    if (arr) arr.push(t);
    else oldByTitle.set(k, [t]);
  }
  for (const t of newTasks) {
    const k = normalizeTitle(t.title);
    const arr = newByTitle.get(k);
    if (arr) arr.push(t);
    else newByTitle.set(k, [t]);
  }

  const changes = [];
  const titles = new Set([...oldByTitle.keys(), ...newByTitle.keys()]);
  for (const title of titles) {
    const oldList = oldByTitle.get(title) ?? [];
    const newList = newByTitle.get(title) ?? [];
    const maxLen = Math.max(oldList.length, newList.length);
    for (let i = 0; i < maxLen; i++) {
      const o = oldList[i];
      const n = newList[i];
      if (o && !n) {
        changes.push({ type: 'removed', title, timeSlot: o.timeSlot, dayIndex: o.dayIndex, duration: o.duration });
      } else if (!o && n) {
        changes.push({ type: 'added', title, timeSlot: n.timeSlot, dayIndex: n.dayIndex, duration: n.duration });
      } else if (o && n) {
        const before = { timeSlot: o.timeSlot, dayIndex: o.dayIndex, duration: o.duration };
        const after = { timeSlot: n.timeSlot, dayIndex: n.dayIndex, duration: n.duration };
        if (o.timeSlot !== n.timeSlot) {
          changes.push({ type: 'moved', title, before, after });
        } else if (o.dayIndex !== n.dayIndex) {
          changes.push({ type: 'rescheduled', title, before, after });
        } else if (o.duration !== n.duration) {
          changes.push({ type: 'edited', title, before, after });
        }
      }
    }
  }
  return changes;
}

// ── generatePlanLocally（快照自 butlerStore.ts）────────────────────────────
export function generatePlanLocally(
  items,
  morningMin,
  afternoonMin,
  eveningMin,
  lessonMin,
  planDays,
) {
  if (items.length === 0) return [];

  const slots = [
    { slot: 'morning', totalMin: morningMin },
    { slot: 'afternoon', totalMin: afternoonMin },
    { slot: 'evening', totalMin: eveningMin },
  ].filter((s) => s.totalMin > 0);

  if (slots.length === 0) return [];

  const capacityPerSlot = slots.map((s) => ({
    ...s,
    perDay: Math.floor(s.totalMin / lessonMin),
  }));
  const totalCapacity = capacityPerSlot.reduce((s, c) => s + c.perDay * planDays, 0);

  const itemCount = Math.min(items.length, totalCapacity);
  const tasks = [];
  let itemIdx = 0;

  for (let day = 0; day < planDays && itemIdx < itemCount; day++) {
    for (const cap of capacityPerSlot) {
      const n = Math.min(cap.perDay, itemCount - itemIdx);
      if (n <= 0) continue;

      const slotTotal = cap.totalMin;
      const baseDuration = lessonMin;
      const remainder = slotTotal - baseDuration * n;

      for (let i = 0; i < n && itemIdx < itemCount; i++) {
        const extra = i < remainder ? 1 : 0;
        tasks.push({
          id: `task-${day}-${cap.slot}-${i}`,
          title: items[itemIdx].trim(),
          duration: baseDuration + extra,
          dayIndex: day,
          timeSlot: cap.slot,
        });
        itemIdx++;
      }
    }
  }

  return tasks;
}

// ── 转待办 / 计时关联 规则复刻（来自 todoStore.ts）─────────────────────────
export function simulateEnsurePlanTodo(todos, input, focusDuration = 25) {
  const existing = todos.find((t) => t.sourcePlanTaskId === input.sourcePlanTaskId);
  if (existing?.id != null) return { created: false, id: existing.id, todos };
  const estimated = Math.max(1, Math.round((input.plannedMinutes || 0) / focusDuration));
  const nextId = (todos.length ? Math.max(...todos.map((t) => t.id ?? 0)) : 0) + 1;
  const newTodo = {
    id: nextId,
    title: input.title,
    estimatedPomodoros: estimated,
    sourcePlanTaskId: input.sourcePlanTaskId,
    plannedMinutes: input.plannedMinutes,
  };
  return { created: true, id: nextId, todos: [...todos, newTodo] };
}

export function simulateIncrement(todo) {
  return Math.min(todo.estimatedPomodoros, todo.completedPomodoros + 1);
}

// ── 原子检查器 ───────────────────────────────────────────────────────────────
const SLOTS = ['morning', 'afternoon', 'evening'];

export function chkIsArray(tasks) {
  return {
    pass: Array.isArray(tasks),
    level: 'error',
    msg: Array.isArray(tasks) ? '输出为数组' : `输出非数组（${typeof tasks}）`,
  };
}

export function chkTaskShape(tasks) {
  if (!Array.isArray(tasks)) return { pass: false, level: 'error', msg: '非数组，跳过字段检查' };
  const bad = [];
  tasks.forEach((t, i) => {
    if (typeof t.title !== 'string' || !t.title.trim()) bad.push(`#${i} title 缺失`);
    if (typeof t.duration !== 'number' || !isFinite(t.duration)) bad.push(`#${i} duration 非数字`);
    if (typeof t.dayIndex !== 'number' || !isFinite(t.dayIndex)) bad.push(`#${i} dayIndex 非数字`);
    if (!SLOTS.includes(t.timeSlot)) bad.push(`#${i} timeSlot 非法:${t.timeSlot}`);
  });
  return {
    pass: bad.length === 0,
    level: 'error',
    msg: bad.length ? `字段异常 ${bad.length} 处: ${bad.slice(0, 5).join('; ')}` : `全部 ${tasks.length} 个任务字段合法`,
  };
}

export function chkDayRange(tasks, planDays) {
  const bad = tasks.filter((t) => t.dayIndex < 0 || t.dayIndex > planDays - 1);
  return {
    pass: bad.length === 0,
    level: 'error',
    msg: bad.length ? `dayIndex 越界 ${bad.length} 个（应 0..${planDays - 1}）` : `dayIndex 全部落在 0..${planDays - 1}`,
  };
}

export function chkTimeSlotEnum(tasks) {
  const bad = tasks.filter((t) => !SLOTS.includes(t.timeSlot));
  return {
    pass: bad.length === 0,
    level: 'error',
    msg: bad.length ? `非法 timeSlot: ${bad.map((t) => t.timeSlot).join(',')}` : 'timeSlot 全部合法',
  };
}

export function chkDurationPosInt(tasks) {
  const bad = tasks.filter((t) => !(t.duration > 0) || !Number.isInteger(t.duration));
  return {
    pass: bad.length === 0,
    level: 'error',
    msg: bad.length ? `${bad.length} 个 duration 非正整数` : 'duration 全部为正整分钟',
  };
}

// 硬约束：每个 (day, slot) 任务总时长不得超出该时段可用分钟（防止「塞满失真」）
export function chkSlotTotalWithinCap(tasks, constr) {
  const { morningMin, afternoonMin, eveningMin, planDays } = constr;
  const slotMin = { morning: morningMin, afternoon: afternoonMin, evening: eveningMin };
  const over = [];
  for (let d = 0; d < planDays; d++) {
    for (const s of SLOTS) {
      if (!slotMin[s]) continue;
      const sum = tasks
        .filter((t) => t.dayIndex === d && t.timeSlot === s)
        .reduce((a, t) => a + (t.duration || 0), 0);
      if (sum > slotMin[s]) over.push(`D${d}/${s}:${sum}>${slotMin[s]}`);
    }
  }
  return {
    pass: over.length === 0,
    level: 'error',
    msg: over.length ? `时段超载 ${over.length} 处: ${over.join('; ')}` : '各时段总时长均未超载',
  };
}

// 软约束：任务数不超过 floor(slotMin/lessonDuration)（复习课更短可能允许更多，故仅 warn）
export function chkSlotCountWithinCap(tasks, constr) {
  const { morningMin, afternoonMin, eveningMin, lessonDuration, planDays } = constr;
  const slotMin = { morning: morningMin, afternoon: afternoonMin, evening: eveningMin };
  const over = [];
  for (let d = 0; d < planDays; d++) {
    for (const s of SLOTS) {
      if (!slotMin[s]) continue;
      const cap = Math.floor(slotMin[s] / lessonDuration);
      const n = tasks.filter((t) => t.dayIndex === d && t.timeSlot === s).length;
      if (n > cap) over.push(`D${d}/${s}:${n}>${cap}`);
    }
  }
  return {
    pass: over.length === 0,
    level: 'warn',
    msg: over.length ? `任务数超基准容量 ${over.length} 处（可能因复习更短，需人工确认）: ${over.join('; ')}` : '任务数在基准容量内',
  };
}

// 修改模式：不得删除用户未提及的任务（按规范化标题计数配对）
export function chkNoMissingTasks(oldTasks, newTasks) {
  const norm = (arr) => {
    const m = new Map();
    for (const t of arr) {
      const k = normalizeTitle(t.title);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const oldM = norm(oldTasks);
  const newM = norm(newTasks);
  const missing = [];
  for (const [k, c] of oldM) {
    const nc = newM.get(k) || 0;
    if (nc < c) missing.push(`${k} 缺失 ${c - nc}`);
  }
  return {
    pass: missing.length === 0,
    level: 'error',
    msg: missing.length ? `改动后丢失任务: ${missing.join('; ')}` : '未丢失任何原有任务',
  };
}

export function chkSummaryNonEmpty(summary) {
  return {
    pass: typeof summary === 'string' && summary.trim().length > 0,
    level: 'error',
    msg: typeof summary === 'string' && summary.trim().length > 0 ? `summary: "${summary.trim().slice(0, 30)}…"` : 'summary 为空',
  };
}

// 验证 diffPlans 输出包含期望的变化（宽松匹配：每个期望项需在 changes 中找到同类型[+同标题]）
export function chkDiffMatches(changes, expected) {
  const norm = (s) => normalizeTitle(s || '');
  const used = new Set();
  const unmatched = [];
  for (const exp of expected) {
    let found = -1;
    for (let i = 0; i < changes.length; i++) {
      if (used.has(i)) continue;
      const c = changes[i];
      if (c.type !== exp.type) continue;
      if (exp.title != null && norm(c.title) !== norm(exp.title)) continue;
      found = i;
      break;
    }
    if (found >= 0) used.add(found);
    else unmatched.push(exp.title ? `${exp.type}:${exp.title}` : exp.type);
  }
  return {
    pass: unmatched.length === 0,
    level: 'error',
    msg: unmatched.length ? `diff 未匹配期望: ${unmatched.join('; ')}` : `diff 正确识别出 ${expected.length} 项期望变化`,
  };
}

// 弱约束：若计划≥2天，应存在「复习:」任务（科目间隔重复）。仅 warn。
export function chkReviewPrefix(tasks, planDays) {
  if (planDays < 2) return { pass: true, level: 'warn', msg: '单天计划，无需复习任务' };
  const has = tasks.some((t) => normalizeTitle(t.title).startsWith('复习:'));
  return {
    pass: has,
    level: 'warn',
    msg: has ? '存在复习任务' : '未检测到「复习:」任务（若含科目则建议补充，需人工确认）',
  };
}

// extractJson 稳健性：从带噪声/代码块的原始返回中正确抽取 JSON
export function chkExtractEquals(raw, expectedJson) {
  // 动态 import 以避免循环依赖
  const { extractJson } = extractJsonModule;
  const got = extractJson(raw);
  return {
    pass: got === expectedJson,
    level: 'error',
    msg: got === expectedJson ? 'extractJson 正确抽取' : `抽取结果不符: 期望[${expectedJson.slice(0, 20)}…] 实得[${got.slice(0, 20)}…]`,
  };
}

// 供 chkExtractEquals 使用的模块引用（避免顶层循环依赖）
import * as extractJsonModule from './promptSnapshot.mjs';
