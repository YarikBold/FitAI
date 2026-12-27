import { MealEstimate } from './MealEstimate';
import { useRecognition } from '../hooks/useRecognition';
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
  const {
    result: analysisResult,
    setResult: setAnalysisResult,
    busy: isLoading,
    error: errorMsg,
    setError: setErrorMsg,
    reset,
    recognize,
  } = useRecognition<GeminiFoodAnalysis>('analyze-food');
  const [reading, setReading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequest = useRef(0);
  React.useEffect(() => {
    if (!isOpen) return;
    function hide() {
      if (document.hidden) stopCamera();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stopCamera);
    window.addEventListener('fitai-deactivated', stopCamera);
    return () => {
      cameraRequest.current++;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stopCamera);
      window.removeEventListener('fitai-deactivated', stopCamera);
    };
  }, [isOpen]);
  if (!isOpen) return null;
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 10 - imagesPreview.length);
    e.target.value = '';
    if (!files.length) return;
    reset();
    setReading(true);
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
    setReading(false);
  };

  // Remove single image from list
  const handleRemoveImage = (index: number) => {
    reset();
    setImagesPreview((prev) => prev.filter((_, i) => i !== index));
  };

  // Start live device camera
  const startCamera = async () => {
    const request = ++cameraRequest.current;
    setErrorMsg(null);
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (request === cameraRequest.current && videoRef.current && !document.hidden) {
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
      } else stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      if (request !== cameraRequest.current) return;
      setIsCameraActive(false);
      setErrorMsg('Камера недоступна. Выберите фото из галереи.');
    }
  };

  // Capture frame from camera and append to images list
  const capturePhoto = () => {
    if (videoRef.current?.videoWidth && videoRef.current.videoHeight) {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1280 / Math.max(videoRef.current.videoWidth, videoRef.current.videoHeight));
      canvas.width = (videoRef.current.videoWidth || 640) * scale;
      canvas.height = (videoRef.current.videoHeight || 480) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        reset();
        setImagesPreview((prev) => [...prev, dataUrl].slice(0, 10));

        // Stop stream
        stopCamera();
      }
    }
  };

  // Stop camera stream
  function stopCamera() {
    cameraRequest.current++;
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
    }
    streamRef.current = null;
    setIsCameraActive(false);
  }

  // Call Gemini AI server API with all collected photos + user notes
  const analyzeImages = async () => {
    if (imagesPreview.length === 0) {
      alert('Загрузите или сфотографируйте хотя бы одно фото!');
      return;
    }

    await recognize({ imagesBase64: imagesPreview, userNotes: userNote.trim() || undefined });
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
                До 10 фото. Для анализа снимки получит Gemini.
              </p>
            </div>
          </div>
          <button
            aria-label="Закрыть сканер"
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
            <button
              type="button"
              className="absolute z-10 top-2 right-2 bg-black/70 text-white p-2 rounded-lg text-xs"
              onClick={stopCamera}
            >
              Закрыть камеру
            </button>
            <video muted ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <button
              aria-label="Снять фото"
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
                  onClick={() => {
                    reset();
                    setImagesPreview([]);
                  }}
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
                      aria-label={`Удалить фото ${idx + 1}`}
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
                    disabled={reading || isCameraActive}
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
                disabled={reading || imagesPreview.length >= 10}
                className="py-2.5 px-3 rounded-2xl bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-900/60 text-orange-950 dark:text-orange-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-98 transition-all disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <span>Сделать фото</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={reading || imagesPreview.length >= 10}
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
              onChange={(e) => {
                reset();
                setUserNote(e.target.value);
              }}
              placeholder="Например: Это 200г запеченной курицы, 150г риса и овощной салат с заправкой..."
              className="w-full p-2.5 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-orange-500 focus:outline-none resize-none"
            />
          </div>

          {reading && (
            <p role="status" className="text-sm">
              Подготовка фото…
            </p>
          )}
          {/* Analyze Trigger Button */}
          {imagesPreview.length > 0 && !analysisResult && (
            <button
              type="button"
              onClick={analyzeImages}
              disabled={isLoading || reading || isCameraActive}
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

              <MealEstimate
                calories={analysisResult.calories}
                macros={analysisResult.macros}
                onChange={(calories, macros) => setAnalysisResult({ ...analysisResult, calories, macros })}
              />

              {/* Health Tip */}
              {analysisResult.health_tip && (
                <p className="text-[11px] text-slate-600 dark:text-amber-200 italic bg-amber-50/80 dark:bg-amber-950/60 p-2.5 rounded-xl border border-amber-100 dark:border-amber-900/60">
                  💡 {analysisResult.health_tip}
                </p>
              )}

              {/* Confirm Save Button */}
              <button
                type="button"
                disabled={
                  reading || isCameraActive || !analysisResult.title.trim() || analysisResult.calories < 1
                }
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
