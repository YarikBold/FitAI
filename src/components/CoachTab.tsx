import { GlassSwitch } from './GlassSwitch';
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
      <GlassSwitch
        label="Разделы тренера"
        items={[
          ['Чат с ИИ', Bot],
          [notesList.length ? `Заметки (${notesList.length})` : 'Заметки', FileText],
        ]}
        active={activeTab === 'chat' ? 0 : 1}
        onSelect={(i) => setActiveTab(i === 0 ? 'chat' : 'notes')}
      />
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
          <div className="note-tools">
            <label>
              <Search size={18} />
              <input
                aria-label="Поиск по заметкам"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по заметкам"
              />
            </label>
            <button
              type="button"
              onClick={() => setIsCreatingNote(!isCreatingNote)}
              aria-expanded={isCreatingNote}
            >
              <Plus size={18} />
              <span>{isCreatingNote ? 'Свернуть' : 'Новая'}</span>
            </button>
          </div>
          {isCreatingNote && (
            <form onSubmit={handleCreateManualNote} className="note-draft">
              <input
                type="text"
                aria-label="Заголовок заметки"
                placeholder="Заголовок заметки"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                required
              />
              <textarea
                placeholder="Текст заметки..."
                aria-label="Текст заметки"
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                rows={4}
                required
              />
              <div>
                <button type="button" onClick={() => setIsCreatingNote(false)}>
                  Отмена
                </button>
                <button type="submit" disabled={!newNoteTitle.trim() || !newNoteContent.trim()}>
                  <Check size={17} /> Сохранить
                </button>
              </div>
            </form>
          )}

          {/* Notes List */}
          <div className="space-y-2.5">
            {filteredNotes.length === 0
              ? !isCreatingNote && (
                  <div className="editor-empty note-empty">
                    <div className="recipe-deck" aria-hidden="true">
                      <i>
                        <Bot />
                      </i>
                      <i>
                        <FileText />
                        <Bookmark size={15} fill="currentColor" />
                      </i>
                    </div>
                    <strong>{searchQuery.trim() ? 'Ничего не найдено' : 'Здесь будут ваши заметки'}</strong>
                    <p>
                      {searchQuery.trim()
                        ? 'Попробуйте другое слово.'
                        : 'Создайте свою запись или сохраните ответ тренера из чата.'}
                    </p>
                  </div>
                )
              : filteredNotes.map((note) => (
                  <div key={note.id} className="note-card">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[var(--apricot)] shrink-0" />
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {note.title}
                        </h4>
                      </div>

                      <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold shrink-0">
                        {note.created_at}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap">{note.content}</p>

                    <div className="flex items-center justify-between pt-1">
                      <div className="note-tags">
                        {(note.tags || []).map((tag, idx) => (
                          <span key={idx}>#{tag}</span>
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
                ))}
          </div>
        </div>
      )}
    </section>
  );
};
