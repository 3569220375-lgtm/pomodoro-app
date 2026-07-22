import { useState, useEffect, useCallback } from 'react';
import { Play, Pause, X } from 'lucide-react';
import { useTimerStore } from '../../stores/timerStore';
import { getRandomScenery } from '../../lib/scenery';

export default function FocusOverlay() {
  const { phase, timeLeft, timeElapsed, settings, isRunning, start, pause, exitFocusMode } = useTimerStore();
  const [bgImage] = useState(() => getRandomScenery());
  const [imgLoaded, setImgLoaded] = useState(false);

  const isCountUp = settings.timerMode === 'countup';
  const isStrict = settings.focusMode === 'strict';

  useEffect(() => {
    const img = new Image();
    img.src = bgImage;
    img.onload = () => setImgLoaded(true);
  }, [bgImage]);

  useEffect(() => {
    if (!isRunning) {
      document.title = '番茄钟';
      return;
    }
    const displaySeconds = isCountUp ? timeElapsed : timeLeft;
    const m = Math.floor(displaySeconds / 60);
    const s = displaySeconds % 60;
    const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const label = phase === 'focus' ? '专注' : '休息';
    document.title = `${timeStr} - ${label}`;
    return () => { document.title = '番茄钟'; };
  }, [isRunning, timeLeft, timeElapsed, phase, isCountUp]);

  useEffect(() => {
    const handleChange = () => {
      if (document.hidden && isRunning) {
        document.title = `... ${document.title}`;
      }
    };
    document.addEventListener('visibilitychange', handleChange);
    return () => document.removeEventListener('visibilitychange', handleChange);
  }, [isRunning]);

  const handleExit = useCallback(() => {
    pause();
    exitFocusMode();
  }, [pause, exitFocusMode]);

  const displaySeconds = isCountUp ? timeElapsed : timeLeft;
  const minutes = Math.floor(displaySeconds / 60);
  const seconds = displaySeconds % 60;
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center">
      {/* 背景 */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000"
        style={{
          backgroundImage: `url(${bgImage})`,
          opacity: imgLoaded ? 1 : 0,
          filter: 'brightness(0.5) saturate(0.7)',
        }}
      />
      <div className="absolute inset-0 bg-[#1A1A1A]/30 backdrop-blur-[1px]" />

      {/* 内容 */}
      <div className="relative z-10 flex flex-col items-center gap-8 animate-fade-up">
        <p className="text-white/60 text-xs font-medium uppercase tracking-[0.2em]">
          {phase === 'focus' ? '专注中' : phase === 'idle' ? '准备开始' : '休息中'}
        </p>

        <span className="serif text-white text-8xl font-bold tracking-[-0.03em] drop-shadow-sm mono">
          {timeStr}
        </span>

        <p className="text-white/30 text-[10px] font-medium uppercase tracking-[0.15em]">
          {isCountUp ? '正计时' : '倒计时'} &middot; {isStrict ? '学霸模式' : settings.focusMode === 'soft' ? '自由模式' : '正常模式'}
        </p>

        <div className="flex items-center gap-6 mt-6">
          {isRunning ? (
            <button
              onClick={pause}
              className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/10 flex items-center justify-center text-white hover:bg-white/25 transition-all active:scale-[0.96]"
              aria-label="暂停"
            >
              <Pause size={24} strokeWidth={2} />
            </button>
          ) : (
            <button
              onClick={() => {
                if (Notification.permission === 'default') Notification.requestPermission();
                start();
              }}
              className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-white/30 transition-all active:scale-[0.96]"
              aria-label="开始专注"
            >
              <Play size={30} strokeWidth={2.2} className="ml-1" />
            </button>
          )}

          {!isStrict && (
            <button
              onClick={handleExit}
              className="w-14 h-14 rounded-2xl bg-white/8 backdrop-blur-md border border-white/5 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/15 transition-all active:scale-[0.96]"
              aria-label="退出"
            >
              <X size={22} strokeWidth={1.8} />
            </button>
          )}
        </div>

        {isStrict && isRunning && (
          <p className="text-white/25 text-[10px] tracking-wide">学霸模式 &middot; 暂停后可退出</p>
        )}
        {isStrict && !isRunning && (
          <p className="text-white/25 text-[10px] tracking-wide">学霸模式 &middot; 点击开始专注</p>
        )}
      </div>
    </div>
  );
}
