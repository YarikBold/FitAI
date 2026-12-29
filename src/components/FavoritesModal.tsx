import { DiaryEditor } from './DiaryEditor';
import { Choice } from './Choice';
import { FoodIcon, foodIcons, mealIcon } from './FoodIcon';
import { preparePhoto } from '../lib/photo';
import { useRecognition } from '../hooks/useRecognition';
import React, { useState } from 'react';
import {
  Star,
  Plus,
  CookingPot,
  Salad,
  Check,
  Utensils,
  Trash2,
  Camera,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { FavoriteMeal, GeminiFoodAnalysis } from '../types';

interface FavoritesModalProps {
  isOpen: boolean;
  onClose: () => void;
  favorites: FavoriteMeal[];
  onAddFavoriteToLog: (fav: FavoriteMeal) => void;
  onSaveNewFavorite: (fav: Omit<FavoriteMeal, 'id'>) => void;
  onDeleteFavorite?: (id: string) => void;
}

export const FavoritesModal: React.FC<FavoritesModalProps> = ({
  isOpen,
  onClose,
  favorites = [],
  onAddFavoriteToLog,
  onSaveNewFavorite,
  onDeleteFavorite,
}) => {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('salad');
  const [calories, setCalories] = useState('');
  const [proteins, setProteins] = useState('');
  const [fats, setFats] = useState('');
  const [carbs, setCarbs] = useState('');
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const {
    result,
    busy: isAnalyzingPhoto,
    error,
    setError,
    recognize,
    reset,
  } = useRecognition<GeminiFoodAnalysis>('analyze-food');
  React.useEffect(() => {
    if (!result) return;
    setTitle(result.title);
    setCalories(String(Math.round(result.calories)));
    setProteins(String(Math.round(result.macros.proteins_g)));
    setFats(String(Math.round(result.macros.fats_g)));
    setCarbs(String(Math.round(result.macros.carbs_g)));
    setMealType(result.meal_type);
    setSelectedIcon(mealIcon(result.meal_type));
  }, [result]);
  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    reset();
    setPhotoPreview(null);
    setReading(true);
    try {
      setPhotoPreview(await preparePhoto(file));
    } catch {
      setError('Не удалось прочитать снимок. Попробуйте JPEG или PNG.');
    } finally {
      setReading(false);
    }
  };
  const cancelDraft = () => {
    reset();
    setPhotoPreview(null);
    setTitle('');
    setCalories('');
    setProteins('');
    setFats('');
    setCarbs('');
    setMealType('snack');
    setSelectedIcon('salad');
    setIsAddingNew(false);
  };

  const handleCreateFavorite = (e: React.FormEvent) => {
    e.preventDefault();
    if (reading || isAnalyzingPhoto || !title.trim() || Number(calories) < 1) return;

    onSaveNewFavorite({
      title: title.trim(),
      calories: parseInt(calories, 10) || 0,
      proteins_g: parseFloat(proteins) || 0,
      fats_g: parseFloat(fats) || 0,
      carbs_g: parseFloat(carbs) || 0,
      fiber_g: 0,
      meal_type: mealType,
      icon: selectedIcon,
    });

    cancelDraft();
  };

  return (
    <DiaryEditor
      title={isAddingNew ? 'Новое блюдо' : 'Избранные блюда'}
      subtitle={isAddingNew ? 'Сохраните как шаблон' : 'Быстрый доступ к шаблонам'}
      icon={Star}
      closeLabel="Закрыть избранное"
      onClose={onClose}
    >
      {!isAddingNew ? (
        <>
          {!favorites?.length && (
            <div className="editor-empty">
              <div className="recipe-deck" aria-hidden="true">
                <i>
                  <CookingPot />
                </i>
                <i>
                  <Salad />
                  <Star size={15} fill="currentColor" />
                </i>
              </div>
              <strong>Какие блюда вы готовите часто?</strong>
              <p>Сохраните порцию и КБЖУ один раз, чтобы не вводить их заново.</p>
            </div>
          )}
          <button className="editor-action" type="button" onClick={() => setIsAddingNew(true)}>
            <Plus size={19} />
            <span>Создать шаблон блюда</span>
          </button>
          {!!favorites?.length && (
            <div className="space-y-2 mt-3">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between hover:border-amber-300 transition-all group"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="fit-tag">
                      <FoodIcon value={fav.icon} />
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 [overflow-wrap:anywhere]">
                        {fav.title}
                      </h4>
                      <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-slate-500 mt-0.5">
                        <span className="font-semibold text-orange-700 dark:text-orange-300">
                          {fav.calories || 0} ккал
                        </span>
                        <span>• Б{fav.proteins_g || 0}г</span>
                        <span>• Ж{fav.fats_g || 0}г</span>
                        <span>• У{fav.carbs_g || 0}г</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onDeleteFavorite && (
                      <button
                        type="button"
                        onClick={() => onDeleteFavorite(fav.id)}
                        title="Удалить из избранного"
                        className="p-1.5 text-slate-500 hover:text-red-500 rounded-xl hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onAddFavoriteToLog(fav);
                        onClose();
                      }}
                      className="px-3 py-1.5 bg-[var(--apricot)] text-[#281c13] rounded-xl text-xs font-bold shadow-sm shadow-amber-500/20 hover:bg-amber-400 transition-transform active:scale-95 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Съел</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Create custom favorite meal */
        <form onSubmit={handleCreateFavorite} className="space-y-3">
          {/* AI Photo Auto-Fill Section */}
          <div className="editor-photo space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-orange-950">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <span>Фото для автозаполнения</span>
              </div>
              {isAnalyzingPhoto && (
                <span className="text-[10px] text-orange-600 font-bold flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Анализирую...
                </span>
              )}
            </div>

            <label className="editor-upload">
              <Camera className="w-4 h-4 text-orange-500" />
              <span>{photoPreview ? 'Изменить фото блюда' : 'Загрузить или сделать фото'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={reading || isAnalyzingPhoto}
                className="hidden"
                onChange={handlePhotoUpload}
              />
            </label>

            {photoPreview && (
              <div className="relative mt-2 rounded-xl overflow-hidden border border-orange-200">
                <img src={photoPreview} alt="Превью блюда" className="w-full h-28 object-cover" />
                {result ? (
                  <p className="p-2 text-xs">
                    Оценка приблизительная. Проверьте значения перед сохранением.{' '}
                    {result.components?.map((c) => c.name + ' ' + c.grams + ' г').join(', ')}{' '}
                    {result.health_tip}
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={isAnalyzingPhoto}
                    onClick={() => recognize({ imagesBase64: [photoPreview] })}
                    className="editor-upload"
                  >
                    Отправить фото в Gemini и заполнить поля
                  </button>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
          </div>

          <fieldset disabled={isAnalyzingPhoto || reading} className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Название блюда</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: Творожная запеканка"
                className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span id="favorite-icon-title" className="text-xs font-bold text-slate-700">
                  Иконка блюда
                </span>
                <span className="fit-tag">
                  <FoodIcon value={selectedIcon} />
                </span>
              </div>
              <div role="group" aria-labelledby="favorite-icon-title" className="fit-food-grid">
                {foodIcons.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className="fit-food-choice"
                    aria-label={label}
                    title={label}
                    aria-pressed={selectedIcon === id}
                    onClick={() => setSelectedIcon(id)}
                  >
                    <FoodIcon value={id} />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-700">Калории (ккал)</label>
                <input
                  type="number"
                  min="1"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Тип приема</label>
                <Choice
                  aria-label="Приём пищи"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as any)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-amber-500 focus:outline-none bg-white"
                >
                  <option value="breakfast">Завтрак</option>
                  <option value="lunch">Обед</option>
                  <option value="dinner">Ужин</option>
                  <option value="snack">Перекус</option>
                </Choice>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500">Белки (г)</label>
                <input
                  type="number"
                  value={proteins}
                  onChange={(e) => setProteins(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">Жиры (г)</label>
                <input
                  type="number"
                  value={fats}
                  onChange={(e) => setFats(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">Углеводы (г)</label>
                <input
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
                />
              </div>
            </div>
          </fieldset>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={cancelDraft}
              disabled={reading}
              className="flex-1 py-2.5 bg-slate-100 text-slate-600 font-bold text-xs rounded-xl"
            >
              Отмена
            </button>
            <button type="submit" disabled={isAnalyzingPhoto || reading} className="editor-action flex-1">
              Сохранить шаблон
            </button>
          </div>
        </form>
      )}
    </DiaryEditor>
  );
};
