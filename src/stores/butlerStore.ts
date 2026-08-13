import { create } from 'zustand';
import { generatePlanWithLLM, modifyPlanWithLLM, isApiConfigured } from '../services/planService';
import type { ChatMessage } from '../services/planService';
import { saveAIConversation, loadAIConversation, clearAIConversation } from '../db/database';

export interface StudyTask {
  id: string;
  title: string;
  duration: number;
  dayIndex: number;
  timeSlot: 'morning' | 'afternoon' | 'evening';
}

export type { ChatMessage };

interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
}

// AI 修改计划时的结构化差异，用于 Preview / Apply 确认
export type ChangeType = 'added' | 'removed' | 'moved' | 'rescheduled' | 'edited';

export interface PlanChange {
  type: ChangeType;
  title: string;
  timeSlot?: 'morning' | 'afternoon' | 'evening';
  dayIndex?: number;
  duration?: number;
  before?: { timeSlot: 'morning' | 'afternoon' | 'evening'; dayIndex: number; duration: number };
  after?: { timeSlot: 'morning' | 'afternoon' | 'evening'; dayIndex: number; duration: number };
}

function normalizeTitle(t: string): string {
  return t.trim().replace(/\s+/g, ' ');
}

// 基于标题匹配当前计划与新计划，识别五类变化。
// 注意：LLM 每次生成的新任务 id 是随机的，因此使用规范化标题作为匹配键；
// 同名多实例按出现顺序逐对配对。这是适合 MVP 的近似差异，能覆盖增删、改时段、改期、调时长。
export function diffPlans(oldTasks: StudyTask[], newTasks: StudyTask[]): PlanChange[] {
  const oldByTitle = new Map<string, StudyTask[]>();
  const newByTitle = new Map<string, StudyTask[]>();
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

  const changes: PlanChange[] = [];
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

  // Chat / modification state
  chatMessages: DisplayMessage[];
  conversationHistory: ChatMessage[];
  chatLoading: boolean;

  // Preview / Apply 状态：modifyPlan 生成差异后不立即覆盖计划，等待用户确认
  pendingTasks: StudyTask[] | null;
  pendingChanges: PlanChange[] | null;
  // 已应用修改后的撤销快照（修改前的计划），为 null 表示无可撤销
  modificationPrevTasks: StudyTask[] | null;

  setContent: (content: string) => void;
  setMorningDuration: (v: number) => void;
  setAfternoonDuration: (v: number) => void;
  setEveningDuration: (v: number) => void;
  setLessonDuration: (v: number) => void;
  setPlanDays: (v: number) => void;
  generatePlan: () => Promise<void>;
  modifyPlan: (instruction: string) => Promise<void>;
  applyPendingChange: () => Promise<void>;
  discardPendingChange: () => void;
  undoLastModification: () => Promise<void>;
  clearChat: () => void;
  loadSavedState: () => Promise<void>;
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
  chatMessages: [],
  conversationHistory: [],
  chatLoading: false,
  pendingTasks: null,
  pendingChanges: null,
  modificationPrevTasks: null,

  setContent: (content) => set({ content }),
  setMorningDuration: (v) => set({ morningDuration: Math.max(0, v) }),
  setAfternoonDuration: (v) => set({ afternoonDuration: Math.max(0, v) }),
  setEveningDuration: (v) => set({ eveningDuration: Math.max(0, v) }),
  setLessonDuration: (v) => set({ lessonDuration: v }),
  setPlanDays: (v) => set({ planDays: v }),

  loadSavedState: async () => {
    try {
      const saved = await loadAIConversation();
      if (saved && saved.hasPlan && saved.tasks.length > 0) {
        set({
          content: saved.content || '',
          morningDuration: saved.morningDuration ?? 120,
          afternoonDuration: saved.afternoonDuration ?? 180,
          eveningDuration: saved.eveningDuration ?? 120,
          lessonDuration: saved.lessonDuration ?? 25,
          planDays: saved.planDays ?? 3,
          tasks: saved.tasks,
          hasPlan: true,
          chatMessages: saved.chatMessages || [],
          conversationHistory: saved.conversationHistory || [],
          pendingTasks: null,
          pendingChanges: null,
          modificationPrevTasks: null,
        });
      }
    } catch (e) {
      console.error('Failed to load saved conversation:', e);
    }
  },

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

    // Clear chat history when generating a new plan
    set({ loading: true, error: null, chatMessages: [], conversationHistory: [], pendingTasks: null, pendingChanges: null, modificationPrevTasks: null });

    // Try LLM first, fall back to local if no API key
    if (isApiConfigured()) {
      try {
        const tasks = await generatePlanWithLLM(
          items, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays,
        );
        set({ tasks, hasPlan: true, loading: false });
        // Persist to IndexedDB
        const state = get();
        await saveAIConversation({
          content: state.content,
          morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays,
          tasks, hasPlan: true,
          chatMessages: [], conversationHistory: [],
        });
      } catch (e: any) {
        set({ error: e.message || 'AI 生成失败，请检查网络', loading: false });
      }
    } else {
      // Local fallback
      const tasks = generatePlanLocally(items, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays);
      set({ tasks, hasPlan: true, error: null, loading: false });
      // Persist to IndexedDB
      await saveAIConversation({
        content: get().content,
        morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays,
        tasks, hasPlan: true,
        chatMessages: [], conversationHistory: [],
      });
    }
  },

  modifyPlan: async (instruction: string) => {
    const { tasks, conversationHistory, lessonDuration, hasPlan, planDays } = get();
    if (!hasPlan || tasks.length === 0) return;
    if (!isApiConfigured()) {
      set({ error: '未配置 API，无法使用 AI 修改功能' });
      return;
    }

    // Add user message to display immediately
    const userDisplayMsg: DisplayMessage = { role: 'user', content: instruction };
    set({
      chatMessages: [...get().chatMessages, userDisplayMsg],
      chatLoading: true,
      error: null,
      // 进入新的预览态前，清除上一次未处理/可撤销的状态
      pendingTasks: null,
      pendingChanges: null,
    });

    try {
      const result = await modifyPlanWithLLM(tasks, conversationHistory, instruction, lessonDuration, planDays);

      // Build the assistant message for conversation history (the JSON tasks)
      const assistantHistoryMsg: ChatMessage = {
        role: 'assistant',
        content: JSON.stringify(result.tasks.map(({ id, ...rest }) => rest)),
      };
      const userHistoryMsg: ChatMessage = { role: 'user', content: instruction };

      // Add assistant summary to display
      const assistantDisplayMsg: DisplayMessage = { role: 'assistant', content: result.summary };

      const newChatMessages = [...get().chatMessages, assistantDisplayMsg];
      const newConversationHistory = [...conversationHistory, userHistoryMsg, assistantHistoryMsg];

      const changes = diffPlans(tasks, result.tasks);

      // Preview 模式：不直接覆盖计划，把新计划与差异存入 pending，等待用户确认
      set({
        chatMessages: newChatMessages,
        conversationHistory: newConversationHistory,
        chatLoading: false,
        pendingTasks: result.tasks,
        pendingChanges: changes,
        modificationPrevTasks: tasks,
      });
    } catch (e: any) {
      const errorMsg = e.message || 'AI 修改失败，请重试';
      const assistantDisplayMsg: DisplayMessage = { role: 'assistant', content: `修改失败：${errorMsg}` };
      set({
        chatMessages: [...get().chatMessages, assistantDisplayMsg],
        chatLoading: false,
      });
    }
  },

  applyPendingChange: async () => {
    const { pendingTasks } = get();
    if (!pendingTasks) return;
    // 应用：用新计划覆盖，但保留 modificationPrevTasks 供撤销；清空 pending
    set({ tasks: pendingTasks, hasPlan: true, pendingTasks: null, pendingChanges: null });
    const state = get();
    await saveAIConversation({
      content: state.content,
      morningDuration: state.morningDuration,
      afternoonDuration: state.afternoonDuration,
      eveningDuration: state.eveningDuration,
      lessonDuration: state.lessonDuration,
      planDays: state.planDays,
      tasks: pendingTasks,
      hasPlan: true,
      chatMessages: state.chatMessages,
      conversationHistory: state.conversationHistory,
    });
  },

  discardPendingChange: () => {
    const { chatMessages, conversationHistory } = get();
    // 放弃：移除刚才追加的用户指令与 AI 回复气泡，计划保持不变
    set({
      chatMessages: chatMessages.slice(0, -2),
      conversationHistory: conversationHistory.slice(0, -2),
      pendingTasks: null,
      pendingChanges: null,
      modificationPrevTasks: null,
    });
  },

  undoLastModification: async () => {
    const { modificationPrevTasks, chatMessages, conversationHistory } = get();
    if (!modificationPrevTasks) return;
    // 撤销：恢复到修改前的计划，并移除对应的对话气泡
    set({
      tasks: modificationPrevTasks,
      hasPlan: true,
      chatMessages: chatMessages.slice(0, -2),
      conversationHistory: conversationHistory.slice(0, -2),
      modificationPrevTasks: null,
    });
    const state = get();
    await saveAIConversation({
      content: state.content,
      morningDuration: state.morningDuration,
      afternoonDuration: state.afternoonDuration,
      eveningDuration: state.eveningDuration,
      lessonDuration: state.lessonDuration,
      planDays: state.planDays,
      tasks: modificationPrevTasks,
      hasPlan: true,
      chatMessages: state.chatMessages,
      conversationHistory: state.conversationHistory,
    });
  },

  clearChat: () => {
    set({ chatMessages: [], conversationHistory: [], pendingTasks: null, pendingChanges: null, modificationPrevTasks: null });
    // Also clear from IndexedDB
    clearAIConversation().catch(console.error);
  },
}));
