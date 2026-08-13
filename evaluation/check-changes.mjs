// 改动回归检查：验证本次改动（API_BASE_URL 修复 + 自习室删除）在源码层面正确。
// 用法：node evaluation/check-changes.mjs
// 退出码：0=全部通过，1=有失败
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const checks = [];
const pass = (name, detail) => checks.push({ name, ok: true, detail });
const fail = (name, detail) => checks.push({ name, ok: false, detail });

// 1. API_BASE_URL 修复：读取环境变量 + 缺省回退
const planService = join(root, 'src/services/planService.ts');
if (existsSync(planService)) {
  const src = readFileSync(planService, 'utf8');
  if (/API_BASE_URL\s*=\s*import\.meta\.env\.VITE_API_BASE_URL/.test(src)) {
    pass('API_BASE_URL 读取环境变量', 'planService.ts 已改为读取 VITE_API_BASE_URL');
  } else {
    fail('API_BASE_URL 读取环境变量', '未找到 import.meta.env.VITE_API_BASE_URL 赋值');
  }
  if (/\|\s*['"]https:\/\/pomodoro-app-delta-weld\.vercel\.app['"]/.test(src)) {
    pass('API_BASE_URL 缺省回退', '未配置时回退默认 Vercel 地址');
  } else {
    fail('API_BASE_URL 缺省回退', '缺少默认回退地址');
  }
} else {
  fail('planService.ts 存在', '文件缺失');
}

// 2. 自习室主文件已删除
const studyPage = join(root, 'src/components/studyroom/StudyPage.tsx');
if (!existsSync(studyPage)) {
  pass('StudyPage.tsx 已删除', 'src/components/studyroom/StudyPage.tsx 不存在');
} else {
  fail('StudyPage.tsx 已删除', '文件仍存在');
}

// 3. 全 src 无自习室残留引用
function walk(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}
const srcDir = join(root, 'src');
const hits = [];
for (const f of walk(srcDir)) {
  const content = readFileSync(f, 'utf8');
  if (/studyroom|StudyPage|自习室/.test(content)) hits.push(f);
}
if (hits.length === 0) {
  pass('源码无自习室残留', 'src/ 下无 studyroom/StudyPage/自习室 引用');
} else {
  fail('源码无自习室残留', `发现残留: ${hits.join(', ')}`);
}

// 4. PWA manifest 描述已清理
const viteConfig = join(root, 'vite.config.ts');
if (existsSync(viteConfig)) {
  const vc = readFileSync(viteConfig, 'utf8');
  if (!/自习室/.test(vc)) {
    pass('PWA manifest 描述已清理', 'vite.config.ts 不含"自习室"');
  } else {
    fail('PWA manifest 描述已清理', 'vite.config.ts 仍含"自习室"');
  }
} else {
  fail('vite.config.ts 存在', '文件缺失');
}

// 5. 构建产物无自习室残留（dist-cleanup2）
const distDir = join(root, 'dist-cleanup2');
if (existsSync(distDir)) {
  const distHits = [];
  for (const f of walk(distDir)) {
    const content = readFileSync(f, 'utf8');
    if (/studyroom|自习室/.test(content)) distHits.push(f);
  }
  if (distHits.length === 0) {
    pass('构建产物无自习室残留', 'dist-cleanup2 无 studyroom/自习室');
  } else {
    fail('构建产物无自习室残留', `发现: ${distHits.join(', ')}`);
  }
} else {
  fail('dist-cleanup2 存在', '构建产物目录缺失（需先 npm run build -- --outDir dist-cleanup2）');
}

let okCount = 0;
let failCount = 0;
for (const c of checks) {
  console.log(`  [${c.ok ? 'PASS' : 'FAIL'}] ${c.name} — ${c.detail}`);
  c.ok ? okCount++ : failCount++;
}
console.log(`\n改动回归检查 · 通过 ${okCount} · 失败 ${failCount}`);
process.exit(failCount > 0 ? 1 : 0);
