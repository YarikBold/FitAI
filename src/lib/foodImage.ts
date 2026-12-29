import { foodArt } from './foodArt';
import breakfastArt from '../assets/images/food_breakfast_art_1786622896464.jpg';
import lunchArt from '../assets/images/food_lunch_art_1786622909342.jpg';
import dinnerArt from '../assets/images/food_dinner_art_1786622922475.jpg';
import snackArt from '../assets/images/food_snack_art_1786622937147.jpg';

export const FOOD_ART_ASSETS = {
  breakfast: breakfastArt,
  lunch: lunchArt,
  dinner: dinnerArt,
  snack: snackArt,
};

// Older diaries may hold stock URLs or hashed paths from a previous build.
// Keep real meal photos, but resolve the bundled illustrations at render time.
export function getFoodThumbnailUrl(
  mealType: keyof typeof FOOD_ART_ASSETS,
  photoUrl?: string,
  title = '',
): string {
  const src = photoUrl?.trim();
  if (
    src &&
    !src.startsWith('https://images.unsplash.com/') &&
    !/^\/(?:assets|src\/assets\/images)\/food_/.test(src)
  )
    return src;
  return foodArt(title) || FOOD_ART_ASSETS[mealType] || FOOD_ART_ASSETS.snack;
}
