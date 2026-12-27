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
  
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const request = React.useRef(0);
  const [weatherError,setWeatherError] = useState('');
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

  const getAiAdvice = async (data:WeatherData) => {
    const id = request.current;
    setIsLoadingAi(true);
    setAiError(null);
    setAiAdvice(null);
    try {
      const response = await fetch('/api/gemini/weather-advice',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({temp:data.temp,condition:data.condition,city:data.city,userGoal})
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (request.current === id) setAiAdvice(result);
    } catch (e) {
      if (request.current === id) setAiError((e as Error).message);
    } finally {
      if (request.current === id) setIsLoadingAi(false);
    }
  };

  const fetchWeather = async (targetCity:string, coords?:GeolocationCoordinates) => {
    const id = ++request.current;
    setWeather(null);
    setWeatherError('');
    setIsLoadingWeather(true);
    setAiAdvice(null);
    setAiError(null);
    setIsLoadingAi(false);
    setCity(targetCity);
    try {
      let location = coords;
      if (!location) {
        const response = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name='+encodeURIComponent(targetCity),{signal:AbortSignal.timeout(10000)});
        if (!response.ok) throw new Error();
        location = (await response.json()).results?.[0];
        if (!location) throw new Error('Город не найден');
      }
      const url = 'https://api.open-meteo.com/v1/forecast?latitude='+location.latitude+'&longitude='+location.longitude+'&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m';
      const response = await fetch(url,{signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error();
      const {current} = await response.json();
      if (!Number.isFinite(current?.temperature_2m)) throw new Error();
      if (id !== request.current) return;
      const parsed = parseWmoCode(current.weather_code);
      setWeather({city:targetCity, temp:Math.round(current.temperature_2m),condition:parsed.label,
        weatherCode:current.weather_code, windSpeed:current.wind_speed_10m,
        humidity:current.relative_humidity_2m, isRainy:parsed.isRainy});
      if (!coords && profile && targetCity !== initialCity) onSaveProfile?.({...profile,city:targetCity});
    } catch (e) {
      if (id===request.current) setWeatherError((e as Error).message === 'Город не найден' ? 'Город не найден' : 'Погода недоступна');
    } finally {
      if (id===request.current) setIsLoadingWeather(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) { setWeatherError('GPS недоступен'); return; }
    const id = ++request.current;
    setIsLoadingWeather(true);
    navigator.geolocation.getCurrentPosition(pos=>{
      if (id === request.current) fetchWeather('По GPS',pos.coords);
    },()=>{
      if (id === request.current) { setIsLoadingWeather(false); setIsLoadingAi(false); setAiError(null); setAiAdvice(null); setWeatherError('Нет доступа к GPS'); }
    },{timeout:10000});
  };

  useEffect(()=>{
    if (weather?.city !== initialCity) fetchWeather(initialCity);
    return ()=>{request.current++;};
  }, [initialCity]);

  // Weather Icon Component
  const renderWeatherIcon = (code: number, isRainy: boolean) => {
    if (code >= 95) return <Zap className="w-6 h-6 text-amber-500" />;
    if (isRainy) return <CloudRain className="w-6 h-6 text-blue-500 animate-pulse" />;
    if (code === 0) return <Sun className="w-6 h-6 text-amber-500 animate-spin-slow" />;
    if (code >= 71) return <Snowflake className="w-6 h-6 text-sky-400" />;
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
              <span>GPS</span>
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
              <span className="text-xs font-bold text-amber-300">Погода сегодня</span>
            </div>

            {aiAdvice && getLocationBadge(aiAdvice.recommended_location)}

            <button
              onClick={() => weather && getAiAdvice(weather)}
              disabled={isLoadingAi || !weather}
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
          ) : isLoadingWeather ? <p className="text-xs">Загрузка погоды…</p> : weatherError ?
            <button className="text-xs" onClick={()=>fetchWeather(initialCity)}>{weatherError} · Повторить</button> :
            <button className="text-xs underline" onClick={()=>weather && getAiAdvice(weather)}>Подобрать тренировку по погоде</button>}
        </div>
      </div>
    </div>
  );
};
