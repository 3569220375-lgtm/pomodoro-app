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
  sourcePlanTaskId?: string;   // 关联 AI 计划中的任务 id，用于去重与回溯
  plannedMinutes?: number;     // 计划中建议的专注时长（分钟）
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

export interface AIConversation {
  id?: number;
  content: string;
  morningDuration: number;
  afternoonDuration: number;
  eveningDuration: number;
  lessonDuration: number;
  planDays: number;
  tasks: any[];              // StudyTask[]
  chatMessages: any[];       // DisplayMessage[]
  conversationHistory: any[]; // ChatMessage[]
  hasPlan: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const db = new Dexie('PomodoroAppDB') as Dexie & {
  todos: EntityTable<Todo, 'id'>;
  focusSessions: EntityTable<FocusSession, 'id'>;
  diaryEntries: EntityTable<DiaryEntry, 'id'>;
  settings: EntityTable<Settings, 'id'>;
  aiConversations: EntityTable<AIConversation, 'id'>;
};

db.version(2).stores({
  todos: '++id, completed, priority, category, dueDate, createdAt, order',
  focusSessions: '++id, startedAt, endedAt, phase, completed, todoId',
  diaryEntries: '++id, createdAt, updatedAt',
  settings: '++id',
});

db.version(3).stores({
  todos: '++id, completed, priority, category, dueDate, createdAt, order',
  focusSessions: '++id, startedAt, endedAt, phase, completed, todoId',
  diaryEntries: '++id, createdAt, updatedAt',
  settings: '++id',
  aiConversations: '++id, updatedAt',
});

db.version(4).stores({
  todos: '++id, completed, priority, category, dueDate, createdAt, order, sourcePlanTaskId',
  focusSessions: '++id, startedAt, endedAt, phase, completed, todoId',
  diaryEntries: '++id, createdAt, updatedAt',
  settings: '++id',
  aiConversations: '++id, updatedAt',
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

// === AI Conversation Persistence ===

export async function saveAIConversation(data: Omit<AIConversation, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
  const existing = await db.aiConversations.toCollection().first();
  const now = new Date();
  if (existing) {
    await db.aiConversations.update(existing.id!, { ...data, updatedAt: now });
    return existing.id!;
  } else {
    const id = await db.aiConversations.add({ ...data, createdAt: now, updatedAt: now });
    if (id === undefined) {
      throw new Error('保存 AI 对话失败：数据库未返回记录 ID');
    }
    return id;
  }
}

export async function loadAIConversation(): Promise<AIConversation | null> {
  return await db.aiConversations.toCollection().first() || null;
}

export async function clearAIConversation(): Promise<void> {
  await db.aiConversations.clear();
}

export default db;
