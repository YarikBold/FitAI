import React, { useState, useEffect } from 'react';
import { User, Sparkles, Save, X, Calculator } from 'lucide-react';
import { UserProfile } from '../types';
import { calculateKbzhu } from '../lib/storage';


interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  currentUserEmail?: string | null;
  onSaveProfile: (profile: UserProfile) => void;
  onGenerateAiPlan: (profile: UserProfile) => void;
  onBackup: ()=>void;
  onSupabase: ()=>void;
  onLogout?: () => void;
  isGenerating: boolean;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  currentUserEmail,
  onSaveProfile,
  onGenerateAiPlan,
  onBackup,onSupabase,
  onLogout,
  isGenerating
}) => {
  const [formData, setFormData] = useState<UserProfile>(() => ({
    ...profile,
    target_weight_kg: Number(profile.target_weight_kg) || Number(profile.weight_kg),
    weekly_loss_rate_kg: Number(profile.weekly_loss_rate_kg) || 0.6,
    target_calories: Number(profile.target_calories) || 2000,
    macros: profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 }
  }));

  useEffect(() => {
    setFormData({
      ...profile,
      target_weight_kg: Number(profile.target_weight_kg) || Number(profile.weight_kg),
      weekly_loss_rate_kg: Number(profile.weekly_loss_rate_kg) || 0.6,
      target_calories: Number(profile.target_calories) || 2000,
      macros: profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 }
    });
  }, [profile, isOpen]);

  const form = React.useRef<HTMLFormElement>(null);
  if (!isOpen) return null;

  const updateFormDataAndRecalculate = (overrides: Partial<UserProfile>) => {
    setFormData((prev) => {
      const updated = { ...prev, ...overrides };
      const currentW = Number(updated.weight_kg) || 70;
      const targetW = Number(updated.target_weight_kg) || currentW;

      // Auto-detect goal if weight differs significantly
      let autoGoal = updated.goal;
      if (overrides.goal || !('weight_kg' in overrides || 'target_weight_kg' in overrides)) {
        autoGoal = updated.goal;
      } else if (targetW < currentW - 0.2) {
        autoGoal = 'lose';
      } else if (targetW > currentW + 0.2) {
        autoGoal = 'gain';
      } else if (Math.abs(targetW - currentW) <= 0.2) {
        autoGoal = 'maintain';
      }

      const rateToUse = Number(updated.weekly_loss_rate_kg) || 0.6;
      const calc = calculateKbzhu(
        Number(updated.age) || 25,
        updated.gender || 'male',
        currentW,
        Number(updated.height_cm) || 175,
        updated.activity_level || 'moderate',
        autoGoal || 'lose',
        rateToUse
      );



      return {
        ...updated,
        goal: autoGoal,
        weekly_loss_rate_kg: rateToUse,
        target_calories: calc.target_calories,
        macros: calc.macros,
        water_ml: calc.water_ml,
        workout_plan: prev.workout_plan
      };
    });
  };

  const handleRecalculate = () => {
    updateFormDataAndRecalculate({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalProfile: UserProfile = {
      ...formData,
      target_weight_kg: Number(formData.target_weight_kg) || Number(formData.weight_kg),
      weekly_loss_rate_kg: Number(formData.weekly_loss_rate_kg) || 0.6,
      target_calories: Number(formData.target_calories) || 2000
    };
    onSaveProfile(finalProfile);
    onClose();
  };

  const handleGenerateAi = () => {
    if (form.current?.reportValidity()) onGenerateAiPlan(formData);
  };

  // Target weight calculation math
  const currentWeight = Number(formData.weight_kg) || 70;
  const targetWeight = Number(formData.target_weight_kg) || currentWeight;
  const weightDiff = Math.abs(currentWeight - targetWeight);
  const isLosing = targetWeight < currentWeight - 0.1;
  const isGaining = targetWeight > currentWeight + 0.1;
  const ratePerWeek = Number(formData.weekly_loss_rate_kg) || 0.6;

  let estimatedWeeks = 0;
  if (isLosing) {
    estimatedWeeks = Math.max(1, Math.round(weightDiff / (ratePerWeek || 0.6)));
  } else if (isGaining) {
    estimatedWeeks = Math.max(1, Math.round(weightDiff / 0.4));
  }

  const targetDateObj = new Date();
  targetDateObj.setDate(targetDateObj.getDate() + estimatedWeeks * 7);
  const formattedTargetDate = targetDateObj.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Профиль и цели FitAI</h2>
              <p className="text-[10px] text-slate-500">Параметры и расчет КБЖУ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Info & Logout Card */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-3.5 rounded-2xl border border-slate-800 shadow-sm mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center font-bold text-sm">
                {currentUserEmail ? currentUserEmail.charAt(0).toUpperCase() : 'U'}
              </div>
              <div>
                <div className="font-extrabold text-xs text-white">
                  {profile.name || 'Пользователь'}
                </div>
                <div className="text-[10px] text-orange-300 font-mono">
                  {currentUserEmail || 'Не авторизован'}
                </div>
              </div>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shrink-0 active:scale-95"
              >
                <X className="w-3.5 h-3.5" />
                <span>Выйти из аккаунта</span>
              </button>
            )}
          </div>
        </div>

        <form ref={form} onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name, Gender, City */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700">Имя</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700">Город (погода)</label>
              <input
                type="text"
                value={formData.city || ''}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="Москва"
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700">Пол</label>
              <select
                value={formData.gender}
                onChange={(e) => updateFormDataAndRecalculate({gender:e.target.value as UserProfile['gender']})}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 bg-white"
              >
                <option value="male">Мужской</option>
                <option value="female">Женский</option>
              </select>
            </div>
          </div>

          {/* Age, Weight, Target Weight, Height */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500">Возраст</label>
              <input
                type="number"
                min="1" required value={formData.age || ''}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 0;
                  updateFormDataAndRecalculate({ age: val });
                }}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Текущий вес (кг)</label>
              <input
                type="number"
                step="0.1"
                min="1" required value={formData.weight_kg || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  updateFormDataAndRecalculate({ weight_kg: val });
                }}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-orange-600 flex items-center gap-0.5">
                <span>🎯 Желаемый (кг)</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="1" required value={formData.target_weight_kg || ''}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  updateFormDataAndRecalculate({ target_weight_kg: val });
                }}
                className="w-full p-2 border-2 border-orange-200 focus:border-orange-500 rounded-xl text-xs font-bold mt-0.5 bg-orange-50/30 text-orange-950"
                placeholder="70"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500">Рост (см)</label>
              <input
                type="number"
                min="1" required value={formData.height_cm || ''}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 0;
                  updateFormDataAndRecalculate({ height_cm: val });
                }}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-0.5"
              />
            </div>
          </div>

          {/* Goal Projection Forecast Box */}
          <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100/60 p-3.5 rounded-2xl border border-orange-200/80 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-950">
                <span>📅</span>
                <span>Прогноз достижения цели</span>
              </div>
              <span className="text-[10px] font-bold bg-orange-500 text-white px-2 py-0.5 rounded-full">
                {isLosing ? `-${weightDiff.toFixed(1)} кг` : isGaining ? `+${weightDiff.toFixed(1)} кг` : 'Цель достигнута'}
              </span>
            </div>

            {weightDiff > 0.1 ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white/80 backdrop-blur-sm p-2 rounded-xl border border-orange-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Ориентировочно</span>
                    <span className="font-extrabold text-slate-900 text-xs">{estimatedWeeks} недель</span>
                    <span className="text-[9px] text-slate-400 block">
                      (~{(estimatedWeeks / 4.33).toFixed(1)} мес.)
                    </span>
                  </div>

                  <div className="bg-white/80 backdrop-blur-sm p-2 rounded-xl border border-orange-100">
                    <span className="text-[10px] text-slate-500 font-semibold block">Дата цели</span>
                    <span className="font-extrabold text-orange-600 text-xs block mt-0.5">
                      {formattedTargetDate}
                    </span>
                    <span className="text-[9px] text-slate-400 block">Темп: {ratePerWeek} кг/нед</span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-700 bg-white/70 p-2 rounded-xl border border-orange-100/70 leading-relaxed font-medium">
                  {isLosing ? (
                    <span>
                      Чтобы сбросить <strong className="text-orange-900 font-extrabold">{weightDiff.toFixed(1)} кг</strong> (с {currentWeight} до {targetWeight} кг) при темпе <strong className="text-orange-900 font-extrabold">{ratePerWeek} кг/нед</strong>, потребуется около <strong className="text-orange-900 font-extrabold">{estimatedWeeks} недель</strong>.
                    </span>
                  ) : (
                    <span>
                      Чтобы набрать <strong className="text-orange-900 font-extrabold">{weightDiff.toFixed(1)} кг</strong> (с {currentWeight} до {targetWeight} кг) при темпе <strong className="text-orange-900 font-extrabold">0.4 кг/нед</strong>, потребуется около <strong className="text-orange-900 font-extrabold">{estimatedWeeks} недель</strong>.
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                🎉 Текущий вес совпадает с вашей целью! Режим: Поддержание формы.
              </div>
            )}
          </div>

          {/* Goal & Activity */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700">Цель</label>
              <select
                value={formData.goal}
                onChange={(e) => {
                  const newGoal = e.target.value as any;
                  updateFormDataAndRecalculate({ goal: newGoal });
                }}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 bg-white"
              >
                <option value="lose">Похудение / Рельеф</option>
                <option value="maintain">Поддержание формы</option>
                <option value="gain">Набор массы</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700">Активность</label>
              <select
                value={formData.activity_level}
                onChange={(e) => {
                  const newAct = e.target.value as any;
                  updateFormDataAndRecalculate({ activity_level: newAct });
                }}
                className="w-full p-2 border border-slate-200 rounded-xl text-xs font-semibold mt-1 bg-white"
              >
                <option value="sedentary">Сидячий образ</option>
                <option value="light">Легкая (1-2 трен.)</option>
                <option value="moderate">Умеренная (3-4 трен.)</option>
                <option value="high">Высокая (5+ трен.)</option>
              </select>
            </div>
          </div>

          {/* Rate of Weight Loss Slider Block (for lose goal) */}
          {formData.goal === 'lose' && (
            <div className="bg-orange-50/80 border border-orange-200/80 p-3.5 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
                  <span>🔥 Желаемый темп похудения</span>
                </span>
                <span className="text-xs font-extrabold bg-orange-500 text-white px-2 py-0.5 rounded-lg shadow-sm">
                  {(Number(formData.weekly_loss_rate_kg) || 0.6).toFixed(1)} кг / нед.
                </span>
              </div>

              {/* Range Slider 0.4 - 1.2 kg/week with 0.2 step */}
              <div className="pt-1 px-1">
                <input
                  type="range"
                  min="0.4"
                  max="1.2"
                  step="0.2"
                  value={Number(formData.weekly_loss_rate_kg) || 0.6}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0.6;
                    updateFormDataAndRecalculate({ weekly_loss_rate_kg: val });
                  }}
                  className="w-full accent-orange-500 cursor-pointer h-2 bg-orange-200 rounded-lg appearance-none"
                />
              </div>

              {/* 3 Signatures under the slider */}
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-600 pt-0.5 px-0.5">
                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 0.4 })}
                  className={`transition-colors text-left ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) <= 0.6 ? 'text-orange-600 font-extrabold' : 'text-slate-500 hover:text-orange-500'
                  }`}
                >
                  Медленно
                  <span className="text-[9px] font-normal block text-slate-400">0.4 - 0.6 кг/нед</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 0.8 })}
                  className={`transition-colors text-center ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) === 0.8 ? 'text-orange-600 font-extrabold' : 'text-slate-500 hover:text-orange-500'
                  }`}
                >
                  Сбалансированно
                  <span className="text-[9px] font-normal block text-slate-400">0.8 кг/нед</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 1.2 })}
                  className={`transition-colors text-right ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) >= 1.0 ? 'text-orange-600 font-extrabold' : 'text-slate-500 hover:text-orange-500'
                  }`}
                >
                  Быстро
                  <span className="text-[9px] font-normal block text-slate-400">1.0 - 1.2 кг/нед</span>
                </button>
              </div>
            </div>
          )}

          {/* Recalculate KBZhU action button */}
          <button
            type="button"
            onClick={handleRecalculate}
            className="w-full py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
          >
            <Calculator className="w-3.5 h-3.5 text-amber-600" />
            <span>Рассчитать КБЖУ по формуле</span>
          </button>

          {/* Target Calories & Water */}
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-slate-800">Норма калорий (ккал)</label>
              <input
                type="number"
                min="1" required value={formData.target_calories || ''}
                onChange={(e) => setFormData({ ...formData, target_calories: parseInt(e.target.value, 10) || 0 })}
                className="w-24 text-right p-1.5 font-bold border border-slate-200 rounded-xl text-xs bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-bold">
              <label>Шагов в день<input className="w-full bg-white border border-slate-200 rounded-xl p-2" type="number" min="1" required value={formData.daily_steps || ''} onChange={e=>setFormData({...formData,daily_steps:Number(e.target.value)})}/></label>
              <label>Вода (мл)<input className="w-full bg-white border border-slate-200 rounded-xl p-2" type="number" min="1" required value={formData.water_ml || ''} onChange={e=>setFormData({...formData,water_ml:Number(e.target.value)})}/></label>
            </div>
            {/* Macros */}
            <div className="grid grid-cols-4 gap-1.5 text-center text-xs pt-1">
              <div>
                <span className="text-[9px] text-slate-400 font-semibold">Белки (г)</span>
                <input
                  type="number"
                  min="0" value={formData.macros.proteins_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, proteins_g: parseInt(e.target.value, 10) || 0 }
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 rounded-lg text-xs bg-white font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 font-semibold">Жиры (г)</span>
                <input
                  type="number"
                  min="0" value={formData.macros.fats_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fats_g: parseInt(e.target.value, 10) || 0 }
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 rounded-lg text-xs bg-white font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 font-semibold">Углеводы</span>
                <input
                  type="number"
                  min="0" value={formData.macros.carbs_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, carbs_g: parseInt(e.target.value, 10) || 0 }
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 rounded-lg text-xs bg-white font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 font-semibold">Клетчатка</span>
                <input
                  type="number"
                  min="0" value={formData.macros.fiber_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fiber_g: parseInt(e.target.value, 10) || 0 }
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 rounded-lg text-xs bg-white font-bold"
                />
              </div>
            </div>
          </div>

          {/* AI Regenerate plan button */}
          <button
            type="button"
            onClick={handleGenerateAi}
            disabled={isGenerating}
            className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold text-xs rounded-2xl shadow-md shadow-orange-500/20 flex items-center justify-center gap-2"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : 'text-yellow-200'}`} />
            <span>{isGenerating ? 'Перерасчет нормативов ИИ...' : 'Авторасчет КБЖУ и плана через Gemini'}</span>
          </button>

          {/* Save Profile Button */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="submit"
              className="py-3 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-2xl shadow-md flex items-center justify-center gap-1.5 active:scale-98 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>Сохранить</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="py-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 active:scale-98 transition-all"
              >
                <X className="w-4 h-4 text-rose-600" />
                <span>Выйти из аккаунта</span>
              </button>
            )}
          </div>
        </form>
        <div className="flex justify-between gap-2 mt-4 text-xs text-slate-600 underline">
          <button onClick={onBackup}>Скачать дневник JSON</button>
          <button onClick={onSupabase}>Экспорт в Supabase</button>
        </div>
      </div>
    </div>
  );
};
