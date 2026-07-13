import { create } from 'zustand';
import db, { type Todo } from '../db/database';

interface TodoState {
  todos: Todo[];
  filter: 'all' | 'today' | 'completed' | string;
  loading: boolean;
  loadTodos: () => Promise<void>;
  addTodo: (todo: Omit<Todo, 'id' | 'createdAt' | 'order' | 'completedPomodoros'>) => Promise<void>;
  updateTodo: (id: number, updates: Partial<Todo>) => Promise<void>;
  deleteTodo: (id: number) => Promise<void>;
  toggleTodo: (id: number) => Promise<void>;
  setFilter: (filter: string) => void;
  reorder: (fromIndex: number, toIndex: number) => Promise<void>;
}

export const useTodoStore = create<TodoState>((set, get) => ({
  todos: [],
  filter: 'all',
  loading: false,

  loadTodos: async () => {
    set({ loading: true });
    const todos = await db.todos.orderBy('order').toArray();
    set({ todos, loading: false });
  },

  addTodo: async (data) => {
    const todos = get().todos;
    const maxOrder = todos.reduce((max, t) => Math.max(max, t.order), 0);
    const todo: Todo = {
      ...data,
      completed: false,
      completedPomodoros: 0,
      createdAt: new Date(),
      order: maxOrder + 1,
    };
    const id = await db.todos.add(todo);
    set({ todos: [...todos, { ...todo, id }] });
  },

  updateTodo: async (id, updates) => {
    await db.todos.update(id, updates);
    const todos = get().todos.map(t => t.id === id ? { ...t, ...updates } : t);
    set({ todos });
  },

  deleteTodo: async (id) => {
    await db.todos.delete(id);
    set({ todos: get().todos.filter(t => t.id !== id) });
  },

  toggleTodo: async (id) => {
    const todo = get().todos.find(t => t.id === id);
    if (!todo) return;
    const updates = { completed: !todo.completed, completedAt: !todo.completed ? new Date() : undefined };
    await db.todos.update(id, updates);
    set({ todos: get().todos.map(t => t.id === id ? { ...t, ...updates } : t) });
  },

  setFilter: (filter) => set({ filter }),

  reorder: async (fromIndex, toIndex) => {
    const todos = [...get().todos];
    const [moved] = todos.splice(fromIndex, 1);
    todos.splice(toIndex, 0, moved);
    const updated = todos.map((t, i) => ({ ...t, order: i }));
    set({ todos: updated });
    for (const t of updated) {
      await db.todos.update(t.id!, { order: t.order });
    }
  },
}));
