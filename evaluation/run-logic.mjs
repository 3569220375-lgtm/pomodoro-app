// evaluation/run-logic.mjs
// 纯函数逻辑测试：直接引用 src/lib/timerLogic.ts 与 src/lib/focusLogic.ts 源码，
// 保证「测的 == 用的」。需 Node 22.6+（--experimental-strip-types）。
// 用法：node --experimental-strip-types evaluation/run-logic.mjs
// 说明：日期断言基于本地时区（中国用户环境为 UTC+8）；若运行环境时区不同，日期类断言会如实失败。
import { computeNextPhase, buildFocusSession, estimatePomodoros, capPomodoro } from '../src/lib/timerLogic.ts';
import {
  dateKey, mondayOf, minutesOn, computeStreak, computeWeekProgress,
  computeWeekRate, computePlanExec, computePhaseStats, computeWeekData,
} from '../src/lib/focusLogic.ts';

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) {
    pass++;
    console.log(`  [PASS] ${name}`);
  } else {
    fail++;
    failures.push(name);
    console.log(`  [FAIL] ${name} ${detail}`);
  }
}
function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ================= timerLogic =================
const S = {
  focusDuration: 25, shortBreak: 5, longBreak: 15,
  longBreakInterval: 4, autoStartBreaks: true, autoStartPomodoros: false,
};

// --- computeNextPhase：阶段流转 ---
const r1 = computeNextPhase('focus', 3, S); // 专注完成，第4个番茄 → 长休息
check('专注完成(第4个番茄)→长休息', r1.phase === 'longBreak' && r1.timeLeft === 15 * 60 && r1.pomodoroCount === 4);
const r2 = computeNextPhase('focus', 2, S); // 第3个番茄 → 短休息
check('专注完成(第3个番茄)→短休息', r2.phase === 'shortBreak' && r2.timeLeft === 5 * 60 && r2.pomodoroCount === 3);
const r3 = computeNextPhase('shortBreak', 3, S); // 短休完成 → 专注
check('短休息完成→专注(25分钟)', r3.phase === 'focus' && r3.timeLeft === 25 * 60 && r3.pomodoroCount === 3);
const r4 = computeNextPhase('longBreak', 4, S); // 长休完成 → 专注，番茄数不变
check('长休息完成→专注(番茄数不变)', r4.phase === 'focus' && r4.pomodoroCount === 4);
const r5 = computeNextPhase('idle', 0, S); // idle 归为专注
check('idle 完成→专注', r5.phase === 'focus');
const r6 = computeNextPhase('focus', 1, { ...S, autoStartBreaks: false, autoStartPomodoros: false });
check('自动开始均关闭→不自动', r6.isRunning === false);
const r7 = computeNextPhase('focus', 1, { ...S, autoStartBreaks: true, autoStartPomodoros: false });
check('任一自动开启→自动开始(复刻原 || 行为)', r7.isRunning === true);

// --- buildFocusSession：会话构建 ---
const t0 = new Date('2026-08-13T10:00:00+08:00');
const t1 = new Date('2026-08-13T10:25:00+08:00');
const s1 = buildFocusSession({ totalTime: 1500, phase: 'focus', startedAt: t0, endedAt: t1, completed: true, interrupted: false, todoId: 7 });
check('完成会话：duration=totalTime、todoId 透传', s1.duration === 1500 && s1.targetDuration === 1500 && s1.completed === true && s1.todoId === 7);
const s2 = buildFocusSession({ totalTime: 1500, duration: 600, phase: 'focus', startedAt: t0, endedAt: t1, completed: false, interrupted: true });
check('跳过会话：duration=实际已计时长、target=目标时长', s2.duration === 600 && s2.targetDuration === 1500 && s2.interrupted === true);
const s3 = buildFocusSession({ totalTime: 1500, phase: 'idle', startedAt: t0, endedAt: t1, completed: true, interrupted: false });
check('idle 阶段归一为 focus', s3.phase === 'focus');

// --- estimatePomodoros：番茄估算 ---
check('40分钟/25→2 个番茄', estimatePomodoros(40, 25) === 2);
check('25分钟/25→1 个', estimatePomodoros(25, 25) === 1);
check('10分钟/25→最少 1 个', estimatePomodoros(10, 25) === 1);
check('60分钟/25→2 个(round)', estimatePomodoros(60, 25) === 2);
check('30分钟/25→1 个(round)', estimatePomodoros(30, 25) === 1);

// --- capPomodoro：封顶 ---
check('封顶：完成数不超预估', capPomodoro(2, 2) === 2 && capPomodoro(2, 1) === 1);
check('正常累加', capPomodoro(1, 3) === 2);

// ================= focusLogic =================
// 2026-08-13 为周四；本周一 = 2026-08-10；2026-08-16 为周日
const d = new Date('2026-08-13T15:00:00+08:00');
check('dateKey 本地时区 yyyy-MM-dd', dateKey(d) === '2026-08-13');
check('mondayOf：周四→本周一', dateKey(mondayOf(d)) === '2026-08-10');
check('mondayOf：周日→本周一', dateKey(mondayOf(new Date('2026-08-16T10:00:00+08:00'))) === '2026-08-10');

const sessions = [
  { duration: 1500, phase: 'focus', startedAt: new Date('2026-08-13T09:00:00+08:00') },
  { duration: 600, phase: 'shortBreak', startedAt: new Date('2026-08-13T10:00:00+08:00') },
  { duration: 3000, phase: 'focus', startedAt: new Date('2026-08-12T09:00:00+08:00') },
];
check('minutesOn：按日聚合(秒→分钟floor)', minutesOn(sessions, '2026-08-13') === 35 && minutesOn(sessions, '2026-08-12') === 50);
check('computeStreak：今天+昨天连续2天', computeStreak(sessions, d) === 2);

const sessions2 = [
  { duration: 1500, startedAt: new Date('2026-08-13T09:00:00+08:00') },
  { duration: 0, startedAt: new Date('2026-08-11T09:00:00+08:00') },
];
check('computeStreak：昨天中断→只算今天', computeStreak(sessions2, d) === 1);
check('computeStreak：空数据→0', computeStreak([], d) === 0);

const wp = computeWeekProgress(sessions, d);
check('computeWeekProgress：7 天且周一~周日', wp.length === 7 && wp[0].label === '一' && wp[6].label === '日');
check('computeWeekProgress：今日(周四)active', wp[3].active === true);
check('computeWeekProgress：completed 判定(未来天不计数)', wp[3].completed === true && wp[4].completed === false);
check('computeWeekRate：2 active / 4 已过 → 50%', computeWeekRate(sessions, d) === 50);
check('computeWeekRate：空数据→0', computeWeekRate([], d) === 0);

const todos = [
  { completed: true, sourcePlanTaskId: 'a', completedPomodoros: 2, estimatedPomodoros: 2 },
  { completed: false, sourcePlanTaskId: 'b', completedPomodoros: 1, estimatedPomodoros: 4 },
  { completed: true, sourcePlanTaskId: undefined, completedPomodoros: 1, estimatedPomodoros: 1 }, // 非计划任务
];
const pe = computePlanExec(todos);
check('computePlanExec：只统计带 sourcePlanTaskId 的任务', pe.total === 2 && pe.done === 1);
check('computePlanExec：番茄进度', pe.pomoDone === 3 && pe.pomoEst === 6);
check('computePlanExec：任务完成率 50%', pe.taskRate === 50);
check('computePlanExec：番茄执行率 50%', pe.pomoRate === 50);
check('computePlanExec：空列表全 0', eq(computePlanExec([]), { done: 0, total: 0, pomoDone: 0, pomoEst: 0, taskRate: 0, pomoRate: 0 }));

const ps = computePhaseStats([
  { duration: 1500, phase: 'focus' },
  { duration: 300, phase: 'shortBreak' },
  { duration: 600, phase: 'longBreak' },
  { duration: 900, phase: 'focus' },
]);
check('computePhaseStats：按阶段累计', ps.focus === 2400 && ps.shortBreak === 300 && ps.longBreak === 600);

const wd = computeWeekData(sessions, d);
check('computeWeekData：7 天 Mon~Sun', wd.length === 7 && wd[0].name === 'Mon' && wd[6].name === 'Sun');
check('computeWeekData：周四分钟数', wd[3].分钟 === 35);

console.log(`\n纯函数逻辑测试 · 通过 ${pass} · 失败 ${fail}`);
if (fail > 0) {
  console.log('失败项: ' + failures.join(', '));
  process.exit(1);
}
process.exit(0);
