import { useState } from 'react';
import { Lightbulb, Dumbbell, Check, RefreshCw, Clock, Flame, Pencil, Sparkles } from 'lucide-react';
import type { WorkoutLog } from '../types';
import { WorkoutRestTimer } from './WorkoutRestTimer';
import { useWorkout } from '../context/WorkoutContext';
import { getTodayString } from '../lib/storage';
import { DiaryEditor } from './DiaryEditor';
import { GlassSwitch } from './GlassSwitch';
import { Barbell } from './Gym';
import { GymLauncher } from './GymLauncher';
import type { GymLaunch } from '../lib/gymDay';

interface WorkoutModalProps {
  onClose: () => void;
  onRegeneratePlan: () => void;
  onLogWorkout: (workout: Omit<WorkoutLog, 'id'>) => void;
  selectedDate: string;
  isRegenerating: boolean;
  linked: boolean;
  uid: string;
  onLaunch: (session: GymLaunch) => void;
}

const tabs = [
  ['Antigravity', Dumbbell],
  ['ИИ-план', Sparkles],
  ['Вручную', Pencil],
] as const;
export function WorkoutModal({
  onClose,
  onRegeneratePlan,
  onLogWorkout,
  selectedDate,
  isRegenerating,
  linked,
  uid,
  onLaunch,
}: WorkoutModalProps) {
  const [picked, pick] = useState<number>();
  const current = linked ? (picked ?? 0) : Math.max(1, picked ?? 1);
  const [manualTitle, setManualTitle] = useState('Силовая тренировка');
  const [manualDuration, setManualDuration] = useState('45');
  const [manualCalories, setManualCalories] = useState('300');
  const { activeWorkout: workout, workoutPlan, completedExercises, toggleExerciseCheck } = useWorkout();
  const exercises = workout.exercises || [];
  const completed = exercises.filter((ex) => completedExercises[ex.name]).length;
  const future = selectedDate > getTodayString();
  const venue = workout.venue === 'home' ? 'Дома' : workout.venue === 'outdoor' ? 'На улице' : 'В зале';
  const calories = workout.estimated_calories_burn ?? 0;
  const duration = workout.duration_minutes || (workout.type === 'rest' ? 10 : 45);
  function log(title: string, minutes: number, burn: number) {
    if (future) return;
    onLogWorkout({
      date: selectedDate,
      title,
      calories_burned: burn,
      duration_minutes: minutes,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });
    onClose();
  }
  return (
    <DiaryEditor
      title="Записать тренировку"
      icon={Dumbbell}
      closeLabel="Закрыть тренировку"
      onClose={onClose}
      subtitle={new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })}
    >
      <div className="entry-fields activity-editor">
        <GlassSwitch
          label="Способ записи тренировки"
          items={linked ? tabs : tabs.slice(1)}
          active={linked ? current : current - 1}
          onSelect={(i) => pick(linked ? i : i + 1)}
        />
        {current === 0 ? (
          <GymLauncher uid={uid} date={selectedDate} onLaunch={onLaunch} />
        ) : current === 1 ? (
          <section className="entry-fields activity-plan">
            <div className="activity-cover">
              <Barbell />
              <small>{workout.venue ? venue : workoutPlan.focus}</small>
              <h3>{workout.workout_name}</h3>
              <p>
                <Clock size={14} />
                {duration} мин <Flame size={15} />
                {calories} ккал
              </p>
            </div>
            {workout.notes && (
              <p>
                <Lightbulb size={15} className="inline" /> {workout.notes}
              </p>
            )}
            {exercises.length ? (
              <div className="activity-list">
                <div className="activity-count">
                  <strong>Упражнения</strong>
                  <span>
                    {completed} из {exercises.length}
                  </span>
                </div>
                {exercises.map((ex, i) => (
                  <button
                    type="button"
                    className="activity-row"
                    key={i}
                    aria-pressed={!!completedExercises[ex.name]}
                    onClick={() => toggleExerciseCheck(ex.name)}
                  >
                    <span>{completedExercises[ex.name] ? <Check size={17} /> : i + 1}</span>
                    <span>
                      {ex.name}
                      {ex.notes && <small>{ex.notes}</small>}
                    </span>
                    <b>
                      {ex.sets} × {ex.reps}
                      {ex.weight_kg ? ' · ' + ex.weight_kg + ' кг' : ''}
                    </b>
                  </button>
                ))}
              </div>
            ) : (
              <p>День отдыха или упражнения не заданы</p>
            )}
            <details className="activity-timer">
              <summary>Таймер отдыха</summary>
              <WorkoutRestTimer initialSeconds={60} />
            </details>
            <button
              type="button"
              className="editor-action"
              disabled={future}
              onClick={() => log(workout.workout_name || 'Тренировка', duration, calories)}
            >
              <Check size={18} />
              {future ? 'Будущий день' : 'Засчитать тренировку'}
            </button>
            <button
              className="activity-secondary"
              type="button"
              onClick={() => onRegeneratePlan()}
              disabled={isRegenerating}
            >
              <RefreshCw size={16} />
              {isRegenerating ? 'Создаём план…' : 'Пересоздать план'}
            </button>
          </section>
        ) : (
          <form
            className="entry-fields"
            onSubmit={(e) => {
              e.preventDefault();
              log(manualTitle.trim(), Number(manualDuration), Number(manualCalories));
            }}
          >
            <label>
              Название активности
              <input
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Например, плавание"
                maxLength={120}
                required
              />
            </label>
            <div className="activity-pair">
              <label>
                <Clock size={16} />
                Время, мин
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={manualDuration}
                  onChange={(e) => setManualDuration(e.target.value)}
                  required
                />
              </label>
              <label>
                <Flame size={16} />
                Расход, ккал
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  required
                />
              </label>
            </div>
            <button className="editor-action" disabled={future || !manualTitle.trim()} type="submit">
              <Check size={18} />
              {future ? 'Будущий день' : 'Записать тренировку'}
            </button>
          </form>
        )}
      </div>
    </DiaryEditor>
  );
}
