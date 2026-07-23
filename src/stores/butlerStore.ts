import { create } from 'zustand';
import { generatePlanWithLLM, isApiConfigured } from '../services/planService';

export interface StudyTask {
  id: string;
  title: string;
  duration: number;
  dayIndex: number;
  timeSlot: 'morning' | 'afternoon' | 'evening';
}

interface ButlerState {
  content: string;
  morningDuration: number;
  afternoonDuration: number;
  eveningDuration: number;
  lessonDuration: number;
  planDays: number;
  tasks: StudyTask[];
  hasPlan: boolean;
  loading: boolean;
  error: string | null;

  setContent: (content: string) => void;
  setMorningDuration: (v: number) => void;
  setAfternoonDuration: (v: number) => void;
  setEveningDuration: (v: number) => void;
  setLessonDuration: (v: number) => void;
  setPlanDays: (v: number) => void;
  generatePlan: () => Promise<void>;
}

function generatePlanLocally(
  items: string[],
  morningMin: number,
  afternoonMin: number,
  eveningMin: number,
  lessonMin: number,
  planDays: number,
): StudyTask[] {
  if (items.length === 0) return [];

  const slots = [
    { slot: 'morning' as const, totalMin: morningMin },
    { slot: 'afternoon' as const, totalMin: afternoonMin },
    { slot: 'evening' as const, totalMin: eveningMin },
  ].filter(s => s.totalMin > 0);

  if (slots.length === 0) return [];

  const capacityPerSlot = slots.map(s => ({
    ...s,
    perDay: Math.floor(s.totalMin / lessonMin),
  }));
  const totalCapacity = capacityPerSlot.reduce((s, c) => s + c.perDay * planDays, 0);

  const itemCount = Math.min(items.length, totalCapacity);
  const tasks: StudyTask[] = [];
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

export const useButlerStore = create<ButlerState>((set, get) => ({
  content: '',
  morningDuration: 120,
  afternoonDuration: 180,
  eveningDuration: 120,
  lessonDuration: 25,
  planDays: 3,
  tasks: [],
  hasPlan: false,
  loading: false,
  error: null,

  setContent: (content) => set({ content }),
  setMorningDuration: (v) => set({ morningDuration: Math.max(0, v) }),
  setAfternoonDuration: (v) => set({ afternoonDuration: Math.max(0, v) }),
  setEveningDuration: (v) => set({ eveningDuration: Math.max(0, v) }),
  setLessonDuration: (v) => set({ lessonDuration: v }),
  setPlanDays: (v) => set({ planDays: v }),

  generatePlan: async () => {
    const { content, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays } = get();
    const items = content
      .split('\n')
      .map(l => l.replace(/^[-*\d.]+\s*/, '').trim())
      .filter(Boolean);

    if (items.length === 0) {
      set({ tasks: [], hasPlan: false });
      return;
    }

    // Try LLM first, fall back to local if no API key
    if (isApiConfigured()) {
      set({ loading: true, error: null });
      try {
        const tasks = await generatePlanWithLLM(
          items, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays,
        );
        set({ tasks, hasPlan: true, loading: false });
      } catch (e: any) {
        set({ error: e.message || 'AI 生成失败，请检查网络', loading: false });
      }
    } else {
      // Local fallback
      const tasks = generatePlanLocally(items, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays);
      set({ tasks, hasPlan: true, error: null });
    }
  },
}));
