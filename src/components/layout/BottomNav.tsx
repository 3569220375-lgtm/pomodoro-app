import { NavLink, useLocation } from 'react-router-dom';
import { House, Timer, CheckSquare, Calendar, BookOpen, Sparkles } from 'lucide-react';

const navItems = [
  { to: '/', icon: House, label: '主页' },
  { to: '/timer', icon: Timer, label: '计时' },
  { to: '/butler', icon: Sparkles, label: '管家' },
  { to: '/todo', icon: CheckSquare, label: '待办' },
  { to: '/diary', icon: BookOpen, label: '日记' },
];

export default function BottomNav() {
  const location = useLocation();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#FDFBF7]/95 backdrop-blur-sm safe-area-bottom border-t border-[#EAEAEA]">
      <div className="flex justify-around items-center h-[68px] max-w-md mx-auto px-3 pb-1">
        {navItems.map(({ to, icon: Icon, label }) => {
          const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-0 py-1.5 px-2 rounded-lg transition-all duration-200 ${
                isActive
                  ? 'text-[var(--color-primary)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.2 : 1.6} />
              <span className="text-[10px] font-medium tracking-wide">{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
