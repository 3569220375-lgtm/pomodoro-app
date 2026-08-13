// src/lib/timerLogic.ts
// 计时器核心纯逻辑：阶段流转决策与会话记录构建。
// 从 timerStore.tick / skip 抽取，保持行为一致，便于评测集直接引用测试。
// 注意：本模块只含纯函数，不依赖 zustand / IndexedDB / DOM。

export type TimerPhase = 'idle' | 'focus' | 'shortBreak' | 'longBreak';

export interface PhaseSettings {
  focusDuration: number;
  shortBreak: number;
  longBreak: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartPomodoros: boolean;
}

export interface NextPhaseResult {
  phase: TimerPhase;
  timeLeft: number;
  totalTime: number;
  pomodoroCount: number;
  isRunning: boolean;
}

/**
 * 阶段完成后的下一阶段流转决策（纯函数）。
 * 对应 timerStore.tick() 中「新计时阶段计算」分支：
 * - 专注完成 → 番茄计数 +1；每 longBreakInterval 个番茄进入长休息，否则短休息
 * - 休息完成 → 回到专注
 * - 是否自动开始由 autoStartBreaks / autoStartPomodoros 决定
 */
export function computeNextPhase(
  currentPhase: TimerPhase,
  pomodoroCount: number,
  settings: PhaseSettings,
): NextPhaseResult {
  const newCount = currentPhase === 'focus' ? pomodoroCount + 1 : pomodoroCount;
  let nextPhase: TimerPhase;
  if (currentPhase === 'focus') {
    nextPhase = newCount % settings.longBreakInterval === 0 ? 'longBreak' : 'shortBreak';
  } else {
    nextPhase = 'focus';
  }
  const duration =
    nextPhase === 'focus'
      ? settings.focusDuration
      : nextPhase === 'longBreak'
        ? settings.longBreak
        : settings.shortBreak;
  const isRunning = settings.autoStartBreaks || settings.autoStartPomodoros;
  return {
    phase: nextPhase,
    timeLeft: duration * 60,
    totalTime: duration * 60,
    pomodoroCount: newCount,
    isRunning,
  };
}

export interface SessionInput {
  totalTime: number;
  /** 实际计入会话的时长（秒）；不传则等于 totalTime（完成会话）；跳过时传实际已计时长 */
  duration?: number;
  phase: TimerPhase;
  startedAt: Date;
  endedAt: Date;
  completed: boolean;
  interrupted: boolean;
  todoId?: number;
}

export interface FocusSessionRecord {
  duration: number;
  targetDuration: number;
  phase: 'focus' | 'shortBreak' | 'longBreak';
  completed: boolean;
  interrupted: boolean;
  startedAt: Date;
  endedAt: Date;
  todoId?: number;
}

/**
 * 构建专注会话记录（纯函数）。
 * 对应 timerStore.tick() 完成分支与 skip() 的会话构建；
 * idle 阶段统一归一为 focus。
 */
export function buildFocusSession(input: SessionInput): FocusSessionRecord {
  return {
    duration: input.duration ?? input.totalTime,
    targetDuration: input.totalTime,
    phase: input.phase === 'idle' ? 'focus' : input.phase,
    completed: input.completed,
    interrupted: input.interrupted,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    todoId: input.todoId ?? undefined,
  };
}

/**
 * 计划转待办的番茄数估算：max(1, round(plannedMinutes / focusDuration))。
 * 对应 todoStore.ensurePlanTodo 中的 estimatedPomodoros 计算。
 */
export function estimatePomodoros(plannedMinutes: number, focusDuration: number): number {
  return Math.max(1, Math.round(plannedMinutes / focusDuration));
}

/**
 * 番茄数封顶：completed + 1 不超过 estimated。
 * 对应 todoStore.incrementCompletedPomodoro 的封顶逻辑。
 */
export function capPomodoro(completed: number, estimated: number): number {
  return Math.min(estimated, completed + 1);
}
