import db from '../db/database';
import { subDays, setHours, setMinutes } from 'date-fns';

export async function seedTestData() {
  // Clear existing data
  await db.todos.clear();
  await db.focusSessions.clear();
  await db.diaryEntries.clear();

  const now = new Date();

  // ─── Todos ───
  const todos = [
    { title: '完成产品需求文档', priority: 'high' as const, category: '工作', estimatedPomodoros: 4, completedPomodoros: 2, completed: false, dueDate: new Date(), order: 1, createdAt: now, note: '需要包含流程图和交互说明' },
    { title: '学习 React Server Components', priority: 'medium' as const, category: '学习', estimatedPomodoros: 3, completedPomodoros: 3, completed: true, completedAt: new Date(), dueDate: new Date(), order: 2, createdAt: subDays(now, 1) },
    { title: '跑步30分钟', priority: 'low' as const, category: '健康', estimatedPomodoros: 1, completedPomodoros: 0, completed: false, dueDate: new Date(), order: 3, createdAt: now },
    { title: '阅读《深入浅出Vite》第5章', priority: 'medium' as const, category: '学习', estimatedPomodoros: 2, completedPomodoros: 1, completed: false, dueDate: subDays(now, -1), order: 4, createdAt: subDays(now, 1) },
    { title: '整理GitHub仓库', priority: 'low' as const, category: '工作', estimatedPomodoros: 2, completedPomodoros: 2, completed: true, completedAt: subDays(now, 1), dueDate: subDays(now, 1), order: 5, createdAt: subDays(now, 2) },
    { title: '准备周报PPT', priority: 'high' as const, category: '工作', estimatedPomodoros: 3, completedPomodoros: 0, completed: false, dueDate: subDays(now, -2), order: 6, createdAt: now },
    { title: '冥想10分钟', priority: 'low' as const, category: '健康', estimatedPomodoros: 1, completedPomodoros: 0, completed: false, dueDate: new Date(), order: 7, createdAt: now },
    { title: '修改登录页Bug', priority: 'high' as const, category: '工作', estimatedPomodoros: 2, completedPomodoros: 2, completed: true, completedAt: subDays(now, 2), dueDate: subDays(now, 2), order: 8, createdAt: subDays(now, 3) },
    { title: '买生日礼物', priority: 'medium' as const, category: '生活', estimatedPomodoros: 1, completedPomodoros: 0, completed: false, dueDate: subDays(now, -3), order: 9, createdAt: now },
    { title: '更新简历', priority: 'medium' as const, category: '其他', estimatedPomodoros: 2, completedPomodoros: 0, completed: false, dueDate: null as any, order: 10, createdAt: now },
    { title: '回复客户邮件', priority: 'high' as const, category: '工作', estimatedPomodoros: 1, completedPomodoros: 0, completed: false, dueDate: new Date(), order: 11, createdAt: now },
  ];

  for (const t of todos) {
    await db.todos.add(t);
  }

  // ─── Focus Sessions (past 10 days) ───
  const sessions = [];
  for (let dayOffset = 0; dayOffset < 10; dayOffset++) {
    const day = subDays(now, dayOffset);
    const sessionCount = dayOffset === 0 ? 5 : dayOffset === 1 ? 3 : Math.floor(Math.random() * 4) + 1;

    for (let s = 0; s < sessionCount; s++) {
      const startHour = 8 + Math.floor(Math.random() * 10);
      const startMinute = Math.floor(Math.random() * 60);
      const startedAt = setMinutes(setHours(day, startHour), startMinute);

      const durations = [25, 30, 45, 50, 25, 25, 30, 45, 25, 25];
      const duration = durations[Math.floor(Math.random() * durations.length)] * 60;
      const completed = Math.random() > 0.15;

      sessions.push({
        duration: completed ? duration : Math.floor(duration * (0.3 + Math.random() * 0.5)),
        targetDuration: duration,
        phase: 'focus' as const,
        completed,
        interrupted: !completed,
        startedAt,
        endedAt: new Date(startedAt.getTime() + (completed ? duration : Math.floor(duration * 0.6)) * 1000),
      });
    }
  }

  // Add some today sessions with specific times
  const todaySessions = [
    { startedAt: setMinutes(setHours(now, 8), 30), duration: 25 * 60 },
    { startedAt: setMinutes(setHours(now, 9), 10), duration: 25 * 60 },
    { startedAt: setMinutes(setHours(now, 10), 0), duration: 45 * 60 },
    { startedAt: setMinutes(setHours(now, 14), 15), duration: 25 * 60 },
    { startedAt: setMinutes(setHours(now, 15), 0), duration: 30 * 60 },
  ];

  for (const s of todaySessions) {
    sessions.push({
      ...s,
      targetDuration: s.duration,
      phase: 'focus' as const,
      completed: true,
      interrupted: false,
      endedAt: new Date(s.startedAt.getTime() + s.duration * 1000),
    });
  }

  for (const s of sessions) {
    await db.focusSessions.add(s);
  }

  // ─── Diary Entries (past 7 days) ───
  const diaryData = [
    { offset: 0, content: '## 今天效率不错\n\n- 完成了3个番茄钟\n- 把产品文档写完了初稿\n- 晚上去跑了步\n\n> 感觉状态越来越好 ✨', mood: '💪' },
    { offset: 1, content: '## 周二总结\n\n上午开了两个会，下午集中精力写代码。\n\n发现了一个有趣的开源项目，明天仔细看看。\n\n晚上和朋友吃了火锅 🍲', mood: '😌' },
    { offset: 2, content: '## 周一\n\n新的一周开始了！\n\n这周的目标是：\n1. 完成核心功能开发\n2. 写单元测试\n3. Code Review', mood: '充实' },
    { offset: 3, content: '## 周日放松\n\n今天休息了一天，看了场电影。\n\n*《奥本海默》* 真的很好看，推荐！\n\n明天要加油了。', mood: '😊' },
    { offset: 4, content: '## 周六学习日\n\n在咖啡馆待了一下午，学了很多新东西。\n\n- Server Components 的模式\n- Edge Runtime 的限制\n- 新的数据获取方式\n\n晚上去吃了拉面。', mood: '🤔' },
  ];

  for (const d of diaryData) {
    const date = subDays(now, d.offset);
    const created = setMinutes(setHours(date, 20 + Math.floor(Math.random() * 3)), Math.floor(Math.random() * 60));
    await db.diaryEntries.add({
      content: d.content,
      images: [],
      mood: d.mood,
      createdAt: created,
      updatedAt: created,
    });
  }

  console.log('✅ Test data seeded!', { todos: todos.length, sessions: sessions.length, diary: diaryData.length });
}
