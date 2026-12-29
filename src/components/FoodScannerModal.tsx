import { MealNote } from './MealNote';
import { mainContribution } from '../lib/mealComment';
import { mealTotals, scalePortion } from '../lib/mealTotals';
import { DiaryEditor } from './DiaryEditor';
import { preparePhoto } from '../lib/photo';
import { MealEstimate } from './MealEstimate';
import { useRecognition } from '../hooks/useRecognition';
import React, { useState, useRef } from 'react';
import { Camera, Images, X, Sparkles, Check, ScanLine, AlertCircle } from 'lucide-react';
import { MealLog, GeminiFoodAnalysis } from '../types';

function ScannerArt({ gallery }: { gallery: boolean }) {
  return (
    <svg className="scan-art" viewBox="0 0 160 128" fill="none" aria-hidden="true">
      {gallery && (
        <g transform="rotate(-15 80 64)">
          <rect x="28" y="12" width="103" height="106" rx="14" fill="#6ba58e" />
          <rect x="35" y="18" width="91" height="86" rx="10" fill="#204839" />
        </g>
      )}
      <g transform={gallery ? 'rotate(9 80 64)' : ''}>
        {gallery ? (
          <>
            <rect x="27" y="9" width="106" height="112" rx="14" fill="#e1faec" />
            <rect x="33" y="15" width="94" height="92" rx="10" fill="#2a6654" />
          </>
        ) : (
          <path
            stroke="#acf9d4"
            strokeWidth="2.5"
            strokeLinecap="round"
            d="M37 9H28Q20 9 20 17V26 M123 9H132Q140 9 140 17V26 M20 102V111Q20 119 28 119H37 M140 102V111Q140 119 132 119H123"
          />
        )}
        <g transform={gallery ? 'translate(16 10) scale(.8)' : ''}>
          <circle cx="80" cy="67" r="51" fill="#061b16" opacity=".38" />
          <circle cx="80" cy="63" r="50" fill="#ddf3e7" stroke="#f8fff8" strokeWidth="2" />
          <circle cx="80" cy="63" r="42" stroke="#b3d4c2" strokeWidth="2" fill="#fffae9" />
          <g transform="rotate(-33 80 63)">
            <path fill="#f07745" d="M45 51Q73 22 107 49L104 74Q71 57 47 79Z" />
            <path
              stroke="#ffd19e"
              strokeWidth="4"
              strokeLinecap="round"
              d="M53 51l14 13M66 44l17 16M82 44l15 18"
            />
            <path fill="#5a9e49" d="M59 85Q71 63 89 71Q85 79 81 83Q89 76 100 80Q86 105 59 85" />
            <path fill="#90be5d" d="M61 85Q80 82 85 97Q61 102 61 85M83 76Q93 67 106 75Q93 84 83 76" />
            <circle cx="53" cy="81" r="9" fill="#da5235" />
            <circle cx="53" cy="79" r="6" fill="#ff8254" />
            <circle cx="103" cy="38" r="8" fill="#e04e31" />
            <circle cx="101" cy="36" r="3" fill="#ff946f" />
          </g>
        </g>
      </g>
      {!gallery && (
        <g className="scan-beam">
          <path d="M17 64h126" stroke="#8fffd4" strokeWidth="9" opacity=".32" />
          <path d="M17 64h126" stroke="#e0fff4" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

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
        photos.push(await preparePhoto(file));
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
      proteins_g: Number(analysisResult.macros?.proteins_g) || 0,
      fats_g: Number(analysisResult.macros?.fats_g) || 0,
      carbs_g: Number(analysisResult.macros?.carbs_g) || 0,
      fiber_g: Number(analysisResult.macros?.fiber_g) || 0,
      photo_url: imagesPreview[0] || undefined,
      ai_comment: analysisResult.health_tip || undefined,
      ai_contribution: mainContribution(analysisResult),
      ingredients_g: analysisResult.components
        ?.filter((c) => c.grams > 0)
        .map(({ name, grams }) => ({ name, grams })),
      confidence: analysisResult.confidence,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });

    stopCamera();
    onClose();
  };

  const gallery = initialMode === 'gallery';
  const pickPhotos = () => fileInputRef.current?.click();
  const Primary = gallery ? Images : Camera;
  const Other = gallery ? Camera : Images;
  return (
    <DiaryEditor
      title="Сканер еды"
      icon={ScanLine}
      subtitle="До 10 фото · Анализ в Gemini"
      closeLabel="Закрыть сканер"
      onClose={() => {
        stopCamera();
        onClose();
      }}
    >
      <div className="entry-fields scan-editor">
        {isCameraActive ? (
          <div className="scan-view">
            <video muted ref={videoRef} autoPlay playsInline />
            <button type="button" onClick={stopCamera}>
              Закрыть камеру
            </button>
            <button aria-label="Снять фото" onClick={capturePhoto} />
          </div>
        ) : (
          <>
            {imagesPreview.length === 0 && (
              <button
                type="button"
                className="scan-start"
                disabled={reading}
                onClick={gallery ? pickPhotos : startCamera}
              >
                <ScannerArt gallery={gallery} />
                <span>
                  <Primary size={21} />
                  <strong>{gallery ? 'Загрузить файлы' : 'Сделать фото'}</strong>
                  <small>
                    {gallery ? 'Выберите один или несколько снимков' : 'Уместите всю порцию в кадре'}
                  </small>
                </span>
              </button>
            )}
            <input
              ref={fileInputRef}
              hidden
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
            />
          </>
        )}
        {imagesPreview.length > 0 && (
          <>
            <div className="scan-count">
              <span>Загруженные фото ({imagesPreview.length} из 10)</span>
              <button
                type="button"
                onClick={() => {
                  reset();
                  setImagesPreview([]);
                }}
              >
                Очистить все
              </button>
            </div>
            <div className="scan-shots" aria-busy={isLoading} data-no-swipe>
              {imagesPreview.map((img, idx) => (
                <div key={idx}>
                  <img src={img} alt={`Food photo ${idx + 1}`} />
                  <button
                    type="button"
                    aria-label={`Удалить фото ${idx + 1}`}
                    onClick={() => handleRemoveImage(idx)}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {!isCameraActive && imagesPreview.length < 10 && (
          <div className="scan-sources">
            {imagesPreview.length > 0 && (
              <button type="button" onClick={gallery ? pickPhotos : startCamera} disabled={reading}>
                <Primary size={18} />
                {gallery ? 'Ещё фото' : 'Сделать фото'}
              </button>
            )}
            <button type="button" disabled={reading} onClick={gallery ? startCamera : pickPhotos}>
              <Other size={18} />
              {gallery ? 'Сделать фото' : 'Загрузить файлы'}
            </button>
          </div>
        )}
        <label>
          Состав и порция <small>Необязательно</small>
          <textarea
            rows={2}
            value={userNote}
            onChange={(e) => {
              reset();
              setUserNote(e.target.value);
            }}
            placeholder="Например, 150 г курицы, рис и ложка масла"
          />
        </label>
        {reading && <p role="status">Подготовка фото…</p>}
        {imagesPreview.length > 0 && !analysisResult && (
          <button
            type="button"
            className="editor-action"
            onClick={analyzeImages}
            disabled={isLoading || reading || isCameraActive}
          >
            <Sparkles size={18} />
            <span>
              {isLoading ? 'ИИ анализирует фото…' : `Проанализировать еду (${imagesPreview.length} фото)`}
            </span>
          </button>
        )}
        {errorMsg && (
          <p className="scan-warning" role="alert">
            <AlertCircle size={18} />
            {errorMsg}
          </p>
        )}
        {analysisResult && (
          <>
            <label>
              Название блюда
              <textarea
                rows={2}
                value={analysisResult.title}
                onChange={(e) => setAnalysisResult({ ...analysisResult, title: e.target.value })}
              />
            </label>
            {analysisResult.components?.length > 0 && (
              <section className="food-portions">
                <strong>
                  Состав порции ·{' '}
                  {Math.round(analysisResult.components.reduce((n, item) => n + item.grams, 0))} г
                </strong>
                {analysisResult.confidence < 0.7 && <p>Низкая уверенность. Проверьте состав и вес.</p>}
                {analysisResult.components.length > 1 ? (
                  <form
                    className="portion-scale"
                    key={analysisResult.components.map((c) => c.grams).join(',')}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const grams = Number(new FormData(event.currentTarget).get('total'));
                      const components = scalePortion(analysisResult.components, grams);
                      setAnalysisResult({ ...analysisResult, components, ...mealTotals(components) });
                      event.currentTarget.reset();
                    }}
                  >
                    <label>
                      Общий вес без посуды, г
                      <input
                        name="total"
                        type="number"
                        min={1}
                        max={5000}
                        step="0.1"
                        inputMode="decimal"
                        placeholder="Вес в граммах"
                        required
                      />
                    </label>
                    <button disabled={!analysisResult.components.some((c) => c.grams > 0)}>
                      Пересчитать
                    </button>
                    <p>Пересчёт сохранит пропорции ингредиентов.</p>
                  </form>
                ) : (
                  <p>Уточните вес без посуды. КБЖУ обновятся сразу.</p>
                )}
                {analysisResult.components.map((item, index) => (
                  <label className="portion-row" key={index}>
                    <span className="portion-name">
                      {item.name}
                      <small>{Math.round((item.grams * item.per100.calories) / 100)} ккал</small>
                    </span>
                    <input
                      type="number"
                      aria-label={item.name + ', г'}
                      min={0}
                      max={5000}
                      step="any"
                      inputMode="decimal"
                      value={item.grams || ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const grams = Math.max(0, Math.min(5000, e.target.valueAsNumber || 0));
                        const components = analysisResult.components.map((part, i) =>
                          i === index ? { ...part, grams } : part,
                        );
                        setAnalysisResult({ ...analysisResult, components, ...mealTotals(components) });
                      }}
                    />
                    <span>г</span>
                  </label>
                ))}
              </section>
            )}
            <MealEstimate
              calories={analysisResult.calories}
              macros={analysisResult.macros}
              onChange={(calories, macros) => setAnalysisResult({ ...analysisResult, calories, macros })}
            />
            <MealNote
              comment={analysisResult.health_tip}
              contribution={mainContribution(analysisResult)}
              confidence={analysisResult.confidence}
            />
            <button
              className="editor-action"
              type="button"
              disabled={
                reading || isCameraActive || !analysisResult.title.trim() || analysisResult.calories < 1
              }
              onClick={handleConfirmSave}
            >
              <Check size={18} />
              Сохранить в дневник
            </button>
          </>
        )}
      </div>
    </DiaryEditor>
  );
};
