import { apiFetch } from '../lib/supabase';
import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Sparkles, Check, RefreshCw, AlertCircle } from 'lucide-react';
import { MealLog, GeminiFoodAnalysis } from '../types';

interface FoodScannerModalProps {
  isOpen: boolean;
  initialMode: 'camera' | 'gallery';
  onClose: () => void;
  onSaveMeal: (meal: Omit<MealLog, 'id'>) => void;
  selectedDate: string;
}

export const FoodScannerModal: React.FC<FoodScannerModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onSaveMeal,
  selectedDate,
}) => {
  const [imagesPreview, setImagesPreview] = useState<string[]>([]);
  const [userNote, setUserNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<GeminiFoodAnalysis | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  React.useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  if (!isOpen) return null;
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 10 - imagesPreview.length);
    e.target.value = '';
    setErrorMsg(null);
    const photos: string[] = [];
    for (const file of files) {
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          const reader = new FileReader();
          img.onload = () => resolve();
          img.onerror = reject;
          reader.onerror = reject;
          reader.onabort = reject;
          reader.onload = () => {
            img.src = String(reader.result);
          };
          reader.readAsDataURL(file);
        });
        const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw Error();
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        photos.push(canvas.toDataURL('image/jpeg', 0.78));
      } catch {
        setErrorMsg('Не удалось прочитать снимок. Попробуйте JPEG или PNG.');
      }
    }
    setImagesPreview((prev) => [...prev, ...photos].slice(0, 10));
  };

  // Remove single image from list
  const handleRemoveImage = (index: number) => {
    setImagesPreview((prev) => prev.filter((_, i) => i !== index));
  };

  // Start live device camera
  const startCamera = async () => {
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
      } else stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      console.warn('Camera access error:', err);
      setIsCameraActive(false);
      fileInputRef.current?.click();
    }
  };

  // Capture frame from camera and append to images list
  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1280 / Math.max(videoRef.current.videoWidth, videoRef.current.videoHeight));
      canvas.width = (videoRef.current.videoWidth || 640) * scale;
      canvas.height = (videoRef.current.videoHeight || 480) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        setImagesPreview((prev) => [...prev, dataUrl].slice(0, 10));

        // Stop stream
        stopCamera();
      }
    }
  };

  // Stop camera stream
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
    }
    streamRef.current = null;
    setIsCameraActive(false);
  };

  // Call Gemini AI server API with all collected photos + user notes
  const analyzeImages = async () => {
    if (imagesPreview.length === 0) {
      alert('Загрузите или сфотографируйте хотя бы одно фото!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setAnalysisResult(null);

    try {
      const res = await apiFetch('/api/gemini/analyze-food', {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagesBase64: imagesPreview,
          userNotes: userNote.trim() || undefined,
        }),
      });

      if (res.status === 413) throw Error('Фотографии слишком большие. Выберите меньше снимков.');
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.details || errData.error || 'Ошибка сканирования');
      }

      const data: GeminiFoodAnalysis = await res.json();
      setAnalysisResult(data);
    } catch (err: any) {
      console.error('Food scan error:', err);
      setErrorMsg(err.message || 'Не удалось распознать еду. Попробуйте загрузить более четкие фото.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmSave = () => {
    if (!analysisResult) return;

    onSaveMeal({
      date: selectedDate,
      title: analysisResult.title,
      meal_type: analysisResult.meal_type || 'snack',
      calories: Math.round(Number(analysisResult.calories) || 0),
      proteins_g: Math.round(Number(analysisResult.macros?.proteins_g) || 0),
      fats_g: Math.round(Number(analysisResult.macros?.fats_g) || 0),
      carbs_g: Math.round(Number(analysisResult.macros?.carbs_g) || 0),
      fiber_g: Math.round(Number(analysisResult.macros?.fiber_g) || 0),
      photo_url: imagesPreview[0] || undefined,
      ai_comment: analysisResult.health_tip || undefined,
      confidence: analysisResult.confidence || undefined,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });

    stopCamera();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/80 text-orange-500 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">ИИ-Сканер Еды</h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Загружайте до 10 фото и добавляйте комментарии
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Camera Viewfinder */}
        {isCameraActive && (
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-square mb-3 flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <button
              onClick={capturePhoto}
              className="absolute bottom-4 w-14 h-14 rounded-full bg-white border-4 border-orange-500 flex items-center justify-center shadow-lg active:scale-90 transition-transform"
            >
              <div className="w-10 h-10 rounded-full bg-orange-500" />
            </button>
          </div>
        )}

        {/* Photos Grid & Upload Actions */}
        <div className="space-y-3">
          {imagesPreview.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  Загруженные фото ({imagesPreview.length} из 10)
                </span>
                <button
                  type="button"
                  onClick={() => setImagesPreview([])}
                  className="text-[11px] font-bold text-rose-500 hover:text-rose-600"
                >
                  Очистить все
                </button>
              </div>

              {/* Thumbnails grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {imagesPreview.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 group"
                  >
                    <img src={img} alt={`Food photo ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/70 text-white hover:bg-slate-900 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                      #{idx + 1}
                    </span>
                  </div>
                ))}

                {/* Add More Button if < 10 */}
                {imagesPreview.length < 10 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-orange-400 dark:hover:border-orange-500 bg-slate-50 dark:bg-slate-800 hover:bg-orange-50/30 text-slate-500 dark:text-slate-400 hover:text-orange-600 transition-all text-[10px] font-bold gap-1 flex flex-col items-center justify-center"
                  >
                    <Upload className="w-4 h-4 text-orange-500" />
                    <span>+ Ещё фото</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons if no camera active */}
          {!isCameraActive && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={startCamera}
                disabled={imagesPreview.length >= 10}
                className="py-2.5 px-3 rounded-2xl bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-900/60 text-orange-950 dark:text-orange-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-98 transition-all disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <span>Сделать фото</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={imagesPreview.length >= 10}
                className="py-2.5 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-98 transition-all disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>Загрузить файлы</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          )}

          {/* User Comment Input for AI */}
          <div>
            <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 block mb-1">
              Комментарии для ИИ (чтобы лучше понял блюдо)
            </label>
            <textarea
              rows={2}
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder="Например: Это 200г запеченной курицы, 150г риса и овощной салат с заправкой..."
              className="w-full p-2.5 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-orange-500 focus:outline-none resize-none"
            />
          </div>

          {/* Analyze Trigger Button */}
          {imagesPreview.length > 0 && !analysisResult && (
            <button
              type="button"
              onClick={analyzeImages}
              disabled={isLoading}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs rounded-2xl shadow-md shadow-orange-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>ИИ анализирует {imagesPreview.length} фото...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-white" />
                  <span>Проанализировать еду ({imagesPreview.length} фото)</span>
                </>
              )}
            </button>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-xs rounded-2xl border border-red-200 dark:border-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Ошибка анализа</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* AI Analysis Result Display */}
          {analysisResult && (
            <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-950/80 px-2 py-0.5 rounded-full">
                  Точность {Math.round(analysisResult.confidence * 100)}%
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  {analysisResult.calories} ккал
                </span>
              </div>

              {/* Editable Title */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                  Название блюда
                </label>
                <input
                  type="text"
                  value={analysisResult.title}
                  onChange={(e) => setAnalysisResult({ ...analysisResult, title: e.target.value })}
                  className="w-full text-sm font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-orange-500 mt-0.5"
                />
              </div>

              {/* Macros breakdown */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-xs pt-1">
                <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[9px] text-slate-400 font-semibold">Белки</p>
                  <p className="font-extrabold text-blue-600 dark:text-blue-400">
                    {Math.round(analysisResult.macros.proteins_g)}г
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[9px] text-slate-400 font-semibold">Жиры</p>
                  <p className="font-extrabold text-amber-600 dark:text-amber-400">
                    {Math.round(analysisResult.macros.fats_g)}г
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[9px] text-slate-400 font-semibold">Углеводы</p>
                  <p className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {Math.round(analysisResult.macros.carbs_g)}г
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[9px] text-slate-400 font-semibold">Клетчатка</p>
                  <p className="font-extrabold text-teal-600 dark:text-teal-400">
                    {Math.round(analysisResult.macros.fiber_g || 0)}г
                  </p>
                </div>
              </div>

              {/* Health Tip */}
              {analysisResult.health_tip && (
                <p className="text-[11px] text-slate-600 dark:text-amber-200 italic bg-amber-50/80 dark:bg-amber-950/60 p-2.5 rounded-xl border border-amber-100 dark:border-amber-900/60">
                  💡 {analysisResult.health_tip}
                </p>
              )}

              {/* Confirm Save Button */}
              <button
                type="button"
                onClick={handleConfirmSave}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 mt-2"
              >
                <Check className="w-4 h-4" />
                <span>Сохранить в дневник</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
