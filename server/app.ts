import { installIntegrations } from './integrations.js';
import { analysis, entry, responses, geminiStatus } from './geminiValidation.js';
import express from 'express';
import { Type } from '@google/genai';
import dotenv from 'dotenv';
import { executeGeminiWithRotation, getGeminiModel } from '../src/lib/geminiKeyRotation.js';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

const app = express();
installIntegrations(app);

// Increase payload limit for base64 image uploads

// ==========================================
// API ROUTES
// ==========================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.match(/^[0-9a-f]{40}$/)?.[0],
    server_now: new Date().toISOString(),
    server_timestamp: Date.now(),
    time: new Date().toISOString(),
  });
});

// Telegram Bot Webhook Endpoint
app.post('/api/telegram-webhook', async (req, res) => {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (!process.env.TELEGRAM_BOT_TOKEN || !secret || req.get('X-Telegram-Bot-Api-Secret-Token') !== secret)
      return res.sendStatus(403);
    const update = req.body;
    const msg = update?.message || update?.callback_query?.message;
    if (!msg || !msg.chat?.id) {
      return res.status(200).json({ ok: true, ignored: 'no_chat_id' });
    }

    const chatId = msg.chat.id;
    const rawText = (msg.text || '').trim();
    const rawCommand = rawText.split(' ')[0].toLowerCase();
    const command = rawCommand.split('@')[0];
    const botToken = process.env.TELEGRAM_BOT_TOKEN!;
    const appUrl = process.env.FITAI_APP_URL;
    if (!appUrl?.startsWith('https://')) return res.sendStatus(503);

    const sendReply = async (text: string, withBtn = true) => {
      const payload: Record<string, any> = {
        chat_id: chatId,
        text: text,
        parse_mode: 'HTML',
      };
      if (withBtn) {
        payload.reply_markup = {
          inline_keyboard: [
            [
              {
                text: '🚀 Открыть FitAI Трекер',
                web_app: { url: appUrl },
              },
            ],
          ],
        };
      }

      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (!tgRes.ok || !(await tgRes.json()).ok) throw Error();
    };

    switch (command) {
      case '/start': {
        const startMsg = `Привет! 👋 Я твой умный фитнес-ассистент FitAI.

В приложении войдите в свой аккаунт. Фоновые уведомления не подключены.

👇 Жми кнопку ниже, чтобы запустить трекер!`;
        await sendReply(startMsg, true);
        break;
      }

      case '/fasting': {
        const fastingMsg = `🍽 Проверьте таймер голодания в FitAI!`;
        await sendReply(fastingMsg, true);
        break;
      }

      case '/stats': {
        const statsMsg = `📊 <b>Твоя статистика на сегодня:</b>\n\nНажми кнопку ниже, чтобы просмотреть подробный дневник!`;
        await sendReply(statsMsg, true);
        break;
      }

      case '/water': {
        const waterMsg = `💧 <b>Водный баланс</b>\n\nПоддерживай водный баланс в течение дня. Выпей стакан воды и отметь его в трекере! 🚰`;
        await sendReply(waterMsg, true);
        break;
      }

      case '/help':
      default: {
        const helpMsg = `ℹ️ <b>Справка FitAI</b>
Откройте приложение, чтобы посмотреть дневник. Напоминания доступны при открытом приложении.

<b>Доступные команды:</b>
/start — Открыть FitAI
/fasting — Статус интервального голодания
/stats — Моя статистика за день
/water — Проверить водный баланс`;
        await sendReply(helpMsg, true);
        break;
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Webhook error:');
    return res.status(502).json({ ok: false });
  }
});

// Dedicated Server Time Offset synchronization endpoint
app.get('/api/time', (req, res) => {
  const now = Date.now();
  res.json({
    status: 'ok',
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.match(/^[0-9a-f]{40}$/)?.[0],
    server_now: new Date(now).toISOString(),
    server_timestamp: now,
  });
});

// Helper to safely parse JSON from Gemini text output
function parseGeminiJson<T>(rawText: string, fallback: T): T {
  try {
    if (!rawText) return fallback;
    let clean = rawText.trim();

    // Remove markdown codeblock wrapper if present
    clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

    // Extract JSON object or array bounds
    const firstBrace = clean.search(/[\{\[]/);
    const lastBrace = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'));
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      clean = clean.slice(firstBrace, lastBrace + 1);
    }

    // Clean up internal non-ASCII garbage delimiters if any
    clean = clean.replace(/政治/g, '');

    const parsed = JSON.parse(clean);
    return parsed;
  } catch (e) {
    console.warn('Gemini returned invalid JSON');
    return fallback;
  }
}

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

    // Prepare image inline parts for Gemini
    const imageParts = rawImagesList.map((img) => {
      const match = typeof img === 'string' && img.match(/^data:(image\/(?:png|jpeg|webp));base64,/i);
      if (typeof img !== 'string' || (img.startsWith('data:') && !match)) throw Error('Unsupported file');
      const cleanBase64 = match ? img.slice(match[0].length) : img;
      return {
        inlineData: {
          data: cleanBase64,
          mimeType: match ? match[1] : mimeType,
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

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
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
            required: [
              'title',
              'meal_type',
              'calories',
              'macros',
              'confidence',
              'health_score',
              'health_tip',
            ],
          },
        },
      }),
    );

    const rawJson = response.text || '{}';
    res.json(analysis.parse(parseGeminiJson(rawJson, null)));
  } catch (error: any) {
    console.error('Error analyzing food:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при анализе фотографии через Gemini API',
    });
  }
});

// 1.1 AI Recipe Generator (by Target Calories & Goal)
app.post('/api/gemini/generate-recipe', async (req, res) => {
  try {
    const { targetCalories, mealType = 'lunch', userGoal = 'lose', preferences = '' } = req.body;
    if (!Number.isFinite(targetCalories) || targetCalories < 1)
      return res.status(400).json({ error: 'Укажите калорийность порции.' });

    const goalLabel =
      userGoal === 'lose'
        ? 'Снижение веса / Сжигание жира'
        : userGoal === 'gain'
          ? 'Набор мышечной массы'
          : 'Поддержание формы';

    const systemInstruction = `Ты профессиональный ИИ-шеф и нутрициолог приложения FitAI.
Сгенерируй рецепт на одну порцию. Для каждого ингредиента укажи количество в граммах, мл или штуках.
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

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: 'Сгенерируй рецепт блюда.',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = responses[req.route.path as keyof typeof responses].parse(JSON.parse(jsonText));
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating recipe:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при генерации рецепта через Gemini API',
    });
  }
});

// 1.2 Fridge Cook ("Что у меня в холодильнике?")
app.post('/api/gemini/fridge-recipe', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', ingredientsText = '', userGoal = 'lose' } = req.body;
    if (!imageBase64 && !String(ingredientsText).trim())
      return res.status(400).json({ error: 'Укажите продукты.' });

    const goalLabel =
      userGoal === 'lose'
        ? 'Снижение веса (высокий объем, малая калорийность, много белка/клетчатки)'
        : userGoal === 'gain'
          ? 'Набор мышечной массы (высокий белок, калорийная плотность)'
          : 'Поддержание формы (сбалансированный рацион)';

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
        parts: [{ inlineData: { data: cleanBase64, mimeType } }, { text: promptText }],
      };
    } else {
      contents = promptText;
    }

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
        contents,
        config: {
          responseMimeType: 'application/json',
        },
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = responses[req.route.path as keyof typeof responses].parse(JSON.parse(jsonText));
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing fridge:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при анализе содержимого холодильника',
    });
  }
});

// 2. Text or Voice Prompt Parser
app.post('/api/gemini/parse-text-voice', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    const systemInstruction = `Ты профессиональный фитнес-ассистент и диетолог FitAI. Пользователь передал текст или расшифровку голоса: "${prompt}".
Распознай намерение пользователя. Оно может быть:
1) "food" — запись приема пищи (например: "съел творог 200г с бананом и кофе"). Рассчитай точные калории и БЖУК (белки, жиры, углеводы, клетчатка в граммах).
2) "workout" — запись тренировки (например: "пробежал 5км за 30 минут" или "силовая 45 минут"). Рассчитай сожженные калории и длительность.
3) "weight" — запись текущего веса (например: "мой вес сегодня 78.5 кг").

КРИТИЧЕСКИ ВАЖНО ДЛЯ "food":
- Обязательно рассчитай макронутриенты: calories, proteins_g, fats_g, carbs_g, fiber_g.
- Значения должны соответствовать переданному массе/порции (например, для 200г каши посчитай КБЖУ именно на 200г).
- Поле "title" должно быть СТРОГО чистым читаемым русским названием блюда или тренировки (например "Овсяная каша с ягодами" или "Пробежка 5 км"). В заголовке НЕ должно быть системного текста, фигурных скобок, двоеточий или JSON ключей!
Ответь СТРОГО в формате JSON.`;

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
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
                  calories: { type: Type.NUMBER, description: 'Калории в ккал' },
                  proteins_g: { type: Type.NUMBER, description: 'Белки в граммах' },
                  fats_g: { type: Type.NUMBER, description: 'Жиры в граммах' },
                  carbs_g: { type: Type.NUMBER, description: 'Углеводы в граммах' },
                  fiber_g: { type: Type.NUMBER, description: 'Клетчатка в граммах' },
                  meal_type: { type: Type.STRING, description: 'breakfast, lunch, dinner, или snack' },
                },
                required: ['title', 'calories', 'proteins_g', 'fats_g', 'carbs_g'],
              },
              workout: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  duration_minutes: { type: Type.NUMBER },
                  calories_burned: { type: Type.NUMBER },
                },
                required: ['title', 'calories_burned', 'duration_minutes'],
              },
              weight: {
                type: Type.OBJECT,
                properties: {
                  weight_kg: { type: Type.NUMBER },
                },
                required: ['weight_kg'],
              },
              explanation: { type: Type.STRING, description: 'Краткое пояснение расчетов на русском' },
            },
            required: ['type', 'explanation'],
          },
        },
      }),
    );

    const rawJson = response.text || '{}';
    res.json(entry.parse(parseGeminiJson(rawJson, null)));
  } catch (error: any) {
    console.error('Error parsing text/voice:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при обработке запроса ИИ',
    });
  }
});

// 3. AI Workout & Nutrition Plan Generation (Elite Fitness Trainer & Physiology Expert)
app.post('/api/gemini/generate-workout', async (req, res) => {
  try {
    const {
      age,
      gender = 'male',
      weight_kg,
      height_cm,
      activity_level = 'moderate',
      goal = 'lose',
      frequency,
      venue = 'gym',
      focus,
      focus_custom,
    } = req.body;

    const chosenVenue =
      venue === 'home'
        ? 'Дома (только гантели, резинки, вес тела)'
        : venue === 'outdoor' || venue === 'street'
          ? 'На улице / спортплощадке (турники, брусья, бег, вес тела)'
          : 'В тренажерном зале (штанги, тренажеры, блоки, гантели)';
    const chosenFocus =
      focus ||
      focus_custom ||
      (gender === 'female' ? 'Ягодицы, бедра и рельеф' : 'Базовая сила, грудь и спина');

    const systemInstruction = `Ты — элитный фитнес-тренер и эксперт по спортивной физиологии. Твоя задача — составлять персонализированные тренировочные планы на основе входящих данных: пола, цели, уровня активности, места проведения и выбранного фокуса на группу мышц.

ВХОДНЫЕ ДАННЫЕ ПОЛЬЗОВАТЕЛЯ:
- Пол: ${gender === 'female' ? 'Женский' : 'Мужской'}
- Возраст: ${age || 26} лет
- Вес: ${weight_kg || 75} кг, Рост: ${height_cm || 178} см
- Уровень активности: ${activity_level}
- Цель: ${goal} (lose - снижение веса и рельеф, maintain - поддержание формы, gain - набор мышечной массы)
- Место тренировок: ${chosenVenue} (${venue})
- Выбранный фокус на группу мышц: ${chosenFocus}
- Частота тренировок в неделю: ${frequency || (activity_level === 'sedentary' ? 3 : activity_level === 'light' ? 3 : activity_level === 'moderate' ? 4 : 5)}

ПРАВИЛА ГЕНЕРАЦИИ:
1. АДАПТАЦИЯ ПО ПОЛУ:
   - Если пол мужской: делать упор на развитие базовой силы, гипертрофию мышц груди, спины и плечевого пояса.
   - Если пол женский: делать акцент на развитие мышц ягодиц, задней поверхности бедра, тонус грудных мышц (через жимы под углом) и мышц кора.

2. УЧЕТ АКТИВНОСТИ И РАЗНООБРАЗИЯ:
   - Никогда не предлагай две одинаковые тренировки подряд.
   - Если пользователь выбирает конкретный фокус (напр. "Ягодицы" или "Грудь"), 50% объема тренировки должны составлять упражнения на эту группу, остальные 50% — поддерживающие упражнения на всё тело.
   - Учитывай место: если "Дома" — использовать ТОЛЬКО гантели, резинки или вес тела. Если "В зале" — использовать штанги, тренажеры и блоки. Если "На улице" (outdoor/street) — использовать турники, брусья, бег, собственный вес тела и скамьи.

3. ФОРМАТ ОТВЕТА:
   - Верни ответ СТРОГО в формате JSON без markdown блоков!
   - Включи расписание на ВСЕ 7 дней недели: понедельник, вторник, среда, четверг, пятница, суббота, воскресенье.
   - Дни отдыха: type: "rest", полезные упражнения на стретчинг/МФР/прогулку.
   - Тренировочные дни: type: "strength" | "cardio" | "hiit" | "flexibility", workout_name, estimated_calories_burn (200-500 ккал), duration_minutes (30-60 мин), exercises (3-6 упражнений с name, sets, reps, notes).

4. ВАЖНО:
   - Не повторяй упражнения из предыдущего дня.
   - Если уровень активности высокий (4+ тренировки), добавляй принципы суперсетов или дроп-сетов для интенсивности (указывай в notes).

ОБЯЗАТЕЛЬНАЯ СТРУКТУРА JSON:
{
  "nutrition": {
    "target_calories": 2200,
    "macros": { "proteins_g": 150, "fats_g": 70, "carbs_g": 240, "fiber_g": 30 },
    "water_ml": 2500,
    "daily_steps": 8000
  },
  "workout_plan": {
    "weekly_frequency": 3,
    "focus": "${chosenFocus}",
    "venue": "${venue}",
    "weekly_json": {
      "monday": {
        "title": "Название тренировки",
        "type": "strength",
        "location": "${venue}",
        "estimated_calories": 300,
        "duration_minutes": 45,
        "exercises": [
          { "name": "Приседания со штангой", "sets": 4, "reps": "10-12", "notes": "Контролируй спину и колени" }
        ]
      },
      "tuesday": {
        "title": "Выходной / Восстановление",
        "type": "rest",
        "location": "${venue}",
        "estimated_calories": 50,
        "duration_minutes": 15,
        "exercises": [
          { "name": "Мягкая растяжка и МФР", "sets": 1, "reps": "15 мин", "notes": "Для лучшего восстановления мышц" }
        ]
      },
      "wednesday": { "title": "...", "type": "strength", "location": "${venue}", "estimated_calories": 320, "duration_minutes": 45, "exercises": [] },
      "thursday": { "title": "...", "type": "rest", "location": "${venue}", "estimated_calories": 50, "duration_minutes": 15, "exercises": [] },
      "friday": { "title": "...", "type": "strength", "location": "${venue}", "estimated_calories": 340, "duration_minutes": 50, "exercises": [] },
      "saturday": { "title": "...", "type": "cardio", "location": "${venue}", "estimated_calories": 280, "duration_minutes": 40, "exercises": [] },
      "sunday": { "title": "Выходной", "type": "rest", "location": "${venue}", "estimated_calories": 0, "duration_minutes": 0, "exercises": [] }
    },
    "schedule": [
      {
        "day": "Понедельник",
        "workout_name": "Название тренировки",
        "type": "strength",
        "venue": "${venue}",
        "estimated_calories_burn": 300,
        "duration_minutes": 45,
        "exercises": [
          { "name": "Приседания со штангой", "sets": 4, "reps": "10-12", "notes": "Контролируй спину" }
        ]
      }
    ]
  }
}`;

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: 'Составь умный персонализированный недельный план тренировок и нормы питания.',
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = parseGeminiJson<any>(jsonText, {});

    // Ensure schedule mapping is consistent across Russian day names if needed
    if (parsed.workout_plan) {
      const daysRu = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
      const daysEn = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

      if (
        !parsed.workout_plan.schedule ||
        !Array.isArray(parsed.workout_plan.schedule) ||
        parsed.workout_plan.schedule.length < 7
      ) {
        if (daysEn.every((key) => parsed.workout_plan.weekly_json?.[key])) {
          parsed.workout_plan.schedule = daysEn.map((enKey, idx) => {
            const dayData = parsed.workout_plan.weekly_json[enKey] || {};
            return {
              day: daysRu[idx],
              workout_name:
                dayData.title ||
                dayData.workout_title ||
                (dayData.type === 'rest' ? 'Выходной' : 'Тренировка'),
              type: dayData.type || 'strength',
              venue: dayData.location || venue,
              estimated_calories_burn: dayData.estimated_calories || 250,
              duration_minutes: dayData.duration_minutes || 45,
              exercises: Array.isArray(dayData.exercises) ? dayData.exercises : [],
            };
          });
        }
      }

      // Fill in weekly_json if missing
      if (!parsed.workout_plan.weekly_json && Array.isArray(parsed.workout_plan.schedule)) {
        parsed.workout_plan.weekly_json = {};
        parsed.workout_plan.schedule.forEach((item: any, idx: number) => {
          const enKey = daysEn[idx] || `day_${idx}`;
          parsed.workout_plan.weekly_json[enKey] = {
            title: item.workout_name,
            type: item.type,
            location: item.venue || venue,
            estimated_calories: item.estimated_calories_burn,
            duration_minutes: item.duration_minutes || 45,
            exercises: item.exercises || [],
          };
        });
      }
    }

    if (
      parsed?.workout_plan?.schedule?.length !== 7 ||
      !parsed.workout_plan.schedule.every(
        (day: any) => typeof day?.day === 'string' && Array.isArray(day.exercises),
      )
    )
      return res.status(502).json({ error: 'План неполный. Повторите запрос.' });
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating workout plan:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при генерации ИИ-плана тренировок',
    });
  }
});

// 3.1 Targeted AI Workout Adaptation for Venue (Single Day Rewriting)
app.post('/api/gemini/adapt-workout-venue', async (req, res) => {
  try {
    const {
      day = 'Понедельник',
      currentWorkout,
      targetVenue = 'home',
      gender = 'male',
      goal = 'lose',
      activity_level = 'moderate',
      focus,
    } = req.body;

    const venueDescription =
      targetVenue === 'home'
        ? 'Дома (ИСКЛЮЧИТЕЛЬНО гантели, фитнес-резинки или собственный вес тела. Запрещены стационарные тренажеры и тяжелые штанги)'
        : targetVenue === 'outdoor' || targetVenue === 'street'
          ? 'На улице / спортплощадке (турники, брусья, интервалы, бег, скамьи, калистеника. Никаких штанг и тренажеров)'
          : 'В тренажерном зале (штанги, блочные тренажеры, тренажеры с дисками, кроссоверы, гантельный ряд)';

    const systemInstruction = `Ты — элитный фитнес-тренер и эксперт по спортивной физиологии. Твоя задача — точечно адаптировать и переписать тренировку на ${day} под новое место проведения: ${venueDescription}.

ДАННЫЕ ТЕКУЩЕЙ ТРЕНИРОВКИ:
- Исходное название: ${currentWorkout?.workout_name || 'Силовая тренировка'}
- Исходный тип: ${currentWorkout?.type || 'strength'}
- Исходные упражнения: ${JSON.stringify(currentWorkout?.exercises || [])}
- Целевое место проведения: ${targetVenue}
- Пол пользователя: ${gender === 'female' ? 'Женский (акцент на ягодицы, бедра, кор, тонус)' : 'Мужской (акцент на базовую силу, грудь, спину, плечи)'}
- Цель: ${goal}
- Уровень активности: ${activity_level}
${focus ? `- Выбранный фокус: ${focus}` : ''}

ПРАВИЛА АДАПТАЦИИ:
1. Полностью замени упражнения на соответствующие целевому месту проведения (${targetVenue}):
   - Если 'home': используй упражнения с гантелями, фитнес-резинками, табуретом/диваном или весом тела.
   - Если 'outdoor' / 'street': используй турники, брусья, запрыгивания на скамью, отжимания от скамьи, интервальный бег, планки.
   - Если 'gym': используй штанги, жимовые скамьи, блочные тяги, кроссоверы, тренажер Смита, гантели.
2. Сохраняй целевую направленность дня (если тренировался верх тела / спина / ноги, сохрани эту мышечную группу).
3. Примени гендерный акцент: для женщин — акцент на ягодицы/бедра/кор; для мужчин — грудь/спина/плечи.
4. В поле "notes" к каждому упражнению добавь ценный тренерский совет по технике или указание суперсета.
5. Если тип тренировки 'rest' (выходной), предложи приятную разгрузочную активность для этого места (напр. легкая растяжка дома или прогулка на улице).

ФОРМАТ ОТВЕТА СТРОГО JSON:
{
  "workout_name": "Название адаптированной тренировки (бодрое и мотивирующее)",
  "type": "${currentWorkout?.type || 'strength'}",
  "venue": "${targetVenue}",
  "estimated_calories_burn": 280,
  "duration_minutes": 45,
  "exercises": [
    {
      "name": "Название упражнения",
      "sets": 4,
      "reps": "12-15",
      "notes": "Техническая подсказка или совет по биомеханике"
    }
  ]
}`;

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: `Адаптируй тренировку на ${day} под место "${targetVenue}".`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = parseGeminiJson<any>(jsonText, {});

    if (!Array.isArray(parsed?.exercises) || !parsed.exercises.length)
      return res.status(502).json({ error: 'Не удалось адаптировать упражнения.' });
    const adaptedWorkout = {
      day,
      workout_name:
        parsed.workout_name ||
        `${currentWorkout?.workout_name || 'Тренировка'} (${targetVenue === 'home' ? 'Дома' : targetVenue === 'gym' ? 'В зале' : 'На улице'})`,
      type: parsed.type || currentWorkout?.type || 'strength',
      venue: targetVenue,
      estimated_calories_burn: Math.max(
        0,
        Number(parsed.estimated_calories_burn) || currentWorkout?.estimated_calories_burn || 250,
      ),
      duration_minutes: Math.max(
        10,
        Number(parsed.duration_minutes) || currentWorkout?.duration_minutes || 45,
      ),
      exercises:
        Array.isArray(parsed.exercises) && parsed.exercises.length > 0
          ? parsed.exercises
          : currentWorkout?.exercises || [],
    };

    res.json(adaptedWorkout);
  } catch (error: any) {
    console.error('Error adapting workout for venue:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при адаптации тренировки под место проведения',
    });
  }
});

// 4. AI Coach Chat Assistant
app.post('/api/gemini/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    if (
      !Array.isArray(messages) ||
      typeof messages.at(-1)?.content !== 'string' ||
      !messages.at(-1).content.trim()
    ) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const lastMessage = messages[messages.length - 1]?.content || 'Привет';

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: lastMessage,
        config: {
          systemInstruction: `Ты — экспертный дружелюбный ИИ-тренер и нутрициолог приложения FitAI.
Отвечай вежливо, мотивирующе, на русском языке. Давай точные советы по питанию, тренировкам, рельефу и восстановлению. Пиши лаконично и структурировано с использованием эмодзи.`,
        },
      }),
    );

    if (!response.text?.trim()) return res.status(502).json({ error: 'Пустой ответ. Повторите запрос.' });
    res.json({ reply: response.text });
  } catch (error: any) {
    console.error('Error in AI Coach Chat:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка чата ИИ-тренера',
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

    const mealsSummary = meals
      .map(
        (m: any, idx: number) =>
          `${idx + 1}. [${m.meal_type || 'прием пищи'}] "${m.title}": ${m.calories} ккал (Белки: ${m.proteins_g}г, Жиры: ${m.fats_g}г, Углеводы: ${m.carbs_g}г, Клетчатка: ${m.fiber_g || 0}г)`,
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

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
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
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = responses[req.route.path as keyof typeof responses].parse(JSON.parse(jsonText));
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing day nutrition:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при анализе рациона за день',
    });
  }
});

// 6. AI Weather Activity Recommendation
app.post('/api/gemini/weather-advice', async (req, res) => {
  try {
    const { temp, condition, city, userGoal } = req.body;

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

    const response = await executeGeminiWithRotation((ai) =>
      ai.models.generateContent({
        model: getGeminiModel(),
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
      }),
    );

    const jsonText = response.text || '{}';
    const parsed = responses[req.route.path as keyof typeof responses].parse(JSON.parse(jsonText));
    res.json(parsed);
  } catch (error: any) {
    console.error('Error generating weather activity advice:');
    res.status(geminiStatus(error)).json({
      error: 'Ошибка при получении совета ИИ по погоде',
    });
  }
});

export { app };
