import { apiFetch } from '../lib/supabase';
import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  X,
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

interface AiCoachModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  notes?: NoteItem[];
  onSaveNotes?: (notes: NoteItem[]) => void;
  initialTab?: 'chat' | 'notes';
}

export const AiCoachModal: React.FC<AiCoachModalProps> = ({
  isOpen,
  onClose,
  profile,
  notes = [],
  onSaveNotes,
  initialTab = 'chat',
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'notes'>(initialTab);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Привет, ${profile.name}! Я твой персональный ИИ-тренер и нутрициолог FitAI. Задай мне любой вопрос о тренировках, сушке, наборе массы или питании!`,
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

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setNotesList(notes);
  }, [notes]);

  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, activeTab]);

  if (!isOpen) return null;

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
      alert('⚠️ Этот совет ИИ уже есть в ваших заметках!');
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
      alert('⚠️ Заметка с таким заголовком и текстом уже существует!');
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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-4 shadow-2xl border border-slate-100 dark:border-slate-800 h-[85vh] flex flex-col">
        {/* Header & Tab Switcher */}
        <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex-shrink-0 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-600/20">
                <Sparkles className="w-4 h-4 text-yellow-300" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  ИИ Консультант & Заметки
                </h2>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  Персональный нутрициолог и архив советов
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl flex items-center gap-1 border border-slate-200/80 dark:border-slate-700">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              <span>Чат с ИИ</span>
            </button>

            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'notes'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Заметки ({notesList.length})</span>
            </button>
          </div>
        </div>

        {/* TAB 1: CHAT WITH AI */}
        {activeTab === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto py-3 space-y-3 px-1">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                      m.role === 'user'
                        ? 'bg-violet-600 text-white'
                        : 'bg-violet-100 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300'
                    }`}
                  >
                    {m.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                  </div>

                  <div className="max-w-[82%] space-y-1">
                    <div
                      className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-violet-600 text-white rounded-tr-none'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-200/60 dark:border-slate-700'
                      }`}
                    >
                      {m.content}
                    </div>

                    {/* Option to Save Assistant Reply to Notes */}
                    {m.role === 'assistant' &&
                      (() => {
                        const isSaved = notesList.some(
                          (n) => n.content.trim().toLowerCase() === m.content.trim().toLowerCase(),
                        );
                        return (
                          <button
                            type="button"
                            onClick={() => handleSaveMessageToNotes(m.content)}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-xl border flex items-center gap-1 transition-all active:scale-95 shadow-2xs ${
                              isSaved
                                ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-900 dark:text-amber-200 border-amber-200/80 dark:border-amber-800'
                            }`}
                          >
                            <Bookmark
                              className={`w-3 h-3 ${isSaved ? 'text-emerald-600 dark:text-emerald-400 fill-emerald-400' : 'text-amber-600 dark:text-amber-400 fill-amber-300'}`}
                            />
                            <span>{isSaved ? '✓ Сохранено в заметках' : 'Сохранить в заметки'}</span>
                          </button>
                        );
                      })()}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-medium italic">
                  <Sparkles className="w-4 h-4 animate-spin text-violet-500" />
                  <span>ИИ-тренер печатает ответ...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <details className="text-xs py-2">
              <summary className="cursor-pointer font-semibold">Тренировка по погоде</summary>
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
            <form
              onSubmit={handleSend}
              className="pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2 flex-shrink-0"
            >
              <input
                type="text"
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                placeholder="Спроси о дефиците калорий или тренировках..."
                className="flex-1 p-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium focus:outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                disabled={!inputMsg.trim() || isLoading}
                className="w-10 h-10 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 disabled:opacity-50 text-white flex items-center justify-center shadow-md shadow-violet-600/20 active:scale-95 transition-transform"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          /* TAB 2: NOTES LIST & MANAGEMENT */
          <div className="flex-1 flex flex-col pt-3 overflow-hidden space-y-3">
            {/* Search and Add Note Bar */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="relative flex-1">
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
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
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
      </div>
    </div>
  );
};
