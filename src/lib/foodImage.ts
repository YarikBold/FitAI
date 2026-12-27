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

/**
 * Returns a high quality thumbnail illustration or photo URL for a meal.
 */
export function getFoodThumbnailUrl(
  title: string = '',
  mealType: string = 'snack',
  photoUrl?: string,
): string {
  if (photoUrl && photoUrl.trim().length > 0) {
    return photoUrl.trim();
  }

  const lowerTitle = title.toLowerCase().trim();

  // Keyword specific Unsplash high-res food images for enhanced variety
  if (
    lowerTitle.includes('овсян') ||
    lowerTitle.includes('каш') ||
    lowerTitle.includes('oatmeal') ||
    lowerTitle.includes('сырник')
  ) {
    return 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('яйц') ||
    lowerTitle.includes('омлет') ||
    lowerTitle.includes('яичниц') ||
    lowerTitle.includes('egg')
  ) {
    return 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('салат') ||
    lowerTitle.includes('огур') ||
    lowerTitle.includes('помидор') ||
    lowerTitle.includes('salad')
  ) {
    return 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('куриц') ||
    lowerTitle.includes('птиц') ||
    lowerTitle.includes('филе') ||
    lowerTitle.includes('chicken')
  ) {
    return 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('рыб') ||
    lowerTitle.includes('лосос') ||
    lowerTitle.includes('семг') ||
    lowerTitle.includes('salmon')
  ) {
    return 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('суп') ||
    lowerTitle.includes('борщ') ||
    lowerTitle.includes('бульон') ||
    lowerTitle.includes('soup')
  ) {
    return 'https://images.unsplash.com/photo-1547592180-85f173990554?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('коф') ||
    lowerTitle.includes('лате') ||
    lowerTitle.includes('капуч') ||
    lowerTitle.includes('coffee')
  ) {
    return 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';
  }
  if (
    lowerTitle.includes('фрукт') ||
    lowerTitle.includes('яблок') ||
    lowerTitle.includes('банан') ||
    lowerTitle.includes('ягод')
  ) {
    return 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=300&auto=format&fit=crop&q=80';
  }
  if (lowerTitle.includes('орех') || lowerTitle.includes('миндаль') || lowerTitle.includes('nut')) {
    return 'https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=300&auto=format&fit=crop&q=80';
  }

  // Fallback to our AI-generated modern flat vector illustration assets
  switch (mealType) {
    case 'breakfast':
      return FOOD_ART_ASSETS.breakfast;
    case 'lunch':
      return FOOD_ART_ASSETS.lunch;
    case 'dinner':
      return FOOD_ART_ASSETS.dinner;
    case 'snack':
    default:
      return FOOD_ART_ASSETS.snack;
  }
}
