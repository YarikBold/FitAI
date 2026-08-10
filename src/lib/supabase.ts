import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { UserProfile, MealLog, WorkoutLog, DailyLogSummary } from '../types';

let supabaseClient: SupabaseClient | null = null;

export const getSupabaseConfig = () => {
  const url = import.meta.env.VITE_SUPABASE_URL || localStorage.getItem('fitai_supabase_url') || '';
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY || localStorage.getItem('fitai_supabase_key') || '';
  return { url, key };
};

export const initSupabase = (): SupabaseClient | null => {
  const { url, key } = getSupabaseConfig();
  if (url && key) {
    try {
      if (!supabaseClient) {
        supabaseClient = createClient(url, key);
      }
      return supabaseClient;
    } catch (e) {
      console.warn('Supabase initialization failed:', e);
      return null;
    }
  }
  return null;
};

export const setSupabaseCredentials = (url: string, key: string) => {
  localStorage.setItem('fitai_supabase_url', url.trim());
  localStorage.setItem('fitai_supabase_key', key.trim());
  if (url.trim() && key.trim()) {
    try {
      supabaseClient = createClient(url.trim(), key.trim());
      return true;
    } catch {
      return false;
    }
  } else {
    supabaseClient = null;
    return true;
  }
};

export const SUPABASE_SQL_SCHEMA = `-- ========================================================
-- FitAI Database Schema for Supabase (PostgreSQL)
-- Execute this SQL script in Supabase SQL Editor
-- ========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id VARCHAR(255) NOT NULL UNIQUE DEFAULT 'default_user',
  name VARCHAR(255) DEFAULT 'Пользователь',
  target_calories INT NOT NULL DEFAULT 2400,
  proteins_g INT NOT NULL DEFAULT 160,
  fats_g INT NOT NULL DEFAULT 80,
  carbs_g INT NOT NULL DEFAULT 260,
  fiber_g INT NOT NULL DEFAULT 30,
  water_ml INT NOT NULL DEFAULT 2500,
  daily_steps INT NOT NULL DEFAULT 8000,
  workout_plan JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Meal Logs Table
CREATE TABLE IF NOT EXISTS public.meal_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id VARCHAR(255) NOT NULL DEFAULT 'default_user',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  title VARCHAR(255) NOT NULL,
  meal_type VARCHAR(50) NOT NULL DEFAULT 'snack',
  calories INT NOT NULL DEFAULT 0,
  proteins_g FLOAT NOT NULL DEFAULT 0,
  fats_g FLOAT NOT NULL DEFAULT 0,
  carbs_g FLOAT NOT NULL DEFAULT 0,
  fiber_g FLOAT NOT NULL DEFAULT 0,
  photo_url TEXT,
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Workout Logs Table
CREATE TABLE IF NOT EXISTS public.workout_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id VARCHAR(255) NOT NULL DEFAULT 'default_user',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(50) DEFAULT 'general',
  calories_burned INT NOT NULL DEFAULT 0,
  duration_minutes INT NOT NULL DEFAULT 0,
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Daily Logs Summary Table
CREATE TABLE IF NOT EXISTS public.daily_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id VARCHAR(255) NOT NULL DEFAULT 'default_user',
  date DATE NOT NULL UNIQUE DEFAULT CURRENT_DATE,
  target_calories INT DEFAULT 2400,
  eaten_calories INT DEFAULT 0,
  burned_calories INT DEFAULT 0,
  water_ml INT DEFAULT 0,
  water_target_ml INT DEFAULT 2500,
  steps_count INT DEFAULT 0,
  steps_target INT DEFAULT 8000,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Weight Logs Table
CREATE TABLE IF NOT EXISTS public.weight_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id VARCHAR(255) NOT NULL DEFAULT 'default_user',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  weight_kg FLOAT NOT NULL,
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS (Row Level Security) - Optional Public Access Rules
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read-write for demo user" ON public.profiles FOR ALL USING (true);
CREATE POLICY "Allow public read-write for demo user" ON public.meal_logs FOR ALL USING (true);
CREATE POLICY "Allow public read-write for demo user" ON public.workout_logs FOR ALL USING (true);
CREATE POLICY "Allow public read-write for demo user" ON public.daily_logs FOR ALL USING (true);
CREATE POLICY "Allow public read-write for demo user" ON public.weight_logs FOR ALL USING (true);
`;
