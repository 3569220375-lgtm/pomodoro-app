import { create } from 'zustand';
import db, { type FocusSession, type Settings } from '../db/database';

export type TimerPhase = 'idle' | 'focus' | 'shortBreak' | 'longBreak';
export type FocusModeType = 'normal' | 'strict' | 'soft';

interface TimerState {
  phase: TimerPhase;
  timeLeft: number;
  totalTime: number;
  timeElapsed: number;
  isRunning: boolean;
  pomodoroCount: number;
  settings: Settings;
  currentSessionStart: Date | null;
  currentTodoId: number | null;
  focusModeActive: boolean;

  loadSettings: () => Promise<void>;
  updateSettings: (updates: Partial<Settings>) => Promise<void>;
  setPhase: (phase: TimerPhase) => void;
  setTime: (minutes: number) => void;
  start: (todoId?: number) => void;
  pause: () => void;
  reset: () => void;
  tick: () => boolean;
  skip: () => void;
  enterFocusMode: () => void;
  exitFocusMode: () => void;
  startWithDuration: (minutes: number) => void;
}

const defaultSettings: Settings = {
  focusDuration: 25, shortBreak: 5, longBreak: 15,
  longBreakInterval: 4, autoStartBreaks: true,
  autoStartPomodoros: false, alarmVolume: 80,
  theme: 'dark', timerMode: 'countdown', focusMode: 'normal',
};

export const useTimerStore = create<TimerState>((set, get) => ({
  phase: 'idle',
  timeLeft: 25 * 60,
  totalTime: 25 * 60,
  timeElapsed: 0,
  isRunning: false,
  pomodoroCount: 0,
  settings: defaultSettings,
  currentSessionStart: null,
  currentTodoId: null,
  focusModeActive: false,

  loadSettings: async () => {
    const s = await import('../db/database').then(m => m.getSettings());
    const mins = s.focusDuration;
    set({ settings: s, timeLeft: mins * 60, totalTime: mins * 60, timeElapsed: 0 });
  },

  updateSettings: async (updates) => {
    await import('../db/database').then(m => m.updateSettings(updates));
    const settings = { ...get().settings, ...updates };
    set({ settings });
    if (get().phase === 'idle') {
      const mins = settings.focusDuration;
      set({ timeLeft: mins * 60, totalTime: mins * 60, timeElapsed: 0 });
    }
  },

  setPhase: (phase) => {
    const { settings } = get();
    let tl: number;
    switch (phase) {
      case 'focus': tl = settings.focusDuration * 60; break;
      case 'shortBreak': tl = settings.shortBreak * 60; break;
      case 'longBreak': tl = settings.longBreak * 60; break;
      default: tl = settings.focusDuration * 60;
    }
    set({ phase, timeLeft: tl, totalTime: tl, timeElapsed: 0, isRunning: false, currentSessionStart: null });
  },

  setTime: (minutes) => {
    set({ timeLeft: minutes * 60, totalTime: minutes * 60, timeElapsed: 0, isRunning: false });
  },

  start: (todoId) => {
    const { phase, settings } = get();
    if (phase === 'idle') {
      const mins = settings.focusDuration;
      set({
        phase: 'focus',
        timeLeft: mins * 60,
        totalTime: mins * 60,
        timeElapsed: 0,
      });
    }
    set({ isRunning: true, currentSessionStart: new Date(), currentTodoId: todoId ?? null, focusModeActive: true });
  },

  pause: () => set({ isRunning: false }),

  reset: () => {
    const { settings } = get();
    set({
      phase: 'idle',
      timeLeft: settings.focusDuration * 60,
      totalTime: settings.focusDuration * 60,
      timeElapsed: 0,
      isRunning: false,
      currentSessionStart: null,
      currentTodoId: null,
      focusModeActive: false,
    });
  },

  tick: () => {
    const state = get();
    if (!state.isRunning) return false;

    const isCountUp = state.settings.timerMode === 'countup';

    if (isCountUp) {
      const newElapsed = state.timeElapsed + 1;
      set({ timeElapsed: newElapsed });
      return false;
    }

    // Countdown mode
    const newTime = state.timeLeft - 1;
    if (newTime <= 0) {
      const session: Omit<FocusSession, 'id'> = {
        duration: state.totalTime,
        targetDuration: state.totalTime,
        phase: state.phase === 'idle' ? 'focus' : state.phase,
        completed: true, interrupted: false,
        startedAt: state.currentSessionStart || new Date(),
        endedAt: new Date(),
        todoId: state.currentTodoId ?? undefined,
      };
      db.focusSessions.add(session);

      const newCount = state.phase === 'focus' ? state.pomodoroCount + 1 : state.pomodoroCount;
      const { settings } = state;

      let nextPhase: TimerPhase;
      if (state.phase === 'focus') {
        nextPhase = newCount % settings.longBreakInterval === 0 ? 'longBreak' : 'shortBreak';
      } else {
        nextPhase = 'focus';
      }

      const duration = nextPhase === 'focus' ? settings.focusDuration :
        nextPhase === 'longBreak' ? settings.longBreak : settings.shortBreak;

      set({
        phase: nextPhase,
        timeLeft: duration * 60, totalTime: duration * 60, timeElapsed: 0,
        isRunning: settings.autoStartBreaks || settings.autoStartPomodoros,
        pomodoroCount: newCount,
        currentSessionStart: (settings.autoStartBreaks || settings.autoStartPomodoros) ? new Date() : null,
      });
      return true;
    }
    set({ timeLeft: newTime });
    return false;
  },

  skip: () => {
    const state = get();
    if (state.currentSessionStart) {
      const actualDuration = state.settings.timerMode === 'countup'
        ? state.timeElapsed
        : state.totalTime - state.timeLeft;
      db.focusSessions.add({
        duration: actualDuration,
        targetDuration: state.totalTime,
        phase: state.phase === 'idle' ? 'focus' : state.phase,
        completed: false, interrupted: true,
        startedAt: state.currentSessionStart,
        endedAt: new Date(),
        todoId: state.currentTodoId ?? undefined,
      });
    }
    get().reset();
  },

  enterFocusMode: () => set({ focusModeActive: true }),
  exitFocusMode: () => set({ focusModeActive: false }),

  startWithDuration: (minutes: number) => {
    set({
      phase: 'focus',
      timeLeft: minutes * 60,
      totalTime: minutes * 60,
      timeElapsed: 0,
      isRunning: true,
      currentSessionStart: new Date(),
      focusModeActive: true,
    });
  },
}));
