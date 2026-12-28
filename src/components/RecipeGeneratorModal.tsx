import { DiaryEditor } from './DiaryEditor';
import { GlassSwitch } from './GlassSwitch';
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
        return 'Снижение веса';
      case 'gain':
        return 'Набор массы';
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

  const renderRecipe = (recipe: GeneratedRecipe, index: number) => {
    const { proteins_g, fats_g, carbs_g, fiber_g } = recipe.macros;
    return (
      <article key={index} className="recipe-result">
        <h3>{recipe.title}</h3>
        <div className="recipe-meta">
          <span>
            <Clock size={15} /> {recipe.prep_time_mins} мин
          </span>
          <strong>{recipe.calories} ккал</strong>
          {recipe.health_score != null && <span>Польза {recipe.health_score}/10</span>}
        </div>
        <dl>
          {Object.entries({
            Белки: proteins_g,
            Жиры: fats_g,
            Углеводы: carbs_g,
            Клетчатка: fiber_g || 0,
          }).map(([label, amount]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{Math.round(amount)} г</dd>
            </div>
          ))}
        </dl>
        {recipe.why_it_fits_goal && (
          <p className="recipe-tip">
            <Lightbulb size={17} />
            {recipe.why_it_fits_goal}
          </p>
        )}
        <h4>Ингредиенты на порцию</h4>
        <ul>
          {recipe.ingredients.map((ing, i) => (
            <li key={i}>{ing}</li>
          ))}
        </ul>
        <h4>Как приготовить</h4>
        <ol>
          {recipe.instructions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <div className="recipe-actions">
          <button
            type="button"
            aria-label="В избранное"
            title="В избранное"
            onClick={() => handleSaveToFavorites(recipe)}
          >
            <Star size={20} />
          </button>
          <button type="button" className="editor-action" onClick={() => handleSaveToLog(recipe)}>
            <Check size={18} />
            <span>Записать в дневник</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <DiaryEditor
      title="Рецепты с ИИ"
      subtitle={
        <>
          <Target size={14} /> {getGoalLabel(userGoal)}
        </>
      }
      icon={ChefHat}
      closeLabel="Закрыть рецепты"
      onClose={onClose}
    >
      <GlassSwitch
        label="Подбор рецепта"
        items={[
          ['По калориям', Sparkles],
          ['По продуктам', Refrigerator],
        ]}
        active={activeTab === 'recipe' ? 0 : 1}
        onSelect={(i) => setActiveTab(i === 0 ? 'recipe' : 'fridge')}
      />
      {activeTab === 'recipe' && (
        <div className="recipe-fields">
          <div className="recipe-row">
            <div>
              <label htmlFor="recipe-kcal">Ккал на порцию</label>
              <input
                id="recipe-kcal"
                type="number"
                inputMode="numeric"
                value={targetCalories}
                aria-label="Калории на порцию"
                onChange={(e) => {
                  recipeRequest.reset();
                  setTargetCalories(e.target.value === '' ? '' : e.target.valueAsNumber);
                }}
                min="100"
                max="1500"
                step="1"
              />
            </div>
            <div>
              <label htmlFor="recipe-meal">Приём пищи</label>
              <Choice
                id="recipe-meal"
                aria-label="Приём пищи"
                value={mealType}
                onChange={(e) => {
                  recipeRequest.reset();
                  setMealType(e.target.value as typeof mealType);
                }}
              >
                <option value="breakfast">Завтрак</option>
                <option value="lunch">Обед</option>
                <option value="dinner">Ужин</option>
                <option value="snack">Перекус</option>
              </Choice>
            </div>
          </div>
          {!validPortion && <p role="status">Введите от 100 до 1500 ккал на порцию.</p>}
          <div>
            <label htmlFor="recipe-preferences">
              Пожелания <span>Необязательно</span>
            </label>
            <textarea
              id="recipe-preferences"
              rows={2}
              value={preferences}
              onChange={(e) => {
                recipeRequest.reset();
                setPreferences(e.target.value);
              }}
              placeholder="Без молока, побольше белка, до 15 минут"
            />
          </div>
          <button
            type="button"
            onClick={handleGenerateRecipe}
            disabled={isGeneratingRecipe || !validPortion}
            className="editor-action"
          >
            {isGeneratingRecipe ? <RefreshCw size={18} className="animate-spin" /> : <Sparkles size={18} />}
            <span>{isGeneratingRecipe ? 'Подбираю рецепт…' : 'Сгенерировать рецепт'}</span>
          </button>
          {recipeError && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{recipeError}</span>
            </div>
          )}

          {generatedRecipe && renderRecipe(generatedRecipe, 0)}
        </div>
      )}
      {activeTab === 'fridge' && (
        <div className="recipe-fields">
          <div className="fridge-source">
            {fridgeImage ? (
              <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-200">
                <img src={fridgeImage} alt="Выбранные продукты" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    fridgeRequest.reset();
                    setFridgeImage(null);
                  }}
                  aria-label="Убрать фото"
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
                  className="editor-upload"
                  disabled={reading}
                >
                  <Camera size={23} />
                  <span>
                    {reading ? 'Загружаю…' : 'Добавить фото'}
                    <small>Снять или выбрать из галереи</small>
                  </span>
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

            <label htmlFor="fridge-list">Список продуктов</label>
            <textarea
              id="fridge-list"
              rows={2}
              value={ingredientsText}
              onChange={(e) => {
                fridgeRequest.reset();
                setIngredientsText(e.target.value);
              }}
              placeholder="Например, яйца, сыр и помидоры"
            />
          </div>

          <button
            type="button"
            onClick={handleAnalyzeFridge}
            disabled={isAnalyzingFridge || reading || (!fridgeImage && !ingredientsText.trim())}
            className="editor-action"
          >
            {isAnalyzingFridge ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>ИИ ищет подходящие рецепты...</span>
              </>
            ) : (
              <>
                <Utensils className="w-4 h-4" />
                <span>Подобрать рецепты</span>
              </>
            )}
          </button>

          {fridgeError && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl border border-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{fridgeError}</span>
            </div>
          )}

          {fridgeResult && (
            <>
              {!!fridgeResult.detected_ingredients?.length && (
                <div className="ingredient-tags">
                  {fridgeResult.detected_ingredients.map((item, idx) => (
                    <span key={idx}>
                      <CircleCheck size={15} />
                      {item}
                    </span>
                  ))}
                </div>
              )}
              {fridgeResult.ai_fridge_comment && (
                <p className="recipe-tip">
                  <MessageCircle size={17} />
                  {fridgeResult.ai_fridge_comment}
                </p>
              )}
              {fridgeResult.suggested_recipes.map(renderRecipe)}
            </>
          )}
        </div>
      )}
    </DiaryEditor>
  );
};
