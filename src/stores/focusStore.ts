import { create } from 'zustand';
import db, { type FocusSession } from '../db/database';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';

interface FocusStats {
  todayTotal: number;
  weekTotal: number;
  monthTotal: number;
  todaySessions: number;
  weekSessions: number;
  totalSessions: number;
  sessions: FocusSession[];
}

interface FocusState {
  stats: FocusStats;
  allSessions: FocusSession[];
  loading: boolean;
  loadStats: () => Promise<void>;
  loadAllSessions: () => Promise<void>;
}

export const useFocusStore = create<FocusState>((set) => ({
  stats: {
    todayTotal: 0, weekTotal: 0, monthTotal: 0,
    todaySessions: 0, weekSessions: 0, totalSessions: 0,
    sessions: [],
  },
  allSessions: [],
  loading: false,

  loadStats: async () => {
    set({ loading: true });
    const now = new Date();
    const todaySessions = await db.focusSessions
      .where('startedAt').between(startOfDay(now), endOfDay(now)).toArray();
    const weekSessions = await db.focusSessions
      .where('startedAt').between(startOfWeek(now, { weekStartsOn: 1 }), endOfWeek(now, { weekStartsOn: 1 })).toArray();
    const monthSessions = await db.focusSessions
      .where('startedAt').between(startOfMonth(now), endOfMonth(now)).toArray();
    const allSessions = await db.focusSessions.orderBy('startedAt').reverse().toArray();

    set({
      stats: {
        todayTotal: todaySessions.reduce((s, r) => s + r.duration, 0),
        weekTotal: weekSessions.reduce((s, r) => s + r.duration, 0),
        monthTotal: monthSessions.reduce((s, r) => s + r.duration, 0),
        todaySessions: todaySessions.filter(s => s.completed).length,
        weekSessions: weekSessions.filter(s => s.completed).length,
        totalSessions: allSessions.filter(s => s.completed).length,
        sessions: todaySessions,
      },
      allSessions,
      loading: false,
    });
  },

  loadAllSessions: async () => {
    const sessions = await db.focusSessions.orderBy('startedAt').reverse().toArray();
    set({ allSessions: sessions });
  },
}));
