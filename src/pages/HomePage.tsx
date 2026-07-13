import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, CheckSquare, BookOpen, Calendar, Users, BarChart3 } from 'lucide-react';
import { useTimerStore } from '../stores/timerStore';
import { useTodoStore } from '../stores/todoStore';
import { useFocusStore } from '../stores/focusStore';
import { useDiaryStore } from '../stores/diaryStore';
import { seedTestData } from '../lib/seedData';
import { format, getDay } from 'date-fns';

const weekDays = ['一', '二', '三', '四', '五', '六', '日'];

function CatDecoration() {
  const [src, setSrc] = useState('');
  useEffect(() => {
    setSrc(`https://cataas.com/cat/says/meow?width=120&height=120&position=center&t=${Date.now()}`);
  }, []);
  if (!src) return null;
  return (
    <div className="relative w-14 h-14 rounded-lg overflow-hidden opacity-35" style={{ filter: 'grayscale(0.6) sepia(0.3)' }}>
      <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { timeLeft, isRunning, pomodoroCount, start, loadSettings, focusModeActive } = useTimerStore();
  const { todos, loadTodos } = useTodoStore();
  const { stats, allSessions, loadStats, loadAllSessions } = useFocusStore();
  const { entries, loadEntries } = useDiaryStore();

  useEffect(() => {
    loadSettings(); loadTodos(); loadStats(); loadAllSessions(); loadEntries();
  }, []);

  const weekProgress = useMemo(() => {
    const today = new Date();
    const dayOfWeek = getDay(today);
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);
    const days: { label: string; active: boolean; completed: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = format(d, 'yyyy-MM-dd');
      const dayTotal = allSessions
        .filter(s => format(new Date(s.startedAt), 'yyyy-MM-dd') === key)
        .reduce((sum, s) => sum + Math.floor(s.duration / 60), 0);
      days.push({ label: weekDays[i], active: dayTotal >= 25, completed: d <= today });
    }
    return days;
  }, [allSessions]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const completedDays = weekProgress.filter(d => d.active).length;
  const totalWeekDays = weekProgress.filter(d => d.completed).length;
  const weekRate = totalWeekDays > 0 ? Math.round((completedDays / totalWeekDays) * 100) : 0;

  const streak = useMemo(() => {
    let count = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = format(d, 'yyyy-MM-dd');
      const min = allSessions
        .filter(s => format(new Date(s.startedAt), 'yyyy-MM-dd') === key)
        .reduce((sum, s) => sum + Math.floor(s.duration / 60), 0);
      if (min >= 25) count++;
      else break;
    }
    return count;
  }, [allSessions]);

  const totalDays = useMemo(() => {
    if (allSessions.length === 0) return 1;
    const first = allSessions.reduce((earliest, s) =>
      new Date(s.startedAt) < earliest ? new Date(s.startedAt) : earliest,
      new Date()
    );
    return Math.max(1, Math.ceil((new Date().getTime() - first.getTime()) / (1000 * 60 * 60 * 24)));
  }, [allSessions]);

  const todayTodos = todos.filter(t =>
    !t.completed || (t.completedAt && format(new Date(t.completedAt), 'yyyy-MM-dd') === todayStr)
  );
  const activeTodos = todayTodos.filter(t => !t.completed).slice(0, 4);
  const todayCompleted = todayTodos.filter(t => t.completed).length;
  const latestDiary = entries.slice(0, 2);

  const [seeding, setSeeding] = useState(false);
  const handleSeed = async () => {
    setSeeding(true);
    await seedTestData();
    await Promise.all([loadTodos(), loadStats(), loadAllSessions(), loadEntries()]);
    setSeeding(false);
  };

  const formatMin = (mins: number) => {
    if (mins >= 60) return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分钟`;
    return `${mins} 分钟`;
  };

  const handleTimerTap = () => {
    if (focusModeActive && isRunning) { navigate('/timer'); }
    else if (isRunning) { navigate('/timer'); }
    else { start(); }
  };

  return (
    <div className="min-h-full px-5 pt-8 pb-2 max-w-md mx-auto">

      {/* Hero */}
      <div className="mb-10 animate-fade-up stagger-1">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
            今日 &middot; 第 {totalDays} 天
          </span>
          <CatDecoration />
        </div>
        <h1 className="serif text-[2.5rem] leading-[1.1] font-bold text-[var(--color-text)] mb-3 tracking-[-0.03em]">
          {isRunning ? '专注中' : '一次只做\n一件事'}
        </h1>
        <p className="text-[15px] text-[var(--color-text-muted)] leading-relaxed max-w-sm">
          {isRunning
            ? '保持节奏，时间在流淌。'
            : `连续专注 ${streak} 天。你的注意力是最珍贵的东西。`}
        </p>
      </div>

      {/* 本周统计卡 */}
      <div className="card-minimal p-6 mb-4 animate-fade-up stagger-2">
        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-1">本周</p>
            <p className="text-3xl serif font-bold text-[var(--color-text)]">{formatMin(stats.todayTotal)}</p>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              {completedDays}/{totalWeekDays} 天完成 &middot; 连续 {streak} 天
            </p>
          </div>
          <div className="text-right">
            <span className="text-5xl serif font-bold text-[var(--color-primary)]">{weekRate}</span>
            <span className="text-lg text-[var(--color-primary)]/50">%</span>
          </div>
        </div>

        {/* 星期进度条 */}
        <div className="flex items-end gap-[5px]">
          {weekProgress.map((d, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
              <div
                className="w-full rounded-[3px] transition-colors duration-300"
                style={{
                  height: '44px',
                  backgroundColor: d.active
                    ? 'var(--color-primary)'
                    : d.completed ? '#F0EDE8' : '#F5F3F0',
                }}
              />
              <span className={`text-[10px] font-medium ${
                d.active ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
              }`}>
                {d.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 快速计时 */}
      <button
        onClick={handleTimerTap}
        className="card-minimal w-full p-5 mb-4 flex items-center gap-4 active:scale-[0.985] transition-transform"
      >
        <div className="w-11 h-11 rounded-lg bg-[var(--color-primary-light)] flex items-center justify-center flex-shrink-0">
          {isRunning
            ? <Pause size={20} className="text-[var(--color-primary)]" />
            : <Play size={20} className="text-[var(--color-primary)] ml-0.5" />
          }
        </div>
        <div className="text-left flex-1">
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {isRunning ? '正在计时' : '开始专注'}
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {isRunning
              ? `剩余 ${String(Math.floor(timeLeft / 60)).padStart(2, '0')}:${String(timeLeft % 60).padStart(2, '0')}`
              : '25 分钟番茄钟'}
          </p>
        </div>
        <span className="mono text-sm text-[var(--color-text-muted)]">{pomodoroCount}</span>
      </button>

      {/* 快捷入口 */}
      <div className="grid grid-cols-3 gap-2 mb-5 animate-fade-up stagger-3">
        {[
          { icon: CheckSquare, label: '待办', path: '/todo' },
          { icon: BookOpen, label: '日记', path: '/diary' },
          { icon: Calendar, label: '日历', path: '/calendar' },
          { icon: Users, label: '自习', path: '/study' },
          { icon: BarChart3, label: '统计', path: '/stats' },
          { icon: Play, label: '计时', path: '/timer' },
        ].map(({ icon: Icon, label, path }) => (
          <button
            key={path}
            onClick={() => navigate(path)}
            className="flex flex-col items-center gap-1.5 py-3.5 rounded-lg bg-white border border-[#EAEAEA] hover:bg-[#F8F6F2] transition-colors active:scale-[0.97]"
          >
            <Icon size={20} className="text-[var(--color-primary)]" strokeWidth={1.8} />
            <span className="text-[11px] text-[var(--color-text-muted)] font-medium">{label}</span>
          </button>
        ))}
      </div>

      {/* 今日待办 */}
      {activeTodos.length > 0 && (
        <div className="card-minimal p-5 mb-4 animate-fade-up stagger-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--color-text-muted)]">今日待办</h3>
            <span className="mono text-xs text-[var(--color-text-muted)]">{todayCompleted}/{todayTodos.length}</span>
          </div>
          <div className="space-y-2">
            {activeTodos.map(t => (
              <div key={t.id} className="flex items-center gap-3 text-sm group">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] flex-shrink-0 group-hover:scale-125 transition-transform" />
                <span className="text-[var(--color-text)] truncate">{t.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 最近日记 */}
      {latestDiary.length > 0 && (
        <div className="card-minimal p-5 mb-4 animate-fade-up stagger-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--color-text-muted)]">日记</h3>
            <button onClick={() => navigate('/diary')} className="text-xs text-[var(--color-primary)] hover:underline">全部</button>
          </div>
          <div className="space-y-2.5">
            {latestDiary.map(e => (
              <div key={e.id} className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 text-right">
                  <span className="mono text-xs text-[var(--color-text-muted)]">{format(new Date(e.createdAt), 'd')}</span>
                </div>
                <p className="text-sm text-[var(--color-text)] truncate">
                  {e.content.replace(/#/g, '').slice(0, 40) || '图片日记'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 测试数据 */}
      <button
        onClick={handleSeed}
        disabled={seeding}
        className="w-full py-2.5 rounded-lg text-[11px] text-[var(--color-text-muted)] border border-dashed border-[#EAEAEA] hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] disabled:opacity-40 transition-all mb-6"
      >
        {seeding ? '注入中...' : '注入测试数据'}
      </button>
    </div>
  );
}
