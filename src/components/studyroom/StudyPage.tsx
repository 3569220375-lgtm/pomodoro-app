import { useEffect, useState, useMemo } from 'react';
import { format, isSameDay } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Clock, CheckCircle2, XCircle, TrendingUp, Flame, Trophy, Medal, User } from 'lucide-react';
import { useFocusStore } from '../../stores/focusStore';

const mockUsers = [
  '林小晚', '周末微', '自习猫', '陈默默', '王专注',
  '赵用功', '刘努力', '白天鹅', '张认真', '李坚持',
  '杨学霸', '吴拼搏', '周自律', '黄勤快', '孙耐心',
];

function generateMockMinutes(seed: number, max: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return Math.max(15, Math.round(((x - Math.floor(x)) * 0.7 + 0.15) * max));
}

type RankTab = '今日' | '本周' | '累计';

export default function StudyPage() {
  const { stats, allSessions, loadStats, loadAllSessions } = useFocusStore();
  const [rankTab, setRankTab] = useState<RankTab>('今日');

  useEffect(() => { loadStats(); loadAllSessions(); }, [loadStats, loadAllSessions]);

  const groupedSessions: Record<string, typeof allSessions> = {};
  for (const s of allSessions) {
    const key = format(new Date(s.startedAt), 'yyyy-MM-dd');
    (groupedSessions[key] ||= []).push(s);
  }
  const todaySessions = allSessions.filter(s => isSameDay(new Date(s.startedAt), new Date()));

  const formatShort = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h${m}m` : `${m}m`;
  };

  const myTodaySeconds = stats.todayTotal;
  const myWeekSeconds = stats.weekTotal;
  const myTotalSeconds = useMemo(() =>
    allSessions.reduce((sum, s) => sum + s.duration, 0),
  [allSessions]);

  const rankData = useMemo(() => {
    const now = new Date();
    const daySeed = now.getFullYear() * 365 + now.getMonth() * 31 + now.getDate();
    const weekSeed = now.getFullYear() * 53 + Math.ceil((now.getDate() - now.getDay() + 1) / 7);

    let maxMock: number;
    let mySeconds: number;
    if (rankTab === '今日') { maxMock = 28800; mySeconds = myTodaySeconds; }
    else if (rankTab === '本周') { maxMock = 100800; mySeconds = myWeekSeconds; }
    else { maxMock = 360000; mySeconds = myTotalSeconds; }

    const all: { name: string; seconds: number; isMe: boolean }[] = mockUsers.map((name, i) => {
      const seed = rankTab === '今日' ? daySeed + i : rankTab === '本周' ? weekSeed + i : i * 47;
      return { name, seconds: generateMockMinutes(seed, maxMock), isMe: false };
    });

    all.push({ name: '我', seconds: mySeconds, isMe: true });
    all.sort((a, b) => b.seconds - a.seconds);

    return all;
  }, [rankTab, myTodaySeconds, myWeekSeconds, myTotalSeconds]);

  const myRank = rankData.findIndex(r => r.isMe) + 1;

  const card = 'card-minimal p-4';

  return (
    <div className="min-h-full px-4 py-6 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-[var(--color-text)] mb-6">自习室</h1>

      {/* My stats */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {[
          { icon: Flame, color: 'text-[var(--color-primary)]', label: '今日专注', value: formatShort(stats.todayTotal), sub: `${stats.todaySessions} 次` },
          { icon: TrendingUp, color: 'text-[var(--color-low)]', label: '本周专注', value: formatShort(stats.weekTotal), sub: `${stats.weekSessions} 次` },
          { icon: Clock, color: 'text-[#7EB8DA]', label: '本月专注', value: formatShort(stats.monthTotal), sub: '' },
          { icon: CheckCircle2, color: 'text-[var(--color-low)]', label: '累计番茄', value: String(stats.totalSessions), sub: '个' },
        ].map(({ icon: Icon, color, label, value, sub }) => (
          <div key={label} className={card}>
            <div className="flex items-center gap-2 mb-2"><Icon size={18} className={color} /><span className="text-xs text-[var(--color-text-muted)]">{label}</span></div>
            <p className="text-2xl font-bold text-[var(--color-text)]">{value}</p>
            {sub && <p className="text-xs text-[var(--color-text-muted)] mt-1">{sub}</p>}
          </div>
        ))}
      </div>

      {/* Ranking */}
      <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3 flex items-center gap-1.5">
        <Trophy size={16} className="text-[var(--color-warning)]" /> 学习排行
      </h2>

      {/* Rank tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F5F3F0] rounded-md mb-4">
        {(['今日', '本周', '累计'] as RankTab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setRankTab(tab)}
            className={`flex-1 py-1.5 rounded-[4px] text-xs font-medium transition-all ${
              rankTab === tab
                ? 'bg-white text-[var(--color-text)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                : 'text-[var(--color-text-muted)]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* My rank highlight */}
      <div className="card-minimal p-4 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="mono text-2xl font-bold text-[var(--color-text-muted)]">#{myRank}</span>
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">我</p>
            <p className="text-[10px] text-[var(--color-text-muted)]">你的{rankTab}排名</p>
          </div>
        </div>
        <span className="text-sm text-[var(--color-primary)] font-semibold">
          {formatShort(rankTab === '今日' ? myTodaySeconds : rankTab === '本周' ? myWeekSeconds : myTotalSeconds)}
        </span>
      </div>

      {/* Leaderboard */}
      <div className="card-minimal overflow-hidden mb-6">
        {rankData.slice(0, 15).map((r, i) => {
          const rank = i + 1;
          let rankColor = 'text-[var(--color-text-muted)]';
          let rankBg = '';
          if (rank === 1) { rankColor = 'text-amber-500'; rankBg = 'bg-amber-50'; }
          else if (rank === 2) { rankColor = 'text-slate-400'; rankBg = ''; }
          else if (rank === 3) { rankColor = 'text-orange-400'; rankBg = ''; }

          return (
            <div
              key={r.name}
              className={`flex items-center gap-3 px-4 py-3 border-b border-[#EAEAEA] last:border-b-0 transition-colors ${r.isMe ? 'bg-[var(--color-primary-light)]/50' : 'hover:bg-[#F8F6F2]'} ${rankBg}`}
            >
              {/* Rank */}
              <span className={`w-7 text-center mono text-sm font-bold ${rankColor}`}>
                {rank <= 3 ? (
                  <Medal size={18} className={rankColor} strokeWidth={2} />
                ) : rank}
              </span>

              {/* Avatar placeholder */}
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                r.isMe ? 'bg-[var(--color-primary-light)]' : 'bg-[#F5F3F0]'
              }`}>
                <User size={14} className={r.isMe ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'} />
              </div>

              {/* Name */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${r.isMe ? 'font-semibold text-[var(--color-primary)]' : 'text-[var(--color-text)]'}`}>
                  {r.name}{r.isMe ? '' : ''}
                </p>
              </div>

              {/* Time */}
              <span className="text-xs text-[var(--color-text-muted)] mono">{formatShort(r.seconds)}</span>
            </div>
          );
        })}
      </div>

      {/* Today sessions */}
      <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">今日记录</h2>
      {todaySessions.length === 0 ? (
        <div className={`${card} text-center py-6 mb-6`}><p className="text-[var(--color-text-muted)] text-sm">今天还没有专注记录</p></div>
      ) : (
        <div className="space-y-2 mb-6">
          {todaySessions.map(s => (
            <div key={s.id} className={`flex items-center gap-3 p-3 ${card}`}>
              {s.completed ? <CheckCircle2 size={18} className="text-[var(--color-low)]" /> : <XCircle size={18} className="text-red-400" />}
              <div className="flex-1"><div className="text-sm text-[var(--color-text)]">{s.phase === 'focus' ? '专注' : s.phase === 'shortBreak' ? '短休息' : '长休息'}</div>
                <div className="text-xs text-[var(--color-text-muted)]">{format(new Date(s.startedAt), 'HH:mm')} - {s.endedAt ? format(new Date(s.endedAt), 'HH:mm') : '进行中'}</div>
              </div>
              <span className="text-sm text-[var(--color-text-muted)]">{formatShort(s.duration)}</span>
            </div>
          ))}
        </div>
      )}

      {/* History */}
      <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">历史记录</h2>
      <div className="space-y-4">
        {Object.entries(groupedSessions).slice(0, 7).map(([dateKey, sessions]) => {
          const date = new Date(dateKey);
          const total = sessions.reduce((s, r) => s + r.duration, 0);
          return (
            <div key={dateKey}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-[var(--color-text)]">{format(date, 'M月d日 EEEE', { locale: zhCN })}</span>
                <span className="text-xs text-[var(--color-text-muted)]">{formatShort(total)}</span>
              </div>
              <div className="flex gap-1">
                {sessions.map(s => (
                  <div key={s.id} className="h-6 rounded-sm flex-1 min-w-[4px]"
                    style={{ backgroundColor: s.completed ? (s.phase === 'focus' ? 'var(--color-primary)' : 'var(--color-low)') : 'var(--color-border)' }}
                    title={`${s.phase === 'focus' ? '专注' : '休息'} ${formatShort(s.duration)}`} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
