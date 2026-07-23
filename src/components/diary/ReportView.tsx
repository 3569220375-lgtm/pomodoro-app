import { useMemo } from 'react';
import { format, startOfWeek, endOfWeek, startOfDay, endOfDay, eachDayOfInterval, getDay } from 'date-fns';
import { Sparkles } from 'lucide-react';
import { useFocusStore } from '../../stores/focusStore';
import { useTodoStore } from '../../stores/todoStore';
import { useDiaryStore } from '../../stores/diaryStore';

const DAILY_ENCOURAGEMENTS = [
  '每一次专注，都是对未来的自己最好的投资。',
  '今天的努力会成为明天的底气。',
  '不必完美，但要持续。',
  '你今天比昨天更进步了一点点。',
  '专注是一种超能力，你正在练习它。',
  '完成比完美更重要，今天你已经做到了。',
  '一步一个脚印，你离目标又近了一天。',
  '记住：停下来思考也是生产力的一部分。',
];

const WEEKLY_ENCOURAGEMENTS = [
  '一周的坚持，让你离理想的自己又近了一步。',
  '回顾这一周，你已经完成了比想象中更多的事。',
  '每一份付出都会被时间记住。',
  '下周的你，会感谢这周没有放弃的自己。',
  '学习和专注是一场马拉松，不是短跑。你做得很好。',
];

function pickEncouragement(list: string[], seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  return list[Math.abs(hash) % list.length];
}

function formatMinutes(mins: number): string {
  if (mins < 60) return `${mins} 分钟`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
}

const weekDayNames = ['一', '二', '三', '四', '五', '六', '日'];

interface Props {
  mode: 'daily' | 'weekly';
}

export default function ReportView({ mode }: Props) {
  const allSessions = useFocusStore(s => s.allSessions);
  const todos = useTodoStore(s => s.todos);
  const entries = useDiaryStore(s => s.entries);

  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  const dailyReport = useMemo(() => {
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);

    const todaySessions = allSessions.filter(s => {
      const d = new Date(s.startedAt);
      return d >= todayStart && d <= todayEnd;
    });
    const totalFocus = todaySessions.reduce((sum, s) => sum + s.duration, 0);
    const completedSessions = todaySessions.filter(s => s.completed).length;
    const interrupted = todaySessions.filter(s => s.interrupted).length;

    const todayCompletedTodos = todos.filter(t =>
      t.completed && t.completedAt &&
      format(new Date(t.completedAt), 'yyyy-MM-dd') === todayStr,
    );

    const todayEntries = entries.filter(e =>
      format(new Date(e.createdAt), 'yyyy-MM-dd') === todayStr,
    );

    return {
      totalFocus,
      completedSessions,
      interrupted,
      totalSessions: todaySessions.length,
      completedTodos: todayCompletedTodos,
      entryCount: todayEntries.length,
      encouragement: pickEncouragement(DAILY_ENCOURAGEMENTS, todayStr),
    };
  }, [allSessions, todos, entries, todayStr, now]);

  const weeklyReport = useMemo(() => {
    const weekSessions = allSessions.filter(s => {
      const d = new Date(s.startedAt);
      return d >= weekStart && d <= weekEnd;
    });
    const totalFocus = weekSessions.reduce((sum, s) => sum + s.duration, 0);
    const completedSessions = weekSessions.filter(s => s.completed).length;
    const interrupted = weekSessions.filter(s => s.interrupted).length;

    const weekCompletedTodos = todos.filter(t =>
      t.completed && t.completedAt &&
      new Date(t.completedAt) >= weekStart && new Date(t.completedAt) <= weekEnd,
    );

    const weekEntries = entries.filter(e =>
      new Date(e.createdAt) >= weekStart && new Date(e.createdAt) <= weekEnd,
    );

    // Daily breakdown
    const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
    const dailyBreakdown = days.map(day => {
      const dayKey = format(day, 'yyyy-MM-dd');
      const dayMin = weekSessions
        .filter(s => format(new Date(s.startedAt), 'yyyy-MM-dd') === dayKey)
        .reduce((sum, s) => sum + s.duration, 0);
      const dayTodos = weekCompletedTodos.filter(t =>
        t.completedAt && format(new Date(t.completedAt), 'yyyy-MM-dd') === dayKey,
      );
      return {
        label: weekDayNames[(getDay(day) + 6) % 7],
        date: day,
        minutes: dayMin,
        todos: dayTodos.length,
        isToday: dayKey === todayStr,
      };
    });

    return {
      totalFocus,
      completedSessions,
      interrupted,
      totalSessions: weekSessions.length,
      completedTodos: weekCompletedTodos.length,
      entryCount: weekEntries.length,
      dailyBreakdown,
      encouragement: pickEncouragement(WEEKLY_ENCOURAGEMENTS, format(weekStart, 'yyyy-MM-dd')),
    };
  }, [allSessions, todos, entries, weekStart, weekEnd, todayStr]);

  if (mode === 'daily') {
    return (
      <div className="space-y-5 animate-fade-up">
        {/* Summary Card */}
        <div className="card-minimal p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-4">
            今日学习日报
          </h3>

          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="text-center">
              <p className="serif text-2xl font-bold text-[var(--color-primary)]">
                {dailyReport.totalFocus > 0 ? Math.floor(dailyReport.totalFocus / 60) : 0}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">小时专注</p>
            </div>
            <div className="text-center">
              <p className="serif text-2xl font-bold text-[var(--color-text)]">
                {dailyReport.completedSessions}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">完成番茄</p>
            </div>
            <div className="text-center">
              <p className="serif text-2xl font-bold text-[var(--color-text)]">
                {dailyReport.completedTodos.length}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">完成待办</p>
            </div>
          </div>

          {dailyReport.completedTodos.length > 0 && (
            <div className="mb-3">
              <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--color-text-muted)] mb-2">
                已完成的待办
              </p>
              <div className="space-y-1">
                {dailyReport.completedTodos.map(t => (
                  <div key={t.id} className="flex items-center gap-2 text-sm text-[var(--color-text)]">
                    <span className="w-1 h-1 rounded-full bg-[var(--color-success)] flex-shrink-0" />
                    <span className="line-through opacity-60">{t.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
            <span>{dailyReport.interrupted > 0 ? `${dailyReport.interrupted} 次中断` : '零中断'}</span>
            <span>&middot;</span>
            <span>{dailyReport.entryCount} 篇日记</span>
          </div>
        </div>

        {/* Encouragement */}
        <div className="card-minimal p-4 text-center">
          <Sparkles size={14} className="text-[var(--color-primary)] mx-auto mb-2" strokeWidth={1.8} />
          <p className="text-sm text-[var(--color-text)] leading-relaxed serif italic">
            {dailyReport.encouragement}
          </p>
        </div>
      </div>
    );
  }

  // Weekly report
  return (
    <div className="space-y-5 animate-fade-up">
      {/* Summary Card */}
      <div className="card-minimal p-5">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-4">
          本周学习周报
        </h3>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="text-center">
            <p className="serif text-2xl font-bold text-[var(--color-primary)]">
              {weeklyReport.totalFocus > 0 ? Math.floor(weeklyReport.totalFocus / 60) : 0}
            </p>
            <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">小时专注</p>
          </div>
          <div className="text-center">
            <p className="serif text-2xl font-bold text-[var(--color-text)]">
              {weeklyReport.completedSessions}
            </p>
            <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">完成番茄</p>
          </div>
          <div className="text-center">
            <p className="serif text-2xl font-bold text-[var(--color-text)]">
              {weeklyReport.completedTodos}
            </p>
            <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">完成待办</p>
          </div>
        </div>

        {/* Daily breakdown */}
        <div className="mb-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--color-text-muted)] mb-2.5">
            每日专注分布
          </p>
          <div className="space-y-1.5">
            {weeklyReport.dailyBreakdown.map(day => (
              <div key={day.label} className="flex items-center gap-3">
                <span className={`text-[11px] w-6 text-center font-medium ${
                  day.isToday ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
                }`}>
                  {day.label}
                </span>
                <div className="flex-1 h-5 bg-[#F5F3F0] rounded-[3px] overflow-hidden">
                  <div
                    className="h-full rounded-[3px] transition-all"
                    style={{
                      width: `${weeklyReport.totalFocus > 0 ? Math.min(100, (day.minutes / (weeklyReport.totalFocus / 7)) * 100) : 0}%`,
                      backgroundColor: day.minutes > 0 ? 'var(--color-primary)' : 'transparent',
                      opacity: day.minutes > 0 ? Math.max(0.3, Math.min(1, day.minutes / 120)) : 0,
                    }}
                  />
                </div>
                <span className="text-[10px] text-[var(--color-text-muted)] w-12 text-right mono">
                  {day.minutes > 0 ? formatMinutes(day.minutes) : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
          <span>{weeklyReport.interrupted > 0 ? `${weeklyReport.interrupted} 次中断` : '零中断'}</span>
          <span>&middot;</span>
          <span>{weeklyReport.entryCount} 篇日记</span>
          <span>&middot;</span>
          <span>{weeklyReport.dailyBreakdown.filter(d => d.minutes >= 25).length} 天达标</span>
        </div>
      </div>

      {/* Encouragement */}
      <div className="card-minimal p-4 text-center">
        <Sparkles size={14} className="text-[var(--color-primary)] mx-auto mb-2" strokeWidth={1.8} />
        <p className="text-sm text-[var(--color-text)] leading-relaxed serif italic">
          {weeklyReport.encouragement}
        </p>
      </div>
    </div>
  );
}
