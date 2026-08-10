import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { Meal } from '../types';

interface ActivityFeedItemProps {
  meal: Meal;
  onToggleFavorite: (mealId: string) => void;
}

export const ActivityFeedItem: React.FC<ActivityFeedItemProps> = ({ meal, onToggleFavorite }) => {
  // Button is gray when not favorite, yellow when favorite
  const isFavorite = meal.is_favorite;
  
  return (
    <div className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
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
        onClick={() => onToggleFavorite(meal.id)}
        className={`p-2 rounded-full transition-all duration-200 ${
          isFavorite 
            ? 'bg-yellow-400 text-yellow-900 hover:bg-yellow-500' 
            : 'bg-gray-200 text-gray-400 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600'
        }`}
        title={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
      >
        <Star 
          size={20} 
          fill={isFavorite ? 'currentColor' : 'none'} 
          strokeWidth={2}
        />
      </button>
    </div>
  );
};

interface ActivityFeedProps {
  meals: Meal[];
  onToggleFavorite: (mealId: string) => void;
  title?: string;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ meals, onToggleFavorite, title = 'Лента активности за день' }) => {
  if (meals.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <p>Нет записей за сегодня</p>
        <p className="text-sm mt-1">Добавьте прием пищи или тренировку</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {title && (
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
      )}
      <div className="space-y-2">
        {meals.map((meal) => (
          <ActivityFeedItem
            key={meal.id}
            meal={meal}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>
    </div>
  );
};
