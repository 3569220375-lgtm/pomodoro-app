import Dexie, { type EntityTable } from 'dexie';

export interface Todo {
  id?: number;
  title: string;
  completed: boolean;
  completedAt?: Date;
  priority: 'high' | 'medium' | 'low';
  category: string;
  dueDate?: Date;
  estimatedPomodoros: number;
  completedPomodoros: number;
  note?: string;
  createdAt: Date;
  order: number;
}

export interface FocusSession {
  id?: number;
  duration: number;
  targetDuration: number;
  phase: 'focus' | 'shortBreak' | 'longBreak';
  completed: boolean;
  interrupted: boolean;
  startedAt: Date;
  endedAt?: Date;
  todoId?: number;
}

export interface DiaryEntry {
  id?: number;
  content: string;
  images: string[];
  mood?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Settings {
  id?: number;
  focusDuration: number;
  shortBreak: number;
  longBreak: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartPomodoros: boolean;
  alarmVolume: number;
  theme: 'dark' | 'light';
  timerMode: 'countdown' | 'countup';
  focusMode: 'normal' | 'strict' | 'soft';
}

const db = new Dexie('PomodoroAppDB') as Dexie & {
  todos: EntityTable<Todo, 'id'>;
  focusSessions: EntityTable<FocusSession, 'id'>;
  diaryEntries: EntityTable<DiaryEntry, 'id'>;
  settings: EntityTable<Settings, 'id'>;
};

db.version(2).stores({
  todos: '++id, completed, priority, category, dueDate, createdAt, order',
  focusSessions: '++id, startedAt, endedAt, phase, completed, todoId',
  diaryEntries: '++id, createdAt, updatedAt',
  settings: '++id',
});

db.on('populate', () => {
  db.settings.add({
    focusDuration: 25, shortBreak: 5, longBreak: 15,
    longBreakInterval: 4, autoStartBreaks: true,
    autoStartPomodoros: false, alarmVolume: 80,
    theme: 'dark', timerMode: 'countdown', focusMode: 'normal',
  });
});

export async function getSettings(): Promise<Settings> {
  const settings = await db.settings.toCollection().first();
  return settings || {
    focusDuration: 25, shortBreak: 5, longBreak: 15,
    longBreakInterval: 4, autoStartBreaks: true,
    autoStartPomodoros: false, alarmVolume: 80,
    theme: 'dark', timerMode: 'countdown', focusMode: 'normal',
  };
}

export async function updateSettings(updates: Partial<Settings>): Promise<void> {
  const settings = await db.settings.toCollection().first();
  if (settings) {
    await db.settings.update(settings.id!, updates);
  } else {
    await db.settings.add({
      focusDuration: 25, shortBreak: 5, longBreak: 15,
      longBreakInterval: 4, autoStartBreaks: true,
      autoStartPomodoros: false, alarmVolume: 80,
      theme: 'dark', timerMode: 'countdown', focusMode: 'normal',
      ...updates,
    });
  }
}

export default db;
