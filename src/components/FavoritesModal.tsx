import { apiFetch } from '../lib/supabase';
import React, { useState } from 'react';
import { Star, Plus, X, Check, Utensils, Trash2, Camera, Sparkles, RefreshCw } from 'lucide-react';
import { FavoriteMeal, MealLog } from '../types';

interface FavoritesModalProps {
  isOpen: boolean;
  onClose: () => void;
  favorites: FavoriteMeal[];
  onAddFavoriteToLog: (fav: FavoriteMeal) => void;
  onSaveNewFavorite: (fav: Omit<FavoriteMeal, 'id'>) => void;
  onDeleteFavorite?: (id: string) => void;
}

const FOOD_EMOJIS = [
  '🥗',
  '🥣',
  '🍳',
  '🥩',
  '🍗',
  '🥪',
  '🥑',
  '🍎',
  '🍕',
  '🍝',
  '🍣',
  '🍙',
  '🥞',
  '🍜',
  '🍤',
  '🍔',
  '🌯',
  '🍇',
  '🍓',
  '🥐',
  '🥤',
  '🍨',
  '🍰',
  '🧀',
  '🍉',
  '🍊',
  '🍌',
  '🥔',
  '☕',
  '🍲',
];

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
  const [selectedIcon, setSelectedIcon] = useState('🥗');
  const [calories, setCalories] = useState('');
  const [proteins, setProteins] = useState('');
  const [fats, setFats] = useState('');
  const [carbs, setCarbs] = useState('');
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);

  if (!isOpen) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setPhotoPreview(base64);
      setIsAnalyzingPhoto(true);

      try {
        const res = await apiFetch('/api/gemini/analyze-food', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type || 'image/jpeg',
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.title) setTitle(data.title);
          if (data.calories) setCalories(String(Math.round(data.calories)));
          if (data.macros) {
            if (data.macros.proteins_g) setProteins(String(Math.round(data.macros.proteins_g)));
            if (data.macros.fats_g) setFats(String(Math.round(data.macros.fats_g)));
            if (data.macros.carbs_g) setCarbs(String(Math.round(data.macros.carbs_g)));
          }
          if (data.meal_type) {
            setMealType(data.meal_type);
            if (data.meal_type === 'breakfast') setSelectedIcon('🥣');
            else if (data.meal_type === 'lunch') setSelectedIcon('🍗');
            else if (data.meal_type === 'dinner') setSelectedIcon('🥗');
            else setSelectedIcon('🥪');
          }
        }
      } catch (err) {
        console.error('Failed to analyze photo for favorite template:', err);
      } finally {
        setIsAnalyzingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateFavorite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !calories) return;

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

    setTitle('');
    setCalories('');
    setProteins('');
    setFats('');
    setCarbs('');
    setSelectedIcon('🥗');
    setIsAddingNew(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
              <Star className="w-4 h-4 fill-amber-400 stroke-amber-500" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Избранное меню</h2>
              <p className="text-[10px] text-slate-500">Добавление в дневник в 1 клик</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isAddingNew ? (
          <div className="space-y-3">
            <button
              onClick={() => setIsAddingNew(true)}
              className="w-full py-2.5 bg-amber-50 border border-amber-200 text-amber-800 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 hover:bg-amber-100 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Создать новое шаблоное блюдо</span>
            </button>

            <div className="space-y-2">
              {(favorites || []).length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-100 text-slate-500 text-xs">
                  У вас пока нет сохраненных шаблонных блюд. Нажмите «Создать новое шаблонное блюдо» выше,
                  чтобы добавить первый рецепт!
                </div>
              ) : (
                (favorites || []).map((fav) => (
                  <div
                    key={fav.id}
                    className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between hover:border-amber-300 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{fav.icon || '🥣'}</span>
                      <div>
                        <h4 className="text-xs font-bold text-slate-800">{fav.title}</h4>
                        <div className="flex gap-2 text-[10px] text-slate-500 mt-0.5">
                          <span className="font-semibold text-orange-600">{fav.calories || 0} ккал</span>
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
                          className="p-1.5 text-slate-300 hover:text-red-500 rounded-xl hover:bg-red-50 transition-colors"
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
                        className="px-3 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold shadow-sm shadow-amber-500/20 hover:bg-amber-600 transition-transform active:scale-95 flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Съел</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Create custom favorite meal */
          <form onSubmit={handleCreateFavorite} className="space-y-3">
            {/* AI Photo Auto-Fill Section */}
            <div className="bg-gradient-to-r from-orange-50 to-amber-50 p-3 rounded-2xl border border-orange-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-950">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  <span>Автозаполнение по фото (ИИ)</span>
                </div>
                {isAnalyzingPhoto && (
                  <span className="text-[10px] text-orange-600 font-bold flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Анализирую...
                  </span>
                )}
              </div>

              <label className="cursor-pointer flex items-center justify-center gap-2 py-2 px-3 bg-white hover:bg-orange-100/50 active:scale-95 transition-all rounded-xl border border-orange-200 text-xs font-bold text-orange-700 shadow-sm">
                <Camera className="w-4 h-4 text-orange-500" />
                <span>{photoPreview ? 'Изменить фото блюда' : 'Загрузить или сделать фото'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
              </label>

              {photoPreview && (
                <div className="relative mt-2 rounded-xl overflow-hidden border border-orange-200">
                  <img src={photoPreview} alt="Превью блюда" className="w-full h-28 object-cover" />
                  <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-2 py-0.5 rounded-full font-medium">
                    ИИ заполнил параметры
                  </span>
                </div>
              )}
            </div>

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

            {/* Emoji Selection Grid */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Иконка блюда (смайлик)</label>
                <span className="text-xl bg-amber-50 p-1 rounded-lg border border-amber-200">
                  {selectedIcon}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 max-h-32 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-2xl">
                {FOOD_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setSelectedIcon(emoji)}
                    className={`h-9 text-lg rounded-xl flex items-center justify-center transition-all ${
                      selectedIcon === emoji
                        ? 'bg-amber-400 border-2 border-amber-600 scale-105 shadow-sm'
                        : 'bg-white border border-slate-200 hover:bg-amber-50'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-700">Калории (ккал)</label>
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Тип приема</label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as any)}
                  className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-amber-500 focus:outline-none bg-white"
                >
                  <option value="breakfast">Завтрак</option>
                  <option value="lunch">Обед</option>
                  <option value="dinner">Ужин</option>
                  <option value="snack">Перекус</option>
                </select>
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

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-600 font-bold text-xs rounded-xl"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md shadow-amber-500/20"
              >
                Сохранить шаблон
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
