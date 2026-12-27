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
  selectedDate
}) => {
  const [imagesPreview, setImagesPreview] = useState<string[]>([]);
  const [userNote, setUserNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<GeminiFoodAnalysis | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);

  React.useEffect(()=>{setAnalysisResult(null);},[imagesPreview,userNote]);
  const camera = useRef<MediaStream|null>(null);
  const generation = useRef(0);
  React.useEffect(()=>{
    const timer = setTimeout(()=>{if(initialMode==='camera') startCamera();},0);
    return ()=>{
      clearTimeout(timer);
      generation.current++;
      camera.current?.getTracks().forEach(track=>track.stop());
    };
  },[]);
  if (!isOpen) return null;

  // Handle file uploads (supports selecting multiple files, max 10 total)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = 10 - imagesPreview.length;
    const filesToProcess = files.slice(0, remainingSlots);

    Promise.all(filesToProcess.map(async file=>{
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
      canvas.width = Math.round(bitmap.width*scale);
      canvas.height = Math.round(bitmap.height*scale);
      canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);
      bitmap.close();
      return canvas.toDataURL('image/jpeg',0.8);
    })).then(images=>{
      setImagesPreview(prev=>[...prev,...images].slice(0,10));
      setErrorMsg(null);
    }).catch(()=>setErrorMsg('Не удалось прочитать фото. Выберите JPEG, PNG или WebP.'));

    // Reset input so user can pick same file if needed
    if (e.target) {
      e.target.value = '';
    }
  };

  // Remove single image from list
  const handleRemoveImage = (index: number) => {
    setImagesPreview((prev) => prev.filter((_, i) => i !== index));
  };

  // Start live device camera
  const startCamera = async () => {
    const id = ++generation.current;
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      if (id !== generation.current || !videoRef.current) {
        stream.getTracks().forEach(track=>track.stop());
        return;
      }
      camera.current = stream;
      videoRef.current.srcObject = stream;
    } catch (err) {
      if (id !== generation.current) return;
      setIsCameraActive(false);
      setErrorMsg('Нет доступа к камере. Загрузите фото из галереи.');
    }
  };

  // Capture frame from camera and append to images list
  const capturePhoto = () => {
    if (videoRef.current && videoRef.current.videoWidth) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setImagesPreview((prev) => [...prev, dataUrl].slice(0, 10));

        // Stop stream
        stopCamera();
      }
    }
  };

  // Stop camera stream
  const stopCamera = () => {
    generation.current++;
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
    }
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
      const res = await fetch('/api/gemini/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagesBase64: imagesPreview,
          userNotes: userNote.trim() || undefined
        })
      });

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

  const handleConfirmSave = async () => {
    if (!analysisResult?.title.trim() || !imagesPreview.length || isLoading) return;
    setIsLoading(true);

    const image = new Image();
    image.src = imagesPreview[0];
    const thumb = document.createElement('canvas');
    try {
      await image.decode();
      thumb.width = 120;
      thumb.height = Math.max(1,Math.min(240,Math.round(120*image.height/image.width)));
      thumb.getContext('2d')!.drawImage(image,0,0,thumb.width,thumb.height);
    } catch { thumb.width = 0; }
    onSaveMeal({
      date: selectedDate,
      title: analysisResult.title,
      meal_type: analysisResult.meal_type || 'snack',
      calories: Math.round(analysisResult.calories),
      proteins_g: Math.round(analysisResult.macros.proteins_g),
      fats_g: Math.round(analysisResult.macros.fats_g),
      carbs_g: Math.round(analysisResult.macros.carbs_g),
      fiber_g: Math.round(analysisResult.macros.fiber_g || 0),
      photo_url: thumb.width ? thumb.toDataURL('image/jpeg',0.7) : undefined,
      ai_comment: analysisResult.health_tip || undefined,
      health_score: analysisResult.health_score,
      confidence: analysisResult.confidence,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    });

    stopCamera();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">ИИ-Сканер Еды</h2>
              <p className="text-[10px] text-slate-500">Загружайте до 10 фото и добавляйте комментарии</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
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
                <span className="text-xs font-extrabold text-slate-800">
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
                  <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 group">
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
                    className="aspect-square rounded-2xl border-2 border-dashed border-slate-200 hover:border-orange-400 bg-slate-50 hover:bg-orange-50/30 flex flex-col items-center justify-center text-slate-500 hover:text-orange-600 transition-all text-[10px] font-bold gap-1"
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
                className="py-2.5 px-3 rounded-2xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-98 transition-all disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-orange-600" />
                <span>Сделать фото</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={imagesPreview.length >= 10}
                className="py-2.5 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 active:scale-98 transition-all disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-slate-500" />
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
            <label className="text-xs font-extrabold text-slate-800 block mb-1">
              Комментарии для ИИ (чтобы лучше понял блюдо)
            </label>
            <textarea
              rows={2}
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder="Например: Это 200г запеченной курицы, 150г риса и овощной салат с заправкой..."
              className="w-full p-2.5 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none resize-none"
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
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Ошибка анализа</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* AI Analysis Result Display */}
          {analysisResult && (
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">
                  Точность {Math.round(analysisResult.confidence * 100)}%
                </span>
                <span className="text-xs font-bold text-slate-900 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
                  {analysisResult.calories} ккал
                </span>
              </div>

              {/* Editable Title */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase">Название блюда</label>
                <input
                  type="text"
                  value={analysisResult.title}
                  onChange={(e) => setAnalysisResult({ ...analysisResult, title: e.target.value })}
                  className="w-full text-sm font-bold text-slate-900 bg-white p-2 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 mt-0.5"
                />
              </div>

              {/* Macros breakdown */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-xs pt-1">
                <div className="bg-white p-2 rounded-xl border border-slate-200">
                  <p className="text-[9px] text-slate-400 font-semibold">Белки</p>
                  <p className="font-extrabold text-blue-600">{Math.round(analysisResult.macros.proteins_g)}г</p>
                </div>
                <div className="bg-white p-2 rounded-xl border border-slate-200">
                  <p className="text-[9px] text-slate-400 font-semibold">Жиры</p>
                  <p className="font-extrabold text-amber-600">{Math.round(analysisResult.macros.fats_g)}г</p>
                </div>
                <div className="bg-white p-2 rounded-xl border border-slate-200">
                  <p className="text-[9px] text-slate-400 font-semibold">Углеводы</p>
                  <p className="font-extrabold text-emerald-600">{Math.round(analysisResult.macros.carbs_g)}г</p>
                </div>
                <div className="bg-white p-2 rounded-xl border border-slate-200">
                  <p className="text-[9px] text-slate-400 font-semibold">Клетчатка</p>
                  <p className="font-extrabold text-teal-600">{Math.round(analysisResult.macros.fiber_g || 0)}г</p>
                </div>
              </div>

              {/* Health Tip */}
              {analysisResult.health_tip && (
                <p className="text-[11px] text-slate-600 italic bg-amber-50/80 p-2.5 rounded-xl border border-amber-100">
                  💡 {analysisResult.health_tip}
                </p>
              )}

              {/* Confirm Save Button */}
              <button
                type="button"
                disabled={isLoading || !analysisResult.title.trim()} onClick={handleConfirmSave}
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
