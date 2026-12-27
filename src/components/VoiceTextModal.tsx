import React, { useState } from 'react';
import { Mic, Send, Sparkles, X, Check, AlertCircle } from 'lucide-react';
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
  selectedDate
}) => {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [parseResult, setParseResult] = useState<GeminiParseResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorder = React.useRef<{stop:()=>void;abort:()=>void}|null>(null);
  React.useEffect(()=>()=>recorder.current?.abort(),[]);
  if (!isOpen) return null;

  // Speech Recognition API (Web Speech API)
  const toggleRecording = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Ваш браузер не поддерживает голосовой ввод. Введите текст вручную.');
      return;
    }

    if (isRecording) {
      recorder.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'ru-RU';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = () => setIsRecording(false);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText(transcript);
        handleParsePrompt(transcript);
      };

      recorder.current = recognition;
      recognition.start();
    } catch (e) {
      console.warn('Speech recognition error:', e);
      setIsRecording(false);
    }
  };

  const handleParsePrompt = async (textToParse?: string) => {
    const prompt = textToParse || inputText;
    if (!prompt.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    setParseResult(null);

    try {
      const res = await fetch('/api/gemini/parse-text-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.details || errData.error || 'Ошибка ИИ');
      }

      const data: GeminiParseResult = await res.json();
      setParseResult(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Не удалось распознать запись');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmSave = () => {
    if (!parseResult) return;

    const loggedAtTime = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    if (parseResult.type === 'food' && parseResult.meal) {
      onSaveMeal({
        date: selectedDate,
        title: parseResult.meal.title,
        meal_type: parseResult.meal.meal_type || 'snack',
        calories: Math.round(parseResult.meal.calories),
        proteins_g: Math.round(parseResult.meal.proteins_g || 0),
        fats_g: Math.round(parseResult.meal.fats_g || 0),
        carbs_g: Math.round(parseResult.meal.carbs_g || 0),
        fiber_g: Math.round(parseResult.meal.fiber_g || 0),
        ai_comment: parseResult.explanation || undefined,
        logged_at: loggedAtTime
      });
    } else if (parseResult.type === 'workout' && parseResult.workout) {
      onSaveWorkout({
        date: selectedDate,
        title: parseResult.workout.title,
        calories_burned: Math.round(parseResult.workout.calories_burned),
        duration_minutes: Math.round(parseResult.workout.duration_minutes || 30),
        logged_at: loggedAtTime
      });
    } else if (parseResult.type === 'weight' && parseResult.weight) {
      onSaveWeight(parseResult.weight.weight_kg);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Быстрый ввод (Голос / Текст)</h2>
              <p className="text-[10px] text-slate-500">ИИ сам поймет еду, тренировку или вес</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input box */}
        <div className="space-y-3">
          <div className="relative">
            <textarea
              value={inputText}
              onChange={(e) => {setParseResult(null);setInputText(e.target.value);}}
              placeholder="Например: «Съел 200г овсяной каши с миндалем» или «Пробежал 5км за 30 минут»..."
              className="w-full h-28 p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-violet-500 resize-none"
            />

            {/* Voice record trigger inside input */}
            <button
              onClick={toggleRecording}
              className={`absolute bottom-3 right-3 p-2 rounded-xl transition-all ${
                isRecording
                  ? 'bg-red-500 text-white animate-pulse shadow-md shadow-red-500/30'
                  : 'bg-violet-100 text-violet-700 hover:bg-violet-200'
              }`}
              title={isRecording ? 'Идет запись...' : 'Нажать для голосового ввода'}
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => handleParsePrompt()}
            disabled={!inputText.trim() || isLoading}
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
          <div className="mt-3 p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Parsed Result Preview */}
        {parseResult && (
          <div className="mt-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-violet-600 bg-violet-100 px-2 py-0.5 rounded-full">
                {parseResult.type === 'food' && 'Прием пищи'}
                {parseResult.type === 'workout' && 'Тренировка'}
                {parseResult.type === 'weight' && 'Замер веса'}
              </span>
              <span className="text-xs font-semibold text-slate-500">{parseResult.explanation}</span>
            </div>

            {/* Food details */}
            {parseResult.type === 'food' && parseResult.meal && (
              <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                <h4 className="text-xs font-bold text-slate-900">{parseResult.meal.title}</h4>
                <p className="text-sm font-extrabold text-orange-600">{parseResult.meal.calories} ккал</p>
                <div className="flex gap-2 text-[10px] text-slate-500">
                  <span>Б: {parseResult.meal.proteins_g}г</span>
                  <span>Ж: {parseResult.meal.fats_g}г</span>
                  <span>У: {parseResult.meal.carbs_g}г</span>
                  <span>Кл: {parseResult.meal.fiber_g}г</span>
                </div>
              </div>
            )}

            {/* Workout details */}
            {parseResult.type === 'workout' && parseResult.workout && (
              <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                <h4 className="text-xs font-bold text-slate-900">{parseResult.workout.title}</h4>
                <p className="text-sm font-extrabold text-emerald-600">🔥 +{parseResult.workout.calories_burned} ккал</p>
                <p className="text-[10px] text-slate-500">Длительность: {parseResult.workout.duration_minutes} мин</p>
              </div>
            )}

            {/* Weight details */}
            {parseResult.type === 'weight' && parseResult.weight && (
              <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5">
                <h4 className="text-xs font-bold text-slate-900">Новый замер веса</h4>
                <p className="text-sm font-extrabold text-indigo-600">{parseResult.weight.weight_kg} кг</p>
              </div>
            )}

            <button
              onClick={handleConfirmSave}
              className="w-full py-2.5 bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Подтвердить и добавить</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
