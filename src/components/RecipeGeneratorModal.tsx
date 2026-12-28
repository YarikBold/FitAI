import { Choice } from './Choice';
import { mealIcon } from './FoodIcon';
import { preparePhoto } from '../lib/photo';
import { useRecognition } from '../hooks/useRecognition';
import React, { useState, useRef } from 'react';
import {
  Refrigerator,
  Lightbulb,
  Target,
  MessageCircle,
  CircleCheck,
  Sparkles,
  Utensils,
  Camera,
  Upload,
  X,
  Check,
  Star,
  Clock,
  ChefHat,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { MealLog, FavoriteMeal, GeneratedRecipe, FridgeRecipeResponse } from '../types';

interface RecipeGeneratorModalProps {
  isOpen: boolean;
  initialTab?: 'recipe' | 'fridge';
  onClose: () => void;
  onSaveMeal: (meal: Omit<MealLog, 'id'>) => void;
  onSaveFavorite: (fav: Omit<FavoriteMeal, 'id'>) => void;
  userGoal?: 'lose' | 'maintain' | 'gain';
  selectedDate: string;
}

export const RecipeGeneratorModal: React.FC<RecipeGeneratorModalProps> = ({
  isOpen,
  initialTab = 'recipe',
  onClose,
  onSaveMeal,
  onSaveFavorite,
  userGoal = 'lose',
  selectedDate,
}) => {
  const [activeTab, setActiveTab] = useState<'recipe' | 'fridge'>(initialTab);

  // Mode 1: Recipe Generator States
  const [targetCalories, setTargetCalories] = useState<number | ''>(400);
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [preferences, setPreferences] = useState('');
  const recipeRequest = useRecognition<GeneratedRecipe>('generate-recipe');
  const { result: generatedRecipe, busy: isGeneratingRecipe, error: recipeError } = recipeRequest;
  const validPortion =
    typeof targetCalories === 'number' &&
    Number.isInteger(targetCalories) &&
    targetCalories >= 100 &&
    targetCalories <= 1500;

  // Mode 2: Fridge Cook States
  const [fridgeImage, setFridgeImage] = useState<string | null>(null);
  const [ingredientsText, setIngredientsText] = useState('');
  const fridgeRequest = useRecognition<FridgeRecipeResponse>('fridge-recipe');
  const { result: fridgeResult, busy: isAnalyzingFridge, error: fridgeError } = fridgeRequest;
  const [reading, setReading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const getGoalLabel = (goal: string) => {
    switch (goal) {
      case 'lose':
        return 'Сжигание жира & Рельеф';
      case 'gain':
        return 'Набор мышечной массы';
      case 'maintain':
      default:
        return 'Поддержание формы';
    }
  };

  const handleGenerateRecipe = () => {
    if (validPortion) void recipeRequest.recognize({ targetCalories, mealType, userGoal, preferences });
  };

  const handleAnalyzeFridge = () => {
    if (reading || (!fridgeImage && !ingredientsText.trim())) return;
    void fridgeRequest.recognize({
      imageBase64: fridgeImage || undefined,
      ingredientsText: ingredientsText.trim() || undefined,
      userGoal,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    fridgeRequest.reset();
    setFridgeImage(null);
    setReading(true);
    try {
      setFridgeImage(await preparePhoto(file));
    } catch {
      fridgeRequest.setError('Не удалось прочитать снимок. Попробуйте JPEG или PNG.');
    } finally {
      setReading(false);
    }
  };

  // Save recipe to daily log
  const handleSaveToLog = (recipe: GeneratedRecipe) => {
    onSaveMeal({
      date: selectedDate,
      title: recipe.title,
      meal_type: recipe.meal_type || mealType,
      calories: Math.round(recipe.calories),
      proteins_g: Math.round(recipe.macros.proteins_g),
      fats_g: Math.round(recipe.macros.fats_g),
      carbs_g: Math.round(recipe.macros.carbs_g),
      fiber_g: Math.round(recipe.macros.fiber_g || 0),
      ai_comment: recipe.why_it_fits_goal,
      health_score: recipe.health_score,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });

    alert(`Рецепт "${recipe.title}" успешно записан в дневник за ${selectedDate}!`);
    onClose();
  };

  // Save recipe to favorites templates
  const handleSaveToFavorites = (recipe: GeneratedRecipe) => {
    onSaveFavorite({
      title: recipe.title,
      calories: Math.round(recipe.calories),
      proteins_g: Math.round(recipe.macros.proteins_g),
      fats_g: Math.round(recipe.macros.fats_g),
      carbs_g: Math.round(recipe.macros.carbs_g),
      fiber_g: Math.round(recipe.macros.fiber_g || 0),
      meal_type: recipe.meal_type || mealType,
      icon: mealIcon(recipe.meal_type),
    });

    alert(`Рецепт "${recipe.title}" добавлен в Избранное меню!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="fit-food-panel bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
              <ChefHat className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">ИИ-Шеф и Рецепты</h2>
              <p className="text-[10px] text-slate-500">Генерация блюд по калориям и продуктам</p>
            </div>
          </div>
          <button
            aria-label="Закрыть рецепты"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1 border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('recipe')}
            aria-pressed={activeTab === 'recipe'}
            className="fit-food-choice flex-1 gap-1.5 px-2 py-2 text-xs font-bold"
          >
            <Sparkles className="shrink-0 w-4 h-4" />
            <span>Рецепт по калориям</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fridge')}
            aria-pressed={activeTab === 'fridge'}
            className="fit-food-choice flex-1 gap-1.5 px-2 py-2 text-xs font-bold"
          >
            <Refrigerator className="shrink-0" size={15} aria-hidden="true" />
            <span>Что в холодильнике?</span>
          </button>
        </div>

        {/* Target Profile Goal Badge */}
        <div className="bg-amber-50 border border-amber-200/80 p-2.5 rounded-2xl flex items-center justify-between text-xs text-amber-900 font-semibold">
          <span className="text-[10px] text-amber-700 uppercase font-bold">Цель из профиля:</span>
          <span className="bg-white text-amber-950 px-2.5 py-0.5 rounded-xl border border-amber-300 font-extrabold text-[11px]">
            <Target className="inline-block align-text-bottom" size={15} aria-hidden="true" />{' '}
            {getGoalLabel(userGoal)}
          </span>
        </div>

        {/* ========================================================= */}
        {/* TAB 1: RECIPE GENERATOR BY CALORIES */}
        {/* ========================================================= */}
        {activeTab === 'recipe' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Ккал на порцию (100–1500)
                </label>
                <input
                  type="number"
                  value={targetCalories}
                  aria-label="Калории на порцию"
                  onChange={(e) => {
                    recipeRequest.reset();
                    setTargetCalories(e.target.value === '' ? '' : e.target.valueAsNumber);
                  }}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:border-amber-500 focus:outline-none"
                  min="100"
                  max="1500"
                  step="1"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Прием пищи</label>
                <Choice
                  aria-label="Приём пищи"
                  value={mealType}
                  onChange={(e) => {
                    recipeRequest.reset();
                    setMealType(e.target.value as any);
                  }}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 bg-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="breakfast">Завтрак</option>
                  <option value="lunch">Обед</option>
                  <option value="dinner">Ужин</option>
                  <option value="snack">Перекус</option>
                </Choice>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Пожелания к рецепту (необязательно)
              </label>
              <input
                type="text"
                value={preferences}
                onChange={(e) => {
                  recipeRequest.reset();
                  setPreferences(e.target.value);
                }}
                placeholder="Например: быстро за 10 мин, высокобелковый, без молока"
                className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleGenerateRecipe}
              disabled={isGeneratingRecipe || !validPortion}
              className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs rounded-2xl shadow-md shadow-amber-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isGeneratingRecipe ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ИИ придумывает рецепт...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-white" />
                  <span>Сгенерировать рецепт</span>
                </>
              )}
            </button>

            {recipeError && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{recipeError}</span>
              </div>
            )}

            {/* Render Generated Recipe Output */}
            {generatedRecipe && (
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 mt-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 leading-tight">
                      {generatedRecipe.title}
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                      <span className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 font-semibold">
                        <Clock className="w-3 h-3 text-amber-500" />
                        {generatedRecipe.prep_time_mins} мин
                      </span>
                      <span className="font-extrabold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200">
                        {generatedRecipe.calories} ккал
                      </span>
                    </div>
                  </div>

                  {generatedRecipe.health_score != null && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-xl border border-emerald-300">
                      Польза {generatedRecipe.health_score}/10
                    </span>
                  )}
                </div>

                {/* BZhUK Macro Grid */}
                <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                  <div className="bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] text-blue-500 dark:text-blue-400 font-bold block">Белки</span>
                    <span className="font-black text-blue-700 dark:text-blue-300">
                      {Math.round(generatedRecipe.macros.proteins_g)}г
                    </span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] text-amber-500 dark:text-amber-400 font-bold block">
                      Жиры
                    </span>
                    <span className="font-black text-amber-700 dark:text-amber-300">
                      {Math.round(generatedRecipe.macros.fats_g)}г
                    </span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] text-emerald-500 dark:text-emerald-400 font-bold block">
                      Углеводы
                    </span>
                    <span className="font-black text-emerald-700 dark:text-emerald-300">
                      {Math.round(generatedRecipe.macros.carbs_g)}г
                    </span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] text-teal-500 dark:text-teal-400 font-bold block">
                      Клетчатка
                    </span>
                    <span className="font-black text-teal-700 dark:text-teal-300">
                      {Math.round(generatedRecipe.macros.fiber_g || 0)}г
                    </span>
                  </div>
                </div>

                {/* Goal fit explanation */}
                {generatedRecipe.why_it_fits_goal && (
                  <p className="text-[11px] text-amber-950 dark:text-amber-200 font-medium bg-amber-50/90 dark:bg-amber-950/60 p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60">
                    <Lightbulb className="inline-block align-text-bottom" size={15} aria-hidden="true" />{' '}
                    <strong>Почему под цель:</strong> {generatedRecipe.why_it_fits_goal}
                  </p>
                )}

                {/* Ingredients List */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    Ингредиенты на 1 порцию:
                  </h4>
                  <ul className="space-y-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    {generatedRecipe.ingredients.map((ing, idx) => (
                      <li key={idx} className="flex items-center gap-1.5 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span>{ing}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Instructions */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    Способ приготовления:
                  </h4>
                  <ol className="space-y-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    {generatedRecipe.instructions.map((step, idx) => (
                      <li key={idx} className="leading-snug font-medium">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSaveToFavorites(generatedRecipe)}
                    className="py-2.5 px-3 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-600 dark:stroke-amber-400" />
                    <span>В избранное</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveToLog(generatedRecipe)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>Записать в дневник</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: WHAT'S IN MY FRIDGE */}
        {/* ========================================================= */}
        {activeTab === 'fridge' && (
          <div className="space-y-3.5">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-800 block">
                Фото холодильника или список продуктов
              </label>

              {fridgeImage ? (
                <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-200">
                  <img src={fridgeImage} alt="Fridge scan" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      fridgeRequest.reset();
                      setFridgeImage(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/60 text-white hover:bg-slate-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-3 px-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 active:scale-98 transition-all"
                  >
                    <Camera className="w-4 h-4 text-orange-500" />
                    <span>Сфотографировать / Загрузить фото</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    disabled={reading}
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              )}

              <input
                type="text"
                value={ingredientsText}
                onChange={(e) => {
                  fridgeRequest.reset();
                  setIngredientsText(e.target.value);
                }}
                placeholder="Или введите вручную: 3 яйца, сыр, помидоры, молоко"
                className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleAnalyzeFridge}
              disabled={isAnalyzingFridge || reading || (!fridgeImage && !ingredientsText.trim())}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs rounded-2xl shadow-md shadow-orange-500/20 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isAnalyzingFridge ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ИИ ищет подходящие рецепты...</span>
                </>
              ) : (
                <>
                  <Utensils className="w-4 h-4" />
                  <span>Что приготовить из этого?</span>
                </>
              )}
            </button>

            {fridgeError && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{fridgeError}</span>
              </div>
            )}

            {/* Fridge Results */}
            {fridgeResult && (
              <div className="space-y-3 mt-2">
                {/* Detected Ingredients */}
                {fridgeResult.detected_ingredients && fridgeResult.detected_ingredients.length > 0 && (
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Найденные продукты в холодильнике:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {fridgeResult.detected_ingredients.map((item, idx) => (
                        <span
                          key={idx}
                          className="bg-white dark:bg-slate-800 text-slate-800 text-[10px] font-bold px-2 py-0.5 rounded-lg border border-slate-200"
                        >
                          <CircleCheck
                            className="inline-block align-text-bottom"
                            size={15}
                            aria-hidden="true"
                          />{' '}
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* AI Fridge Comment */}
                {fridgeResult.ai_fridge_comment && (
                  <p className="text-xs text-amber-950 font-medium bg-amber-50 p-3 rounded-2xl border border-amber-200">
                    <MessageCircle className="inline-block align-text-bottom" size={15} aria-hidden="true" />{' '}
                    {fridgeResult.ai_fridge_comment}
                  </p>
                )}

                {/* Suggested Recipes */}
                {fridgeResult.suggested_recipes.map((recipe, index) => (
                  <div key={index} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-slate-900 leading-tight">{recipe.title}</h3>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-1">
                          <span className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 font-semibold">
                            <Clock className="w-3 h-3 text-amber-500" />
                            {recipe.prep_time_mins} мин
                          </span>
                          <span className="font-extrabold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200">
                            {recipe.calories} ккал
                          </span>
                        </div>
                      </div>

                      {recipe.health_score != null && (
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-xl border border-emerald-300">
                          Польза {recipe.health_score}/10
                        </span>
                      )}
                    </div>

                    {/* Macro Grid */}
                    <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                      <div className="bg-white p-1.5 rounded-xl border border-slate-200">
                        <span className="text-[9px] text-blue-500 font-bold block">Белки</span>
                        <span className="font-black text-blue-700">
                          {Math.round(recipe.macros.proteins_g)}г
                        </span>
                      </div>
                      <div className="bg-white p-1.5 rounded-xl border border-slate-200">
                        <span className="text-[9px] text-amber-500 font-bold block">Жиры</span>
                        <span className="font-black text-amber-700">{Math.round(recipe.macros.fats_g)}г</span>
                      </div>
                      <div className="bg-white p-1.5 rounded-xl border border-slate-200">
                        <span className="text-[9px] text-emerald-500 font-bold block">Углеводы</span>
                        <span className="font-black text-emerald-700">
                          {Math.round(recipe.macros.carbs_g)}г
                        </span>
                      </div>
                      <div className="bg-white p-1.5 rounded-xl border border-slate-200">
                        <span className="text-[9px] text-teal-500 font-bold block">Клетчатка</span>
                        <span className="font-black text-teal-700">
                          {Math.round(recipe.macros.fiber_g || 0)}г
                        </span>
                      </div>
                    </div>

                    {/* Goal explanation */}
                    {recipe.why_it_fits_goal && (
                      <p className="text-[11px] text-slate-700 font-medium bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200">
                        <Target className="inline-block align-text-bottom" size={15} aria-hidden="true" />{' '}
                        <strong>Идеально под цель:</strong> {recipe.why_it_fits_goal}
                      </p>
                    )}

                    {/* Ingredients */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 mb-1">Ингредиенты на 1 порцию:</h4>
                      <ul className="space-y-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                        {recipe.ingredients.map((ing, idx) => (
                          <li key={idx} className="flex items-center gap-1.5 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                            <span>{ing}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Instructions */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 mb-1">Как приготовить:</h4>
                      <ol className="space-y-1 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                        {recipe.instructions.map((step, idx) => (
                          <li key={idx} className="leading-snug font-medium">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSaveToFavorites(recipe)}
                        className="py-2.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-600" />
                        <span>В избранное</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSaveToLog(recipe)}
                        className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        <span>Записать в дневник</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
