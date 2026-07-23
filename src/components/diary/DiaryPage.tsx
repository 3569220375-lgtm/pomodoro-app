import { useEffect, useState, useRef } from 'react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Plus, Camera, X, Edit3, Trash2, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useDiaryStore } from '../../stores/diaryStore';
import { useFocusStore } from '../../stores/focusStore';
import { useTodoStore } from '../../stores/todoStore';
import ReportView from './ReportView';
import type { DiaryEntry } from '../../db/database';

const moods = [
  { label: '开心' },
  { label: '平静' },
  { label: '难过' },
  { label: '生气' },
  { label: '思考' },
  { label: '充实' },
];

export default function DiaryPage() {
  const { entries, loadEntries, addEntry, updateEntry, appendContent, deleteEntry } = useDiaryStore();
  const loadFocus = useFocusStore(s => s.loadAllSessions);
  const loadTodos = useTodoStore(s => s.loadTodos);
  const [tab, setTab] = useState<'diary' | 'daily' | 'weekly'>('diary');
  const [showEditor, setShowEditor] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null);
  const [appendMode, setAppendMode] = useState(false);
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [mood, setMood] = useState('');
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadEntries();
    if (tab !== 'diary') {
      loadFocus();
      loadTodos();
    }
  }, [loadEntries, tab, loadFocus, loadTodos]);

  const groupedByDate: Record<string, DiaryEntry[]> = {};
  for (const e of entries) {
    const key = format(new Date(e.createdAt), 'yyyy-MM-dd');
    (groupedByDate[key] ||= []).push(e);
  }
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a));

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => setImages(prev => [...prev, reader.result as string]);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!content.trim() && images.length === 0) return;
    if (editingEntry && appendMode) {
      await appendContent(editingEntry.id!, content);
    } else if (editingEntry) {
      await updateEntry(editingEntry.id!, { content, images, mood: mood || undefined });
    } else {
      await addEntry(content, images, mood || undefined);
    }
    setContent(''); setImages([]); setMood('');
    setShowEditor(false); setEditingEntry(null); setAppendMode(false);
  };

  const openNew = () => {
    setEditingEntry(null); setContent(''); setImages([]); setMood(''); setAppendMode(false); setShowEditor(true);
  };

  const openEdit = (entry: DiaryEntry) => {
    setEditingEntry(entry); setContent(entry.content); setImages(entry.images); setMood(entry.mood || ''); setAppendMode(false); setShowEditor(true);
  };

  const openAppend = (entry: DiaryEntry) => {
    setEditingEntry(entry); setContent(''); setImages([]); setMood(''); setAppendMode(true); setShowEditor(true);
  };

  const surfaceL2 = 'bg-[var(--color-surface-hover)]';
  const input = 'bg-[var(--color-surface-hover)] rounded-lg text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none';
  const btnPrimary = 'bg-[var(--color-primary)] text-white hover:opacity-90';

  return (
    <div className="min-h-full px-4 py-6 max-w-md mx-auto">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-[var(--color-text)]">
          {tab === 'diary' ? '日记' : tab === 'daily' ? '学习日报' : '学习周报'}
        </h1>
        {tab === 'diary' && (
          <button onClick={openNew} className="w-9 h-9 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center hover:opacity-90 transition-all active:scale-[0.97]"><Plus size={18} strokeWidth={2.2} /></button>
        )}
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 p-1 bg-[#F5F3F0] rounded-lg mb-5">
        {([
          { key: 'diary' as const, label: '日记' },
          { key: 'daily' as const, label: '日报' },
          { key: 'weekly' as const, label: '周报' },
        ]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-1.5 rounded-[6px] text-xs font-medium transition-all ${
              tab === key
                ? 'bg-white text-[var(--color-text)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                : 'text-[var(--color-text-muted)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== 'diary' && <ReportView mode={tab} />}

      {tab === 'diary' && (<>

      {showEditor && (
        <div className="mb-6 p-4 card-minimal space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">{appendMode ? '追加日记' : editingEntry ? '编辑日记' : '写日记'}</h3>
            <button onClick={() => { setShowEditor(false); setEditingEntry(null); setAppendMode(false); }}><X size={18} className="text-[var(--color-text-muted)]" /></button>
          </div>
          <textarea value={content} onChange={e => setContent(e.target.value)}
            placeholder={appendMode ? '追加内容...' : '今天发生了什么？'} autoFocus
            className={`w-full h-32 px-3 py-2.5 ${input} text-sm resize-none`} />
          {!appendMode && (
            <div className="flex flex-wrap gap-2">
              {moods.map(m => (
                <button key={m.label} onClick={() => setMood(mood === m.label ? '' : m.label)}
                  className={`px-3 py-1.5 rounded-md text-xs transition-all ${
                    mood === m.label ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]' : 'bg-[#F8F6F2] text-[var(--color-text-muted)]'
                  }`}>{m.label}</button>
              ))}
            </div>
          )}
          {!appendMode && (
            <div>
              <div className="flex gap-2 flex-wrap mb-2">
                {images.map((img, i) => (
                  <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden shadow-sm">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button onClick={() => setImages(prev => prev.filter((_, j) => j !== i))} className="absolute top-0.5 right-0.5 p-0.5 bg-black/40 rounded-full"><X size={12} className="text-white" /></button>
                  </div>
                ))}
              </div>
              <button onClick={() => fileInputRef.current?.click()} className={`flex items-center gap-1.5 px-3 py-1.5 ${surfaceL2} rounded-lg text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors`}>
                <Camera size={14} /> 添加照片
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={handleSave} className={`flex-1 px-4 py-2 ${btnPrimary} rounded-lg text-sm font-medium`}>{appendMode ? '追加' : '保存'}</button>
            <button onClick={() => { setShowEditor(false); setEditingEntry(null); setAppendMode(false); }} className={`px-4 py-2 ${surfaceL2} text-[var(--color-text-muted)] rounded-lg text-sm`}>取消</button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-center text-[var(--color-text-muted)] py-12">
          <p className="text-lg mb-2">还没有日记</p>
          <p className="text-sm">点击右上角 + 开始记录生活</p>
        </div>
      ) : (
        <div className="relative">
          <div className="absolute left-[19px] top-0 bottom-0 w-0.5 bg-[var(--color-border)]" />
          <div className="space-y-8">
            {sortedDates.map(dateKey => {
              const dayEntries = groupedByDate[dateKey];
              const isExpanded = expandedDays.has(dateKey);
              const date = new Date(dateKey);
              const displayEntries = isExpanded ? dayEntries : dayEntries.slice(0, 1);
              return (
                <div key={dateKey} className="relative pl-12">
                  <div className="dot-active absolute left-[15px] top-1 w-2.5 h-2.5 rounded-full bg-[var(--color-primary)] shadow-[0_0_8px_var(--color-shadow)]" />
                  <button onClick={() => setExpandedDays(prev => { const n = new Set(prev); n.has(dateKey) ? n.delete(dateKey) : n.add(dateKey); return n; })}
                    className="flex items-center gap-1 text-sm text-[var(--color-text-muted)] mb-3 hover:text-[var(--color-text)]">
                    <span className="font-semibold text-[var(--color-text)]">{format(date, 'M月d日', { locale: zhCN })}</span>
                    <span className="text-xs">{format(date, 'EEEE', { locale: zhCN })}</span>
                    <span className="text-xs opacity-50">({dayEntries.length})</span>
                    {dayEntries.length > 1 && <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />}
                  </button>
                  <div className="space-y-3">
                    {displayEntries.map(entry => (
                      <div key={entry.id} className="card-minimal p-4">
                        {entry.mood && <span className="inline-block text-xs mb-2 px-2 py-0.5 rounded-md bg-[#F8F6F2] text-[var(--color-text-muted)]">{entry.mood}</span>}
                        <div className="prose prose-sm max-w-none text-[var(--color-text)]">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{entry.content}</ReactMarkdown>
                        </div>
                        {entry.images.length > 0 && (
                          <div className="flex gap-2 mt-3 flex-wrap">
                            {entry.images.map((img, i) => <img key={i} src={img} alt="" className="w-24 h-24 object-cover rounded-lg shadow-sm" />)}
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-3">
                          <span className="text-xs text-[var(--color-text-muted)]">{format(new Date(entry.createdAt), 'HH:mm')}</span>
                          <div className="flex gap-1">
                            <button onClick={() => openAppend(entry)} className="px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)]">追加</button>
                            <button onClick={() => openEdit(entry)} className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"><Edit3 size={14} /></button>
                            <button onClick={() => deleteEntry(entry.id!)} className="p-1 text-[var(--color-text-muted)] hover:text-red-400"><Trash2 size={14} /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </>)}
    </div>
  );
}
