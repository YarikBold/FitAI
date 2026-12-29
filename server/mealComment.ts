// An optional model explanation should never invalidate usable nutrition data.
// Keep quantitative values in the recalculated UI, separate from the model's text.
function observation(value: unknown) {
  if (typeof value !== 'string') return '';
  const text = value
    .replace(/[*\x60#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    !text ||
    text.length > 230 ||
    /(?:ккал|\d\s*калори|кДж|\d[.,\d]*\s*(?:г(?:р(?:амм)?)?|кг|мл|л)(?![а-яё])|https?:|[{}<>]|рекоменд|советую|идеальн|здорового питания|сбалансированн|необходимо|добавьте|старайтесь|избегайте)/i.test(
      text,
    )
  )
    return '';
  return /[.?!…]$/.test(text) ? text : text + '.';
}

export function mealComment(
  raw: { portionBasis?: unknown; uncertainty?: unknown; health_tip?: unknown } | null,
) {
  const basis = observation(raw?.portionBasis) || observation(raw?.health_tip);
  const uncertainty = observation(raw?.uncertainty);
  return [...new Set([basis, uncertainty].filter(Boolean))].join('\n');
}
