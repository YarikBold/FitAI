import { useState, useEffect, useCallback } from 'react';
import { User, Meal, Workout, Note, AIPlan } from '../types';

const STORAGE_PREFIX = 'fitai_';

function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(STORAGE_PREFIX + key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error('Error reading localStorage:', error);
      return initialValue;
    }
  });

  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error('Error setting localStorage:', error);
    }
  }, [key, storedValue]);

  return [storedValue, setValue];
}

export function useAuth() {
  const [user, setUser] = useLocalStorage<User | null>('user', null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate initial auth check
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const login = useCallback((email: string, name?: string) => {
    const newUser: User = {
      id: `user_${Date.now()}`,
      email,
      name: name || email.split('@')[0],
    };
    setUser(newUser);
    return newUser;
  }, [setUser]);

  const logout = useCallback(() => {
    setUser(null);
  }, [setUser]);

  const updateUser = useCallback((updates: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...updates } : prev));
  }, [setUser]);

  return { user, loading, login, logout, updateUser };
}

export function useMeals() {
  const [meals, setMeals] = useLocalStorage<Meal[]>('meals', []);

  const addMeal = useCallback((meal: Omit<Meal, 'id' | 'created_at' | 'is_favorite'> & { image_url?: string }) => {
    const newMeal: Meal = {
      ...meal,
      id: `meal_${Date.now()}`,
      created_at: new Date().toISOString(),
      is_favorite: false,
    };
    setMeals((prev) => [...prev, newMeal]);
    return newMeal;
  }, [setMeals]);

  const toggleFavorite = useCallback((mealId: string) => {
    setMeals((prev) =>
      prev.map((meal) =>
        meal.id === mealId ? { ...meal, is_favorite: !meal.is_favorite } : meal
      )
    );
  }, [setMeals]);

  const deleteMeal = useCallback((mealId: string) => {
    setMeals((prev) => prev.filter((meal) => meal.id !== mealId));
  }, [setMeals]);

  const getMealsByDate = useCallback((date: string) => {
    return meals.filter((meal) => meal.date === date);
  }, [meals]);

  const getDailyTotals = useCallback((date: string) => {
    const dayMeals = getMealsByDate(date);
    return dayMeals.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.calories,
        proteins: acc.proteins + meal.proteins_g,
        fats: acc.fats + meal.fats_g,
        carbs: acc.carbs + meal.carbs_g,
        fiber: acc.fiber + (meal.fiber_g || 0),
      }),
      { calories: 0, proteins: 0, fats: 0, carbs: 0, fiber: 0 }
    );
  }, [getMealsByDate]);

  return { meals, addMeal, toggleFavorite, deleteMeal, getMealsByDate, getDailyTotals };
}

export function useWorkouts() {
  const [workouts, setWorkouts] = useLocalStorage<Workout[]>('workouts', []);

  const addWorkout = useCallback((workout: Omit<Workout, 'id' | 'created_at'>) => {
    const newWorkout: Workout = {
      ...workout,
      id: `workout_${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    setWorkouts((prev) => [...prev, newWorkout]);
    return newWorkout;
  }, [setWorkouts]);

  const toggleComplete = useCallback((workoutId: string) => {
    setWorkouts((prev) =>
      prev.map((workout) =>
        workout.id === workoutId ? { ...workout, completed: !workout.completed } : workout
      )
    );
  }, [setWorkouts]);

  const deleteWorkout = useCallback((workoutId: string) => {
    setWorkouts((prev) => prev.filter((workout) => workout.id !== workoutId));
  }, [setWorkouts]);

  const getWorkoutsByDate = useCallback((date: string) => {
    return workouts.filter((workout) => workout.date === date);
  }, [workouts]);

  return { workouts, addWorkout, toggleComplete, deleteWorkout, getWorkoutsByDate };
}

export function useNotes() {
  const [notes, setNotes] = useLocalStorage<Note[]>('notes', []);

  const addNote = useCallback((content: string, source: 'ai_coach' | 'manual' = 'manual') => {
    const newNote: Note = {
      id: `note_${Date.now()}`,
      user_id: 'current_user',
      content,
      source,
      created_at: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, newNote]);
    return newNote;
  }, [setNotes]);

  const deleteNote = useCallback((noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
  }, [setNotes]);

  const updateNote = useCallback((noteId: string, content: string) => {
    setNotes((prev) =>
      prev.map((note) =>
        note.id === noteId ? { ...note, content } : note
      )
    );
  }, [setNotes]);

  return { notes, addNote, deleteNote, updateNote };
}

export function useAIPlan() {
  const [plan, setPlan] = useLocalStorage<AIPlan | null>('ai_plan', null);
  const [locationPreferences, setLocationPreferences] = useLocalStorage<Record<string, 'home' | 'outdoor' | 'gym'>>('workout_locations', {});

  const updateLocationPreference = useCallback((dayIndex: number, location: 'home' | 'outdoor' | 'gym') => {
    setLocationPreferences((prev) => ({
      ...prev,
      [dayIndex]: location,
    }));
  }, [setLocationPreferences]);

  const getLocationPreference = useCallback((dayIndex: number): 'home' | 'outdoor' | 'gym' => {
    return locationPreferences[dayIndex] || 'home';
  }, [locationPreferences]);

  return { plan, setPlan, locationPreferences, updateLocationPreference, getLocationPreference };
}

export function useWeather() {
  const [city, setCity] = useLocalStorage<string>('weather_city', '');
  const [coords, setCoords] = useLocalStorage<{ lat: number; lon: number } | null>('weather_coords', null);

  const updateLocation = useCallback((newCity: string, newCoords?: { lat: number; lon: number }) => {
    setCity(newCity);
    if (newCoords) {
      setCoords(newCoords);
    }
  }, [setCity, setCoords]);

  const refreshLocation = useCallback(async () => {
    if ('geolocation' in navigator) {
      return new Promise<{ lat: number; lon: number; city?: string }>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            let cityName = city;
            
            // Try to get city name from coordinates using reverse geocoding
            try {
              const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
              );
              const data = await response.json();
              cityName = data.address?.city || data.address?.town || data.address?.village || city;
            } catch (e) {
              console.warn('Could not fetch city name:', e);
            }

            const newCoords = { lat: latitude, lon: longitude };
            setCoords(newCoords);
            if (cityName) {
              setCity(cityName);
            }
            resolve({ lat: latitude, lon: longitude, city: cityName });
          },
          (error) => reject(error),
          { enableHighAccuracy: true, timeout: 10000 }
        );
      });
    }
    throw new Error('Geolocation not supported');
  }, [city, setCity, setCoords]);

  return { city, coords, updateLocation, refreshLocation };
}
