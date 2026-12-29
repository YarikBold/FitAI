import { Sparkles } from 'lucide-react';
import type { MealLog } from '../types';

export function MealNote({
  comment,
  contribution,
  confidence,
  score,
  original,
}: {
  comment?: string;
  contribution?: MealLog['ai_contribution'];
  confidence?: number;
  score?: number;
  original?: boolean;
}) {
  const uncertain = confidence != null && confidence < 0.7;
  if (!comment && !contribution && !uncertain && score == null) return null;
  return (
    <section className="meal-note scan-comment">
      <h3>
        <Sparkles size={16} aria-hidden="true" />
        {original ? 'Комментарий ИИ к исходной порции' : 'Комментарий ИИ'}
      </h3>
      {contribution && (
        <div className="meal-contribution">
          <strong>{contribution.name}</strong>
          <span>≈ {contribution.percent}% калорий</span>
        </div>
      )}
      {comment && <p>{comment}</p>}
      {uncertain && <small>Низкая уверенность в распознавании</small>}
      {score != null && <small>Оценка ИИ · {score}/10</small>}
    </section>
  );
}
