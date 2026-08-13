// run.mjs — 本地 AI 评测集与自动回归 入口
// 用法：
//   离线（默认，无需任何密钥）：
//     node evaluation/run.mjs
//   在线回归（真实调用 DeepSeek，与线上同 prompt 快照）：
//     DEEPSEEK_API_KEY=sk-xxx node evaluation/run.mjs
//
// 退出码：存在 error 级失败 → 1（便于 CI）；否则 0。

import { samples } from './samples/samples.mjs';
import * as C from './lib/checker.mjs';
import * as LLM from './lib/llmClient.mjs';
import { generateReport } from './lib/report.mjs';
import { extractJson } from './lib/promptSnapshot.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, 'report.html');
const online = LLM.onlineEnabled();

const DEFAULT_ITEMS = ['高等数学', '英语单词', '算法题', '政治理论', '数据结构', '读书笔记'];

// 把检查规格列表调度到具体 checker
function runChecks(specs, ctx, out) {
  for (const spec of specs) {
    let res;
    switch (spec.name) {
      case 'isArray': res = C.chkIsArray(ctx.tasks); break;
      case 'taskShape': res = C.chkTaskShape(ctx.tasks); break;
      case 'dayRange': res = C.chkDayRange(ctx.tasks, spec.planDays); break;
      case 'timeSlotEnum': res = C.chkTimeSlotEnum(ctx.tasks); break;
      case 'durationPosInt': res = C.chkDurationPosInt(ctx.tasks); break;
      case 'slotTotalCap': res = C.chkSlotTotalWithinCap(ctx.tasks, spec.constr); break;
      case 'slotCountCap': res = C.chkSlotCountWithinCap(ctx.tasks, spec.constr); break;
      case 'noMissing': res = C.chkNoMissingTasks(spec.oldTasks, ctx.tasks); break;
      case 'summaryNonEmpty': res = C.chkSummaryNonEmpty(ctx.summary); break;
      case 'diffMatches': res = C.chkDiffMatches(ctx.changes, spec.expected); break;
      case 'reviewPrefix': res = C.chkReviewPrefix(ctx.tasks, spec.planDays); break;
      case 'extractEquals': res = C.chkExtractEquals(ctx.raw, spec.expectedJson); break;
      default: res = { pass: false, level: 'error', msg: `未知检查器 ${spec.name}` };
    }
    out.push({ name: spec.name, ...res });
  }
}

async function evaluateSample(s) {
  const checks = [];
  let usedOnline = false;
  let note = '';

  if (s.category === 'unit-diff') {
    const changes = C.diffPlans(s.input.oldTasks, s.input.newTasks);
    runChecks(s.checks, { changes, tasks: s.input.newTasks, planDays: s.input.planDays }, checks);
  } else if (s.category === 'unit-local') {
    const tasks = C.generatePlanLocally(
      s.input.items, s.input.morningMin, s.input.afternoonMin, s.input.eveningMin,
      s.input.lessonDuration, s.input.planDays,
    );
    runChecks(s.checks, { tasks, planDays: s.input.planDays }, checks);
  } else if (s.category === 'unit-extract') {
    const got = extractJson(s.recorded.raw);
    runChecks(s.checks, { extracted: got, raw: s.recorded.raw }, checks);
  } else if (s.category === 'gen-contract') {
    let tasks = s.recorded?.tasks;
    if (!tasks && online) {
      tasks = await LLM.generatePlan(
        s.input.items ?? DEFAULT_ITEMS, s.input.morningMin, s.input.afternoonMin,
        s.input.eveningMin, s.input.lessonDuration, s.input.planDays,
      );
      usedOnline = true;
    }
    if (!tasks) return { status: 'skipped', checks: [], online: false, note: '离线且无预录输出，跳过（设 DEEPSEEK_API_KEY 可在线回归）' };
    runChecks(s.checks, { tasks, planDays: s.input.planDays }, checks);
  } else if (s.category === 'gen-robust') {
    let parsed = null;
    let parseOk = false;
    try { parsed = JSON.parse(extractJson(s.recorded.raw)); parseOk = true; } catch { /* 期望非法 */ }
    const tasks = Array.isArray(parsed) ? parsed : [];
    if (!parseOk) checks.push({ name: 'parseValid', pass: false, level: 'error', msg: 'JSON 解析失败（损坏输入被正确拒绝）' });
    runChecks(s.checks, { tasks, planDays: s.input.planDays }, checks);
  } else if (s.category === 'modify-diff') {
    // 构造 old/new 直接验证 diffPlans 识别正确性（离线必跑，不依赖 LLM/recorded）
    const oldTasks = s.input.oldTasks || [];
    const tasks = s.input.newTasks || [];
    const changes = C.diffPlans(oldTasks, tasks);
    runChecks(s.checks, { tasks, summary: '', oldTasks, changes, planDays: s.input.planDays }, checks);
  } else if (s.category === 'modify-contract') {
    const oldTasks = s.input.oldTasks || [];
    let tasks = s.recorded?.tasks;
    let summary = s.recorded?.summary;
    if (!tasks && online) {
      const res = await LLM.modifyPlan(
        oldTasks, [], s.input.instruction || s.description,
        s.input.lessonDuration, s.input.planDays || 3,
      );
      if (res) { tasks = res.tasks; summary = res.summary; usedOnline = true; }
    }
    if (!tasks) return { status: 'skipped', checks: [], online: false, note: '离线且无预录输出，跳过（设 DEEPSEEK_API_KEY 可在线回归）' };
    const changes = C.diffPlans(oldTasks, tasks);
    runChecks(s.checks, { tasks, summary, oldTasks, changes, planDays: s.input.planDays }, checks);
  } else if (s.category === 'convert') {
    handleConvert(s, checks);
  } else {
    return { status: 'skipped', checks: [], online: false, note: `未知类别 ${s.category}` };
  }

  const errors = checks.filter((c) => c.level === 'error' && !c.pass);
  const warns = checks.filter((c) => c.level === 'warn' && !c.pass);

  let status;
  if (s.expectFail) {
    status = errors.length > 0 ? 'pass' : 'fail';
    note = `负向用例：期望被判非法，实际${errors.length > 0 ? '已判非法 ✓' : '却通过了 ✗'}`;
  } else {
    status = errors.length > 0 ? 'fail' : warns.length > 0 ? 'warn' : 'pass';
  }
  return { status, checks, online: usedOnline, note };
}

function handleConvert(s, checks) {
  const input = s.input;
  if (s.checks.some((c) => c.name === 'ensureDedup' || c.name === 'ensureCreate')) {
    const r = C.simulateEnsurePlanTodo(input.existingTodos || [], input.planInput, input.focusDuration);
    for (const c of s.checks) {
      if (c.name === 'ensureDedup') {
        checks.push({
          name: 'ensureDedup', pass: r.created === false, level: 'error',
          msg: r.created === false ? `返回已有 id=${r.id}，未重复创建 ✓` : `错误地新建了待办 id=${r.id} ✗`,
        });
      }
      if (c.name === 'ensureCreate') {
        const newTodo = r.todos[r.todos.length - 1];
        const est = newTodo?.estimatedPomodoros;
        checks.push({
          name: 'ensureCreate', pass: r.created === true && est === c.expectedEstimated, level: 'error',
          msg: r.created && est === c.expectedEstimated ? `新建 id=${r.id}, estimated=${est} ✓` : `新建=${r.created}, estimated=${est}（期望${c.expectedEstimated}）`,
        });
      }
    }
  }
  if (s.checks.some((c) => c.name.startsWith('increment'))) {
    const next = C.simulateIncrement(input.todo);
    for (const c of s.checks) {
      if (c.name === 'incrementCaps') {
        checks.push({ name: 'incrementCaps', pass: next === c.expected, level: 'error', msg: next === c.expected ? `封顶为 ${next} ✓` : `得到 ${next}（期望${c.expected}）` });
      }
      if (c.name === 'incrementNormal') {
        checks.push({ name: 'incrementNormal', pass: next === c.expected, level: 'error', msg: next === c.expected ? `累加为 ${next} ✓` : `得到 ${next}（期望${c.expected}）` });
      }
    }
  }
}

async function main() {
  console.log(`\n=== AI 评测集 · ${online ? '在线回归' : '离线评测'} ===`);
  const results = [];
  let idx = 0;
  for (const s of samples) {
    idx++;
    try {
      const r = await evaluateSample(s);
      results.push({ index: idx, id: s.id, category: s.category, title: s.title, description: s.description, ...r });
    } catch (e) {
      results.push({
        index: idx, id: s.id, category: s.category, title: s.title, description: s.description,
        status: 'error', checks: [{ name: 'run', pass: false, level: 'error', msg: String(e?.stack || e?.message || e) }],
        online: false, note: '运行异常',
      });
    }
    const st = results[results.length - 1].status;
    console.log(`  [${String(idx).padStart(2, '0')}] ${s.id.padEnd(12)} ${st.toUpperCase().padEnd(7)} ${s.title}`);
  }

  const total = results.length;
  const passed = results.filter((r) => r.status === 'pass').length;
  const failed = results.filter((r) => r.status === 'fail').length;
  const warned = results.filter((r) => r.status === 'warn').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;

  // 按类别聚合
  const catMap = new Map();
  for (const r of results) {
    const e = catMap.get(r.category) || { count: 0, passed: 0, failed: 0, warned: 0 };
    e.count++;
    if (r.status === 'pass') e.passed++;
    else if (r.status === 'fail') e.failed++;
    else if (r.status === 'warn') e.warned++;
    catMap.set(r.category, e);
  }
  const categories = [...catMap.entries()].map(([name, v]) => ({ name, ...v }));

  const now = new Date();
  const generatedAt = now.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });

  const html = generateReport({ generatedAt, online, total, passed, failed, warned, skipped, categories, results });
  writeFileSync(outPath, html, 'utf8');

  console.log(`\n总计 ${total} · 通过 ${passed} · 失败 ${failed} · 警告 ${warned} · 跳过 ${skipped}`);
  console.log(`报告已生成：${outPath}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('评测运行崩溃：', e);
  process.exit(2);
});
