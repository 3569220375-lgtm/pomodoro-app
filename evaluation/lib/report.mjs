// report.mjs
// 生成单文件 HTML 评测报告（内联 CSS/JS，无外部资源，符合用户 HTML 偏好：
// 响应式、滚动渐入、北京时间、全局连续编号、chip 标签、锚点导航、status 徽章）。

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]),
  );
}

function statusBadge(status) {
  const map = {
    pass: ['通过', 'ok'],
    fail: ['失败', 'bad'],
    warn: ['警告', 'warn'],
    skipped: ['跳过', 'skip'],
    error: ['异常', 'bad'],
  };
  const [text, cls] = map[status] || ['未知', 'skip'];
  return `<span class="badge badge-${cls}">${text}</span>`;
}

function checkRow(c) {
  const icon = c.pass ? '✓' : c.level === 'warn' ? '⚠' : '✗';
  const cls = c.pass ? 'c-ok' : c.level === 'warn' ? 'c-warn' : 'c-bad';
  return `<div class="check"><span class="${cls}">${icon}</span><span class="cname">${esc(c.name)}</span><span class="cmsg">${esc(c.msg)}</span></div>`;
}

export function generateReport(data) {
  const { generatedAt, online, total, passed, failed, warned, skipped, categories, results } = data;

  const navChips = categories
    .map(
      (c) =>
        `<a class="chip" href="#cat-${esc(c.name)}">${esc(c.name)} <b>${c.count}</b></a>`,
    )
    .join('');

  // 按类别分组
  const grouped = {};
  for (const r of results) {
    (grouped[r.category] ||= []).push(r);
  }

  const sections = Object.entries(grouped)
    .map(([cat, list]) => {
      const cards = list
        .map((r) => {
          const checks = r.checks.length
            ? `<div class="checks">${r.checks.map(checkRow).join('')}</div>`
            : `<div class="checks"><div class="check"><span class="c-skip">–</span><span class="cmsg">${esc(r.note || '无检查项')}</span></div></div>`;
          const onlineTag = r.online ? '<span class="tag tag-online">在线</span>' : '';
          const noteTag = r.note ? `<span class="tag tag-note">${esc(r.note)}</span>` : '';
          return `
          <article class="card reveal" id="${esc(r.id)}">
            <div class="card-head">
              <span class="num">#${r.index}</span>
              <span class="ctitle">${esc(r.title)}</span>
              ${statusBadge(r.status)}
              ${onlineTag}
            </div>
            <div class="cmeta"><span class="chip chip-cat">${esc(r.category)}</span>${noteTag}</div>
            <p class="cdesc">${esc(r.description)}</p>
            ${checks}
          </article>`;
        })
        .join('');
      return `
      <section id="cat-${esc(cat)}">
        <h2 class="cat-title">${esc(cat)} <span class="cat-count">${list.length}</span></h2>
        ${cards}
      </section>`;
    })
    .join('');

  const passRate = total ? Math.round((passed / (passed + failed)) * 100) : 0;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI 评测集报告 · pomodoro-app</title>
<style>
  :root{
    --bg:#0f1220; --panel:#171b2e; --panel2:#1e2438; --line:#2a3150;
    --txt:#e8ecf6; --sub:#9aa4c0; --ok:#3ddc97; --bad:#ff6b6b; --warn:#ffc857; --skip:#7a83a3;
    --accent:#6c8cff;
  }
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:linear-gradient(180deg,#0c0f1c,#0f1220);color:var(--txt);line-height:1.6}
  .wrap{max-width:1040px;margin:0 auto;padding:32px 20px 80px}
  header{margin-bottom:28px}
  h1{font-size:26px;margin:0 0 6px}
  .sub{color:var(--sub);font-size:14px}
  .overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;margin:22px 0}
  .stat{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px}
  .stat .v{font-size:28px;font-weight:700}
  .stat .k{color:var(--sub);font-size:13px;margin-top:2px}
  .stat.ok .v{color:var(--ok)} .stat.bad .v{color:var(--bad)} .stat.warn .v{color:var(--warn)} .stat.skip .v{color:var(--skip)}
  .rate{font-size:13px;color:var(--sub);margin-bottom:18px}
  .rate b{color:var(--accent)}
  .nav{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 26px}
  .chip{display:inline-block;background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:5px 12px;color:var(--sub);text-decoration:none;font-size:13px;transition:.2s}
  .chip:hover{border-color:var(--accent);color:var(--txt)}
  .chip b{color:var(--accent)}
  .cat-title{font-size:19px;margin:34px 0 14px;border-left:3px solid var(--accent);padding-left:10px}
  .cat-count{color:var(--sub);font-weight:400;font-size:14px}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin-bottom:14px}
  .card-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .num{color:var(--sub);font-variant-numeric:tabular-nums;font-size:13px}
  .ctitle{font-size:16px;font-weight:600;flex:1;min-width:160px}
  .cmeta{margin:8px 0 4px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  .chip-cat{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:2px 10px;font-size:12px;color:var(--sub)}
  .cdesc{color:var(--sub);font-size:13.5px;margin:6px 0 12px}
  .checks{display:flex;flex-direction:column;gap:6px}
  .check{display:flex;gap:10px;align-items:baseline;font-size:13.5px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:7px 12px}
  .check .c-ok{color:var(--ok);font-weight:700}
  .check .c-bad{color:var(--bad);font-weight:700}
  .check .c-warn{color:var(--warn);font-weight:700}
  .check .c-skip{color:var(--skip)}
  .cname{color:var(--accent);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;min-width:140px}
  .cmsg{color:var(--sub)}
  .badge{font-size:12px;padding:2px 10px;border-radius:999px;font-weight:600}
  .badge-ok{background:rgba(61,220,151,.15);color:var(--ok)}
  .badge-bad{background:rgba(255,107,107,.15);color:var(--bad)}
  .badge-warn{background:rgba(255,200,87,.15);color:var(--warn)}
  .badge-skip{background:rgba(122,131,163,.18);color:var(--skip)}
  .tag{font-size:11.5px;padding:2px 8px;border-radius:6px}
  .tag-online{background:rgba(108,140,255,.18);color:var(--accent)}
  .tag-note{background:rgba(154,164,192,.12);color:var(--sub)}
  .reveal{opacity:0;transform:translateY(16px);transition:opacity .5s ease,transform .5s ease}
  .reveal.in{opacity:1;transform:none}
  footer{margin-top:40px;color:var(--sub);font-size:12.5px;text-align:center}
  @media(max-width:560px){.ctitle{min-width:100%}.cname{min-width:110px}}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>AI 评测集 · 自动回归报告</h1>
    <div class="sub">pomodoro-app · AI 学习计划管家 · 生成时间（北京时间）${esc(generatedAt)}</div>
    <div class="sub">运行模式：<b style="color:${online ? 'var(--ok)' : 'var(--sub)'}">${online ? '在线回归（真实调用 DeepSeek）' : '离线评测（预录样本 + 确定性纯逻辑）'}</b></div>
  </header>

  <div class="overview">
    <div class="stat"><div class="v">${total}</div><div class="k">总样本</div></div>
    <div class="stat ok"><div class="v">${passed}</div><div class="k">通过</div></div>
    <div class="stat bad"><div class="v">${failed}</div><div class="k">失败</div></div>
    <div class="stat warn"><div class="v">${warned}</div><div class="k">警告</div></div>
    <div class="stat skip"><div class="v">${skipped}</div><div class="k">跳过</div></div>
  </div>
  <div class="rate">通过率（不含警告/跳过）：<b>${passRate}%</b> · 共 ${categories.length} 个类别</div>

  <div class="nav">${navChips}</div>

  ${sections}

  <footer>由 evaluation/run.mjs 生成 · 检查器为确定性判分，无需人工复核 · 在线模式依赖 DEEPSEEK_API_KEY</footer>
</div>
<script>
  const io=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.08});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
</script>
</body>
</html>`;
}
