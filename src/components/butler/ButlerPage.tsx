import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Clock, Sun, Sunset, Moon, Play, X, Loader2, Send, RefreshCw, MessageCircle, Plus, Check, ArrowRight, Pencil, Undo2 } from 'lucide-react';
import { useButlerStore, type StudyTask, type PlanChange } from '../../stores/butlerStore';
import { useTimerStore } from '../../stores/timerStore';
import { useTodoStore, type PlanTaskInput } from '../../stores/todoStore';
import { isApiConfigured } from '../../services/planService';

const DAY_LABELS = ['第 1 天', '第 2 天', '第 3 天'];
const SLOT_LABELS: Record<StudyTask['timeSlot'], string> = { morning: '上午', afternoon: '下午', evening: '晚上' };
const SLOT_ICONS: Record<StudyTask['timeSlot'], typeof Sun> = { morning: Sun, afternoon: Sunset, evening: Moon };

// 计划第 N 天对应的截止日期（dayIndex 0 = 今天）
function dateForDayIndex(dayIndex: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dayIndex);
  return d;
}

function toPlanInput(task: StudyTask): PlanTaskInput {
  return {
    title: task.title,
    plannedMinutes: task.duration,
    sourcePlanTaskId: task.id,
    dueDate: dateForDayIndex(task.dayIndex),
  };
}

const CHANGE_META: Record<PlanChange['type'], { label: string; color: string; Icon: typeof Plus }> = {
  added: { label: '新增', color: 'text-[var(--color-low)]', Icon: Plus },
  removed: { label: '删除', color: 'text-red-500', Icon: X },
  moved: { label: '调整时段', color: 'text-[var(--color-primary)]', Icon: ArrowRight },
  rescheduled: { label: '改期', color: 'text-[var(--color-primary)]', Icon: ArrowRight },
  edited: { label: '调整时长', color: 'text-[var(--color-warning)]', Icon: Pencil },
};

function describeChange(c: PlanChange): string {
  switch (c.type) {
    case 'added':
      return `新增「${c.title}」 · ${SLOT_LABELS[c.timeSlot!]} · ${DAY_LABELS[c.dayIndex!]} · ${c.duration}分钟`;
    case 'removed':
      return `删除「${c.title}」 · ${SLOT_LABELS[c.timeSlot!]} · ${DAY_LABELS[c.dayIndex!]} · ${c.duration}分钟`;
    case 'moved':
      return `调整时段「${c.title}」：${SLOT_LABELS[c.before!.timeSlot]} → ${SLOT_LABELS[c.after!.timeSlot]}`;
    case 'rescheduled':
      return `改期「${c.title}」：${DAY_LABELS[c.before!.dayIndex]} → ${DAY_LABELS[c.after!.dayIndex]}`;
    case 'edited':
      return `调整时长「${c.title}」：${c.before!.duration} → ${c.after!.duration}分钟`;
  }
}

export default function ButlerPage() {
  const navigate = useNavigate();
  const {
    content, morningDuration, afternoonDuration, eveningDuration, lessonDuration, planDays, tasks, hasPlan,
    loading, error, chatMessages, chatLoading,
    pendingTasks, pendingChanges, modificationPrevTasks,
    setContent, setMorningDuration, setAfternoonDuration, setEveningDuration, setLessonDuration, setPlanDays,
    generatePlan, modifyPlan, applyPendingChange, discardPendingChange, undoLastModification, clearChat, loadSavedState,
  } = useButlerStore();
  const startWithDuration = useTimerStore(s => s.startWithDuration);
  const { todos, addPlanTasks, ensurePlanTodo } = useTodoStore();

  const [selectedTask, setSelectedTask] = useState<StudyTask | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [addedInfo, setAddedInfo] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const convertedIds = new Set(todos.filter(t => t.sourcePlanTaskId).map(t => t.sourcePlanTaskId));
  const isConverted = (task: StudyTask) => convertedIds.has(task.id);

  // Load saved conversation on mount
  useEffect(() => {
    loadSavedState();
  }, [loadSavedState]);

  const totalMin = morningDuration + afternoonDuration + eveningDuration;
  const totalHours = (totalMin / 60).toFixed(1);
  const hasApi = isApiConfigured();

  const showAddedInfo = (msg: string) => {
    setAddedInfo(msg);
    window.setTimeout(() => setAddedInfo(null), 2400);
  };

  const handleAddOne = async (task: StudyTask) => {
    if (isConverted(task)) return;
    await ensurePlanTodo(toPlanInput(task));
    showAddedInfo(`已加入待办：${task.title.slice(0, 10)}${task.title.length > 10 ? '…' : ''}`);
  };

  const handleAddAll = async () => {
    if (tasks.length === 0) return;
    setAdding(true);
    const added = await addPlanTasks(tasks.map(toPlanInput));
    setAdding(false);
    if (added > 0) {
      showAddedInfo(`已加入 ${added} 项待办，去「待办」页开始专注`);
    } else {
      showAddedInfo('全部任务已存在于待办');
    }
  };

  const handleOneClickFocus = async (task: StudyTask) => {
    const todoId = await ensurePlanTodo(toPlanInput(task));
    startWithDuration(task.duration, todoId);
    setSelectedTask(null);
    navigate('/timer');
  };

  const handleSeed = async () => {
    setContent(
      `英语单词 Unit 3-4\n高等数学第三章习题\n408 数据结构 树与图\n产品经理面试准备\n线性代数 特征值与特征向量\n英语阅读真题精练 x2\n计算机网络 HTTP/2 与 TCP\nLeetCode 每日一题\n概率论 大数定律\n专业课期末重点整理`,
    );
    setMorningDuration(120);
    setAfternoonDuration(180);
    setEveningDuration(120);
    setLessonDuration(40);
    setPlanDays(3);
  };

  const tasksByDay = Array.from({ length: planDays }, (_, day) =>
    tasks.filter(t => t.dayIndex === day),
  );

  const formatDuration = (min: number) =>
    min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min}m`;

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  const handleSendChat = async () => {
    const text = chatInput.trim();
    if (!text || chatLoading || pendingTasks !== null) return;
    setChatInput('');
    await modifyPlan(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  };

  const handleRegenerate = () => {
    clearChat();
    generatePlan();
  };

  return (
    <div className="flex flex-col min-h-full max-w-md mx-auto px-5 pt-8 pb-28">
      {/* Header */}
      <div className="mb-8 animate-fade-up stagger-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
          学习管家
        </span>
        <h1 className="serif text-[2rem] leading-[1.2] font-bold text-[var(--color-text)] mt-2 mb-2 tracking-[-0.03em]">
          今天要学些什么？
        </h1>
        <p className="text-[15px] text-[var(--color-text-muted)] leading-relaxed">
          输入学习内容，{hasApi ? 'AI' : ''}自动生成三天学习课程表{hasApi ? '。已接入 DeepSeek' : ''}
        </p>
      </div>

      {/* Test data injection */}
      {!hasPlan && !loading && (
        <button
          onClick={handleSeed}
          className="mb-5 w-full py-2.5 rounded-lg text-[11px] text-[var(--color-text-muted)] border border-dashed border-[#EAEAEA] hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-all animate-fade-up"
          style={{ animationDelay: '100ms' }}
        >
          注入测试数据 &rarr;
        </button>
      )}

      {/* Input Card */}
      <div className="card-minimal p-5 mb-4 animate-fade-up stagger-2 space-y-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
          学习内容
        </h2>
        <textarea
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={`输入需要学习的内容，每行一项。例如：
英语单词 Unit 3-4
高等数学第三章习题
408 数据结构 树与图
产品经理面试准备`}
          rows={5}
          className="w-full bg-[#F8F6F2] border border-[#EAEAEA] rounded-lg px-4 py-3 text-sm text-[var(--color-text)] placeholder:text-[#C4BFB8] resize-none focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary-light)] transition-colors"
        />

        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
          每日学习时长
        </h2>

        {([
          { key: 'morning' as const, label: '上午', icon: Sun, value: morningDuration, setter: setMorningDuration },
          { key: 'afternoon' as const, label: '下午', icon: Sunset, value: afternoonDuration, setter: setAfternoonDuration },
          { key: 'evening' as const, label: '晚上', icon: Moon, value: eveningDuration, setter: setEveningDuration },
        ] as const).map(({ key, label, icon: Icon, value, setter }) => (
          <div key={key} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Icon size={15} className="text-[var(--color-text-muted)]" strokeWidth={1.8} />
              <span className="text-sm text-[var(--color-text)]">{label}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setter(value - 30)}
                className="w-7 h-7 rounded-md border border-[#EAEAEA] bg-white flex items-center justify-center text-[var(--color-text-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-all text-sm active:scale-95"
              >
                −
              </button>
              <span className="w-14 text-center text-sm font-medium text-[var(--color-text)]">
                {formatDuration(value)}
              </span>
              <button
                onClick={() => setter(value + 30)}
                className="w-7 h-7 rounded-md border border-[#EAEAEA] bg-white flex items-center justify-center text-[var(--color-text-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] transition-all text-sm active:scale-95"
              >
                +
              </button>
            </div>
          </div>
        ))}

        <div className="flex items-center gap-2 pt-1 text-[11px] text-[var(--color-text-muted)]">
          <Clock size={12} strokeWidth={1.8} />
          每日合计 {totalHours} 小时
        </div>

        <div className="border-t border-[#F5F3F0] pt-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-2.5">
            每节课时长
          </h2>
          <div className="flex gap-2">
            {[25, 40, 60].map(v => (
              <button
                key={v}
                onClick={() => setLessonDuration(v)}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-all active:scale-[0.97] ${
                  lessonDuration === v
                    ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] ring-1 ring-[var(--color-primary)]/20'
                    : 'bg-white border border-[#EAEAEA] text-[var(--color-text-muted)] hover:bg-[#F8F6F2]'
                }`}
              >
                {v} 分钟
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#F5F3F0] pt-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-2.5">
            计划天数
          </h2>
          <div className="flex gap-2">
            {[1, 2, 3].map(v => (
              <button
                key={v}
                onClick={() => setPlanDays(v)}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-all active:scale-[0.97] ${
                  planDays === v
                    ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] ring-1 ring-[var(--color-primary)]/20'
                    : 'bg-white border border-[#EAEAEA] text-[var(--color-text-muted)] hover:bg-[#F8F6F2]'
                }`}
              >
                {v} 天
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="card-minimal p-4 mb-4 border-[#F5C6C6] bg-[#FEF5F5] text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Generate Button */}
      <button
        onClick={generatePlan}
        disabled={!content.trim() || loading}
        className={`w-full py-3 rounded-lg font-medium text-sm transition-all active:scale-[0.98] animate-fade-up stagger-3 flex items-center justify-center gap-2 ${
          content.trim() && !loading
            ? 'bg-[var(--color-primary)] text-white hover:opacity-90'
            : 'bg-[#E8E4DE] text-[#C4BFB8] cursor-not-allowed'
        }`}
      >
        {loading ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            AI 正在编排课程表...
          </>
        ) : (
          <>
            <Sparkles size={15} strokeWidth={1.8} />
            生成课程表
          </>
        )}
      </button>

      {/* Schedule */}
      {hasPlan && tasks.length > 0 && (
        <div className="mt-6 space-y-5">
          <div className="flex items-center justify-between animate-fade-up stagger-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
              未来三天课程表 {hasApi && <Sparkles size={11} className="inline ml-1 text-[var(--color-primary)]" />}
            </h2>
            <button
              onClick={handleAddAll}
              disabled={adding}
              className="text-[11px] font-medium px-3 py-1.5 rounded-md border border-[var(--color-primary)]/30 text-[var(--color-primary)] hover:bg-[var(--color-primary-light)] transition-all active:scale-[0.97] disabled:opacity-50"
            >
              {adding ? '加入中…' : '全部加入待办'}
            </button>
          </div>

          {tasksByDay.map((dayTasks, dayIndex) => {
            if (dayTasks.length === 0) return null;
            const slots: StudyTask['timeSlot'][] = ['morning', 'afternoon', 'evening'];

            return (
              <div key={dayIndex} className="animate-fade-up" style={{ animationDelay: `${400 + dayIndex * 80}ms` }}>
                <h3 className="serif text-lg font-bold text-[var(--color-text)] mb-2.5">
                  {DAY_LABELS[dayIndex]}
                </h3>

                <div className="space-y-2">
                  {slots.map(slot => {
                    const slotTasks = dayTasks.filter(t => t.timeSlot === slot);
                    if (slotTasks.length === 0) return null;
                    const SlotIcon = SLOT_ICONS[slot];

                    return (
                      <div key={slot} className="card-minimal overflow-hidden">
                        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#F5F3F0]">
                          <SlotIcon size={13} className="text-[var(--color-text-muted)]" strokeWidth={1.8} />
                          <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                            {SLOT_LABELS[slot]} &middot; {slotTasks.length} 节课
                          </span>
                        </div>
                        <div className="divide-y divide-[#F5F3F0]">
                          {slotTasks.map(task => (
                            <div key={task.id} className="flex items-stretch">
                              <button
                                onClick={() => setSelectedTask(task)}
                                className="flex-1 flex items-center justify-between px-4 py-3 text-left hover:bg-[#F8F6F2] transition-colors active:bg-[#F5F3F0] min-w-0"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                    task.title.startsWith('复习') ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-primary)]'
                                  }`} />
                                  <span className={`text-sm truncate ${
                                    task.title.startsWith('复习') ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'
                                  }`}>
                                    {task.title}
                                  </span>
                                </div>
                                <span className="text-xs font-medium text-[var(--color-text-muted)] flex-shrink-0 ml-3 mono">
                                  {task.duration} min
                                </span>
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleAddOne(task); }}
                                disabled={isConverted(task)}
                                title={isConverted(task) ? '已加入待办' : '加入待办'}
                                className={`w-11 flex-shrink-0 flex items-center justify-center transition-colors active:scale-95 ${
                                  isConverted(task)
                                    ? 'text-[var(--color-low)]'
                                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-primary)]'
                                }`}
                              >
                                {isConverted(task) ? <Check size={16} strokeWidth={2} /> : <Plus size={16} strokeWidth={2} />}
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleOneClickFocus(task); }}
                                title={`一键专注 ${task.duration} 分钟`}
                                className="w-11 flex-shrink-0 flex items-center justify-center text-[var(--color-primary)] hover:text-[var(--color-primary)]/80 transition-colors active:scale-95"
                              >
                                <Play size={15} strokeWidth={2} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Chat / Modification Section */}
      {hasPlan && tasks.length > 0 && hasApi && (
        <div className="mt-6 animate-fade-up" style={{ animationDelay: '500ms' }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] flex items-center gap-1.5">
              <MessageCircle size={12} strokeWidth={1.8} />
              AI 对话调整
            </h2>
            <div className="flex items-center gap-3">
              {modificationPrevTasks !== null && pendingTasks === null && (
                <button
                  onClick={undoLastModification}
                  className="flex items-center gap-1 text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
                >
                  <Undo2 size={11} strokeWidth={1.8} />
                  撤销上次修改
                </button>
              )}
              <button
                onClick={handleRegenerate}
                disabled={loading}
                className="flex items-center gap-1 text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors"
              >
                <RefreshCw size={11} strokeWidth={1.8} />
                重新生成
              </button>
            </div>
          </div>

          {/* Chat messages */}
          {chatMessages.length > 0 && (
            <div className="space-y-2 mb-3 max-h-[300px] overflow-y-auto">
              {chatMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] px-3.5 py-2 rounded-lg text-sm ${
                      msg.role === 'user'
                        ? 'bg-[var(--color-primary)] text-white rounded-br-sm'
                        : 'bg-[#F8F6F2] text-[var(--color-text)] rounded-bl-sm border border-[#EAEAEA]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-[#F8F6F2] text-[var(--color-text-muted)] rounded-lg rounded-bl-sm border border-[#EAEAEA] px-3.5 py-2">
                    <Loader2 size={14} className="animate-spin" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* Preview / Apply 待确认修改 */}
          {pendingTasks !== null && pendingChanges && (
            <div className="mb-3 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/40 p-3.5 animate-fade-up">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={13} className="text-[var(--color-primary)]" strokeWidth={1.8} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-primary)]">
                  AI 提出了 {pendingChanges.length} 项改动 · 待确认
                </span>
              </div>
              <ul className="space-y-1.5 mb-3 max-h-[180px] overflow-y-auto">
                {pendingChanges.map((c, i) => {
                  const meta = CHANGE_META[c.type];
                  const Icon = meta.Icon;
                  return (
                    <li key={i} className="flex items-start gap-2 text-[12px]">
                      <span className={`mt-0.5 ${meta.color} flex-shrink-0`}>
                        <Icon size={13} strokeWidth={2.2} />
                      </span>
                      <span className="text-[var(--color-text)] leading-snug">{describeChange(c)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex gap-2">
                <button
                  onClick={applyPendingChange}
                  className="flex-1 py-2.5 rounded-lg bg-[var(--color-primary)] text-white font-medium text-[13px] flex items-center justify-center gap-1.5 hover:opacity-90 transition-all active:scale-[0.98]"
                >
                  <Check size={15} strokeWidth={2.5} />
                  应用修改
                </button>
                <button
                  onClick={discardPendingChange}
                  className="flex-1 py-2.5 rounded-lg border border-[#EAEAEA] bg-white text-[var(--color-text-muted)] font-medium text-[13px] flex items-center justify-center gap-1.5 hover:bg-[#F8F6F2] transition-all active:scale-[0.98]"
                >
                  <X size={15} strokeWidth={2} />
                  放弃
                </button>
              </div>
              <p className="text-[10px] text-[var(--color-text-muted)] text-center mt-2">
                应用前课程表不会变化；放弃则保留原方案
              </p>
            </div>
          )}

          {/* Suggestion chips */}
          {chatMessages.length === 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {['把最难的课移到上午', '晚上每段最多2节', '增加一节复习课', '减少第一天的任务量'].map(s => (
                <button
                  key={s}
                  onClick={() => setChatInput(s)}
                  className="px-3 py-1.5 rounded-full text-xs bg-[#F8F6F2] border border-[#EAEAEA] text-[var(--color-text-muted)] hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Chat input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="告诉 AI 怎么调整课程表..."
              disabled={chatLoading || pendingTasks !== null}
              className="flex-1 bg-[#F8F6F2] border border-[#EAEAEA] rounded-lg px-4 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[#C4BFB8] focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary-light)] transition-colors disabled:opacity-50"
            />
            <button
              onClick={handleSendChat}
              disabled={!chatInput.trim() || chatLoading || pendingTasks !== null}
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all active:scale-95 ${
                chatInput.trim() && !chatLoading
                  ? 'bg-[var(--color-primary)] text-white hover:opacity-90'
                  : 'bg-[#E8E4DE] text-[#C4BFB8] cursor-not-allowed'
              }`}
            >
              <Send size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {hasPlan && tasks.length === 0 && !loading && (
        <div className="mt-8 text-center text-sm text-[var(--color-text-muted)]">
          请输入学习内容后生成课程表
        </div>
      )}

      {/* 加入待办提示 */}
      {addedInfo && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[150] px-4 py-2 rounded-lg bg-[var(--color-text)] text-white text-xs shadow-lg whitespace-nowrap">
          {addedInfo}
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center">
          <div
            className="absolute inset-0 bg-[#1A1A1A]/20 backdrop-blur-sm"
            onClick={() => setSelectedTask(null)}
          />
          <div className="relative bg-white rounded-t-2xl sm:rounded-xl w-full sm:max-w-sm p-6 animate-slide-up border border-[#EAEAEA]">
            <button
              onClick={() => setSelectedTask(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg border border-[#EAEAEA] bg-white flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
            >
              <X size={16} strokeWidth={1.8} />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[#F5F3F0] text-[var(--color-text-muted)]">
                {DAY_LABELS[selectedTask.dayIndex]}
              </span>
              <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[#F5F3F0] text-[var(--color-text-muted)]">
                {SLOT_LABELS[selectedTask.timeSlot]}
              </span>
            </div>

            <h3 className="serif text-xl font-bold text-[var(--color-text)] mt-2 mb-1">
              {selectedTask.title}
            </h3>
            <p className="text-sm text-[var(--color-text-muted)] mb-6">
              计划时长 <span className="font-semibold text-[var(--color-text)]">{selectedTask.duration} 分钟</span>
            </p>

            <div className="flex gap-2">
              {isConverted(selectedTask) ? (
                <button
                  onClick={() => { setSelectedTask(null); navigate('/todo'); }}
                  className="flex-1 py-3 rounded-lg border border-[var(--color-primary)]/30 text-[var(--color-primary)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[var(--color-primary-light)] transition-all active:scale-[0.98]"
                >
                  <Check size={16} strokeWidth={2.5} />
                  查看待办
                </button>
              ) : (
                <button
                  onClick={() => handleAddOne(selectedTask)}
                  className="flex-1 py-3 rounded-lg border border-[#EAEAEA] text-[var(--color-text)] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#F8F6F2] transition-all active:scale-[0.98]"
                >
                  <Plus size={16} strokeWidth={2.5} />
                  加入待办
                </button>
              )}
              <button
                onClick={() => handleOneClickFocus(selectedTask)}
                className="flex-[1.4] py-3 rounded-lg bg-[var(--color-primary)] text-white font-medium text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-all active:scale-[0.98]"
              >
                <Play size={18} strokeWidth={2.5} className="ml-0.5" />
                一键专注 {selectedTask.duration} 分钟
              </button>
            </div>

            <p className="text-[10px] text-[var(--color-text-muted)] text-center mt-3">
              一键专注会自动建立关联待办并开始计时，专注完成会计入该任务
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
