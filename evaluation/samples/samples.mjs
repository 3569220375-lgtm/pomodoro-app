// samples.mjs
// 评测样本集（2026-08-12）
// 每个样本：id / category / title / description / input / recorded(离线预录) / checks / expectFail?
// category 决定 run.mjs 如何取得 actual 输出与执行哪些检查。
//
// recorded 字段约定：
//   gen 类     : recorded.tasks  = StudyTask[]
//   modify 类  : recorded.summary + recorded.tasks (+ input.oldTasks 用于 noMissing)
//   unit-extract: recorded.raw   = 含噪声的原始模型返回字符串
//   gen-robust : recorded.raw    = 原始字符串；expectFail=true 表示期望被判定为非法

const T = (id, title, duration, dayIndex, timeSlot) => ({
  id,
  title,
  duration,
  dayIndex,
  timeSlot,
});

export const samples = [
  // ───────────────────────── unit-diff：diffPlans 五类识别 ─────────────────────
  {
    id: 'diff-001',
    category: 'unit-diff',
    title: '识别 removed（新计划少了任务）',
    description: '旧计划含 A/B，新计划仅含 A → 应识别 1 个 removed(A)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('2', '英语单词', 40, 0, 'morning')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'removed', title: '英语单词' }] }],
  },
  {
    id: 'diff-002',
    category: 'unit-diff',
    title: '识别 added（新计划多了任务）',
    description: '旧计划含 A，新计划含 A/B → 应识别 1 个 added(B)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('2', '英语单词', 40, 0, 'morning')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'added', title: '英语单词' }] }],
  },
  {
    id: 'diff-003',
    category: 'unit-diff',
    title: '识别 moved（仅时段变化）',
    description: '同一任务 timeSlot 由 morning 变 afternoon → moved。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'morning')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'moved', title: '高等数学' }] }],
  },
  {
    id: 'diff-004',
    category: 'unit-diff',
    title: '识别 rescheduled（仅天数变化）',
    description: '同一任务 dayIndex 由 0 变 1，时段不变 → rescheduled。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
      newTasks: [T('1', '高等数学', 40, 1, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'rescheduled', title: '高等数学' }] }],
  },
  {
    id: 'diff-005',
    category: 'unit-diff',
    title: '识别 edited（仅时长变化）',
    description: '同一任务 duration 由 40 变 50，其余不变 → edited。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
      newTasks: [T('1', '高等数学', 50, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'edited', title: '高等数学' }] }],
  },
  {
    id: 'diff-006',
    category: 'unit-diff',
    title: '同名多实例按序配对',
    description: '旧[A,A]，新[A,A(改时长)] → 应识别 1 个 edited，不误判 added/removed。',
    input: {
      oldTasks: [T('1', '刷题', 40, 0, 'evening'), T('2', '刷题', 40, 1, 'evening')],
      newTasks: [T('1', '刷题', 40, 0, 'evening'), T('2', '刷题', 50, 1, 'evening')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'edited', title: '刷题' }] }],
  },

  // ───────────────────────── unit-local：本地兜底算法 ─────────────────────────
  {
    id: 'local-001',
    category: 'unit-local',
    title: '3天标准排期不超载、不超天数',
    description: 'items 充足，本地算法应在容量内排课，dayIndex 0..2，总时长不超时段。',
    input: { items: ['数学', '英语', '算法', '政治', '数据结构', '笔记'], morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 },
    checks: [
      { name: 'isArray' },
      { name: 'taskShape' },
      { name: 'dayRange', planDays: 3 },
      { name: 'durationPosInt' },
      { name: 'slotTotalCap', constr: { morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 } },
      { name: 'slotCountCap', constr: { morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 } },
    ],
  },
  {
    id: 'local-002',
    category: 'unit-local',
    title: '任务数超过容量时被截断（不超载）',
    description: 'items 远超容量，本地算法应只排满容量，不强行塞入导致超载。',
    input: { items: Array.from({ length: 50 }, (_, i) => `任务${i}`), morningMin: 40, afternoonMin: 40, eveningMin: 40, lessonDuration: 40, planDays: 1 },
    checks: [
      { name: 'slotTotalCap', constr: { morningMin: 40, afternoonMin: 40, eveningMin: 40, lessonDuration: 40, planDays: 1 } },
      { name: 'dayRange', planDays: 1 },
    ],
  },
  {
    id: 'local-003',
    category: 'unit-local',
    title: '无任何时段时返回空计划',
    description: 'morning/afternoon/evening 均为 0 → 空数组，不报错。',
    input: { items: ['数学'], morningMin: 0, afternoonMin: 0, eveningMin: 0, lessonDuration: 40, planDays: 3 },
    checks: [{ name: 'isArray' }],
  },
  {
    id: 'local-004',
    category: 'unit-local',
    title: '单天计划 dayIndex 恒为 0',
    description: 'planDays=1，所有任务 dayIndex 必须为 0。',
    input: { items: ['数学', '英语'], morningMin: 80, afternoonMin: 80, eveningMin: 0, lessonDuration: 40, planDays: 1 },
    checks: [
      { name: 'dayRange', planDays: 1 },
      { name: 'slotTotalCap', constr: { morningMin: 80, afternoonMin: 80, eveningMin: 0, lessonDuration: 40, planDays: 1 } },
    ],
  },

  // ───────────────────────── unit-extract：extractJson 稳健性 ─────────────────
  {
    id: 'ext-001',
    category: 'unit-extract',
    title: '从 ```json 代码块中抽取',
    description: '原始返回含说明文字与代码块围栏，extractJson 应正确抽取数组。',
    recorded: { raw: '这是为您编排的计划：\n```json\n[{"title":"数学","duration":40,"dayIndex":0,"timeSlot":"afternoon"}]\n```\n请查收。' },
    checks: [{ name: 'extractEquals', expectedJson: '[{"title":"数学","duration":40,"dayIndex":0,"timeSlot":"afternoon"}]' }],
  },
  {
    id: 'ext-002',
    category: 'unit-extract',
    title: '从前后散文中抽取',
    description: 'JSON 前后均有自然语言，无代码块，extractJson 应能定位首尾括号。',
    recorded: { raw: '好的，计划如下： [{"title":"英语","duration":25,"dayIndex":0,"timeSlot":"morning"}] 希望对你有帮助！' },
    checks: [{ name: 'extractEquals', expectedJson: '[{"title":"英语","duration":25,"dayIndex":0,"timeSlot":"morning"}]' }],
  },
  {
    id: 'ext-003',
    category: 'unit-extract',
    title: '对象（修改模式）抽取',
    description: '修改模式返回 {...} 对象，extractJson 应能抽取花括号块。',
    recorded: { raw: '{"summary":"已调整","tasks":[{"title":"数学","duration":40,"dayIndex":0,"timeSlot":"afternoon"}]}' },
    checks: [{ name: 'extractEquals', expectedJson: '{"summary":"已调整","tasks":[{"title":"数学","duration":40,"dayIndex":0,"timeSlot":"afternoon"}]}' }],
  },

  // ───────────────────────── gen-contract：生成契约（预录正常输出）─────────────
  {
    id: 'gen-001',
    category: 'gen-contract',
    title: '3天标准计划-字段与容量契约',
    description: '预录一份 3 天 / 40 分钟课时 / 三段时段的合法计划，校验所有硬约束。',
    input: { morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 },
    recorded: {
      tasks: [
        T('a1', '背英语单词', 40, 0, 'morning'),
        T('a2', '解算法题', 40, 0, 'afternoon'),
        T('a3', '做数学卷', 40, 0, 'evening'),
        T('b1', '复习: 背英语单词', 40, 1, 'morning'),
        T('b2', '写代码练习', 40, 1, 'afternoon'),
        T('b3', '做数学卷 (2/2)', 40, 1, 'evening'),
        T('c1', '阅读笔记', 40, 2, 'morning'),
        T('c2', '攻克难点', 40, 2, 'afternoon'),
        T('c3', '写作', 40, 2, 'evening'),
      ],
    },
    checks: [
      { name: 'isArray' },
      { name: 'taskShape' },
      { name: 'dayRange', planDays: 3 },
      { name: 'timeSlotEnum' },
      { name: 'durationPosInt' },
      { name: 'slotTotalCap', constr: { morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 } },
      { name: 'slotCountCap', constr: { morningMin: 120, afternoonMin: 180, eveningMin: 120, lessonDuration: 40, planDays: 3 } },
      { name: 'reviewPrefix', planDays: 3 },
    ],
  },
  {
    id: 'gen-002',
    category: 'gen-contract',
    title: '单天 / 25分钟课时契约',
    description: '1 天、25 分钟课时、仅上午+下午，校验 dayIndex 与容量。',
    input: { morningMin: 60, afternoonMin: 60, eveningMin: 0, lessonDuration: 25, planDays: 1 },
    recorded: {
      tasks: [T('m1', '阅读', 25, 0, 'morning'), T('a1', '解题', 25, 0, 'afternoon')],
    },
    checks: [
      { name: 'taskShape' },
      { name: 'dayRange', planDays: 1 },
      { name: 'durationPosInt' },
      { name: 'slotTotalCap', constr: { morningMin: 60, afternoonMin: 60, eveningMin: 0, lessonDuration: 25, planDays: 1 } },
    ],
  },
  {
    id: 'gen-003',
    category: 'gen-contract',
    title: '2天计划-复习任务存在',
    description: '含科目的 2 天计划，应存在「复习:」任务（弱约束 warn）。',
    input: { morningMin: 80, afternoonMin: 80, eveningMin: 80, lessonDuration: 40, planDays: 2 },
    recorded: {
      tasks: [
        T('d0m', '背单词', 40, 0, 'morning'),
        T('d0a', '解算法', 40, 0, 'afternoon'),
        T('d0e', '刷题', 40, 0, 'evening'),
        T('d1m', '复习: 背单词', 40, 1, 'morning'),
        T('d1a', '写代码', 40, 1, 'afternoon'),
        T('d1e', '刷题 (2/2)', 40, 1, 'evening'),
      ],
    },
    checks: [
      { name: 'taskShape' },
      { name: 'dayRange', planDays: 2 },
      { name: 'slotTotalCap', constr: { morningMin: 80, afternoonMin: 80, eveningMin: 80, lessonDuration: 40, planDays: 2 } },
      { name: 'reviewPrefix', planDays: 2 },
    ],
  },
  {
    id: 'gen-004',
    category: 'gen-contract',
    title: '课时=40 时任务时长应等于 40',
    description: 'lessonDuration=40，所有任务 duration 应为 40（覆盖「一节课 40 分钟」核心需求）。',
    input: { morningMin: 120, afternoonMin: 120, eveningMin: 120, lessonDuration: 40, planDays: 1 },
    recorded: {
      tasks: [T('m', '记忆', 40, 0, 'morning'), T('a', '烧脑', 40, 0, 'afternoon'), T('e', '练习', 40, 0, 'evening')],
    },
    checks: [
      { name: 'durationPosInt' },
      { name: 'slotTotalCap', constr: { morningMin: 120, afternoonMin: 120, eveningMin: 120, lessonDuration: 40, planDays: 1 } },
    ],
  },
  {
    id: 'gen-005',
    category: 'gen-contract',
    title: '时段容量边界（单任务占满整段）',
    description: 'morning 恰好 40 分钟，仅排 1 个 40 分钟任务，边界不超载。',
    input: { morningMin: 40, afternoonMin: 0, eveningMin: 0, lessonDuration: 40, planDays: 1 },
    recorded: { tasks: [T('m', '阅读', 40, 0, 'morning')] },
    checks: [
      { name: 'taskShape' },
      { name: 'dayRange', planDays: 1 },
      { name: 'slotTotalCap', constr: { morningMin: 40, afternoonMin: 0, eveningMin: 0, lessonDuration: 40, planDays: 1 } },
    ],
  },

  // ───────────────────────── gen-robust：解析鲁棒性（含负向）──────────────────
  {
    id: 'gen-rob-001',
    category: 'gen-robust',
    title: '带散文的合法数组仍可被解析校验',
    description: '原始返回含前后散文，extractJson+parse 后字段契约应通过。',
    input: { morningMin: 80, afternoonMin: 80, eveningMin: 0, lessonDuration: 40, planDays: 1 },
    recorded: { raw: '好的，计划如下： [{"title":"阅读","duration":40,"dayIndex":0,"timeSlot":"morning"},{"title":"解题","duration":40,"dayIndex":0,"timeSlot":"afternoon"}] 供参考。' },
    checks: [{ name: 'taskShape' }, { name: 'dayRange', planDays: 1 }, { name: 'durationPosInt' }],
  },
  {
    id: 'gen-rob-002',
    category: 'gen-robust',
    title: '数组后附多余文本仍正确截断',
    description: 'JSON 数组后跟非 JSON 文本，extractJson 应只取数组部分。',
    input: { morningMin: 40, afternoonMin: 0, eveningMin: 0, lessonDuration: 40, planDays: 1 },
    recorded: { raw: '[{"title":"阅读","duration":40,"dayIndex":0,"timeSlot":"morning"}] 这是额外说明文字，不是 JSON' },
    checks: [{ name: 'taskShape' }, { name: 'dayRange', planDays: 1 }],
  },
  {
    id: 'gen-rob-003',
    category: 'gen-robust',
    title: '损坏 JSON 应被判为非法（负向）',
    description: '括号不配对且无有效 JSON，解析必须失败 → 样本期望失败(expectFail)。',
    input: { morningMin: 40, afternoonMin: 0, eveningMin: 0, lessonDuration: 40, planDays: 1 },
    recorded: { raw: '计划： [{"title":"阅读","duration":40,"dayIndex":0,"timeSlot":"morning"' },
    expectFail: true,
    checks: [{ name: 'taskShape' }],
  },

  // ───────────────────────── modify-contract：修改模式契约（预录）──────────────
  {
    id: 'mod-001',
    category: 'modify-contract',
    title: '修改后不丢失原有任务',
    description: '在旧计划基础上追加任务，新计划应包含全部旧任务（noMissing）。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('2', '英语单词', 40, 0, 'morning')],
    },
    recorded: {
      summary: '已为您新增「政治理论」并保留原有任务',
      tasks: [
        T('1', '高等数学', 40, 0, 'afternoon'),
        T('2', '英语单词', 40, 0, 'morning'),
        T('3', '政治理论', 40, 1, 'morning'),
      ],
    },
    checks: [
      { name: 'summaryNonEmpty' },
      { name: 'noMissing', oldTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('2', '英语单词', 40, 0, 'morning')] },
    ],
  },
  {
    id: 'mod-002',
    category: 'modify-contract',
    title: '修改含复习任务（弱约束）',
    description: '2 天修改结果含「复习:」任务，summary 非空。',
    input: {
      oldTasks: [T('1', '背单词', 40, 0, 'morning'), T('2', '解算法', 40, 0, 'afternoon')],
    },
    recorded: {
      summary: '已调整并补充次日复习',
      tasks: [
        T('1', '背单词', 40, 0, 'morning'),
        T('2', '解算法', 40, 0, 'afternoon'),
        T('3', '复习: 背单词', 40, 1, 'morning'),
      ],
    },
    checks: [
      { name: 'summaryNonEmpty' },
      { name: 'reviewPrefix', planDays: 2 },
      { name: 'noMissing', oldTasks: [T('1', '背单词', 40, 0, 'morning'), T('2', '解算法', 40, 0, 'afternoon')] },
    ],
  },
  {
    id: 'mod-003',
    category: 'modify-contract',
    title: '仅调整时段不丢任务',
    description: '把某任务从上午移到下午，其余保留，summary 非空。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'morning'), T('2', '英语单词', 40, 0, 'afternoon')],
    },
    recorded: {
      summary: '已将高等数学移至下午',
      tasks: [
        T('1', '高等数学', 40, 0, 'afternoon'),
        T('2', '英语单词', 40, 0, 'afternoon'),
      ],
    },
    checks: [
      { name: 'summaryNonEmpty' },
      { name: 'noMissing', oldTasks: [T('1', '高等数学', 40, 0, 'morning'), T('2', '英语单词', 40, 0, 'afternoon')] },
    ],
  },
  {
    id: 'mod-004',
    category: 'modify-contract',
    title: 'summary 必须非空',
    description: '修改返回 summary 为空字符串 → 应判失败（硬性）。',
    input: { oldTasks: [T('1', '数学', 40, 0, 'afternoon')] },
    recorded: { summary: '', tasks: [T('1', '数学', 40, 0, 'afternoon')] },
    expectFail: true,
    checks: [{ name: 'summaryNonEmpty' }],
  },

  // ───────────────────────── modify-diff：修改 diff 符合指令 ───────────────────
  {
    id: 'modd-001',
    category: 'modify-diff',
    title: '指令「删除某任务」→ diff 识别 removed',
    description: '旧含 A/B，新仅含 A → diffPlans 应含 removed(B)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('2', '英语单词', 40, 0, 'morning')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'removed', title: '英语单词' }] }],
  },
  {
    id: 'modd-002',
    category: 'modify-diff',
    title: '指令「移到下午」→ diff 识别 moved',
    description: 'A 由 morning 移到 afternoon → moved(A)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'morning')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'moved', title: '高等数学' }] }],
  },
  {
    id: 'modd-003',
    category: 'modify-diff',
    title: '指令「每节加 10 分钟」→ diff 识别 edited',
    description: 'A 时长 40→50 → edited(A)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
      newTasks: [T('1', '高等数学', 50, 0, 'afternoon')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'edited', title: '高等数学' }] }],
  },
  {
    id: 'modd-004',
    category: 'modify-diff',
    title: '指令「新增任务」→ diff 识别 added',
    description: '新计划比旧计划多一个 C → added(C)。',
    input: {
      oldTasks: [T('1', '高等数学', 40, 0, 'afternoon')],
      newTasks: [T('1', '高等数学', 40, 0, 'afternoon'), T('3', '政治理论', 40, 1, 'morning')],
    },
    checks: [{ name: 'diffMatches', expected: [{ type: 'added', title: '政治理论' }] }],
  },

  // ───────────────────────── convert：转待办 / 计时关联 ───────────────────────
  {
    id: 'conv-001',
    category: 'convert',
    title: '重复 sourcePlanTaskId 不重复创建',
    description: '已有 sourcePlanTaskId=A 的待办，再次 ensurePlanTodo(A) 应返回已有 id 且不新增。',
    input: {
      existingTodos: [{ id: 7, title: '数学', sourcePlanTaskId: 'A', estimatedPomodoros: 2 }],
      planInput: { title: '数学', plannedMinutes: 80, sourcePlanTaskId: 'A' },
      focusDuration: 40,
    },
    checks: [{ name: 'ensureDedup' }],
  },
  {
    id: 'conv-002',
    category: 'convert',
    title: '首次创建按 plannedMinutes/focus 估算番茄数',
    description: 'plannedMinutes=80, focus=40 → estimatedPomodoros=2，并新建待办。',
    input: {
      existingTodos: [],
      planInput: { title: '数学', plannedMinutes: 80, sourcePlanTaskId: 'B' },
      focusDuration: 40,
    },
    checks: [{ name: 'ensureCreate', expectedEstimated: 2 }],
  },
  {
    id: 'conv-003',
    category: 'convert',
    title: 'completedPomodoros 封顶不超 estimated',
    description: 'estimated=3 且已 completed=3，再 +1 应被封顶为 3（不变成 4）。',
    input: { todo: { estimatedPomodoros: 3, completedPomodoros: 3 } },
    checks: [{ name: 'incrementCaps', expected: 3 }],
  },
  {
    id: 'conv-004',
    category: 'convert',
    title: '正常累加番茄数',
    description: 'estimated=5 且 completed=2，+1 应为 3。',
    input: { todo: { estimatedPomodoros: 5, completedPomodoros: 2 } },
    checks: [{ name: 'incrementNormal', expected: 3 }],
  },
];
