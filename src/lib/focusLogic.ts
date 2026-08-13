// src/lib/focusLogic.ts
// 专注统计纯逻辑：统计聚合、连续天数、周进度、AI 计划执行度、时间分配。
// 从 focusStore / HomePage / StatsPage 抽取，保持行为一致，便于评测集直接引用测试。
// 注意：本模块只含纯函数，不依赖 zustand / IndexedDB / date-fns / DOM。

export interface FocusSessionLike {
  duration: number;
  phase?: string;
  completed?: boolean;
  startedAt: Date | string;
  endedAt?: Date | string | null;
}

export interface TodoLike {
  completed: boolean;
  sourcePlanTaskId?: string;
  completedPomodoros?: number;
  estimatedPomodoros?: number;
}

function toDate(d: Date | string): Date {
  return d instanceof Date ? d : new Date(d);
}

/** 本地时区 yyyy-MM-dd 键（与 date-fns format(d, 'yyyy-MM-dd') 一致） */
export function dateKey(d: Date | string): string {
  const dt = toDate(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 本周周一 0 点（weekStartsOn=1，与 HomePage/StatsPage 一致） */
export function mondayOf(now: Date): Date {
  const d = new Date(now);
  const dow = d.getDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + offset);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** 某日期（yyyy-MM-dd）的专注分钟数（duration 秒 → 向下取整分钟） */
export function minutesOn(sessions: FocusSessionLike[], key: string): number {
  return sessions
    .filter(s => dateKey(s.startedAt) === key)
    .reduce((sum, s) => sum + Math.floor(s.duration / 60), 0);
}

/** 连续专注天数：每天满 25 分钟计 1 天，从今天往回数直到中断（上限 365 天） */
export function computeStreak(sessions: FocusSessionLike[], now: Date): number {
  let count = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const min = minutesOn(sessions, dateKey(d));
    if (min >= 25) count++;
    else break;
  }
  return count;
}

export interface WeekDayInfo {
  label: string;
  active: boolean;
  completed: boolean;
}

/** 本周 7 天进度（对应 HomePage weekProgress）：label 中文，active=当日满 25 分钟，completed=不晚于今天 */
export function computeWeekProgress(sessions: FocusSessionLike[], now: Date): WeekDayInfo[] {
  const labels = ['一', '二', '三', '四', '五', '六', '日'];
  const monday = mondayOf(now);
  const days: WeekDayInfo[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const min = minutesOn(sessions, dateKey(d));
    days.push({ label: labels[i], active: min >= 25, completed: d <= now });
  }
  return days;
}

/** 本周完成率：active 天数 / 已过天数 * 100（对应 HomePage weekRate） */
export function computeWeekRate(sessions: FocusSessionLike[], now: Date): number {
  const progress = computeWeekProgress(sessions, now);
  const completedDays = progress.filter(d => d.active).length;
  const totalWeekDays = progress.filter(d => d.completed).length;
  return totalWeekDays > 0 ? Math.round((completedDays / totalWeekDays) * 100) : 0;
}

export interface PlanExec {
  done: number;
  total: number;
  pomoDone: number;
  pomoEst: number;
  taskRate: number; // 任务完成率（HomePage 的 AI 计划执行度）
  pomoRate: number; // 番茄执行率（StatsPage 的计划执行率）
}

/** AI 计划执行度：仅统计带 sourcePlanTaskId 的待办（对应 HomePage / StatsPage） */
export function computePlanExec(todos: TodoLike[]): PlanExec {
  const planTodos = todos.filter(t => t.sourcePlanTaskId);
  const done = planTodos.filter(t => t.completed).length;
  const pomoDone = planTodos.reduce((s, t) => s + (t.completedPomodoros || 0), 0);
  const pomoEst = planTodos.reduce((s, t) => s + (t.estimatedPomodoros || 0), 0);
  return {
    done,
    total: planTodos.length,
    pomoDone,
    pomoEst,
    taskRate: planTodos.length ? Math.round((done / planTodos.length) * 100) : 0,
    pomoRate: pomoEst > 0 ? Math.round((pomoDone / pomoEst) * 100) : 0,
  };
}

/** 时间分配：按阶段累计时长（秒），对应 StatsPage phaseStats */
export function computePhaseStats(sessions: FocusSessionLike[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) {
    const key = s.phase || 'focus';
    out[key] = (out[key] || 0) + s.duration;
  }
  return out;
}

export interface WeekDataPoint {
  name: string;
  分钟: number;
}

/** 本周每日专注分钟（对应 StatsPage weekData，name 用英文缩写 EEE） */
export function computeWeekData(sessions: FocusSessionLike[], now: Date): WeekDataPoint[] {
  const EEE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monday = mondayOf(now);
  const out: WeekDataPoint[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    out.push({ name: EEE[d.getDay()], 分钟: minutesOn(sessions, dateKey(d)) });
  }
  return out;
}
