import { Outlet } from 'react-router-dom';
import BottomNav from './BottomNav';
import { useTimerStore } from '../../stores/timerStore';

export default function AppLayout() {
  const focusModeActive = useTimerStore(s => s.focusModeActive);
  const showNav = !focusModeActive;

  return (
    <div className="flex flex-col h-full">
      <div className="noise-overlay" />
      <main className="flex-1 overflow-y-auto pb-22">
        <Outlet />
      </main>
      {showNav && <BottomNav />}
    </div>
  );
}
