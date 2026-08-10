import React, { useState } from 'react';
import { Home, Trees, Dumbbell, MapPin, RefreshCw } from 'lucide-react';

interface WeatherWidgetProps {
  city: string;
  coords: { lat: number; lon: number } | null;
  onRefreshLocation: () => Promise<void>;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ 
  city, 
  coords, 
  onRefreshLocation 
}) => {
  const [weather, setWeather] = useState<{ temp: number; condition: string; icon: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = async (cityName: string) => {
    if (!cityName) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // Using Open-Meteo API (free, no key required)
      let lat = coords?.lat;
      let lon = coords?.lon;
      
      if (!lat || !lon) {
        // Geocode city first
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
            3: 'Пасмурно', 45: 'Туман', 48: 'Иней',
            51: 'Морось', 53: 'Морось', 55: 'Морось',
            61: 'Дождь', 63: 'Дождь', 65: 'Сильный дождь',
            71: 'Снег', 73: 'Снег', 75: 'Сильный снег',
            80: 'Ливень', 81: 'Ливень', 82: 'Сильный ливень',
            95: 'Гроза', 96: 'Гроза с градом', 99: 'Сильная гроза с градом'
          };
          
          const iconMap: Record<number, string> = {
            0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
            45: '🌫️', 48: '❄️',
            51: '🌦️', 53: '🌦️', 55: '🌧️',
            61: '🌧️', 63: '🌧️', 65: '⛈️',
            71: '🌨️', 73: '🌨️', 75: '❄️',
            80: '🌧️', 81: '⛈️', 82: '⛈️',
            95: '⚡', 96: '⛈️', 99: '⛈️'
          };
          
          setWeather({
            temp: Math.round(cw.temperature),
            condition: conditionMap[cw.weathercode] || 'Неизвестно',
            icon: iconMap[cw.weathercode] || '🌡️'
          });
        }
      } else {
        setError('Не удалось определить координаты');
      }
    } catch (err) {
      setError('Ошибка получения данных о погоде');
      console.error('Weather fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (city) {
      fetchWeather(city);
    }
  }, [city, coords]);

  const handleRefresh = async () => {
    try {
      await onRefreshLocation();
    } catch (err) {
      setError('Не удалось обновить местоположение');
    }
  };

  return (
    <div className="bg-gradient-to-r from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-700 rounded-xl p-4 text-white shadow-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-4xl">{weather?.icon || '🌡️'}</div>
          <div>
            <div className="flex items-center gap-2">
              <MapPin size={16} className="opacity-80" />
              <h3 className="font-semibold text-lg">
                {city || 'Город не указан'}
              </h3>
            </div>
            {weather ? (
              <>
                <p className="text-2xl font-bold">{weather.temp}°C</p>
                <p className="text-sm opacity-90">{weather.condition}</p>
              </>
            ) : loading ? (
              <p className="text-sm opacity-90">Загрузка...</p>
            ) : error ? (
              <p className="text-sm text-red-200">{error}</p>
            ) : (
              <p className="text-sm opacity-90">Нет данных</p>
            )}
          </div>
        </div>
        
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors disabled:opacity-50"
          title="Обновить местоположение"
        >
          <RefreshCw 
            size={20} 
            className={loading ? 'animate-spin' : ''}
          />
        </button>
      </div>
    </div>
  );
};

interface WorkoutLocationSelectorProps {
  dayIndex: number;
  currentLocation: 'home' | 'outdoor' | 'gym';
  onChange: (dayIndex: number, location: 'home' | 'outdoor' | 'gym') => void;
}

export const WorkoutLocationSelector: React.FC<WorkoutLocationSelectorProps> = ({
  dayIndex,
  currentLocation,
  onChange
}) => {
  const locations: Array<{ value: 'home' | 'outdoor' | 'gym'; label: string; icon: React.ReactNode }> = [
    { value: 'home', label: 'Дома', icon: <Home size={14} /> },
    { value: 'outdoor', label: 'На улице', icon: <Trees size={14} /> },
    { value: 'gym', label: 'В зале', icon: <Dumbbell size={14} /> }
  ];

  return (
    <div className="flex items-center gap-2 mt-2">
      <span className="text-xs text-gray-500 dark:text-gray-400">Место:</span>
      <div className="flex gap-1">
        {locations.map((loc) => (
          <button
            key={loc.value}
            onClick={() => onChange(dayIndex, loc.value)}
            className={`flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-all ${
              currentLocation === loc.value
                ? 'bg-blue-500 text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
            title={loc.label}
          >
            {loc.icon}
            <span className="hidden sm:inline">{loc.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
