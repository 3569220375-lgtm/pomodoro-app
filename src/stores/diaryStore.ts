import { create } from 'zustand';
import db, { type DiaryEntry } from '../db/database';

interface DiaryState {
  entries: DiaryEntry[];
  loading: boolean;
  loadEntries: () => Promise<void>;
  addEntry: (content: string, images: string[], mood?: string) => Promise<number>;
  updateEntry: (id: number, updates: Partial<DiaryEntry>) => Promise<void>;
  appendContent: (id: number, additionalContent: string) => Promise<void>;
  deleteEntry: (id: number) => Promise<void>;
}

export const useDiaryStore = create<DiaryState>((set, get) => ({
  entries: [],
  loading: false,

  loadEntries: async () => {
    set({ loading: true });
    const entries = await db.diaryEntries.orderBy('createdAt').reverse().toArray();
    set({ entries, loading: false });
  },

  addEntry: async (content, images, mood) => {
    const now = new Date();
    const entry: Omit<DiaryEntry, 'id'> = {
      content, images, mood,
      createdAt: now, updatedAt: now,
    };
    const id = await db.diaryEntries.add(entry);
    set({ entries: [{ ...entry, id }, ...get().entries] });
    return id as number;
  },

  updateEntry: async (id, updates) => {
    const data = { ...updates, updatedAt: new Date() };
    await db.diaryEntries.update(id, data);
    set({ entries: get().entries.map(e => e.id === id ? { ...e, ...data } : e) });
  },

  appendContent: async (id, additionalContent) => {
    const entry = get().entries.find(e => e.id === id);
    if (!entry) return;
    const newContent = entry.content + '\n\n' + additionalContent;
    await db.diaryEntries.update(id, { content: newContent, updatedAt: new Date() });
    set({ entries: get().entries.map(e => e.id === id ? { ...e, content: newContent, updatedAt: new Date() } : e) });
  },

  deleteEntry: async (id) => {
    await db.diaryEntries.delete(id);
    set({ entries: get().entries.filter(e => e.id !== id) });
  },
}));
