import React, { useState } from 'react';
import { 
  Home, 
  Utensils, 
  Dumbbell, 
  MessageCircle, 
  User, 
  Plus, 
  TrendingUp,
  MapPin,
  RefreshCw,
  Brain,
  StickyNote,
  Star,
  Camera,
  X,
  Save,
  Loader2,
  Check,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Home as HomeIcon,
  Trees,
  Activity
} from 'lucide-react';

// Types
interface Meal {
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

interface Note {
  id: string;
  user_id: string;
  content: string;
  source?: 'ai_coach' | 'manual';
  created_at: string;
}

interface FoodAnalysisResult {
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
}

type Tab = 'home' | 'food' | 'workouts' | 'coach' | 'profile';

// Local Storage Hooks
function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem('fitai_' + key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error('Error reading localStorage:', error);
      return initialValue;
    }
  });

  const setValue = (value: T | ((prev: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem('fitai_' + key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error('Error setting localStorage:', error);
    }
  };

  return [storedValue, setValue];
}

export default function App() {
  // State
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [meals, setMeals] = useLocalStorage<Meal[]>('meals', []);
  const [notes, setNotes] = useLocalStorage<Note[]>('notes', []);
  const [city, setCity] = useLocalStorage<string>('weather_city', '');
  const [coords, setCoords] = useLocalStorage<{ lat: number; lon: number } | null>('weather_coords', null);
  const [workoutLocations, setWorkoutLocations] = useLocalStorage<Record<number, 'home' | 'outdoor' | 'gym'>>('workout_locations', {});
  
  // Weather state
  const [weather, setWeather] = useState<{ temp: number; condition: string; icon: string } | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  
  // Food analyzer modal
  const [showFoodAnalyzer, setShowFoodAnalyzer] = useState(false);
  
  // Chat state
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  
  // Today's date
  const today = new Date().toISOString().split('T')[0];
  
  // Today's meals
  const todaysMeals = meals.filter(m => m.date === today);
  const dailyTotals = todaysMeals.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.calories,
      proteins: acc.proteins + meal.proteins_g,
      fats: acc.fats + meal.fats_g,
      carbs: acc.carbs + meal.carbs_g,
    }),
    { calories: 0, proteins: 0, fats: 0, carbs: 0 }
  );

  // Fetch weather
  const fetchWeather = async (cityName: string) => {
    if (!cityName) return;
    setWeatherLoading(true);
    try {
      let lat = coords?.lat;
      let lon = coords?.lon;
      
      if (!lat || !lon) {
        const geoResponse = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityName)}&limit=1`
        );
        const geoData = await geoResponse.json();
        if (geoData.length > 0) {
          lat = parseFloat(geoData[0].lat);
          lon = parseFloat(geoData[0].lon);
        }
      }
      
      if (lat && lon) {
        const weatherResponse = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`
        );
        const weatherData = await weatherResponse.json();
        
        if (weatherData.current_weather) {
          const cw = weatherData.current_weather;
          const conditionMap: Record<number, string> = {
            0: 'Ясно', 1: 'Преимущественно ясно', 2: 'Переменная облачность',
            3: 'Пасмурно', 45: 'Туман', 61: 'Дождь', 71: 'Снег', 95: 'Гроза'
          };
          const iconMap: Record<number, string> = {
            0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
            45: '🌫️', 61: '🌧️', 71: '🌨️', 95: '⚡'
          };
          
          setWeather({
            temp: Math.round(cw.temperature),
            condition: conditionMap[cw.weathercode] || 'Неизвестно',
            icon: iconMap[cw.weathercode] || '🌡️'
          });
        }
      }
    } catch (err) {
      console.error('Weather fetch error:', err);
    } finally {
      setWeatherLoading(false);
    }
  };

  React.useEffect(() => {
    if (city) {
      fetchWeather(city);
    }
  }, [city, coords]);

  // Refresh location
  const refreshLocation = async () => {
    if ('geolocation' in navigator) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
        });
        
        const { latitude, longitude } = position.coords;
        setCoords({ lat: latitude, lon: longitude });
        
        // Reverse geocode
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          const cityName = data.address?.city || data.address?.town || data.address?.village;
          if (cityName) {
            setCity(cityName);
          }
        } catch (e) {
          console.warn('Could not fetch city name:', e);
        }
      } catch (err) {
        console.error('Geolocation error:', err);
      }
    }
  };

  // Toggle favorite
  const toggleFavorite = (mealId: string) => {
    setMeals((prev) =>
      prev.map((meal) =>
        meal.id === mealId ? { ...meal, is_favorite: !meal.is_favorite } : meal
      )
    );
  };

  // Add analyzed food
  const handleFoodAnalyzed = (result: FoodAnalysisResult & { imageBase64?: string }) => {
    const newMeal: Meal = {
      id: `meal_${Date.now()}`,
      user_id: 'current_user',
      title: result.title,
      meal_type: result.meal_type,
      calories: Math.round(result.calories),
      proteins_g: Math.round(result.macros.proteins_g),
      fats_g: Math.round(result.macros.fats_g),
      carbs_g: Math.round(result.macros.carbs_g),
      fiber_g: Math.round(result.macros.fiber_g),
      health_score: result.health_score,
      is_favorite: false,
      created_at: new Date().toISOString(),
      date: today,
    };
    setMeals((prev) => [...prev, newMeal]);
    setShowFoodAnalyzer(false);
  };

  // Chat with AI coach
  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    
    const userMessage = { role: 'user' as const, content: chatInput };
    setChatMessages((prev) => [...prev, userMessage]);
    setChatInput('');
    setChatLoading(true);
    
    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...chatMessages, userMessage] }),
      });
      
      const data = await response.json();
      const assistantMessage = { role: 'assistant' as const, content: data.reply };
      setChatMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.error('Chat error:', err);
    } finally {
      setChatLoading(false);
    }
  };

  // Add note from AI response
  const addNote = (content: string, source: 'ai_coach' | 'manual' = 'manual') => {
    const newNote: Note = {
      id: `note_${Date.now()}`,
      user_id: 'current_user',
      content,
      source,
      created_at: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, newNote]);
  };

  const deleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
  };

  // Render functions for each tab
  const renderHome = () => (
    <div className="space-y-4 pb-20">
      {/* Weather Widget */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-4 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-4xl">{weather?.icon || '🌡️'}</div>
            <div>
              <div className="flex items-center gap-2">
                <MapPin size={16} className="opacity-80" />
                <h3 className="font-semibold text-lg">{city || 'Город не указан'}</h3>
              </div>
              {weather ? (
                <>
                  <p className="text-2xl font-bold">{weather.temp}°C</p>
                  <p className="text-sm opacity-90">{weather.condition}</p>
                </>
              ) : weatherLoading ? (
                <p className="text-sm opacity-90">Загрузка...</p>
              ) : (
                <p className="text-sm opacity-90">Нет данных</p>
              )}
            </div>
          </div>
          
          <button
            onClick={refreshLocation}
            disabled={weatherLoading}
            className="p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors disabled:opacity-50"
            title="Обновить местоположение"
          >
            <RefreshCw size={20} className={weatherLoading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Daily Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2 mb-2">
            <Utensils size={18} className="text-orange-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Калории</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {dailyTotals.calories}
          </p>
          <p className="text-xs text-gray-400">ккал сегодня</p>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2 mb-2">
            <Activity size={18} className="text-green-500" />
            <span className="text-sm text-gray-500 dark:text-gray-400">Активность</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {todaysMeals.length}
          </p>
          <p className="text-xs text-gray-400">приемов пищи</p>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
          Лента активности за день
        </h3>
        
        {todaysMeals.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <p>Нет записей за сегодня</p>
            <p className="text-sm mt-1">Добавьте прием пищи</p>
          </div>
        ) : (
          <div className="space-y-2">
            {todaysMeals.map((meal) => (
              <div
                key={meal.id}
                className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      meal.meal_type === 'breakfast' ? 'bg-orange-100 text-orange-700' :
                      meal.meal_type === 'lunch' ? 'bg-green-100 text-green-700' :
                      meal.meal_type === 'dinner' ? 'bg-blue-100 text-blue-700' :
                      'bg-purple-100 text-purple-700'
                    }`}>
                      {meal.meal_type === 'breakfast' ? 'Завтрак' :
                       meal.meal_type === 'lunch' ? 'Обед' :
                       meal.meal_type === 'dinner' ? 'Ужин' : 'Перекус'}
                    </span>
                    <h4 className="font-medium text-gray-900 dark:text-white">{meal.title}</h4>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {meal.calories} ккал • Б: {meal.proteins_g}г • Ж: {meal.fats_g}г • У: {meal.carbs_g}г
                  </p>
                </div>
                
                {/* Favorite button - gray by default, yellow when favorited */}
                <button
                  onClick={() => toggleFavorite(meal.id)}
                  className={`p-2 rounded-full transition-all duration-200 ${
                    meal.is_favorite 
                      ? 'bg-yellow-400 text-yellow-900 hover:bg-yellow-500' 
                      : 'bg-gray-200 text-gray-400 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500'
                  }`}
                  title={meal.is_favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
                >
                  <Star 
                    size={20} 
                    fill={meal.is_favorite ? 'currentColor' : 'none'} 
                    strokeWidth={2}
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderCoach = () => (
    <div className="h-[calc(100vh-180px)] flex gap-4 pb-20">
      {/* AI Coach Chat */}
      <div className="flex-1 flex flex-col bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b dark:border-gray-700 flex items-center gap-2">
          <Brain size={20} className="text-blue-500" />
          <h3 className="font-semibold text-gray-900 dark:text-white">ИИ Тренер</h3>
        </div>
        
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              <Brain size={48} className="mx-auto mb-2 opacity-50" />
              <p>Задайте вопрос ИИ-тренеру</p>
              <p className="text-sm mt-1">о питании, тренировках или здоровье</p>
            </div>
          ) : (
            chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-2xl ${
                    msg.role === 'user'
                      ? 'bg-blue-500 text-white rounded-br-md'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-bl-md'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  {msg.role === 'assistant' && (
                    <button
                      onClick={() => addNote(msg.content, 'ai_coach')}
                      className="mt-2 flex items-center gap-1.5 px-2 py-1.5 text-xs bg-yellow-100 dark:bg-yellow-900/30 hover:bg-yellow-200 dark:hover:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200 rounded-lg transition-colors"
                    >
                      <StickyNote size={14} />
                      В заметки
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          {chatLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 dark:bg-gray-700 p-3 rounded-2xl rounded-bl-md">
                <Loader2 size={20} className="animate-spin text-gray-400" />
              </div>
            </div>
          )}
        </div>
        
        {/* Input */}
        <div className="p-3 border-t dark:border-gray-700 flex gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Спросите ИИ-тренера..."
            className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleSendMessage}
            disabled={!chatInput.trim() || chatLoading}
            className="p-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white rounded-lg transition-colors"
          >
            <MessageCircle size={20} />
          </button>
        </div>
      </div>
      
      {/* Notes Panel */}
      <div className="w-80 hidden lg:block">
        <div className="h-full flex flex-col bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b dark:border-gray-700 flex items-center gap-2">
            <StickyNote size={20} className="text-yellow-500" />
            <h3 className="font-semibold text-gray-900 dark:text-white">Заметки</h3>
            <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
              {notes.length}
            </span>
          </div>
          
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {notes.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <StickyNote size={40} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">Нет заметок</p>
              </div>
            ) : (
              [...notes].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((note) => (
                <div
                  key={note.id}
                  className={`p-3 rounded-lg border ${
                    note.source === 'ai_coach'
                      ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                      : 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800'
                  }`}
                >
                  <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                    {note.content}
                  </p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-gray-400">
                      {new Date(note.created_at).toLocaleDateString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                    <button
                      onClick={() => deleteNote(note.id)}
                      className="p-1 hover:bg-red-200 dark:hover:bg-red-900/30 rounded"
                    >
                      <Trash2 size={14} className="text-red-500" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="space-y-4 pb-20">
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Настройки погоды
        </h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Город
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Введите город"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <button
                onClick={refreshLocation}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                Обновить
              </button>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Координаты: {coords ? `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}` : 'не определены'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b dark:border-gray-700 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-blue-600 dark:text-blue-400">FitAI</h1>
          <button
            onClick={() => setShowFoodAnalyzer(true)}
            className="p-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
            title="Добавить блюдо по фото"
          >
            <Camera size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-4">
        {activeTab === 'home' && renderHome()}
        {activeTab === 'coach' && renderCoach()}
        {activeTab === 'profile' && renderProfile()}
        
        {activeTab === 'food' && (
          <div className="text-center py-20 text-gray-500 dark:text-gray-400">
            <Utensils size={48} className="mx-auto mb-4 opacity-50" />
            <p>Раздел питания в разработке</p>
            <button
              onClick={() => setShowFoodAnalyzer(true)}
              className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg"
            >
              Добавить блюдо
            </button>
          </div>
        )}
        
        {activeTab === 'workouts' && (
          <div className="text-center py-20 text-gray-500 dark:text-gray-400">
            <Dumbbell size={48} className="mx-auto mb-4 opacity-50" />
            <p>Раздел тренировок в разработке</p>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t dark:border-gray-700 shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-2 flex justify-around">
          {[
            { id: 'home' as Tab, icon: Home, label: 'Главная' },
            { id: 'food' as Tab, icon: Utensils, label: 'Питание' },
            { id: 'workouts' as Tab, icon: Dumbbell, label: 'Тренировки' },
            { id: 'coach' as Tab, icon: MessageCircle, label: 'ИИ Тренер' },
            { id: 'profile' as Tab, icon: User, label: 'Профиль' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                activeTab === item.id
                  ? 'text-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              <item.icon size={20} />
              <span className="text-xs">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Food Analyzer Modal */}
      {showFoodAnalyzer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Brain size={20} className="text-blue-500" />
                AI Анализ блюда
              </h3>
              <button
                onClick={() => setShowFoodAnalyzer(false)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-gray-600 dark:text-gray-400 text-center py-8">
                Функция анализа по фото доступна в полной версии.
                <br />
                Для демонстрации добавьте блюдо вручную.
              </p>
              
              <button
                onClick={() => {
                  const demoMeal: Meal = {
                    id: `meal_${Date.now()}`,
                    user_id: 'current_user',
                    title: 'Овсянка с ягодами',
                    meal_type: 'breakfast',
                    calories: 350,
                    proteins_g: 12,
                    fats_g: 8,
                    carbs_g: 55,
                    fiber_g: 6,
                    health_score: 9,
                    is_favorite: false,
                    created_at: new Date().toISOString(),
                    date: today,
                  };
                  setMeals((prev) => [...prev, demoMeal]);
                  setShowFoodAnalyzer(false);
                }}
                className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium"
              >
                Добавить демо-блюдо
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
