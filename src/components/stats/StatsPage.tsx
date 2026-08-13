import { useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useFocusStore } from '../../stores/focusStore';
import { useTodoStore } from '../../stores/todoStore';
import { computePhaseStats, computePlanExec, computeWeekData } from '../../lib/focusLogic.ts';

export default function StatsPage() {
  const { stats, allSessions, loadStats, loadAllSessions } = useFocusStore();
  const { todos, loadTodos } = useTodoStore();
  useEffect(() => { loadStats(); loadAllSessions(); loadTodos(); }, [loadStats, loadAllSessions, loadTodos]);

  const now = new Date();
  const weekData = computeWeekData(allSessions, now);

  const completedTodos = todos.filter(t => t.completed).length;
  const activeTodos = todos.filter(t => !t.completed).length;

  const planExec = computePlanExec(todos);
  const planDone = planExec.done;
  const planPomoDone = planExec.pomoDone;
  const planPomoEst = planExec.pomoEst;
  const planRate = planExec.pomoRate;
  const pieData = [
    { name: '已完成', value: completedTodos },
    { name: '进行中', value: activeTodos || 0.1 },
  ];

  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    return h > 0 ? `${h}h${Math.floor((seconds % 3600) / 60)}m` : `${Math.floor(seconds / 60)}m`;
  };

  const phaseStats = computePhaseStats(allSessions);

  const card = 'card-minimal p-4';

  return (
    <div className="min-h-full px-4 py-6 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-[var(--color-text)] mb-6">统计</h1>

      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { value: formatDuration(stats.monthTotal), label: '本月专注' },
          { value: stats.totalSessions, label: '累计番茄' },
          { value: completedTodos, label: '已完成待办' },
        ].map(({ value, label }) => (
          <div key={label} className={`${card} text-center`}>
            <p className="text-lg font-bold text-[var(--color-text)]">{value}</p>
            <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
          </div>
        ))}
      </div>

      <div className={`${card} mb-6`}>
        <h3 className="text-sm font-semibold text-[var(--color-text)] mb-4">本周专注时长</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={weekData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="name" stroke="var(--color-text-muted)" fontSize={12} />
            <YAxis stroke="var(--color-text-muted)" fontSize={12} />
            <Tooltip contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', color: 'var(--color-text)' }} />
            <Bar dataKey="分钟" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className={`${card} mb-6`}>
        <h3 className="text-sm font-semibold text-[var(--color-text)] mb-4">待办完成率</h3>
        {todos.length === 0 ? (
          <p className="text-[var(--color-text-muted)] text-sm text-center py-4">暂无数据</p>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value">
                <Cell fill="var(--color-low)" />
                <Cell fill="var(--color-border)" />
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', color: 'var(--color-text)' }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      {planExec.total > 0 && (
        <div className={`${card} mb-6`}>
          <h3 className="text-sm font-semibold text-[var(--color-text)] mb-4">AI 计划执行度</h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-lg font-bold text-[var(--color-text)]">{planDone}/{planExec.total}</p>
              <p className="text-xs text-[var(--color-text-muted)]">任务完成</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[var(--color-text)]">{planPomoDone}/{planPomoEst}</p>
              <p className="text-xs text-[var(--color-text-muted)]">番茄进度</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[var(--color-text)]">{planRate}%</p>
              <p className="text-xs text-[var(--color-text-muted)]">计划执行率</p>
            </div>
          </div>
        </div>
      )}

      <div className={card}>
        <h3 className="text-sm font-semibold text-[var(--color-text)] mb-4">时间分配</h3>
        <div className="space-y-3">
          {[
            { label: '专注', key: 'focus', dot: 'bg-[var(--color-primary)]' },
            { label: '短休息', key: 'shortBreak', dot: 'bg-[var(--color-low)]' },
            { label: '长休息', key: 'longBreak', dot: 'bg-[#7EB8DA]' },
          ].map(({ label, key, dot }) => (
            <div key={key} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${dot}`} />
                <span className="text-sm text-[var(--color-text)]">{label}</span>
              </div>
              <span className="text-sm text-[var(--color-text-muted)]">{formatDuration(phaseStats[key] || 0)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
