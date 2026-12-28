import { apiFetch } from '../lib/supabase';
import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  Bookmark,
  FileText,
  Plus,
  Trash2,
  Copy,
  Check,
  Search,
  Tag,
} from 'lucide-react';
import { UserProfile, NoteItem } from '../types';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

type CoachView = 'chat' | 'notes';
interface CoachTabProps {
  active: boolean;
  preview?: boolean;
  view: CoachView;
  onView: (view: CoachView) => void;
  profile: UserProfile;
  notes?: NoteItem[];
  onSaveNotes?: (notes: NoteItem[]) => void;
}

export const CoachTab: React.FC<CoachTabProps> = ({
  active,
  preview,
  view: activeTab,
  onView: setActiveTab,
  profile,
  notes = [],
  onSaveNotes,
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Привет, ${profile.name}! Что обсудим сегодня — питание, тренировки или восстановление?`,
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [savedNoteText, setSavedNoteText] = useState<string | null>(null);

  // Notes tab state
  const [notesList, setNotesList] = useState<NoteItem[]>(notes);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<'coaching' | 'nutrition' | 'workout' | 'general'>(
    'coaching',
  );
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  const composer = useRef<HTMLInputElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNotesList(notes);
  }, [notes]);

  useEffect(() => {
    const chat = chatRef.current;
    if (active && activeTab === 'chat' && chat && (messages.length > 1 || isLoading))
      chat.scrollTop = chat.scrollHeight;
  }, [active, activeTab, messages, isLoading]);
  if (!active && !preview) return null;

  const updateNotes = (updated: NoteItem[]) => {
    setNotesList(updated);
    if (onSaveNotes) {
      onSaveNotes(updated);
    }
  };

  const handleSaveMessageToNotes = (text: string) => {
    const cleanContent = text.trim().toLowerCase();
    const isDuplicate = notesList.some((n) => n.content.trim().toLowerCase() === cleanContent);

    if (isDuplicate) {
      alert('Этот совет ИИ уже есть в ваших заметках!');
      return;
    }

    const summaryTitle = text.slice(0, 40).replace(/\n/g, ' ') + '...';
    const newNote: NoteItem = {
      id: `note_${Date.now()}`,
      title: `Совет ИИ: ${summaryTitle}`,
      content: text,
      created_at: new Date().toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      category: 'coaching',
      tags: ['ИИ Тренер', 'Совет'],
    };

    const updated = [newNote, ...notesList];
    updateNotes(updated);
    setSavedNoteText(text);
    setTimeout(() => setSavedNoteText(null), 2500);
  };

  const handleCreateManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;

    const isDuplicate = notesList.some(
      (n) =>
        n.title.trim().toLowerCase() === newNoteTitle.trim().toLowerCase() &&
        n.content.trim().toLowerCase() === newNoteContent.trim().toLowerCase(),
    );

    if (isDuplicate) {
      alert('Заметка с таким заголовком и текстом уже существует!');
      return;
    }

    const newNote: NoteItem = {
      id: `note_${Date.now()}`,
      title: newNoteTitle.trim(),
      content: newNoteContent.trim(),
      created_at: new Date().toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      category: newNoteCategory,
      tags: ['Заметка'],
    };

    updateNotes([newNote, ...notesList]);
    setNewNoteTitle('');
    setNewNoteContent('');
    setIsCreatingNote(false);
  };

  const handleDeleteNote = (id: string) => {
    const updated = notesList.filter((n) => n.id !== id);
    updateNotes(updated);
  };

  const handleCopyNote = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedNoteId(id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  async function weatherAdvice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    const weather = event.currentTarget.closest('details');
    const form = new FormData(event.currentTarget);
    const condition = String(form.get('condition')).trim();
    if (!condition) return;
    const temp = Number(form.get('temp'));
    setIsLoading(true);
    try {
      const result = await apiFetch('/api/gemini/weather-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temp, condition, userGoal: profile.goal }),
        signal: AbortSignal.timeout(45000),
      });
      if (!result.ok) throw Error();
      const advice = await result.json();
      if (weather) weather.open = false;
      const content = [
        advice.recommended_location,
        advice.recommended_workout,
        advice.ai_advice,
        advice.clothing_tip,
      ].join(' · ');
      setMessages((previous) => [...previous, { role: 'assistant', content }]);
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: 'Не удалось получить совет. Проверьте подключение и повторите запрос.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || isLoading) return;

    const userText = inputMsg.trim();
    setInputMsg('');

    const newMsgs: Message[] = [...messages, { role: 'user', content: userText }];
    setMessages(newMsgs);
    setIsLoading(true);

    try {
      const res = await apiFetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The server consumes only the current question. Do not send the greeting or history.
        body: JSON.stringify({ messages: [{ role: 'user', content: userText }] }),
        signal: AbortSignal.timeout(45000),
      });

      if (!res.ok) {
        throw new Error('Ошибка связи с ИИ-тренером');
      }

      const data = await res.json();
      setMessages([...newMsgs, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages([
        ...newMsgs,
        {
          role: 'assistant',
          content: 'Извините, произошел сбой соединения с ИИ. Проверьте подключение и повторите попытку.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredNotes = notesList.filter(
    (note) =>
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <section className="fit-page fit-coach" inert={!active} aria-labelledby="coach-heading">
      <h2 className="fit-title" id="coach-heading">
        <Sparkles size={22} />
        ИИ-тренер
      </h2>
      <div className="fit-coach-switch">
        <button aria-pressed={activeTab === 'chat'} onClick={() => setActiveTab('chat')}>
          <Bot size={18} />
          Чат с ИИ
        </button>
        <button aria-pressed={activeTab === 'notes'} onClick={() => setActiveTab('notes')}>
          <FileText size={17} />
          Заметки ({notesList.length})
        </button>
      </div>
      {/* TAB 1: CHAT WITH AI */}
      {activeTab === 'chat' ? (
        <>
          <div className="fit-chat" ref={chatRef} role="log" aria-label="Диалог с тренером">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div className="fit-avatar" data-role={m.role}>
                  {m.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>

                <div className="max-w-[82%] space-y-1">
                  <div className="fit-bubble" data-role={m.role}>
                    {m.content}
                  </div>

                  {/* Option to Save Assistant Reply to Notes */}
                  {idx > 0 &&
                    m.role === 'assistant' &&
                    (() => {
                      const isSaved = notesList.some(
                        (n) => n.content.trim().toLowerCase() === m.content.trim().toLowerCase(),
                      );
                      return (
                        <button
                          type="button"
                          onClick={() => handleSaveMessageToNotes(m.content)}
                          className="fit-save-advice"
                          disabled={isSaved}
                        >
                          <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                          <span>{isSaved ? 'Сохранено в заметках' : 'Сохранить в заметки'}</span>
                        </button>
                      );
                    })()}
                </div>
              </div>
            ))}

            {messages.length === 1 && !isLoading && !inputMsg && (
              <div className="fit-questions">
                {[
                  'Как составить план тренировок?',
                  'Что приготовить на завтрак?',
                  'Как восстановиться после зала?',
                ].map((question) => (
                  <button
                    key={question}
                    onClick={() => {
                      setInputMsg(question);
                      composer.current?.focus();
                    }}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            {isLoading && (
              <div className="flex items-center gap-2 text-sm">
                <Sparkles size={16} className="animate-pulse" />
                <span>ИИ-тренер печатает ответ...</span>
              </div>
            )}
          </div>

          <details className="fit-weather">
            <summary>Тренировка по погоде</summary>
            <form className="grid gap-2 pt-2" onSubmit={weatherAdvice}>
              <p>Укажите условия на улице. Геолокация не нужна.</p>
              <div className="flex gap-2">
                <input
                  aria-label="Температура, °C"
                  name="temp"
                  type="number"
                  step="any"
                  min="-90"
                  max="60"
                  required
                  placeholder="°C"
                  className="w-20 p-2 rounded-lg border bg-transparent"
                />
                <input
                  aria-label="Погода"
                  name="condition"
                  required
                  maxLength={120}
                  placeholder="Например, дождь"
                  className="min-w-0 flex-1 p-2 rounded-lg border bg-transparent"
                />
              </div>
              <button
                disabled={isLoading}
                className="bg-orange-400 rounded-lg p-2 text-slate-950 font-semibold"
              >
                Получить совет
              </button>
            </form>
          </details>
          {/* Chat Input Form */}
          <form onSubmit={handleSend} className="fit-compose">
            <input
              type="text"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              aria-label="Вопрос тренеру"
              ref={composer}
              placeholder="Задай вопрос тренеру"
            />
            <button type="submit" disabled={!inputMsg.trim() || isLoading} aria-label="Отправить вопрос">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      ) : (
        /* TAB 2: NOTES LIST & MANAGEMENT */
        <div className="fit-notes space-y-3">
          {/* Search and Add Note Bar */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="relative min-w-0 flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по заметкам..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-amber-500 font-medium"
              />
            </div>

            <button
              onClick={() => setIsCreatingNote(!isCreatingNote)}
              className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-sm active:scale-95 transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Новая</span>
            </button>
          </div>

          {/* Create Manual Note Inline Form */}
          {isCreatingNote && (
            <form
              onSubmit={handleCreateManualNote}
              className="bg-amber-50/70 dark:bg-slate-800/90 border border-amber-200/80 dark:border-amber-800/80 p-3 rounded-2xl space-y-2 flex-shrink-0"
            >
              <h4 className="text-xs font-bold text-amber-950 dark:text-amber-300 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Создание заметки</span>
              </h4>

              <input
                type="text"
                placeholder="Заголовок заметки"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                className="w-full p-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:border-amber-500"
                required
              />

              <textarea
                placeholder="Текст заметки..."
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                rows={3}
                className="w-full p-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:border-amber-500"
                required
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingNote(false)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 text-xs font-bold rounded-lg"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-amber-500 text-white text-xs font-bold rounded-lg shadow-sm"
                >
                  Сохранить
                </button>
              </div>
            </form>
          )}

          {/* Notes List */}
          <div className="space-y-2.5">
            {filteredNotes.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-400 text-xs space-y-2">
                <FileText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p>У вас нет сохраненных заметок.</p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  Нажмите «Сохранить в заметки» под ответом ИИ или создайте свою через кнопку «Новая»!
                </p>
              </div>
            ) : (
              filteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 bg-slate-50/90 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 hover:border-amber-300 transition-all space-y-2 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {note.title}
                      </h4>
                    </div>

                    <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold shrink-0">
                      {note.created_at}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 font-normal leading-relaxed whitespace-pre-wrap bg-white dark:bg-slate-900/80 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                    {note.content}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1">
                      {(note.tags || []).map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-[9px] bg-amber-100/70 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full font-bold"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyNote(note.id, note.content)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors"
                        title="Скопировать текст"
                      >
                        {copiedNoteId === note.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="p-1.5 rounded-lg text-slate-300 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors"
                        title="Удалить заметку"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
};
