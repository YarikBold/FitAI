export interface AuthUser {
  email: string;
  name: string;
}

export interface MacroNutrients {
  proteins_g: number;
  fats_g: number;
  carbs_g: number;
  fiber_g: number;
}

export interface ExerciseItem {
  name: string;
  sets: number;
  reps: string;
  weight_kg?: number;
  notes?: string;
  completed?: boolean;
}

export interface DailyWorkout {
  day: string;
  workout_name: string;
  type: 'strength' | 'cardio' | 'flexibility' | 'hiit' | 'rest';
  venue?: 'home' | 'outdoor' | 'gym';
  estimated_calories_burn: number;
  duration_minutes?: number;
  notes?: string;
  exercises: ExerciseItem[];
}

export interface WorkoutPlan {
  weekly_frequency: number;
  focus: string;
  schedule: DailyWorkout[];
  weekly_json?: Record<string, any>;
}

export interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  age: number;
  gender: 'male' | 'female';
  weight_kg: number;
  height_cm: number;
  activity_level: 'sedentary' | 'light' | 'moderate' | 'high' | 'extreme';
  goal: 'lose' | 'maintain' | 'gain';
  target_weight_kg?: number;
  weekly_loss_rate_kg?: number; // 0.4, 0.6, 0.8, 1.0, 1.2 kg/week
  city?: string; // Saved city for weather widget
  workout_venue?: 'home' | 'outdoor' | 'gym'; // Preferred workout place
  target_muscle_focus?: string; // E.g., 'Ягодицы', 'Грудь', 'Спина', 'Фуллбоди'
  target_calories: number;
  macros: MacroNutrients;
  water_ml: number;
  daily_steps: number;
  steps_target?: number;
  is_dark_mode?: boolean;
  telegram_chat_id?: number | string;
  preferred_fasting_plan?: '16:8' | '14:10' | '18:6' | '20:4' | string;
  updated_at?: string | number;
  workout_plan: WorkoutPlan;
}

export interface FastingLog {
  id: string;
  user_id?: string;
  start_time: string; // ISO 8601 UTC timestamp
  end_time?: string | null; // ISO 8601 UTC timestamp (nullable)
  target_hours: number; // e.g. 16, 14, 18, 20
  status: 'active' | 'completed' | 'failed';
  fasting_plan?: string; // e.g. '16:8', '14:10', '18:6', '20:4'
  created_at?: string;
}

export interface MealLog {
  id: string;
  user_id?: string;
  date: string; // YYYY-MM-DD
  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  calories: number;
  proteins_g: number;
  fats_g: number;
  carbs_g: number;
  fiber_g: number;
  photo_url?: string;
  ai_comment?: string;
  ai_contribution?: { name: string; percent: number };
  ingredients_g?: { name: string; grams: number }[];
  confidence?: number;
  health_score?: number;
  portion?: number;
  logged_at: string;
}

export interface WorkoutLog {
  id: string;
  user_id?: string;
  date: string; // YYYY-MM-DD
  title: string;
  type?: string;
  calories_unknown?: boolean;
  linked?: boolean;
  set_count?: number;
  tonnage?: number;
  calories_burned: number;
  duration_minutes: number;
  logged_at: string;
}

export interface WeightLog {
  id: string;
  date: string;
  weight_kg: number;
  logged_at: string;
}

export interface DailyLogSummary {
  date: string; // YYYY-MM-DD
  target_calories: number;
  eaten_calories: number;
  burned_calories: number;
  water_ml: number;
  water_target_ml: number;
  steps_count: number;
  steps_target: number;
}

export interface FavoriteMeal {
  id: string;
  title: string;
  calories: number;
  proteins_g: number;
  fats_g: number;
  carbs_g: number;
  fiber_g: number;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  icon?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  created_at: string;
  category?: 'coaching' | 'nutrition' | 'workout' | 'general';
  tags?: string[];
}

export interface FoodComponent {
  name: string;
  grams: number;
  per100: MacroNutrients & { calories: number };
}

export interface GeminiFoodAnalysis {
  components?: FoodComponent[];

  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  calories: number;
  macros: MacroNutrients;
  confidence: number;
  health_tip: string;
  health_score?: number;
}

export interface GeneratedRecipe {
  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  calories: number;
  macros: MacroNutrients;
  prep_time_mins: number;
  ingredients: string[];
  instructions: string[];
  why_it_fits_goal: string;
  health_score: number;
}

export interface FridgeRecipeResponse {
  detected_ingredients: string[];
  suggested_recipes: GeneratedRecipe[];
  ai_fridge_comment: string;
}

export interface GeminiParseResult {
  type: 'food' | 'workout' | 'weight';
  meal?: {
    title: string;
    calories: number;
    proteins_g: number;
    fats_g: number;
    carbs_g: number;
    fiber_g: number;
    meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  };
  workout?: {
    title: string;
    duration_minutes: number;
    calories_burned: number;
  };
  weight?: {
    weight_kg: number;
  };
  explanation: string;
}
