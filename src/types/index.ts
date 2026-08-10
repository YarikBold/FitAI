export interface User {
  id: string;
  email: string;
  name?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  age?: number;
  gender?: 'male' | 'female';
  weight_kg?: number;
  height_cm?: number;
  activity_level?: string;
  goal?: 'lose' | 'maintain' | 'gain';
  workout_frequency?: number;
  focus_custom?: string;
}

export interface Meal {
  id: string;
  user_id: string;
  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  calories: number;
  proteins_g: number;
  fats_g: number;
  carbs_g: number;
  fiber_g?: number;
  health_score?: number;
  image_url?: string;
  is_favorite: boolean;
  created_at: string;
  date: string;
}

export interface Workout {
  id: string;
  user_id: string;
  title: string;
  duration_minutes: number;
  calories_burned: number;
  location_type?: 'home' | 'outdoor' | 'gym';
  completed: boolean;
  created_at: string;
  date: string;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
}

export interface WorkoutDay {
  day: string;
  workout_name: string;
  type: string;
  estimated_calories_burn: number;
  exercises: Exercise[];
  location_type?: 'home' | 'outdoor' | 'gym';
}

export interface NutritionPlan {
  target_calories: number;
  macros: {
    proteins_g: number;
    fats_g: number;
    carbs_g: number;
    fiber_g: number;
  };
  water_ml: number;
  daily_steps: number;
}

export interface WorkoutPlan {
  weekly_frequency: number;
  focus: string;
  schedule: WorkoutDay[];
}

export interface AIPlan {
  nutrition: NutritionPlan;
  workout_plan: WorkoutPlan;
}

export interface Note {
  id: string;
  user_id: string;
  content: string;
  source?: 'ai_coach' | 'manual';
  created_at: string;
}

export interface FoodAnalysisResult {
  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  calories: number;
  macros: {
    proteins_g: number;
    fats_g: number;
    carbs_g: number;
    fiber_g: number;
  };
  confidence: number;
  health_score: number;
  health_tip: string;
  imageBase64?: string;
}

export interface Recipe {
  title: string;
  meal_type: string;
  calories: number;
  macros: {
    proteins_g: number;
    fats_g: number;
    carbs_g: number;
    fiber_g: number;
  };
  prep_time_mins: number;
  ingredients: string[];
  instructions: string[];
  why_it_fits_goal: string;
  health_score: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
