import { useEffect, useState, useMemo } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval,
  format, isSameMonth, isSameDay, isToday, addMonths, subMonths,
} from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import { useTodoStore } from '../../stores/todoStore';
import { useFocusStore } from '../../stores/focusStore';

const todoColors: { bg: string; text: string }[] = [
  { bg: '#FDE8EE', text: '#E85D75' },
  { bg: '#E8F0FE', text: '#4A90D9' },
  { bg: '#FFF3D6', text: '#E8A530' },
  { bg: '#D4F2E7', text: '#3D9E6C' },
  { bg: '#F2E5F2', text: '#9B72B0' },
  { bg: '#FFE8D6', text: '#E8824A' },
];

export default function CalendarPage() {
  const { todos, loadTodos, addTodo } = useTodoStore();
  const { allSessions, loadAllSessions } = useFocusStore();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [newTodoTitle, setNewTodoTitle] = useState('');

  useEffect(() => { loadTodos(); loadAllSessions(); }, [loadTodos, loadAllSessions]);

  const handleAddForDate = async () => {
    if (!newTodoTitle.trim()) return;
    await addTodo({
      title: newTodoTitle.trim(),
      completed: false,
      priority: 'medium',
      category: '学习',
      dueDate: selectedDate,
      estimatedPomodoros: 1,
      note: '',
    });
    setNewTodoTitle('');
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const focusByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of allSessions) {
      const key = format(new Date(s.startedAt), 'yyyy-MM-dd');
      map[key] = (map[key] || 0) + Math.floor(s.duration / 60);
    }
    return map;
  }, [allSessions]);

  const todosByDate = useMemo(() => {
    const map: Record<string, typeof todos> = {};
    for (const t of todos) {
      if (t.dueDate) {
        const key = format(new Date(t.dueDate), 'yyyy-MM-dd');
        if (!map[key]) map[key] = [];
        map[key].push(t);
      }
    }
    return map;
  }, [todos]);

  const selectedKey = format(selectedDate, 'yyyy-MM-dd');
  const selectedTodos = todosByDate[selectedKey] || [];
  const selectedFocus = focusByDate[selectedKey] || 0;

  return (
    <div className="min-h-full px-4 py-6 max-w-md mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"><ChevronLeft size={22} /></button>
        <span className="text-lg font-semibold text-[var(--color-text)]">{format(currentDate, 'yyyy年 M月', { locale: zhCN })}</span>
        <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"><ChevronRight size={22} /></button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {['一','二','三','四','五','六','日'].map((d, i) => (
          <div key={d} className={`text-center text-xs font-medium py-1.5 ${i >= 5 ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-muted)]'}`}>{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 border-t border-zinc-200/60">
        {days.map(day => {
          const key = format(day, 'yyyy-MM-dd');
          const dayTodos = todosByDate[key] || [];
          const dayFocus = focusByDate[key] || 0;
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isTodayDate = isToday(day);
          const isSelected = isSameDay(day, selectedDate);

          return (
            <button
              key={key}
              onClick={() => setSelectedDate(day)}
              className="flex flex-col items-center pt-1.5 pb-1 border-b border-r border-[#EAEAEA]/60 min-h-[76px]"
              style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.6)' : 'transparent' }}
            >
              {/* Date number with today highlight — center top */}
              <span
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-sm leading-none mb-1 ${
                  isTodayDate
                    ? 'bg-[var(--color-primary)] text-white font-semibold'
                    : isCurrentMonth
                      ? 'text-[var(--color-text)] font-medium'
                      : 'text-[var(--color-text-muted)]/40'
                }`}
              >
                {format(day, 'd')}
              </span>

              {/* Focus dot */}
              {dayFocus >= 25 && (
                <span className="text-[9px] text-[var(--color-primary)] font-medium mb-0.5">{Math.floor(dayFocus / 60)}h{Math.floor(dayFocus % 60)}m</span>
              )}

              {/* Todo pills — full width bars */}
              <div className="flex flex-col gap-px w-full px-0.5">
                {dayTodos.slice(0, 3).map((t, i) => {
                  const colorSet = todoColors[i % todoColors.length];
                  return (
                    <div
                      key={t.id}
                      className="w-full text-[9px] leading-tight truncate rounded-sm px-1.5 py-0.5"
                      style={{
                        backgroundColor: colorSet.bg,
                        color: colorSet.text,
                      }}
                    >
                      {t.title.length > 8 ? t.title.slice(0, 8) + '..' : t.title}
                    </div>
                  );
                })}
                {dayTodos.length > 3 && (
                  <span className="text-[9px] text-[var(--color-text-muted)] pl-1.5">+{dayTodos.length - 3}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected date detail */}
      <div className="mt-6 card-minimal p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            {format(selectedDate, 'M月d日 EEEE', { locale: zhCN })}
          </h3>
          {selectedFocus > 0 && (
            <span className="flex items-center gap-1 text-xs text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2.5 py-1 rounded-full">
              <Circle size={8} fill="var(--color-primary)" stroke="none" />
              专注 {selectedFocus} 分钟
            </span>
          )}
        </div>

        {selectedTodos.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)] py-2">暂无待办事项</p>
        ) : (
          <div className="space-y-3">
            {selectedTodos.map((t, i) => {
              const colorSet = todoColors[i % todoColors.length];
              return (
                <div
                  key={t.id}
                  className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ backgroundColor: colorSet.bg + '80' }}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                      t.completed ? 'bg-green-400' : t.priority === 'high' ? 'bg-red-400' : t.priority === 'medium' ? 'bg-amber-400' : 'bg-green-400'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <span className={`text-sm ${t.completed ? 'line-through text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'}`}>
                      {t.title}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[var(--color-text-muted)]">{t.category}</span>
                      {t.estimatedPomodoros > 0 && (
                        <span className="text-xs text-[var(--color-text-muted)]">
                          {t.completedPomodoros}/{t.estimatedPomodoros} 番茄
                        </span>
                      )}
                    </div>
                  </div>
                  {t.completed && (
                    <span className="text-xs text-green-500 font-medium">✓ 完成</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 为选中日期添加待办 */}
        <div className="mt-4 pt-4 border-t border-[#EAEAEA]/60">
          <div className="flex gap-2">
            <input
              value={newTodoTitle}
              onChange={e => setNewTodoTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAddForDate(); }}
              placeholder={`为 ${format(selectedDate, 'M月d日', { locale: zhCN })} 添加待办`}
              className="flex-1 px-3 py-2 bg-[#F8F6F2] rounded-lg text-sm text-[var(--color-text)] placeholder-[var(--color-text-muted)] border border-[#EAEAEA] focus:outline-none focus:border-[var(--color-primary)]"
            />
            <button
              onClick={handleAddForDate}
              className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg text-sm font-medium hover:opacity-90 active:scale-[0.98] transition-all"
            >添加</button>
          </div>
        </div>
      </div>
    </div>
  );
}
