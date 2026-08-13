# 乐学 Pomodoro AI 学习管家

一个面向个人学习的 Web 应用，把学习计划、专注计时、待办、日记与复盘放在同一个闭环中。

[在线体验](https://3569220375-lgtm.github.io/pomodoro-app/) · [项目仓库](https://github.com/3569220375-lgtm/pomodoro-app)

## 功能

- AI 学习计划：按 1 / 2 / 3 天生成课程表，支持无 API 时的本地降级方案
- 番茄钟：倒计时、正计时、专注模式与 Web 通知
- 待办、日历与统计：安排、执行和回顾学习任务
- 日记、日报与周报：记录学习过程与阶段成果
- PWA：可安装、离线可用

## 技术栈

React 19、TypeScript、Vite、Tailwind CSS、Zustand、Dexie（IndexedDB）、Vercel Serverless Function 与 DeepSeek API。

## 本地运行

```bash
npm install
npm run dev
npm run build
```

AI 排课默认调用同源 `/api/chat`；部署到 Vercel 时，在项目环境变量中设置 `DEEPSEEK_API_KEY`。请勿把密钥写入仓库或 `.env.example`。
