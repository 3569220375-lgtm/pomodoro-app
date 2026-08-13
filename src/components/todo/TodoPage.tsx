import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Calendar, Play } from 'lucide-react';
import { useTodoStore } from '../../stores/todoStore';
import { useTimerStore } from '../../stores/timerStore';
import type { Todo } from '../../db/database';

const categories = ['全部', '工作', '学习', '生活', '健康', '其他'];

export default function TodoPage() {
  const { todos, filter, loading, loadTodos, addTodo, deleteTodo, toggleTodo, setFilter } = useTodoStore();
  const startTimer = useTimerStore(s => s.start);
  const navigate = useNavigate();

  const handleFocus = (id: number) => {
    startTimer(id);
    navigate('/timer');
  };
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('全部');
  const [form, setForm] = useState({
    title: '', priority: 'medium' as Todo['priority'],
    category: '学习', dueDate: '', estimatedPomodoros: 1, note: '',
  });

  useEffect(() => { loadTodos(); }, [loadTodos]);

  const filteredTodos = todos.filter(t => {
    if (filter === 'completed') return t.completed;
    if (filter === 'today') {
      if (!t.dueDate) return false;
      return new Date(t.dueDate).toDateString() === new Date().toDateString();
    }
    if (filter === 'all') return !t.completed;
    return true;
  }).filter(t => {
    if (activeCategory !== '全部' && t.category !== activeCategory) return false;
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await addTodo({
      title: form.title, priority: form.priority, category: form.category,
      dueDate: form.dueDate ? new Date(form.dueDate) : undefined,
      estimatedPomodoros: form.estimatedPomodoros, note: form.note, completed: false,
    });
    setForm({ title: '', priority: 'medium', category: '学习', dueDate: '', estimatedPomodoros: 1, note: '' });
    setShowForm(false);
  };

  const priorityColor = (p: string) => p === 'high' ? 'bg-[var(--color-high)]' : p === 'medium' ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-low)]';

  return (
    <div className="min-h-full px-4 py-6 max-w-md mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-[var(--color-text)]">待办事项</h1>
        <div className="flex gap-2">
          <button onClick={() => navigate('/calendar')} className="w-9 h-9 rounded-lg bg-white border border-[#EAEAEA] text-[var(--color-text-muted)] flex items-center justify-center hover:bg-[#F8F6F2] transition-all active:scale-[0.97]" title="查看日历">
            <Calendar size={18} strokeWidth={1.8} />
          </button>
          <button onClick={() => setShowForm(!showForm)} className="w-9 h-9 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center hover:opacity-90 transition-all active:scale-[0.97]">
            <Plus size={18} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="relative mb-4">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
        <input
          type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="搜索待办事项..."
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-[#EAEAEA] rounded-lg text-[var(--color-text)] text-sm placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
        />
      </div>

      <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className="px-3 py-1.5 rounded-md text-xs whitespace-nowrap transition-all"
            style={{
              backgroundColor: activeCategory === cat ? 'var(--color-primary)' : '#FFFFFF',
              color: activeCategory === cat ? 'white' : 'var(--color-text-muted)',
              border: activeCategory === cat ? 'none' : '1px solid #EAEAEA',
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-4">
        {[['all', '进行中'], ['today', '今日'], ['completed', '已完成']].map(([key, label]) => (
          <button
            key={key as string}
            onClick={() => setFilter(key as string)}
            className="text-xs px-3 py-1 rounded-lg transition-colors"
            style={{
              backgroundColor: filter === key ? 'var(--color-surface-hover)' : 'transparent',
              color: filter === key ? 'var(--color-primary)' : 'var(--color-text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-4 p-4 card-minimal space-y-3">
          <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
            placeholder="新待办事项..." autoFocus
            className="w-full px-3 py-2.5 bg-[#F8F6F2] rounded-lg text-[var(--color-text)] text-sm placeholder-[var(--color-text-muted)] focus:outline-none" />
          <div className="flex gap-3">
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
              className="flex-1 px-3 py-2 bg-[#F8F6F2] rounded-lg text-[var(--color-text)] text-sm border border-[#EAEAEA]">
              {categories.filter(c => c !== '全部').map(c => <option key={c}>{c}</option>)}
            </select>
            <div className="flex gap-1">
              {(['high', 'medium', 'low'] as const).map(p => (
                <button key={p} type="button" onClick={() => setForm({ ...form, priority: p })}
                  className="px-3 py-2 rounded-md text-xs font-medium transition-all"
                  style={{
                    backgroundColor: form.priority === p ? `var(--color-${p})` : '#F8F6F2',
                    color: form.priority === p ? 'white' : 'var(--color-text-muted)',
                  }}>
                  {{high:'高',medium:'中',low:'低'}[p]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <span className="text-[10px] text-[var(--color-text-muted)] mb-1 block">截止日期</span>
              <input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 bg-[#F8F6F2] rounded-lg text-[var(--color-text)] text-sm border border-[#EAEAEA]" />
            </div>
            <div className="w-20">
              <span className="text-[10px] text-[var(--color-text-muted)] mb-1 block">番茄</span>
              <input type="number" value={form.estimatedPomodoros} onChange={e => setForm({ ...form, estimatedPomodoros: Number(e.target.value) || 1 })}
                min={1} max={20} className="w-full px-3 py-2 bg-[#F8F6F2] rounded-lg text-[var(--color-text)] text-sm border border-[#EAEAEA]" />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="flex-1 px-4 py-2.5 bg-[var(--color-primary)] text-white rounded-md text-sm font-medium hover:opacity-90 active:scale-[0.98] transition-all">添加</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 bg-[#F8F6F2] text-[var(--color-text-muted)] rounded-md text-sm active:scale-[0.98] transition-all">取消</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-center text-[var(--color-text-muted)] py-12">加载中...</div>
      ) : filteredTodos.length === 0 ? (
        <div className="text-center text-[var(--color-text-muted)] py-12">
          <p className="text-lg mb-2">暂无待办事项</p>
          <p className="text-sm">点击右上角 + 添加一个吧</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTodos.map(todo => (
            <div key={todo.id} className={`flex items-start gap-3 p-4 card-minimal transition-opacity ${todo.completed ? 'opacity-50' : ''}`}>
              <button onClick={() => toggleTodo(todo.id!)}
                className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                  todo.completed ? 'bg-[var(--color-low)] border-[var(--color-low)]' : 'border-[var(--color-text-muted)]'
                }`}>
                {todo.completed && <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6L5 9L10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm ${todo.completed ? 'line-through text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'}`}>{todo.title}</span>
                  <span className={`w-1.5 h-1.5 rounded-full ${priorityColor(todo.priority)}`} />
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-[var(--color-text-muted)]">{todo.category}</span>
                  {todo.dueDate && <span className="text-xs text-[var(--color-text-muted)]">{new Date(todo.dueDate).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}</span>}
                  <span className="text-xs text-[var(--color-text-muted)]">{todo.completedPomodoros}/{todo.estimatedPomodoros} 番茄</span>
                </div>
              </div>
              <button
                onClick={() => handleFocus(todo.id!)}
                disabled={todo.completed}
                title={todo.completed ? '已完成' : '开始专注'}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-primary)] disabled:opacity-30 text-xs transition-colors flex items-center gap-1"
              >
                <Play size={14} strokeWidth={2} />
                专注
              </button>
              <button onClick={() => deleteTodo(todo.id!)} className="text-[var(--color-text-muted)] hover:text-red-400 text-xs transition-colors">删除</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
