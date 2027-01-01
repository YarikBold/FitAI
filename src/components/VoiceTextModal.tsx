import { MealNote } from './MealNote';
import { DiaryEditor } from './DiaryEditor';
import { MealEstimate } from './MealEstimate';
import { useRecognition } from '../hooks/useRecognition';
import React, { useState } from 'react';
import { Flame, Mic, AudioLines, Square, Sparkles, Check, AlertCircle } from 'lucide-react';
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
    <DiaryEditor
      title="Быстрая запись"
      subtitle="Еда, тренировка или вес"
      icon={AudioLines}
      closeLabel="Закрыть ввод"
      onClose={onClose}
    >
      <div className="dictation">
        <textarea
          value={inputText}
          disabled={isSavedSuccess}
          aria-label="Что записать в дневник"
          onChange={(e) => {
            reset();
            setInputText(e.target.value);
          }}
          placeholder="Например, съел 200 г овсянки или пробежал 5 км за 30 минут"
        />
        <button
          type="button"
          className="voice-trigger"
          aria-pressed={isRecording}
          onClick={toggleRecording}
          title={isRecording ? 'Остановить запись' : 'Нажать для голосового ввода'}
          disabled={isSavedSuccess}
        >
          <span>{isRecording ? <Square size={15} fill="currentColor" /> : <Mic size={19} />}</span>
          {isRecording ? 'Слушаю…' : 'Надиктовать'}
          <svg viewBox="0 0 124 30" aria-hidden="true">
            {[
              3, 5, 9, 16, 10, 5, 12, 22, 28, 17, 9, 14, 7, 5, 8, 17, 23, 10, 8, 11, 16, 22, 17, 10, 4, 8, 12,
              6, 3, 5, 3,
            ].map((h, i) => (
              <rect
                key={i}
                x={i * 4}
                y={15 - h / 2}
                width="2.3"
                height={h}
                rx="1.15"
                style={{ animationDelay: -i * 0.18 + 's' }}
              />
            ))}
          </svg>
        </button>
      </div>
      <button
        className="editor-action"
        onClick={() => handleParsePrompt()}
        disabled={!inputText.trim() || isLoading || isSavedSuccess || isRecording}
      >
        <Sparkles size={18} className={isLoading ? 'animate-pulse' : ''} />
        <span>{isLoading ? 'ИИ обрабатывает запрос...' : 'Распознать через ИИ'}</span>
      </button>
      {/* Error */}
      {errorMsg && (
        <div className="mt-3 p-3 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-xs rounded-2xl border border-red-200 dark:border-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Parsed Result Preview */}
      {parseResult && (
        <div className="recognition-result space-y-3">
          <div className="flex items-center justify-between">
            <span className="result-type">
              {parseResult.type === 'food' && 'Приём пищи'}
              {parseResult.type === 'workout' && 'Тренировка'}
              {parseResult.type === 'weight' && 'Замер веса'}
            </span>
            {parseResult.type !== 'food' && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {parseResult.explanation}
              </span>
            )}
          </div>
          {parseResult.type === 'food' && <MealNote comment={parseResult.explanation} />}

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
            className="editor-action"
          >
            <Check className={`w-4 h-4 ${isSavedSuccess ? 'animate-bounce' : ''}`} />
            <span>{isSavedSuccess ? 'Добавлено! КБЖУ обновлено' : 'Подтвердить и добавить'}</span>
          </button>
        </div>
      )}
    </DiaryEditor>
  );
};
