import { MealEstimate } from './MealEstimate';
import { useRecognition } from '../hooks/useRecognition';
import React, { useState } from 'react';
import { Flame, Mic, Send, Sparkles, X, Check, AlertCircle } from 'lucide-react';
import { GeminiParseResult, MealLog, WorkoutLog, WeightLog } from '../types';

interface VoiceTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveMeal: (meal: Omit<MealLog, 'id'>) => void;
  onSaveWorkout: (workout: Omit<WorkoutLog, 'id'>) => void;
  onSaveWeight: (weightKg: number) => void;
  selectedDate: string;
}

export const VoiceTextModal: React.FC<VoiceTextModalProps> = ({
  isOpen,
  onClose,
  onSaveMeal,
  onSaveWorkout,
  onSaveWeight,
  selectedDate,
}) => {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const {
    result: parseResult,
    setResult: setParseResult,
    busy: isLoading,
    error: errorMsg,
    reset,
    recognize,
  } = useRecognition<GeminiParseResult>('parse-text-voice');
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);
  const speech = React.useRef<{ abort: () => void } | null>(null);
  const closeTimer = React.useRef<number | undefined>(undefined);
  function stopSpeech() {
    const active = speech.current;
    speech.current = null;
    active?.abort();
  }
  React.useEffect(() => {
    if (!isOpen) return;
    function stop() {
      stopSpeech();
      setIsRecording(false);
    }
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('fitai-deactivated', stop);
    return () => {
      clearTimeout(closeTimer.current);
      stopSpeech();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('fitai-deactivated', stop);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Speech Recognition API (Web Speech API)
  const toggleRecording = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Ваш браузер не поддерживает голосовой ввод. Введите текст вручную.');
      return;
    }

    if (speech.current) {
      stopSpeech();
      setIsRecording(false);
      return;
    }

    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      reset();
      speech.current = recognition;
      recognition.lang = 'ru-RU';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        if (speech.current === recognition) setIsRecording(true);
      };
      recognition.onend = recognition.onerror = () => {
        if (speech.current === recognition) {
          speech.current = null;
          setIsRecording(false);
        }
      };

      recognition.onresult = (event: any) => {
        if (speech.current !== recognition) return;
        const transcript = event.results[0][0].transcript;
        setInputText(transcript);
        handleParsePrompt(transcript);
      };

      recognition.start();
    } catch (e) {
      speech.current = null;
      setIsRecording(false);
    }
  };

  const handleParsePrompt = async (textToParse?: string) => {
    const prompt = textToParse || inputText;
    if (!prompt.trim()) return;

    await recognize({ prompt });
  };

  const handleConfirmSave = () => {
    if (!parseResult) return;

    setIsSavedSuccess(true);
    const loggedAtTime = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    if (parseResult.type === 'food' && parseResult.meal) {
      onSaveMeal({
        date: selectedDate,
        title: parseResult.meal.title,
        meal_type: parseResult.meal.meal_type || 'snack',
        calories: Math.round(Number(parseResult.meal.calories) || 0),
        proteins_g: Math.round(Number(parseResult.meal.proteins_g) || 0),
        fats_g: Math.round(Number(parseResult.meal.fats_g) || 0),
        carbs_g: Math.round(Number(parseResult.meal.carbs_g) || 0),
        fiber_g: Math.round(Number(parseResult.meal.fiber_g) || 0),
        ai_comment: parseResult.explanation || undefined,
        logged_at: loggedAtTime,
      });
    } else if (parseResult.type === 'workout' && parseResult.workout) {
      onSaveWorkout({
        date: selectedDate,
        title: parseResult.workout.title,
        calories_burned: Math.round(Number(parseResult.workout.calories_burned) || 0),
        duration_minutes: Math.round(Number(parseResult.workout.duration_minutes) || 30),
        logged_at: loggedAtTime,
      });
    } else if (parseResult.type === 'weight' && parseResult.weight) {
      onSaveWeight(Number(parseResult.weight.weight_kg) || 0);
    }

    closeTimer.current = window.setTimeout(() => {
      setIsSavedSuccess(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/80 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Быстрая запись
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                ИИ сам поймет еду, тренировку или вес
              </p>
            </div>
          </div>
          <button
            aria-label="Закрыть ввод"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input box */}
        <div className="space-y-3">
          <div className="relative">
            <textarea
              value={inputText}
              disabled={isSavedSuccess}
              onChange={(e) => {
                reset();
                setInputText(e.target.value);
              }}
              placeholder="Например: «Съел 200г овсяной каши с миндалем» или «Пробежал 5км за 30 минут»..."
              className="w-full h-28 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-violet-500 resize-none"
            />

            {/* Voice record trigger inside input */}
            <button
              disabled={isSavedSuccess}
              onClick={toggleRecording}
              className={`absolute bottom-3 right-3 p-2 rounded-xl transition-all ${
                isRecording
                  ? 'bg-red-500 text-white animate-pulse shadow-md shadow-red-500/30'
                  : 'bg-violet-100 dark:bg-violet-900/80 text-violet-700 dark:text-violet-200 hover:bg-violet-200 dark:hover:bg-violet-800'
              }`}
              title={isRecording ? 'Идет запись...' : 'Нажать для голосового ввода'}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => handleParsePrompt()}
            disabled={!inputText.trim() || isLoading || isSavedSuccess || isRecording}
            className="w-full py-3 bg-gradient-to-r from-violet-600 to-indigo-600 disabled:opacity-50 text-white font-bold text-xs rounded-2xl shadow-md shadow-violet-600/20 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Sparkles className="w-4 h-4 animate-spin text-yellow-300" />
                <span>ИИ обрабатывает запрос...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Распознать через ИИ</span>
              </>
            )}
          </button>
        </div>

        {/* Error */}
        {errorMsg && (
          <div className="mt-3 p-3 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-xs rounded-2xl border border-red-200 dark:border-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Parsed Result Preview */}
        {parseResult && (
          <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-violet-600 dark:text-violet-300 bg-violet-100 dark:bg-violet-950/80 px-2 py-0.5 rounded-full">
                {parseResult.type === 'food' && 'Прием пищи'}
                {parseResult.type === 'workout' && 'Тренировка'}
                {parseResult.type === 'weight' && 'Замер веса'}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {parseResult.explanation}
              </span>
            </div>

            {/* Food details */}
            {parseResult.type === 'food' && parseResult.meal && (
              <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <input
                  aria-label="Название блюда"
                  className="w-full rounded-lg p-2 bg-transparent border"
                  value={parseResult.meal.title}
                  onChange={(e) =>
                    setParseResult({ ...parseResult, meal: { ...parseResult.meal!, title: e.target.value } })
                  }
                />
                <MealEstimate
                  calories={parseResult.meal.calories}
                  macros={parseResult.meal}
                  onChange={(calories, macros) =>
                    setParseResult({ ...parseResult, meal: { ...parseResult.meal!, ...macros, calories } })
                  }
                />
              </div>
            )}

            {/* Workout details */}
            {parseResult.type === 'workout' && parseResult.workout && (
              <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {parseResult.workout.title}
                </h4>
                <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                  <Flame className="inline-block align-text-bottom" size={15} aria-hidden="true" /> +
                  {parseResult.workout.calories_burned} ккал
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Длительность: {parseResult.workout.duration_minutes} мин
                </p>
              </div>
            )}

            {/* Weight details */}
            {parseResult.type === 'weight' && parseResult.weight && (
              <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Новый замер веса</h4>
                <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                  {parseResult.weight.weight_kg} кг
                </p>
              </div>
            )}

            <button
              onClick={handleConfirmSave}
              disabled={
                isSavedSuccess ||
                (parseResult.type === 'food' &&
                  (!parseResult.meal?.title.trim() || parseResult.meal.calories < 1))
              }
              className={`w-full py-2.5 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 ${
                isSavedSuccess
                  ? 'bg-emerald-500 shadow-emerald-500/30 scale-98'
                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
              }`}
            >
              <Check className={`w-4 h-4 ${isSavedSuccess ? 'animate-bounce' : ''}`} />
              <span>{isSavedSuccess ? 'Добавлено! КБЖУ обновлено' : 'Подтвердить и добавить'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
