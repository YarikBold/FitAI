import React, { useState, useRef } from 'react';
import { Camera, X, Save, Loader2, Brain } from 'lucide-react';
import { FoodAnalysisResult } from '../types';

interface FoodImageAnalyzerProps {
  onAnalyzeComplete: (result: FoodAnalysisResult & { imageBase64?: string }) => void;
  onCancel: () => void;
}

export const FoodImageAnalyzer: React.FC<FoodImageAnalyzerProps> = ({ 
  onAnalyzeComplete, 
  onCancel 
}) => {
  const [images, setImages] = useState<string[]>([]);
  const [userNotes, setUserNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<FoodAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newImages: string[] = [];
    Array.from(files).slice(0, 10 - images.length).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          newImages.push(event.target.result as string);
          if (newImages.length === Math.min(files.length, 10 - images.length)) {
            setImages((prev) => [...prev, ...newImages]);
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const analyzeImages = async () => {
    if (images.length === 0) {
      setError('Добавьте хотя бы одно фото');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const response = await fetch('/api/gemini/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagesBase64: images,
          userNotes: userNotes || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || 'Ошибка анализа');
      }

      const result: FoodAnalysisResult = await response.json();
      setAnalysisResult(result);
    } catch (err: any) {
      setError(err.message || 'Не удалось проанализировать изображение');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = () => {
    if (analysisResult) {
      onAnalyzeComplete({
        ...analysisResult,
        imageBase64: images[0], // Save first image with the meal
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-800 z-10">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Brain size={20} className="text-blue-500" />
            AI Анализ блюда
          </h3>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Image Upload Area */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Фотографии блюда (до 10)
            </label>
            
            {images.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {images.map((img, idx) => (
                  <div key={idx} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                    <img src={img} alt={`Food ${idx}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeImage(idx)}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {images.length < 10 && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center hover:border-blue-500 transition-colors"
                  >
                    <Camera size={24} className="text-gray-400" />
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 transition-colors"
              >
                <Camera size={32} className="text-gray-400 mb-2" />
                <span className="text-gray-500 dark:text-gray-400">Нажмите для добавления фото</span>
              </button>
            )}
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* User Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Комментарий к фото (опционально)
            </label>
            <textarea
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder="Например: домашний борщ со сметаной, без хлеба"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
              rows={2}
            />
          </div>

          {/* Analyze Button */}
          {!analysisResult && (
            <button
              onClick={analyzeImages}
              disabled={analyzing || images.length === 0}
              className="w-full py-3 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
            >
              {analyzing ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Анализируем...
                </>
              ) : (
                <>
                  <Brain size={20} />
                  Анализировать ИИ
                </>
              )}
            </button>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm">
              {error}
            </div>
          )}

          {/* Analysis Result Preview */}
          {analysisResult && (
            <div className="space-y-3">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                <h4 className="font-semibold text-green-800 dark:text-green-200 mb-2">
                  Результаты анализа:
                </h4>
                <div className="space-y-1 text-sm text-green-700 dark:text-green-300">
                  <p><strong>Название:</strong> {analysisResult.title}</p>
                  <p><strong>Тип:</strong> {
                    analysisResult.meal_type === 'breakfast' ? 'Завтрак' :
                    analysisResult.meal_type === 'lunch' ? 'Обед' :
                    analysisResult.meal_type === 'dinner' ? 'Ужин' : 'Перекус'
                  }</p>
                  <p><strong>Калории:</strong> {Math.round(analysisResult.calories)} ккал</p>
                  <p><strong>БЖУ:</strong> Б: {Math.round(analysisResult.macros.proteins_g)}г, Ж: {Math.round(analysisResult.macros.fats_g)}г, У: {Math.round(analysisResult.macros.carbs_g)}г</p>
                  <p><strong>Полезность:</strong> {analysisResult.health_score}/10</p>
                  <p className="italic mt-2">💡 {analysisResult.health_tip}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setAnalysisResult(null)}
                  className="flex-1 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Переанализировать
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  Сохранить
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
