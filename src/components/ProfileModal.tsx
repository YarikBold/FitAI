import { macroTargets } from '../lib/nutrition';
import { Choice } from './Choice';
import { NotificationBanner } from './NotificationBanner';
import { ReminderSettings, type ScheduleHandle } from './ReminderSettings';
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
  Minus,
  Plus,
} from 'lucide-react';
import { UserProfile } from '../types';
import { calculateKbzhu, saveProfile } from '../lib/storage';
import { generateScheduleForProfile } from '../lib/workoutSchedule';
import { getSupabaseConfig } from '../lib/supabase';
import { miniAppLink } from '../lib/miniApp';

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

  const scheduleRef = useRef<ScheduleHandle>(null);
  const [hasBot, setHasBot] = useState<boolean>();
  const [cloud, setCloud] = useState(false);
  const inMiniApp = Boolean(window.Telegram?.WebApp?.initData);
  useEffect(() => {
    if (!isOpen || !inMiniApp || currentUserEmail === 'demo') return;
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          setHasBot(data.telegramNotifications);
          setCloud(data.telegramSchedule === true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setHasBot(false);
      });
    return () => controller.abort();
  }, [isOpen, inMiniApp, currentUserEmail]);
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
      if (overrides.target_weight_kg !== undefined && Object.keys(overrides).length === 1)
        return { ...prev, ...overrides };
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

      if (
        currentAge < 18 ||
        currentAge > 110 ||
        currentW < 30 ||
        currentW > 400 ||
        currentHeight < 100 ||
        currentHeight > 250
      )
        return updated;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleRef.current && !(await scheduleRef.current.save())) return;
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

  const handleGenerateAi = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.form?.reportValidity()) return;
    onGenerateAiPlan(formData);
  };

  // Target weight calculation math
  const currentWeight = Number(formData.weight_kg) || 70;
  const targetWeight = Number(formData.target_weight_kg) || currentWeight;
  const weightDiff = Math.abs(currentWeight - targetWeight);
  const isLosing = targetWeight < currentWeight - 0.1;
  const isGaining = targetWeight > currentWeight + 0.1;
  const ratePerWeek = Number(formData.weekly_loss_rate_kg) || 0.6;

  const estimate = calculateKbzhu(
    formData.age,
    formData.gender,
    currentWeight,
    formData.height_cm,
    formData.activity_level,
    formData.goal,
    ratePerWeek,
  );
  const energy = 4 * (formData.macros.proteins_g + formData.macros.carbs_g) + 9 * formData.macros.fats_g;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fit-profile w-full max-w-md overflow-y-auto shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Профиль и цели"
      >
        {/* Header */}
        <div className="fit-profile-head fit-between">
          <div className="flex items-center gap-2">
            <div className="fit-tag">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold">Профиль и цели</h2>
            </div>
          </div>
          <button onClick={onClose} className="fit-quiet rounded-full" aria-label="Закрыть профиль">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Info & Logout Card */}
        <div className="fit-account">
          <div className="fit-between flex-wrap gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center font-bold text-sm">
                {currentUserEmail ? currentUserEmail.charAt(0).toUpperCase() : 'U'}
              </div>
              <div>
                <div className="font-extrabold text-xs text-white">{profile.name || 'Пользователь'}</div>
                <div className="text-xs text-emerald-100">{currentUserEmail || 'Не авторизован'}</div>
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
        <div className="fit-block mb-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Database className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold">Синхронизация</span>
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
                <p>Профиль и дневник на всех устройствах</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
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
                className="fit-quiet flex-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing ? 'Синхронизируем...' : syncSuccess ? 'Синхронизировано!' : 'Синхронизировать'}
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
                className="fit-quiet"
              >
                Настройки
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name & Gender */}
          <h3>Личные данные</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fit-name" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Имя
              </label>
              <input
                id="fit-name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs font-semibold mt-1 focus:outline-none focus:border-orange-500"
                required
              />
            </div>
            <div>
              <label
                htmlFor="fit-gender"
                className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
              >
                Пол
              </label>
              <Choice
                aria-label="Пол"
                id="fit-gender"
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
              </Choice>
            </div>
          </div>

          {/* Age, Weight, Target Weight, Height */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fit-age" className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                Возраст
              </label>
              <input
                id="fit-age"
                required
                min={18}
                max={110}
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
              <label
                htmlFor="fit-weight"
                className="text-[10px] font-bold text-slate-500 dark:text-slate-400"
              >
                Текущий вес (кг)
              </label>
              <input
                id="fit-weight"
                required
                min={30}
                max={400}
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
              <label
                htmlFor="fit-target"
                className="text-[10px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5"
              >
                <span>Цель по весу (кг)</span>
              </label>
              <input
                id="fit-target"
                required
                min={30}
                max={400}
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
              <label
                htmlFor="fit-height"
                className="text-[10px] font-bold text-slate-500 dark:text-slate-400"
              >
                Рост (см)
              </label>
              <input
                id="fit-height"
                required
                min={100}
                max={250}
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

          <section className="fit-projection">
            <div className="fit-between gap-1 flex-wrap">
              <h3>Цель по весу</h3>
              <strong>
                {isLosing || isGaining
                  ? (isLosing ? '−' : '+') +
                    weightDiff.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) +
                    ' кг'
                  : 'Цель достигнута'}
              </strong>
            </div>
            <p>
              С {currentWeight.toLocaleString('ru-RU')} до {targetWeight.toLocaleString('ru-RU')} кг
            </p>
          </section>

          {/* Goal & Activity */}
          <div className="fit-targets grid gap-3">
            <div>
              <label htmlFor="fit-goal" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Цель
              </label>
              <Choice
                aria-label="Цель"
                id="fit-goal"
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
              </Choice>
            </div>
            <div>
              <label
                htmlFor="fit-activity"
                className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
              >
                Активность
              </label>
              <Choice
                aria-label="Активность"
                id="fit-activity"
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
                  Высокая (5–7 трен.)
                </option>
                <option value="extreme">Очень высокая (тяжёлый труд и тренировки)</option>
              </Choice>
            </div>
          </div>

          {/* Rate of Weight Loss Slider Block (for lose goal) */}
          {formData.goal === 'lose' && (
            <section className="fit-block">
              <div className="fit-between gap-1 flex-wrap">
                <h3>Темп похудения</h3>
                <span className="fit-tag">{ratePerWeek.toLocaleString('ru-RU')} кг/нед.</span>
              </div>
              <div>
                <input
                  type="range"
                  min="0.2"
                  max="1.2"
                  step="0.2"
                  value={Number(formData.weekly_loss_rate_kg) || 0.6}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0.6;
                    updateFormDataAndRecalculate({ weekly_loss_rate_kg: val });
                  }}
                  className="w-full"
                  aria-label="Темп похудения"
                />
              </div>

              <div className="grid grid-cols-3 gap-1">
                {[0.2, 0.4, 0.6].map((rate) => (
                  <button
                    type="button"
                    className="fit-place"
                    key={rate}
                    aria-pressed={rate === ratePerWeek}
                    onClick={() => updateFormDataAndRecalculate({ weekly_loss_rate_kg: rate })}
                  >
                    {rate.toLocaleString('ru-RU')} кг
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="fit-block nutrition-preview" aria-live="polite">
            <h3>Расчёт для взрослых</h3>
            {Number(rawAge) >= 18 &&
            Number(rawAge) <= 110 &&
            Number(rawHeight) >= 100 &&
            Number(rawHeight) <= 250 &&
            Number(rawWeight) >= 30 &&
            Number(rawWeight) <= 400 ? (
              <>
                <p>Основной обмен по Миффлину — Сан-Жеору ≈ {estimate.bmr} ккал</p>
                <p>С учётом активности ≈ {estimate.maintenance} ккал</p>
                <strong key={estimate.target_calories}>{estimate.target_calories} ккал в день</strong>
                <p>
                  {estimate.adjustment < 0 ? 'Дефицит' : estimate.adjustment > 0 ? 'Профицит' : 'Поддержание'}{' '}
                  {Math.abs(estimate.adjustment) || ''} {estimate.adjustment !== 0 && 'ккал'}
                </p>
                {estimate.limited && (
                  <p>
                    Темп ограничен. Дефицит не превышает 20% расхода и не снижает цель ниже{' '}
                    {formData.gender === 'male' ? 1500 : 1200} ккал. Фактический темп может быть ниже
                    выбранного.
                  </p>
                )}
                {estimate.target_calories !== formData.target_calories && (
                  <p>
                    Сейчас задана другая цель. Нажмите «Рассчитать КБЖУ по формуле», чтобы применить расчёт.
                  </p>
                )}
                {Math.abs(energy - formData.target_calories) > 10 && (
                  <p>Проверьте БЖУ. Вместе они дают {energy} ккал.</p>
                )}
              </>
            ) : (
              <p>Укажите возраст от 18 лет, рост и вес.</p>
            )}
          </section>
          {/* Recalculate KBZhU action button */}
          <button type="button" onClick={handleRecalculate} className="fit-quiet w-full">
            <Calculator className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Рассчитать КБЖУ по формуле</span>
          </button>

          {/* Target Calories & Water */}
          <div className="fit-block">
            <h3>Цели на день</h3>
            <div className="flex justify-between items-center">
              <label htmlFor="fit-calories" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Норма калорий (ккал)
              </label>
              <input
                id="fit-calories"
                required
                min={1}
                max={20000}
                type="number"
                value={formData.target_calories || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    target_calories: Number(e.target.value),
                    macros: macroTargets(Number(e.target.value), currentWeight, formData.gender),
                  })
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
            <div className="fit-nutrients grid gap-2 pt-1">
              <label>
                Белки (г)
                <input
                  type="number"
                  min={0}
                  value={formData.macros.proteins_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, proteins_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </label>
              <label>
                Жиры (г)
                <input
                  type="number"
                  min={0}
                  value={formData.macros.fats_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fats_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </label>
              <label>
                Углеводы (г)
                <input
                  type="number"
                  min={0}
                  value={formData.macros.carbs_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, carbs_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </label>
              <label>
                Клетчатка (г)
                <input
                  type="number"
                  min={0}
                  value={formData.macros.fiber_g}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      macros: { ...formData.macros, fiber_g: parseInt(e.target.value, 10) || 0 },
                    })
                  }
                  className="w-full text-center p-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold"
                />
              </label>
            </div>
          </div>

          {/* Fasting Plan Preference & Target Hours */}
          <div className="fit-block">
            <h3 className="flex items-center gap-2">
              <Timer size={18} />
              Интервальное голодание
            </h3>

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
                    aria-pressed={isSelected}
                    className="fit-place"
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
                <div>
                  <p>
                    Голодание {currentHours} ч · питание {Math.max(0, 24 - currentHours)} ч
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHours(currentHours - 1)}
                      className="fit-quiet"
                      disabled={currentHours <= 8}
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
                      className="min-w-0 flex-1"
                      aria-label="Часы голодания"
                    />

                    <button
                      type="button"
                      onClick={() => setHours(currentHours + 1)}
                      className="fit-quiet"
                      disabled={currentHours >= 24}
                      title="Увеличить на 1 час"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {!inMiniApp && <NotificationBanner />}
          {/* Telegram Bot Notification Card */}
          <div className="fit-block">
            <h3>Уведомления в Telegram</h3>
            {!inMiniApp ? (
              <>
                <p>Откройте FitAI из Telegram, чтобы настроить напоминания.</p>
                <a href={miniAppLink()} target="_blank" rel="noopener noreferrer" className="fit-quiet">
                  Открыть @fitai_67Bot
                </a>
              </>
            ) : currentUserEmail === 'demo' ? (
              <p>Для уведомлений войдите в свой аккаунт.</p>
            ) : hasBot === false ? (
              <p>Отправка напоминаний через бота пока не подключена.</p>
            ) : hasBot === undefined ? (
              <p>Проверяем подключение…</p>
            ) : (
              <ReminderSettings ref={scheduleRef} key={currentUserEmail} cloud={cloud} />
            )}
          </div>

          {/* Dark Mode Toggle Card */}
          <div className="fit-block flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="text-current">
                {formData.is_dark_mode ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </div>
              <div>
                <h3>Тёмная тема</h3>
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
            className="fit-quiet w-full"
          >
            <Sparkles className={isGenerating ? 'animate-spin' : ''} size={18} />
            <span>{isGenerating ? 'Рассчитываем план…' : 'Создать план тренировок с Gemini'}</span>
          </button>

          {/* Save Profile Button */}
          <div className="fit-save">
            <button type="submit" className="fit-primary w-full">
              <Save className="w-4 h-4" />
              <span>Сохранить</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
