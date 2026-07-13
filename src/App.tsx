import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import HomePage from './pages/HomePage';
import TimerPage from './components/timer/TimerPage';
import TodoPage from './components/todo/TodoPage';
import CalendarPage from './components/calendar/CalendarPage';
import DiaryPage from './components/diary/DiaryPage';
import StudyPage from './components/studyroom/StudyPage';
import StatsPage from './components/stats/StatsPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/timer" element={<TimerPage />} />
          <Route path="/todo" element={<TodoPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/stats" element={<StatsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
