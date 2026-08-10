import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit for base64 image uploads
app.use(express.json({ limit: '20mb' }));

// Lazy initializer for Gemini client
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY missing in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ==========================================
// API ROUTES
// ==========================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 1. Food Scanner (Image Analysis) - Supports multiple photos (up to 10) + userNotes
app.post('/api/gemini/analyze-food', async (req, res) => {
  try {
    const { imageBase64, imagesBase64, mimeType = 'image/jpeg', userNotes } = req.body;

    // Collect all images (either single imageBase64 or imagesBase64 array)
    const rawImagesList: string[] = [];
    if (Array.isArray(imagesBase64) && imagesBase64.length > 0) {
      rawImagesList.push(...imagesBase64.slice(0, 10));
    } else if (imageBase64) {
      rawImagesList.push(imageBase64);
    }

    if (rawImagesList.length === 0) {
      return res.status(400).json({ error: 'At least one image base64 parameter is required.' });
    }

    const ai = getGeminiClient();

    // Prepare image inline parts for Gemini
    const imageParts = rawImagesList.map((img) => {
      const cleanBase64 = img.replace(/^data:image\/\w+;base64,/, '');
      return {
        inlineData: {
          data: cleanBase64,
          mimeType,
        },
      };
    });

    const promptText = `Проанализируй ${rawImagesList.length > 1 ? `все ${rawImagesList.length} предоставленные фотографии блюда / приема пищи (вместе или по отдельности)` : 'фото еды'}.
Определи суммарное название блюда/трапезы, тип приема пищи (breakfast, lunch, dinner, snack), примерную суммарную калорийность (ккал), белки, жиры, углеводы, клетчатку (в граммах), уровень уверенности распознавания (0.0 - 1.0), оценку полезности для здоровья (health_score от 1 до 10) и дай краткий полезный совет по питанию на русском языке.
КРИТЕРИИ ДЛЯ health_score (от 1 до 10):
- ОЦЕНКА 1-4 (НЕПОЛЕЗНАЯ ЕДА / ДЖАНК-ФУД): Попкорн (особенно сладкий/с карамелью), чипсы, конфеты, выпечка с сахаром, картофель фри, фастфуд, газировка, майонезные соусы, трансжиры. Сладкий попкорн с карамелью ОБЯЗАТЕЛЬНО получает максимум 2-3 балла!
- ОЦЕНКА 5-7 (СРЕДНЯЯ ПОЛЬЗА): Обычные домашние блюда, обработанные продукты с умеренной жирностью.
- ОЦЕНКА 8-10 (ВЫСОКАЯ ПОЛЬЗА): Натуральная непереработанная еда, яйца, творог, рыба, грудка, овощи, зелень, ягоды, гречка, овсянка.
${userNotes ? `ВАЖНО! Учти комментарий пользователя к фотографиям: "${userNotes}"` : ''}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: {
        parts: [...imageParts, { text: promptText }],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Название блюда на русском языке' },
            meal_type: { type: Type.STRING, description: 'breakfast, lunch, dinner, или snack' },
            calories: { type: Type.NUMBER, description: 'Общая калорийность в ккал' },
            macros: {
              type: Type.OBJECT,
              properties: {
                proteins_g: { type: Type.NUMBER, description: 'Белки в граммах' },
                fats_g: { type: Type.NUMBER, description: 'Жиры в граммах' },
                carbs_g: { type: Type.NUMBER, description: 'Углеводы в граммах' },
                fiber_g: { type: Type.NUMBER, description: 'Клетчатка в граммах' },
              },
              required: ['proteins_g', 'fats_g', 'carbs_g', 'fiber_g'],
            },
            confidence: { type: Type.NUMBER, description: 'Точность от 0.0 до 1.0' },
            health_score: { type: Type.NUMBER, description: 'Оценка полезности от 1 до 10' },
            health_tip: { type: Type.STRING, description: 'Краткий полезный фитнес-совет на русском' },
          },
          required: ['title', 'meal_type', 'calories', 'macros', 'confidence', 'health_score', 'health_tip'],
        },
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing food:', error);
    res.status(500).json({
      error: 'Ошибка при анализе фотографии через Gemini API',
      details: error.message || String(error),
    });
  }
});

// 1.1 AI Recipe Generator (by Target Calories & Goal)
app.post('/api/gemini/generate-recipe', async (req, res) => {
  try {
    const { targetCalories = 400, mealType = 'lunch', userGoal = 'lose', preferences = '' } = req.body;

    const ai = getGeminiClient();

    const goalLabel = userGoal === 'lose' ? 'Снижение веса / Сжигание жира' : userGoal === 'gain' ? 'Набор мышечной массы' : 'Поддержание формы';

    const systemInstruction = `Ты профессиональный ИИ-шеф и нутрициолог приложения FitAI.
Сгенерируй 1 вкусный, легкий в приготовлении и полезный рецепт блюда.
Параметры пользователя:
- Целевая калорийность: около ${targetCalories} ккал
- Прием пищи: ${mealType}
- Цель пользователя: ${goalLabel}
${preferences ? `- Особые пожелания / предпочтения: ${preferences}` : ''}

ОБЯЗАТЕЛЬНО верни результат в СТРОГОМ формате JSON:
{
  "title": "Название рецепта на русском",
  "meal_type": "${mealType}",
  "calories": ${targetCalories},
  "macros": { "proteins_g": 30, "fats_g": 12, "carbs_g": 40, "fiber_g": 6 },
  "prep_time_mins": 15,
  "ingredients": ["Ингредиент 1 с количеством", "Ингредиент 2"],
  "instructions": ["1. Шаг 1...", "2. Шаг 2..."],
  "why_it_fits_goal": "Объяснение, почему этот рецепт идеален под цель ${goalLabel}",
  "health_score": 9
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: 'Сгенерируй рецепт блюда.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating recipe:', error);
    res.status(500).json({
      error: 'Ошибка при генерации рецепта через Gemini API',
      details: error.message || String(error),
    });
  }
});

// 1.2 Fridge Cook ("Что у меня в холодильнике?")
app.post('/api/gemini/fridge-recipe', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', ingredientsText = '', userGoal = 'lose' } = req.body;

    const ai = getGeminiClient();

    const goalLabel = userGoal === 'lose' ? 'Снижение веса (высокий объем, малая калорийность, много белка/клетчатки)' : userGoal === 'gain' ? 'Набор мышечной массы (высокий белок, калорийная плотность)' : 'Поддержание формы (сбалансированный рацион)';

    const promptText = `Ты ИИ-шеф повар "Что у меня в холодильнике?".
Проанализируй предоставленное фото холодильника / продуктов или список ингредиентов.
1. Распознай доступные ингредиенты.
2. Придумай 1-2 идеальных, простых и вкусных рецепта из этих продуктов с учетом цели пользователя: "${goalLabel}".
${ingredientsText ? `Дополнительные ингредиенты от пользователя: "${ingredientsText}"` : ''}

ОБЯЗАТЕЛЬНО верни результат в СТРОГОМ формате JSON:
{
  "detected_ingredients": ["Ингредиент 1", "Ингредиент 2"],
  "suggested_recipes": [
    {
      "title": "Название блюда",
      "meal_type": "lunch",
      "calories": 420,
      "macros": { "proteins_g": 32, "fats_g": 14, "carbs_g": 38, "fiber_g": 5 },
      "prep_time_mins": 15,
      "ingredients": ["3 яйца", "50г сыра", "1 томат"],
      "instructions": ["1. Шаг 1...", "2. Шаг 2..."],
      "why_it_fits_goal": "Пояснение с учетом цели ${goalLabel}",
      "health_score": 9
    }
  ],
  "ai_fridge_comment": "Дружелюбный комментарий от ИИ-шефа про содержимое холодильника"
}`;

    let contents: any;
    if (imageBase64) {
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      contents = {
        parts: [
          { inlineData: { data: cleanBase64, mimeType } },
          { text: promptText },
        ],
      };
    } else {
      contents = promptText;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing fridge:', error);
    res.status(500).json({
      error: 'Ошибка при анализе содержимого холодильника',
      details: error.message || String(error),
    });
  }
});

// 2. Text or Voice Prompt Parser
app.post('/api/gemini/parse-text-voice', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    const ai = getGeminiClient();

    const systemInstruction = `Ты фитнес-ассистент FitAI. Пользователь передал текст или расшифровку голоса: "${prompt}".
Распознай намерение пользователя. Оно может быть:
1) "food" — запись приема пищи (например: "съел творог 200г с бананом и кофе"). Рассчитай калории и БЖУК.
2) "workout" — запись тренировки (например: "пробежал 5км за 30 минут" или "силовая 45 минут"). Рассчитай сожженные калории.
3) "weight" — запись текущего веса (например: "мой вес сегодня 78.5 кг").

Ответь СТРОГО в формате JSON без тегов markdown.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, description: 'food, workout, или weight' },
            meal: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                proteins_g: { type: Type.NUMBER },
                fats_g: { type: Type.NUMBER },
                carbs_g: { type: Type.NUMBER },
                fiber_g: { type: Type.NUMBER },
                meal_type: { type: Type.STRING, description: 'breakfast, lunch, dinner, или snack' },
              },
            },
            workout: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                duration_minutes: { type: Type.NUMBER },
                calories_burned: { type: Type.NUMBER },
              },
            },
            weight: {
              type: Type.OBJECT,
              properties: {
                weight_kg: { type: Type.NUMBER },
              },
            },
            explanation: { type: Type.STRING, description: 'Краткое пояснение расчетов на русском' },
          },
          required: ['type', 'explanation'],
        },
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error parsing text/voice:', error);
    res.status(500).json({
      error: 'Ошибка при обработке запроса ИИ',
      details: error.message || String(error),
    });
  }
});

// 3. AI Workout & Nutrition Plan Generation (System Prompt adhering strictly to spec)
app.post('/api/gemini/generate-workout', async (req, res) => {
  try {
    const { age, gender, weight_kg, height_cm, activity_level, goal, frequency, focus_custom } = req.body;

    const ai = getGeminiClient();

    const systemInstruction = `Ты профессиональный ИИ-нутрициолог и персональный тренер FitAI.
Сгенерируй персональную норму КБЖУ и недельный план тренировок для пользователя:
- Возраст: ${age || 26} лет
- Пол: ${gender === 'female' ? 'Женский' : 'Мужской'}
- Вес: ${weight_kg || 78.5} кг
- Рост: ${height_cm || 180} см
- Уровень активности: ${activity_level || 'moderate'}
- Цель: ${goal || 'lose'} (lose - снижение веса и рельеф, maintain - поддержание формы, gain - набор мышечной массы)
- Частота тренировок в неделю: ${frequency || 3}
${focus_custom ? `- Особые пожелания: ${focus_custom}` : ''}

ОБЯЗАТЕЛЬНО верни результат в СТРОГОМ формате JSON без оформления Markdown!
Структура ответа должна быть строго следующей:
{
  "nutrition": {
    "target_calories": 2400,
    "macros": { "proteins_g": 160, "fats_g": 80, "carbs_g": 260, "fiber_g": 30 },
    "water_ml": 2500,
    "daily_steps": 8000
  },
  "workout_plan": {
    "weekly_frequency": 3,
    "focus": "Снижение веса и рельеф",
    "schedule": [
      {
        "day": "Понедельник",
        "workout_name": "Силовая фуллбоди",
        "type": "strength",
        "estimated_calories_burn": 350,
        "exercises": [{ "name": "Приседания", "sets": 3, "reps": "12-15" }]
      }
    ]
  }
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: 'Сгенерируй персональный ИИ-план питания и тренировок.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating workout plan:', error);
    res.status(500).json({
      error: 'Ошибка при генерации ИИ-плана тренировок',
      details: error.message || String(error),
    });
  }
});

// 4. AI Coach Chat Assistant
app.post('/api/gemini/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const ai = getGeminiClient();

    const lastMessage = messages[messages.length - 1]?.content || 'Привет';

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: lastMessage,
      config: {
        systemInstruction: `Ты — экспертный дружелюбный ИИ-тренер и нутрициолог приложения FitAI. 
Отвечай вежливо, мотивирующе, на русском языке. Давай точные советы по питанию, тренировкам, рельефу и восстановлению. Пиши лаконично и структурировано с использованием эмодзи.`,
      },
    });

    res.json({ reply: response.text || 'Извините, не удалось сформировать ответ.' });
  } catch (error: any) {
    console.error('Error in AI Coach Chat:', error);
    res.status(500).json({
      error: 'Ошибка чата ИИ-тренера',
      details: error.message || String(error),
    });
  }
});

// 5. AI Day Nutrition Analysis
app.post('/api/gemini/analyze-day', async (req, res) => {
  try {
    const { meals, targetCalories, targetMacros, date } = req.body;

    if (!meals || !Array.isArray(meals) || meals.length === 0) {
      return res.status(400).json({ error: 'Записи приемов пищи за день отсутствуют.' });
    }

    const ai = getGeminiClient();

    const mealsSummary = meals
      .map(
        (m: any, idx: number) =>
          `${idx + 1}. [${m.meal_type || 'прием пищи'}] "${m.title}": ${m.calories} ккал (Белки: ${m.proteins_g}г, Жиры: ${m.fats_g}г, Углеводы: ${m.carbs_g}г, Клетчатка: ${m.fiber_g || 0}г)`
      )
      .join('\n');

    const totalCals = meals.reduce((s: number, m: any) => s + (Number(m.calories) || 0), 0);
    const totalP = meals.reduce((s: number, m: any) => s + (Number(m.proteins_g) || 0), 0);
    const totalF = meals.reduce((s: number, m: any) => s + (Number(m.fats_g) || 0), 0);
    const totalC = meals.reduce((s: number, m: any) => s + (Number(m.carbs_g) || 0), 0);
    const totalFib = meals.reduce((s: number, m: any) => s + (Number(m.fiber_g) || 0), 0);

    const systemInstruction = `Ты эксперт-нутрициолог и диетолог FitAI.
Проанализируй дневной рацион пользователя за ${date || 'сегодня'}:

Сводка съеденного за день:
${mealsSummary}

Итого за день:
- Калории: ${totalCals} ккал ${targetCalories ? `(Цель: ${targetCalories} ккал)` : ''}
- Белки: ${Math.round(totalP)}г ${targetMacros?.proteins_g ? `(Цель: ${targetMacros.proteins_g}г)` : ''}
- Жиры: ${Math.round(totalF)}г ${targetMacros?.fats_g ? `(Цель: ${targetMacros.fats_g}г)` : ''}
- Углеводы: ${Math.round(totalC)}г ${targetMacros?.carbs_g ? `(Цель: ${targetMacros.carbs_g}г)` : ''}
- Клетчатка: ${Math.round(totalFib)}г ${targetMacros?.fiber_g ? `(Цель: ${targetMacros.fiber_g}г)` : ''}

Дай подробную, профессиональную, но понятную оценку дня с практическими советами по улучшению на русском языке.
Ответь СТРОГО в формате JSON со следующей структурой:
{
  "score": "8.5/10",
  "status_title": "Отличный сбалансированный день!",
  "summary": "Краткая общая оценка рациона...",
  "pros": ["Плюс 1", "Плюс 2"],
  "recommendations": ["Совет 1", "Совет 2"],
  "macro_evaluation": "Оценка баланса белков, жиров и углеводов"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: 'Проанализируй дневной рацион.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.STRING },
            status_title: { type: Type.STRING },
            summary: { type: Type.STRING },
            pros: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            macro_evaluation: { type: Type.STRING },
          },
          required: ['score', 'status_title', 'summary', 'pros', 'recommendations', 'macro_evaluation'],
        },
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing day nutrition:', error);
    res.status(500).json({
      error: 'Ошибка при анализе рациона за день',
      details: error.message || String(error),
    });
  }
});

// 6. AI Weather Activity Recommendation
app.post('/api/gemini/weather-advice', async (req, res) => {
  try {
    const { temp, condition, city, userGoal } = req.body;

    const ai = getGeminiClient();

    const systemInstruction = `Ты фитнес-тренер и эксперт по активности CalZen.
Дай персональную рекомендацию по выбору типа и локации тренировки на сегодня исходя из погоды.

Данные о погоде:
- Город: ${city || 'Ваш город'}
- Температура: ${temp !== undefined ? `${temp}°C` : 'Не указана'}
- Состояние: ${condition || 'Обычная погода'}
- Цель пользователя: ${userGoal || 'Поддержание формы'}

Сформулируй краткую, практичную и вдохновляющую рекомендацию на русском языке.
Ответь СТРОГО в формате JSON со следующей структурой:
{
  "recommendation_title": "Заголовок совета (например: Сегодня лучше тренироваться дома)",
  "recommended_location": "Дома" | "На улице" | "В спортзале",
  "recommended_workout": "Название рекомендуемой активности (например: Домашняя круговая тренировка, Бег в парке, Йога)",
  "ai_advice": "Подробный совет 2-3 предложения с учетом погоды...",
  "clothing_tip": "Короткий совет по экипировке или экипировке для выхода"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: 'Дай рекомендацию по тренировке с учетом погоды.',
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendation_title: { type: Type.STRING },
            recommended_location: { type: Type.STRING },
            recommended_workout: { type: Type.STRING },
            ai_advice: { type: Type.STRING },
            clothing_tip: { type: Type.STRING },
          },
          required: [
            'recommendation_title',
            'recommended_location',
            'recommended_workout',
            'ai_advice',
            'clothing_tip',
          ],
        },
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating weather activity advice:', error);
    res.status(500).json({
      error: 'Ошибка при получении совета ИИ по погоде',
      details: error.message || String(error),
    });
  }
});

// ==========================================
// 5. CLOUD DATABASE SYNC BETWEEN DEVICES
// ==========================================
import fs from 'fs';

const SYNC_DATA_FILE = path.join(process.cwd(), 'cloud_users_db.json');

function loadCloudDatabase(): Record<string, any> {
  try {
    if (fs.existsSync(SYNC_DATA_FILE)) {
      const content = fs.readFileSync(SYNC_DATA_FILE, 'utf-8');
      return JSON.parse(content || '{}');
    }
  } catch (e) {
    console.warn('Failed to read cloud_users_db.json:', e);
  }
  return {};
}

function saveCloudDatabase(data: Record<string, any>) {
  try {
    fs.writeFileSync(SYNC_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Failed to write cloud_users_db.json:', e);
  }
}

// Memory cache backed by persistent file
let cloudDbCache: Record<string, any> = loadCloudDatabase();

app.get('/api/sync/get', (req, res) => {
  try {
    const rawEmail = (req.query.email as string) || '';
    const email = rawEmail.trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'Email parameter is required.' });
    }

    const userData = cloudDbCache[email] || null;
    res.json({ success: true, exists: !!userData, data: userData });
  } catch (e: any) {
    console.error('Error getting sync data:', e);
    res.status(500).json({ error: 'Internal server error during sync get.' });
  }
});

app.post('/api/sync/save', (req, res) => {
  try {
    const { email: rawEmail, profile, meals, workouts, weights, water, steps, favorites } = req.body;
    const email = (rawEmail || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ error: 'Email parameter is required.' });
    }

    const existing = cloudDbCache[email] || {};
    const updatedStore = {
      ...existing,
      email,
      updated_at: Date.now(),
      profile: profile !== undefined ? profile : existing.profile,
      meals: meals !== undefined ? meals : existing.meals,
      workouts: workouts !== undefined ? workouts : existing.workouts,
      weights: weights !== undefined ? weights : existing.weights,
      water: water !== undefined ? { ...(existing.water || {}), ...water } : existing.water,
      steps: steps !== undefined ? { ...(existing.steps || {}), ...steps } : existing.steps,
      favorites: favorites !== undefined ? favorites : existing.favorites,
    };

    cloudDbCache[email] = updatedStore;
    saveCloudDatabase(cloudDbCache);

    res.json({ success: true, updated_at: updatedStore.updated_at });
  } catch (e: any) {
    console.error('Error saving sync data:', e);
    res.status(500).json({ error: 'Internal server error during sync save.' });
  }
});

// ==========================================
// VITE MIDDLEWARE & SERVER STARTUP
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FitAI Server running on http://localhost:${PORT}`);
  });
}

startServer();
