import React, { useState, useEffect } from 'react';
import {
  Sun,
  CloudRain,
  Cloud,
  Snowflake,
  Wind,
  Zap,
  MapPin,
  Sparkles,
  RefreshCw,
  Search,
  Home,
  Trees,
  Dumbbell,
  Shirt,
  ChevronRight,
  AlertCircle
} from 'lucide-react';

import { UserProfile } from '../types';

interface WeatherWidgetProps {
  onOpenWorkoutModal?: () => void;
  userGoal?: string;
  profile?: UserProfile;
  onSaveProfile?: (updatedProfile: UserProfile) => void;
}

interface WeatherData {
  city: string;
  temp: number;
  condition: string;
  weatherCode: number;
  windSpeed: number;
  humidity?: number;
  isRainy: boolean;
}

interface AiAdvice {
  recommendation_title: string;
  recommended_location: 'Дома' | 'На улице' | 'В спортзале' | string;
  recommended_workout: string;
  ai_advice: string;
  clothing_tip: string;
}

const PRESET_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Сочи',
  'Казань',
  'Екатеринбург',
  'Новосибирск',
  'Алматы',
  'Минск',
  'Ташкент',
  'Тбилиси'
];

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  onOpenWorkoutModal,
  userGoal,
  profile,
  onSaveProfile
}) => {
  const initialCity = profile?.city || 'Москва';
  const [city, setCity] = useState<string>(initialCity);
  const [isSearchingCity, setIsSearchingCity] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [weather, setWeather] = useState<WeatherData | null>({
    city: initialCity,
    temp: 18,
    condition: 'Облачно',
    weatherCode: 3,
    windSpeed: 3.5,
    humidity: 65,
    isRainy: false
  });
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(false);

  const [aiAdvice, setAiAdvice] = useState<AiAdvice | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Map WMO Weather Codes
  const parseWmoCode = (code: number) => {
    if (code === 0) return { label: 'Ясно', isRainy: false, icon: 'sun' };
    if (code >= 1 && code <= 3) return { label: 'Облачно', isRainy: false, icon: 'cloud' };
    if (code >= 45 && code <= 48) return { label: 'Туман', isRainy: false, icon: 'cloud' };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))
      return { label: 'Дождь', isRainy: true, icon: 'rain' };
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86))
      return { label: 'Снег', isRainy: false, icon: 'snow' };
    if (code >= 95) return { label: 'Гроза', isRainy: true, icon: 'thunder' };
    return { label: 'Пасмурно', isRainy: false, icon: 'cloud' };
  };

  // Fetch Weather from Open-Meteo
  const fetchWeather = async (targetCity: string, lat?: number, lon?: number) => {
    setIsLoadingWeather(true);
    try {
      let latitude = lat;
      let longitude = lon;
      let cityName = targetCity;

      if (!latitude || !longitude) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            targetCity
          )}&count=1&language=ru`
        );
        const geoData = await geoRes.json();
        if (geoData.results && geoData.results.length > 0) {
          latitude = geoData.results[0].latitude;
          longitude = geoData.results[0].longitude;
          cityName = geoData.results[0].name;
        } else {
          // Fallback coords for Moscow
          latitude = 55.7558;
          longitude = 37.6173;
        }
      }

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=relativehumidity_2m`
      );
      const weatherData = await weatherRes.json();

      if (weatherData.current_weather) {
        const code = weatherData.current_weather.weathercode;
        const parsed = parseWmoCode(code);
        const currentHumidity = weatherData.hourly?.relativehumidity_2m?.[0] || 60;

        const newWeatherData: WeatherData = {
          city: cityName,
          temp: Math.round(weatherData.current_weather.temperature),
          condition: parsed.label,
          weatherCode: code,
          windSpeed: Math.round(weatherData.current_weather.windspeed * 10) / 10,
          humidity: currentHumidity,
          isRainy: parsed.isRainy
        };

        setWeather(newWeatherData);
        setCity(cityName);
        if (profile && onSaveProfile && profile.city !== cityName) {
          onSaveProfile({ ...profile, city: cityName });
        }
        getAiAdvice(newWeatherData);
      }
    } catch (err) {
      console.error('Failed to fetch weather:', err);
      // Fallback
      const fallbackWeather: WeatherData = {
        city: targetCity,
        temp: 16,
        condition: 'Пасмурно',
        weatherCode: 3,
        windSpeed: 4.2,
        humidity: 70,
        isRainy: false
      };
      setWeather(fallbackWeather);
      getAiAdvice(fallbackWeather);
    } finally {
      setIsLoadingWeather(false);
    }
  };

  // Fetch Weather on GPS click
  const handleUseGps = () => {
    if ('geolocation' in navigator) {
      setIsLoadingWeather(true);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          fetchWeather('Мое местоположение', pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          console.warn('Geolocation denied or failed:', err);
          fetchWeather(profile?.city || 'Москва');
        }
      );
    } else {
      fetchWeather(profile?.city || 'Москва');
    }
  };

  // Refresh current city weather
  const handleRefreshWeather = () => {
    fetchWeather(city || profile?.city || 'Москва');
  };

  useEffect(() => {
    const currentCity = profile?.city || 'Москва';
    setCity(currentCity);
    fetchWeather(currentCity);
  }, [profile?.city]);

  // Weather Icon Component
  const renderWeatherIcon = (code: number, isRainy: boolean) => {
    if (isRainy) return <CloudRain className="w-6 h-6 text-blue-500 animate-pulse" />;
    if (code === 0) return <Sun className="w-6 h-6 text-amber-500 animate-spin-slow" />;
    if (code >= 71) return <Snowflake className="w-6 h-6 text-sky-400" />;
    if (code >= 95) return <Zap className="w-6 h-6 text-amber-500" />;
    return <Cloud className="w-6 h-6 text-slate-400" />;
  };

  const getLocationBadge = (loc?: string) => {
    if (!loc) return null;
    if (loc.includes('Дом')) {
      return (
        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
          <Home className="w-3 h-3 text-amber-600" />
          <span>Тренировка Дома</span>
        </span>
      );
    }
    if (loc.includes('улиц') || loc.includes('Свеж')) {
      return (
        <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
          <Trees className="w-3 h-3 text-emerald-600" />
          <span>На свежем воздухе</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 bg-indigo-100 text-indigo-900 border border-indigo-300 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
        <Dumbbell className="w-3 h-3 text-indigo-600" />
        <span>В спортзале</span>
      </span>
    );
  };

  return (
    <div className="max-w-md mx-auto my-2.5">
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-4 shadow-xl border border-slate-700/60 relative overflow-hidden space-y-3">
        {/* Subtle Background Glow */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-orange-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />

        {/* Top Header Row: City, GPS, Condition & Temp */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSearchingCity(!isSearchingCity)}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-white/10 hover:bg-white/20 active:scale-95 transition-all rounded-full border border-white/15 text-xs font-semibold backdrop-blur-md"
            >
              <MapPin className="w-3.5 h-3.5 text-orange-400" />
              <span>{weather?.city || city}</span>
              <ChevronRight className="w-3 h-3 text-white/50" />
            </button>

            <button
              onClick={handleUseGps}
              className="px-2.5 py-1 bg-sky-500/20 hover:bg-sky-500/30 active:scale-95 rounded-full text-sky-300 border border-sky-500/30 transition-all text-[10px] font-bold flex items-center gap-1 shrink-0"
              title="Определить по GPS и обновить местоположение"
            >
              <RefreshCw className={`w-3 h-3 ${isLoadingWeather ? 'animate-spin text-sky-400' : ''}`} />
              <span>Обновить местоположение</span>
            </button>
          </div>

          {/* Current Temperature & Weather Icon */}
          {weather && (
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-xl font-black text-white leading-none block">
                  {weather.temp > 0 ? `+${weather.temp}` : weather.temp}°C
                </span>
                <span className="text-[10px] text-slate-300 font-medium block">
                  {weather.condition}
                </span>
              </div>
              <div className="p-2 bg-white/10 rounded-2xl border border-white/10 backdrop-blur-sm">
                {renderWeatherIcon(weather.weatherCode, weather.isRainy)}
              </div>
            </div>
          )}
        </div>

        {/* City Search / Preset Modal Selector */}
        {isSearchingCity && (
          <div className="bg-slate-800/90 backdrop-blur-md p-3 rounded-2xl border border-slate-700 space-y-2 relative z-20">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Введите город..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      fetchWeather(searchQuery.trim());
                      setIsSearchingCity(false);
                      setSearchQuery('');
                    }
                  }}
                  className="w-full bg-slate-900/90 text-white text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-700 focus:outline-none focus:border-orange-500"
                />
              </div>
              <button
                onClick={() => {
                  if (searchQuery.trim()) {
                    fetchWeather(searchQuery.trim());
                  }
                  setIsSearchingCity(false);
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl shadow-sm"
              >
                Найти
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_CITIES.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    fetchWeather(c);
                    setIsSearchingCity(false);
                  }}
                  className="px-2 py-0.5 bg-slate-700/60 hover:bg-slate-600 text-[11px] font-medium rounded-lg text-slate-200"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Weather Activity Advice Box */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 space-y-2 relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-sm">
                <Sparkles className="w-3.5 h-3.5 fill-white" />
              </div>
              <span className="text-xs font-bold text-amber-300">ИИ Прогноз & Тренировка</span>
            </div>

            {aiAdvice && getLocationBadge(aiAdvice.recommended_location)}

            <button
              onClick={() => weather && getAiAdvice(weather)}
              disabled={isLoadingAi}
              className="p-1 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-all"
              title="Обновить совет ИИ"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAi ? 'animate-spin text-orange-400' : ''}`} />
            </button>
          </div>

          {/* AI Content */}
          {isLoadingAi ? (
            <div className="py-3 text-center space-y-1">
              <RefreshCw className="w-5 h-5 text-orange-400 animate-spin mx-auto" />
              <p className="text-[11px] text-slate-300">ИИ подбирает тренировку под погоду...</p>
            </div>
          ) : aiError && !aiAdvice ? (
            <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 p-2 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{aiError}</span>
            </div>
          ) : aiAdvice ? (
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-white leading-snug">
                {aiAdvice.recommendation_title}
              </h4>

              <p className="text-xs text-slate-200 leading-relaxed font-medium">
                {aiAdvice.ai_advice}
              </p>

              {aiAdvice.clothing_tip && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-black/20 px-2.5 py-1 rounded-xl border border-white/5">
                  <Shirt className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{aiAdvice.clothing_tip}</span>
                </div>
              )}

              {/* Action Button: Start/Log Workout */}
              {onOpenWorkoutModal && (
                <button
                  onClick={onOpenWorkoutModal}
                  className="w-full mt-1 py-2 px-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Записать {aiAdvice.recommended_workout || 'тренировку'}</span>
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
