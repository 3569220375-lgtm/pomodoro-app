import { useEffect, useRef, useCallback, useState } from 'react';
import { Play, Pause, SkipForward, RotateCcw, Palette, Timer, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTimerStore, type FocusModeType } from '../../stores/timerStore';
import { useThemeStore } from '../../stores/themeStore';
import { themes } from '../../lib/themes';
import TimerRing from './TimerRing';
import FocusOverlay from './FocusOverlay';

const presets = [25, 45, 15, 5];

const focusModes: { value: FocusModeType; label: string; icon: typeof ShieldCheck }[] = [
  { value: 'normal', label: '正常', icon: Timer },
  { value: 'strict', label: '学霸', icon: ShieldAlert },
  { value: 'soft', label: '自由', icon: ShieldCheck },
];

export default function TimerPage() {
  const {
    phase, timeLeft, totalTime, timeElapsed, isRunning, pomodoroCount, settings,
    loadSettings, updateSettings, start, pause, reset, tick, skip, setTime, focusModeActive, enterFocusMode,
  } = useTimerStore();
  const { themeIndex, setTheme } = useThemeStore();
  const [showThemePicker, setShowThemePicker] = useState(false);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const isCountUp = settings.timerMode === 'countup';

  useEffect(() => { loadSettings(); }, [loadSettings]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        const finished = tick();
        if (finished) {
          playAlarm();
          if (Notification.permission === 'granted') {
            new Notification('番茄钟', {
              body: phase === 'focus' ? '专注完成，休息一下吧。' : '休息结束，继续加油！',
              icon: '/favicon.svg',
            });
          }
        }
      }, 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning, tick, phase]);

  const playAlarm = useCallback(() => {
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      gain.gain.value = 0.2;
      osc.frequency.value = 880; osc.type = 'sine';
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.stop(ctx.currentTime + 0.4);
    } catch { /* */ }
  }, []);

  const handleStartPause = () => {
    if (isRunning) pause();
    else {
      if (Notification.permission === 'default') Notification.requestPermission();
      start();
    }
  };

  const isIdle = phase === 'idle';
  const displaySeconds = isIdle ? totalTime : isCountUp ? timeElapsed : timeLeft;
  const progress = isIdle ? 1 : isCountUp ? 0 : totalTime > 0 ? timeLeft / totalTime : 0;
  const minutes = Math.floor(displaySeconds / 60);
  const seconds = displaySeconds % 60;
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const phaseLabel = phase === 'focus' ? '专注中' : phase === 'shortBreak' ? '短休息' : phase === 'longBreak' ? '长休息' : '准备开始';

  return (
    <>
      {focusModeActive && <FocusOverlay />}

      <div className="flex flex-col items-center justify-center min-h-full px-4 py-8 max-w-md mx-auto">

        {/* 主题选择器 */}
        <button
          onClick={() => setShowThemePicker(!showThemePicker)}
          className="absolute top-4 right-4 w-9 h-9 rounded-lg border border-[#EAEAEA] bg-white flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
        >
          <Palette size={16} strokeWidth={1.8} />
        </button>

        {showThemePicker && (
          <div className="absolute top-14 right-4 z-50 card-minimal p-4 w-56">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-3">主题</h3>
            <div className="space-y-1">
              {themes.map((t, i) => (
                <button
                  key={t.name}
                  onClick={() => { setTheme(i); setShowThemePicker(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs transition-all ${
                    themeIndex === i
                      ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] font-medium'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                >
                  <span className="w-4 h-4 rounded-sm flex-shrink-0" style={{ backgroundColor: t.primary }} />
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 番茄计数 */}
        <div className="mb-8">
          <span className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            已完成 <span className="mono text-[var(--color-primary)]">{pomodoroCount}</span> 个番茄
          </span>
        </div>

        {/* 计时器 */}
        <div className="relative mb-10">
          <TimerRing progress={progress} phase={phase} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] mb-1.5 text-[var(--color-text-muted)]">
              {isRunning && isCountUp ? '已过' : phaseLabel}
            </span>
            <span className="serif text-[4rem] font-bold text-[var(--color-text)] tracking-[-0.02em] mono leading-none">
              {timeStr}
            </span>
          </div>
        </div>

        {/* 主控制 */}
        <div className="flex items-center gap-8 mb-10">
          <button
            onClick={skip}
            className="w-10 h-10 rounded-lg border border-[#EAEAEA] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-border)] transition-all active:scale-[0.97]"
          >
            <SkipForward size={18} strokeWidth={1.8} />
          </button>

          <button
            onClick={handleStartPause}
            className="w-[72px] h-[72px] rounded-2xl flex items-center justify-center transition-all active:scale-[0.96]"
            style={{
              backgroundColor: isRunning ? '#FFFFFF' : 'var(--color-primary)',
              color: isRunning ? 'var(--color-text)' : '#FFFFFF',
              border: isRunning ? '1px solid #EAEAEA' : 'none',
            }}
          >
            {isRunning ? <Pause size={30} strokeWidth={2.2} /> : <Play size={30} strokeWidth={2.2} className="ml-1" />}
          </button>

          <button
            onClick={reset}
            className="w-10 h-10 rounded-lg border border-[#EAEAEA] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-border)] transition-all active:scale-[0.97]"
          >
            <RotateCcw size={18} strokeWidth={1.8} />
          </button>
        </div>

        {/* 预设时长 */}
        <div className="flex gap-2 mb-8">
          {presets.map(m => (
            <button
              key={m}
              onClick={() => setTime(m)}
              disabled={isRunning}
              className={`px-5 py-2 rounded-md text-sm font-medium transition-all disabled:opacity-40 ${
                totalTime === m * 60 && !isRunning
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'bg-white border border-[#EAEAEA] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              {m} 分钟
            </button>
          ))}
        </div>

        {/* 模式选择 */}
        <div className="w-full max-w-xs space-y-1 mb-6">
          {/* 计时模式 */}
          <div className="flex items-center gap-1 p-1 bg-[#F5F3F0] rounded-md">
            {(['countdown', 'countup'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => updateSettings({ timerMode: mode })}
                disabled={isRunning}
                className={`flex-1 py-1.5 rounded-[4px] text-xs font-medium transition-all disabled:opacity-40 ${
                  settings.timerMode === mode
                    ? 'bg-white text-[var(--color-text)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                    : 'text-[var(--color-text-muted)]'
                }`}
              >
                {mode === 'countdown' ? '倒计时' : '正计时'}
              </button>
            ))}
          </div>

          {/* 专注模式 */}
          <div className="flex items-center gap-1 p-1 bg-[#F5F3F0] rounded-md">
            {focusModes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => updateSettings({ focusMode: value })}
                disabled={isRunning}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-[4px] text-xs font-medium transition-all disabled:opacity-40 ${
                  settings.focusMode === value
                    ? 'bg-white text-[var(--color-text)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                    : 'text-[var(--color-text-muted)]'
                }`}
              >
                <Icon size={12} strokeWidth={1.8} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 设置 */}
        <div className="w-full max-w-xs space-y-2">
          {[
            { label: '专注时长', key: 'focusDuration' as const, options: [15, 20, 25, 30, 45, 50, 60] },
            { label: '短休息', key: 'shortBreak' as const, options: [3, 5, 10, 15] },
            { label: '长休息', key: 'longBreak' as const, options: [10, 15, 20, 25, 30] },
            { label: '长休息间隔', key: 'longBreakInterval' as const, options: [2, 3, 4, 5, 6] },
          ].map(({ label, key, options }) => (
            <div key={key} className="flex items-center justify-between px-4 py-2.5 card-minimal">
              <span className="text-xs text-[var(--color-text-muted)]">{label}</span>
              <select
                value={settings[key]}
                onChange={e => updateSettings({ [key]: Number(e.target.value) } as any)}
                className="bg-[#F8F6F2] text-[var(--color-text)] text-xs rounded-md px-2.5 py-1.5 border border-[#EAEAEA] focus:outline-none cursor-pointer"
              >
                {options.map(m => <option key={m} value={m}>{key === 'longBreakInterval' ? `${m} 个番茄` : `${m} 分钟`}</option>)}
              </select>
            </div>
          ))}

          {/* 开关 */}
          <div className="flex items-center justify-between px-4 py-2.5 card-minimal">
            <span className="text-xs text-[var(--color-text-muted)]">自动开始休息</span>
            <button
              onClick={() => updateSettings({ autoStartBreaks: !settings.autoStartBreaks })}
              className={`w-9 h-5 rounded-full transition-colors ${
                settings.autoStartBreaks ? 'bg-[var(--color-primary)]' : 'bg-[#D5D1CC]'
              }`}
            >
              <span className={`block w-[14px] h-[14px] rounded-full bg-white transition-transform mt-[3px] ml-[3px] ${
                settings.autoStartBreaks ? 'translate-x-4' : ''
              }`} />
            </button>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5 card-minimal">
            <span className="text-xs text-[var(--color-text-muted)]">自动开始专注</span>
            <button
              onClick={() => updateSettings({ autoStartPomodoros: !settings.autoStartPomodoros })}
              className={`w-9 h-5 rounded-full transition-colors ${
                settings.autoStartPomodoros ? 'bg-[var(--color-primary)]' : 'bg-[#D5D1CC]'
              }`}
            >
              <span className={`block w-[14px] h-[14px] rounded-full bg-white transition-transform mt-[3px] ml-[3px] ${
                settings.autoStartPomodoros ? 'translate-x-4' : ''
              }`} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
