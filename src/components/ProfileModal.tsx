import { enableTelegram, disableTelegram, telegramEnabled } from '../lib/telegram';
import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Sparkles,
  Save,
  X,
  Calculator,
  Moon,
  Sun,
  Palette,
  Database,
  RefreshCw,
  Check,
  Timer,
  Sliders,
  Minus,
  Plus,
} from 'lucide-react';
import { UserProfile } from '../types';
import { calculateKbzhu, saveProfile } from '../lib/storage';
import { generateScheduleForProfile } from '../lib/workoutSchedule';
import { getSupabaseConfig } from '../lib/supabase';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  currentUserEmail?: string | null;
  onSaveProfile: (profile: UserProfile) => void;
  onGenerateAiPlan: (profile: UserProfile) => void;
  onSwitchAccount?: (email: string) => void;
  onLogout?: () => void;
  onOpenSupabase?: () => void;
  onSyncNow?: () => Promise<boolean>;
  isGenerating: boolean;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  currentUserEmail,
  onSaveProfile,
  onGenerateAiPlan,
  onSwitchAccount,
  onLogout,
  onOpenSupabase,
  onSyncNow,
  isGenerating,
}) => {
  const { url } = getSupabaseConfig();
  const isSupabaseConnected = Boolean(url);

  const [telegramOn, setTelegramOn] = useState(telegramEnabled);
  const [sendingTest, setSendingTest] = useState(false);
  const [telegramNotice, setTelegramNotice] = useState('');
  useEffect(() => {
    if (isOpen) {
      setTelegramOn(telegramEnabled());
      setTelegramNotice('');
    }
  }, [isOpen]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);

  const [formData, setFormData] = useState<UserProfile>(() => ({
    ...profile,
    target_weight_kg:
      profile.target_weight_kg !== undefined
        ? Number(profile.target_weight_kg)
        : Number(profile.weight_kg) > 50
          ? Number(profile.weight_kg) - 5
          : 65,
    weekly_loss_rate_kg: Number(profile.weekly_loss_rate_kg) || 0.6,
    target_calories: Number(profile.target_calories) || 2000,
    macros: profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 },
  }));

  const [rawAge, setRawAge] = useState<string>(String(profile.age ?? 25));
  const [rawWeight, setRawWeight] = useState<string>(String(profile.weight_kg ?? 70));
  const [rawTargetWeight, setRawTargetWeight] = useState<string>(String(profile.target_weight_kg ?? 65));
  const [rawHeight, setRawHeight] = useState<string>(String(profile.height_cm ?? 175));

  // Initialize form data when modal opens or when target user changes
  const prevIsOpenRef = useRef(false);
  const prevUserKeyRef = useRef<string>('');
  useEffect(() => {
    const currentUserKey = `${currentUserEmail || 'anon'}_${profile.id || 'id'}_${profile.updated_at || '0'}`;
    if (isOpen && (!prevIsOpenRef.current || prevUserKeyRef.current !== currentUserKey)) {
      setFormData({
        ...profile,
        target_weight_kg:
          profile.target_weight_kg !== undefined
            ? Number(profile.target_weight_kg)
            : Number(profile.weight_kg) > 50
              ? Number(profile.weight_kg) - 5
              : 65,
        weekly_loss_rate_kg: Number(profile.weekly_loss_rate_kg) || 0.6,
        target_calories: Number(profile.target_calories) || 2000,
        macros: profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 },
      });
      setRawAge(String(profile.age ?? 25));
      setRawWeight(String(profile.weight_kg ?? 70));
      setRawTargetWeight(
        String(
          profile.target_weight_kg ?? (Number(profile.weight_kg) > 50 ? Number(profile.weight_kg) - 5 : 65),
        ),
      );
      setRawHeight(String(profile.height_cm ?? 175));
      prevUserKeyRef.current = currentUserKey;
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, profile, currentUserEmail]);

  useEffect(() => {
    if (!isOpen) return;
    document.documentElement.classList.toggle(
      'dark',
      formData.is_dark_mode ?? window.Telegram?.WebApp?.colorScheme === 'dark',
    );
  }, [formData.is_dark_mode, isOpen]);

  if (!isOpen) return null;

  const updateFormDataAndRecalculate = (overrides: Partial<UserProfile>) => {
    setFormData((prev) => {
      const updated = { ...prev, ...overrides };
      const currentW =
        overrides.weight_kg !== undefined ? Number(overrides.weight_kg) : Number(updated.weight_kg) || 70;
      const targetW =
        overrides.target_weight_kg !== undefined
          ? Number(overrides.target_weight_kg)
          : Number(updated.target_weight_kg) || currentW;
      const currentAge = overrides.age !== undefined ? Number(overrides.age) : Number(updated.age) || 25;
      const currentHeight =
        overrides.height_cm !== undefined ? Number(overrides.height_cm) : Number(updated.height_cm) || 175;
      const currentGender = overrides.gender !== undefined ? overrides.gender : updated.gender || 'male';
      const currentAct =
        overrides.activity_level !== undefined
          ? overrides.activity_level
          : updated.activity_level || 'moderate';
      const currentGoal = overrides.goal !== undefined ? overrides.goal : updated.goal || 'lose';
      const currentRate =
        overrides.weekly_loss_rate_kg !== undefined
          ? Number(overrides.weekly_loss_rate_kg)
          : Number(updated.weekly_loss_rate_kg) || 0.6;

      const calc = calculateKbzhu(
        currentAge,
        currentGender,
        currentW,
        currentHeight,
        currentAct,
        currentGoal,
        currentRate,
      );

      const newPlan = generateScheduleForProfile({
        ...updated,
        age: currentAge,
        gender: currentGender,
        weight_kg: currentW,
        target_weight_kg: targetW,
        height_cm: currentHeight,
        activity_level: currentAct,
        goal: currentGoal,
      });

      return {
        ...updated,
        age: currentAge,
        gender: currentGender,
        weight_kg: currentW,
        target_weight_kg: targetW,
        height_cm: currentHeight,
        activity_level: currentAct,
        goal: currentGoal,
        weekly_loss_rate_kg: currentRate,
        target_calories: calc.target_calories,
        macros: calc.macros,
        water_ml: calc.water_ml,
        workout_plan: newPlan,
      };
    });
  };

  const handleRecalculate = () => {
    updateFormDataAndRecalculate({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalAge = parseInt(rawAge, 10) || formData.age || 25;
    const finalWeight = parseFloat(rawWeight) || formData.weight_kg || 70;
    const finalTargetWeight = parseFloat(rawTargetWeight) || formData.target_weight_kg || finalWeight;
    const finalHeight = parseInt(rawHeight, 10) || formData.height_cm || 175;

    const calc = calculateKbzhu(
      finalAge,
      formData.gender || 'male',
      finalWeight,
      finalHeight,
      formData.activity_level || 'moderate',
      formData.goal || 'lose',
      Number(formData.weekly_loss_rate_kg) || 0.6,
    );

    const finalProfile: UserProfile = {
      ...formData,
      age: finalAge,
      gender: formData.gender || 'male',
      weight_kg: finalWeight,
      target_weight_kg: finalTargetWeight,
      height_cm: finalHeight,
      activity_level: formData.activity_level || 'moderate',
      goal: formData.goal || 'lose',
      weekly_loss_rate_kg: Number(formData.weekly_loss_rate_kg) || 0.6,
      target_calories: Number(formData.target_calories) || calc.target_calories,
      macros: formData.macros || calc.macros,
      water_ml: Number(formData.water_ml) || calc.water_ml,
      daily_steps: Number(formData.daily_steps) || profile.daily_steps || 10000,
      updated_at: Date.now(),
    };

    saveProfile(finalProfile, currentUserEmail || undefined);
    onSaveProfile(finalProfile);
    onClose();
  };

  const handleGenerateAi = () => {
    onGenerateAiPlan(formData);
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
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950 text-orange-500 dark:text-orange-400 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Профиль и Цели CalZen</h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Параметры и расчет КБЖУ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Info & Logout Card */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-3.5 rounded-2xl border border-slate-800 shadow-sm mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center font-bold text-sm">
                {currentUserEmail ? currentUserEmail.charAt(0).toUpperCase() : 'U'}
              </div>
              <div>
                <div className="font-extrabold text-xs text-white">{profile.name || 'Пользователь'}</div>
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

        {/* Supabase Cloud Database Sync Card */}
        <div className="bg-emerald-50/90 dark:bg-emerald-950/40 p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 mb-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Database className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-extrabold text-xs text-emerald-950 dark:text-emerald-200 truncate">
                    База данных Supabase
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      isSupabaseConnected
                        ? 'bg-emerald-500 text-white border-emerald-600'
                        : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    }`}
                  >
                    {isSupabaseConnected ? 'Настроена' : 'Не подключена'}
                  </span>
                </div>
                <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-tight">
                  Автоматическая синхронизация профиля и калорий на всех устройствах
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-emerald-200/50 dark:border-emerald-800/50">
            {onSyncNow && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={async () => {
                  setIsSyncing(true);
                  setSyncSuccess(false);
                  try {
                    if (!(await onSyncNow())) {
                      alert('Не удалось синхронизировать данные. Проверьте статус CalZen.');
                      return;
                    }
                    setSyncSuccess(true);
                    setTimeout(() => setSyncSuccess(false), 2500);
                  } catch (e) {
                    console.error('Manual sync failed:', e);
                  } finally {
                    setIsSyncing(false);
                  }
                }}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95 flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? 'Синхронизируем...'
                    : syncSuccess
                      ? 'Синхронизировано!'
                      : 'Синхронизировать сейчас'}
                </span>
                {syncSuccess && <Check className="w-3.5 h-3.5 text-emerald-200" />}
              </button>
            )}

            {onOpenSupabase && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSupabase();
                }}
                className="px-3 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shrink-0"
              >
                Настройки
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name & Gender */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Имя</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-1 focus:outline-none focus:border-orange-500"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Пол</label>
              <select
                value={formData.gender}
                onChange={(e) => {
                  const newGender = e.target.value as 'male' | 'female';
                  updateFormDataAndRecalculate({ gender: newGender });
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-1 focus:outline-none focus:border-orange-500"
              >
                <option
                  value="male"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Мужской
                </option>
                <option
                  value="female"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Женский
                </option>
              </select>
            </div>
          </div>

          {/* Age, Weight, Target Weight, Height */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Возраст</label>
              <input
                type="number"
                value={rawAge}
                onChange={(e) => {
                  const str = e.target.value;
                  setRawAge(str);
                  if (str !== '') {
                    const num = parseInt(str, 10);
                    if (!isNaN(num)) updateFormDataAndRecalculate({ age: num });
                  }
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-0.5 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                Текущий вес (кг)
              </label>
              <input
                type="number"
                step="0.1"
                value={rawWeight}
                onChange={(e) => {
                  const str = e.target.value;
                  setRawWeight(str);
                  if (str !== '') {
                    const num = parseFloat(str);
                    if (!isNaN(num)) updateFormDataAndRecalculate({ weight_kg: num });
                  }
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-0.5 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                <span>🎯 Желаемый (кг)</span>
              </label>
              <input
                type="number"
                step="0.1"
                value={rawTargetWeight}
                onChange={(e) => {
                  const str = e.target.value;
                  setRawTargetWeight(str);
                  if (str !== '') {
                    const num = parseFloat(str);
                    if (!isNaN(num)) updateFormDataAndRecalculate({ target_weight_kg: num });
                  }
                }}
                className="w-full p-2 border-2 border-orange-200 dark:border-orange-800 focus:border-orange-500 rounded-xl text-xs font-bold mt-0.5 bg-orange-50/30 dark:bg-orange-950/50 text-orange-950 dark:text-orange-200"
                placeholder="70"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Рост (см)</label>
              <input
                type="number"
                value={rawHeight}
                onChange={(e) => {
                  const str = e.target.value;
                  setRawHeight(str);
                  if (str !== '') {
                    const num = parseInt(str, 10);
                    if (!isNaN(num)) updateFormDataAndRecalculate({ height_cm: num });
                  }
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-0.5 focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Goal Projection Forecast Box */}
          <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100/60 dark:from-orange-950/40 dark:via-amber-950/30 dark:to-orange-900/30 p-3.5 rounded-2xl border border-orange-200/80 dark:border-orange-800/60 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-950 dark:text-orange-200">
                <span>📅</span>
                <span>Прогноз достижения цели</span>
              </div>
              <span className="text-[10px] font-bold bg-orange-500 text-white px-2 py-0.5 rounded-full">
                {isLosing
                  ? `-${weightDiff.toFixed(1)} кг`
                  : isGaining
                    ? `+${weightDiff.toFixed(1)} кг`
                    : 'Цель достигнута'}
              </span>
            </div>

            {weightDiff > 0.1 ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-2 rounded-xl border border-orange-100 dark:border-orange-900/50">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">
                      Ориентировочно
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100 text-xs">
                      {estimatedWeeks} недель
                    </span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 block">
                      (~{(estimatedWeeks / 4.33).toFixed(1)} мес.)
                    </span>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-2 rounded-xl border border-orange-100 dark:border-orange-900/50">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block">
                      Дата цели
                    </span>
                    <span className="font-extrabold text-orange-600 dark:text-orange-400 text-xs block mt-0.5">
                      {formattedTargetDate}
                    </span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 block">
                      Темп: {ratePerWeek} кг/нед
                    </span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 p-2 rounded-xl border border-orange-100/70 dark:border-orange-900/40 leading-relaxed font-medium">
                  {isLosing ? (
                    <span>
                      Чтобы сбросить{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        {weightDiff.toFixed(1)} кг
                      </strong>{' '}
                      (с {currentWeight} до {targetWeight} кг) при темпе{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        {ratePerWeek} кг/нед
                      </strong>
                      , потребуется около{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        {estimatedWeeks} недель
                      </strong>
                      .
                    </span>
                  ) : (
                    <span>
                      Чтобы набрать{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        {weightDiff.toFixed(1)} кг
                      </strong>{' '}
                      (с {currentWeight} до {targetWeight} кг) при темпе{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        0.4 кг/нед
                      </strong>
                      , потребуется около{' '}
                      <strong className="text-orange-900 dark:text-orange-300 font-extrabold">
                        {estimatedWeeks} недель
                      </strong>
                      .
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-2 rounded-xl border border-emerald-200 dark:border-emerald-800/80">
                🎉 Текущий вес совпадает с вашей целью! Режим: Поддержание формы.
              </div>
            )}
          </div>

          {/* Goal & Activity */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Цель</label>
              <select
                value={formData.goal}
                onChange={(e) => {
                  const newGoal = e.target.value as any;
                  updateFormDataAndRecalculate({ goal: newGoal });
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-1 focus:outline-none focus:border-orange-500"
              >
                <option
                  value="lose"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Похудение / Рельеф
                </option>
                <option
                  value="maintain"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Поддержание формы
                </option>
                <option
                  value="gain"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Набор массы
                </option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Активность</label>
              <select
                value={formData.activity_level}
                onChange={(e) => {
                  const newAct = e.target.value as any;
                  updateFormDataAndRecalculate({ activity_level: newAct });
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-1 focus:outline-none focus:border-orange-500"
              >
                <option
                  value="sedentary"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Сидячий образ
                </option>
                <option
                  value="light"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Легкая (1-2 трен.)
                </option>
                <option
                  value="moderate"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Умеренная (3-4 трен.)
                </option>
                <option
                  value="high"
                  className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  Высокая (5+ трен.)
                </option>
              </select>
            </div>
          </div>

          {/* Rate of Weight Loss Slider Block (for lose goal) */}
          {formData.goal === 'lose' && (
            <div className="bg-orange-50/80 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 p-3.5 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-orange-950 dark:text-orange-200 flex items-center gap-1.5">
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
                  className="w-full accent-orange-500 cursor-pointer h-2 bg-orange-200 dark:bg-orange-900 rounded-lg appearance-none"
                />
              </div>

              {/* 3 Signatures under the slider */}
              <div className="flex justify-between items-center text-[10px] font-bold text-slate-600 dark:text-slate-400 pt-0.5 px-0.5">
                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 0.4 })}
                  className={`transition-colors text-left ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) <= 0.6
                      ? 'text-orange-600 dark:text-orange-400 font-extrabold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-orange-500'
                  }`}
                >
                  Медленно
                  <span className="text-[9px] font-normal block text-slate-400 dark:text-slate-500">
                    0.4 - 0.6 кг/нед
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 0.8 })}
                  className={`transition-colors text-center ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) === 0.8
                      ? 'text-orange-600 dark:text-orange-400 font-extrabold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-orange-500'
                  }`}
                >
                  Сбалансированно
                  <span className="text-[9px] font-normal block text-slate-400 dark:text-slate-500">
                    0.8 кг/нед
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: 1.2 })}
                  className={`transition-colors text-right ${
                    (Number(formData.weekly_loss_rate_kg) || 0.6) >= 1.0
                      ? 'text-orange-600 dark:text-orange-400 font-extrabold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-orange-500'
                  }`}
                >
                  Быстро
                  <span className="text-[9px] font-normal block text-slate-400 dark:text-slate-500">
                    1.0 - 1.2 кг/нед
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Recalculate KBZhU action button */}
          <button
            type="button"
            onClick={handleRecalculate}
            className="w-full py-2 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/80 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
          >
            <Calculator className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Рассчитать КБЖУ по формуле</span>
          </button>

          {/* Target Calories & Water */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Норма калорий (ккал)
              </label>
              <input
                type="number"
                value={formData.target_calories}
                onChange={(e) =>
                  setFormData({ ...formData, target_calories: parseInt(e.target.value, 10) || 2000 })
                }
                className="w-24 text-right p-1.5 font-bold border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            {(['water_ml', 'daily_steps'] as const).map((key) => (
              <label key={key} className="flex items-center justify-between text-xs font-bold">
                {key === 'water_ml' ? 'Вода за день (мл)' : 'Шаги за день'}
                <input
                  className="w-24 rounded-xl border p-1.5 text-right"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={formData[key] ?? ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      [key]: e.target.value ? Math.max(1, Math.round(Number(e.target.value))) : undefined,
                    })
                  }
                />
              </label>
            ))}
            {/* Macros */}
            <div className="grid grid-cols-4 gap-1.5 text-center text-xs pt-1">
              <div>
                <span className="text-[9px] text-slate-400 dark:text-slate-400 font-semibold">Белки (г)</span>
                <input
                  type="number"
                  value={formData.macros.proteins_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, proteins_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 dark:text-slate-400 font-semibold">Жиры (г)</span>
                <input
                  type="number"
                  value={formData.macros.fats_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fats_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 dark:text-slate-400 font-semibold">Углеводы</span>
                <input
                  type="number"
                  value={formData.macros.carbs_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, carbs_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </div>
              <div>
                <span className="text-[9px] text-slate-400 dark:text-slate-400 font-semibold">Клетчатка</span>
                <input
                  type="number"
                  value={formData.macros.fiber_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fiber_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </div>
            </div>
          </div>

          {/* Fasting Plan Preference & Target Hours */}
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 space-y-3 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Timer className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Интервальное голодание
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Схема и цель голодания (часы)
                  </p>
                </div>
              </div>
              {(() => {
                const planVal = formData.preferred_fasting_plan || '16:8';
                const parts = planVal.split(':').map((n: string) => parseInt(n.trim(), 10));
                const h = parts[0] || parseInt(planVal.replace(/\D/g, ''), 10) || 16;
                return (
                  <span className="text-xs font-mono font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                    {h}ч / {Math.max(0, 24 - h)}ч
                  </span>
                );
              })()}
            </div>

            {/* Presets Row */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: '16:8', label: '16:8' },
                { id: '14:10', label: '14:10' },
                { id: '18:6', label: '18:6' },
                { id: '20:4', label: '20:4' },
              ].map((preset) => {
                const isSelected = (formData.preferred_fasting_plan || '16:8') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, preferred_fasting_plan: preset.id }))}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:border-indigo-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Target Hours Custom Adjustment Slider & Stepper */}
            {(() => {
              const planVal = formData.preferred_fasting_plan || '16:8';
              const parts = planVal.split(':').map((n: string) => parseInt(n.trim(), 10));
              const currentHours = parts[0] || parseInt(planVal.replace(/\D/g, ''), 10) || 16;

              const setHours = (newH: number) => {
                const clamped = Math.max(8, Math.min(24, newH));
                const eating = Math.max(0, 24 - clamped);
                setFormData((prev) => ({ ...prev, preferred_fasting_plan: `${clamped}:${eating}` }));
              };

              return (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/60">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    <span className="flex items-center gap-1">
                      <Sliders className="w-3 h-3 text-indigo-500" />
                      Точная цель голодания:
                    </span>
                    <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                      {currentHours} часов (окно питания: {Math.max(0, 24 - currentHours)} ч)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHours(currentHours - 1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:border-indigo-400 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-xs transition-colors"
                      title="Уменьшить на 1 час"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="range"
                      min={8}
                      max={24}
                      step={1}
                      value={currentHours}
                      onChange={(e) => setHours(parseInt(e.target.value, 10))}
                      className="flex-1 accent-indigo-500 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg"
                    />

                    <button
                      type="button"
                      onClick={() => setHours(currentHours + 1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:border-indigo-400 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-xs transition-colors"
                      title="Увеличить на 1 час"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Telegram Bot Notification Card */}
          <div className="bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-950/40 dark:to-blue-950/40 p-3.5 rounded-2xl border border-sky-200/90 dark:border-sky-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  ✈️
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Уведомления в Telegram
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Напоминания действуют только для этого запуска Mini App. При включении бот отправит
                    тестовое сообщение.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <a
                href="https://t.me/fitai_67Bot/fitai"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-xs text-center"
              >
                <span>Открыть @fitai_67Bot</span>
              </a>

              {currentUserEmail !== 'demo' && (
                <button
                  type="button"
                  disabled={sendingTest}
                  className="px-3 py-2 bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 rounded-xl text-xs font-semibold"
                  onClick={async () => {
                    if (telegramEnabled()) {
                      disableTelegram();
                      setTelegramOn(false);
                      setTelegramNotice('Напоминания отключены.');
                      return;
                    }
                    setSendingTest(true);
                    const ok = await enableTelegram();
                    setSendingTest(false);
                    setTelegramOn(ok);
                    setTelegramNotice(
                      ok
                        ? 'Тестовое сообщение отправлено.'
                        : 'Откройте Mini App заново и проверьте доступ бота.',
                    );
                  }}
                >
                  {sendingTest ? 'Проверяем…' : telegramOn ? 'Отключить' : 'Включить и проверить'}
                </button>
              )}
            </div>
            {telegramNotice && (
              <p className="text-xs" role="status">
                {telegramNotice}
              </p>
            )}
          </div>

          {/* Dark Mode Toggle Card */}
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 flex items-center justify-between transition-colors">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                {formData.is_dark_mode ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Тёмная тема оформления
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Комфортный ночной режим интерфейса
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.is_dark_mode ?? window.Telegram?.WebApp?.colorScheme === 'dark'}
                onChange={(e) => {
                  const val = e.target.checked;
                  setFormData((prev) => ({ ...prev, is_dark_mode: val }));
                  if (val) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:after:border-slate-600 peer-checked:bg-orange-500"></div>
            </label>
          </div>

          {/* AI Regenerate plan button */}
          <button
            type="button"
            onClick={handleGenerateAi}
            disabled={isGenerating}
            className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold text-xs rounded-2xl shadow-md shadow-orange-500/20 flex items-center justify-center gap-2"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : 'text-yellow-200'}`} />
            <span>
              {isGenerating ? 'Перерасчет нормативов ИИ...' : 'Авторасчет КБЖУ и плана через Gemini'}
            </span>
          </button>

          {/* Save Profile Button */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="submit"
              className="py-3 bg-slate-900 hover:bg-black dark:bg-orange-500 dark:hover:bg-orange-600 text-white font-bold text-xs rounded-2xl shadow-md flex items-center justify-center gap-1.5 active:scale-98 transition-all"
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
                className="py-3 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/80 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 active:scale-98 transition-all"
              >
                <X className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Выйти из аккаунта</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
