var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
var import_fs = __toESM(require("fs"), 1);
import_dotenv.default.config();
var app = (0, import_express.default)();
var PORT = 3e3;
app.use(import_express.default.json({ limit: "20mb" }));
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY missing in environment variables.");
  }
  return new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: (/* @__PURE__ */ new Date()).toISOString() });
});
app.post("/api/gemini/analyze-food", async (req, res) => {
  try {
    const { imageBase64, imagesBase64, mimeType = "image/jpeg", userNotes } = req.body;
    const rawImagesList = [];
    if (Array.isArray(imagesBase64) && imagesBase64.length > 0) {
      rawImagesList.push(...imagesBase64.slice(0, 10));
    } else if (imageBase64) {
      rawImagesList.push(imageBase64);
    }
    if (rawImagesList.length === 0) {
      return res.status(400).json({ error: "At least one image base64 parameter is required." });
    }
    const ai = getGeminiClient();
    const imageParts = rawImagesList.map((img) => {
      const cleanBase64 = img.replace(/^data:image\/\w+;base64,/, "");
      return {
        inlineData: {
          data: cleanBase64,
          mimeType
        }
      };
    });
    const promptText = `\u041F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u0443\u0439 ${rawImagesList.length > 1 ? `\u0432\u0441\u0435 ${rawImagesList.length} \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043D\u044B\u0435 \u0444\u043E\u0442\u043E\u0433\u0440\u0430\u0444\u0438\u0438 \u0431\u043B\u044E\u0434\u0430 / \u043F\u0440\u0438\u0435\u043C\u0430 \u043F\u0438\u0449\u0438 (\u0432\u043C\u0435\u0441\u0442\u0435 \u0438\u043B\u0438 \u043F\u043E \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u0438)` : "\u0444\u043E\u0442\u043E \u0435\u0434\u044B"}.
\u041E\u043F\u0440\u0435\u0434\u0435\u043B\u0438 \u0441\u0443\u043C\u043C\u0430\u0440\u043D\u043E\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0431\u043B\u044E\u0434\u0430/\u0442\u0440\u0430\u043F\u0435\u0437\u044B, \u0442\u0438\u043F \u043F\u0440\u0438\u0435\u043C\u0430 \u043F\u0438\u0449\u0438 (breakfast, lunch, dinner, snack), \u043F\u0440\u0438\u043C\u0435\u0440\u043D\u0443\u044E \u0441\u0443\u043C\u043C\u0430\u0440\u043D\u0443\u044E \u043A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u043E\u0441\u0442\u044C (\u043A\u043A\u0430\u043B), \u0431\u0435\u043B\u043A\u0438, \u0436\u0438\u0440\u044B, \u0443\u0433\u043B\u0435\u0432\u043E\u0434\u044B, \u043A\u043B\u0435\u0442\u0447\u0430\u0442\u043A\u0443 (\u0432 \u0433\u0440\u0430\u043C\u043C\u0430\u0445), \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0443\u0432\u0435\u0440\u0435\u043D\u043D\u043E\u0441\u0442\u0438 \u0440\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u0432\u0430\u043D\u0438\u044F (0.0 - 1.0), \u043E\u0446\u0435\u043D\u043A\u0443 \u043F\u043E\u043B\u0435\u0437\u043D\u043E\u0441\u0442\u0438 \u0434\u043B\u044F \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F (health_score \u043E\u0442 1 \u0434\u043E 10) \u0438 \u0434\u0430\u0439 \u043A\u0440\u0430\u0442\u043A\u0438\u0439 \u043F\u043E\u043B\u0435\u0437\u043D\u044B\u0439 \u0441\u043E\u0432\u0435\u0442 \u043F\u043E \u043F\u0438\u0442\u0430\u043D\u0438\u044E \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435.
\u041A\u0420\u0418\u0422\u0415\u0420\u0418\u0418 \u0414\u041B\u042F health_score (\u043E\u0442 1 \u0434\u043E 10):
- \u041E\u0426\u0415\u041D\u041A\u0410 1-4 (\u041D\u0415\u041F\u041E\u041B\u0415\u0417\u041D\u0410\u042F \u0415\u0414\u0410 / \u0414\u0416\u0410\u041D\u041A-\u0424\u0423\u0414): \u041F\u043E\u043F\u043A\u043E\u0440\u043D (\u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E \u0441\u043B\u0430\u0434\u043A\u0438\u0439/\u0441 \u043A\u0430\u0440\u0430\u043C\u0435\u043B\u044C\u044E), \u0447\u0438\u043F\u0441\u044B, \u043A\u043E\u043D\u0444\u0435\u0442\u044B, \u0432\u044B\u043F\u0435\u0447\u043A\u0430 \u0441 \u0441\u0430\u0445\u0430\u0440\u043E\u043C, \u043A\u0430\u0440\u0442\u043E\u0444\u0435\u043B\u044C \u0444\u0440\u0438, \u0444\u0430\u0441\u0442\u0444\u0443\u0434, \u0433\u0430\u0437\u0438\u0440\u043E\u0432\u043A\u0430, \u043C\u0430\u0439\u043E\u043D\u0435\u0437\u043D\u044B\u0435 \u0441\u043E\u0443\u0441\u044B, \u0442\u0440\u0430\u043D\u0441\u0436\u0438\u0440\u044B. \u0421\u043B\u0430\u0434\u043A\u0438\u0439 \u043F\u043E\u043F\u043A\u043E\u0440\u043D \u0441 \u043A\u0430\u0440\u0430\u043C\u0435\u043B\u044C\u044E \u041E\u0411\u042F\u0417\u0410\u0422\u0415\u041B\u042C\u041D\u041E \u043F\u043E\u043B\u0443\u0447\u0430\u0435\u0442 \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C 2-3 \u0431\u0430\u043B\u043B\u0430!
- \u041E\u0426\u0415\u041D\u041A\u0410 5-7 (\u0421\u0420\u0415\u0414\u041D\u042F\u042F \u041F\u041E\u041B\u042C\u0417\u0410): \u041E\u0431\u044B\u0447\u043D\u044B\u0435 \u0434\u043E\u043C\u0430\u0448\u043D\u0438\u0435 \u0431\u043B\u044E\u0434\u0430, \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u0430\u043D\u043D\u044B\u0435 \u043F\u0440\u043E\u0434\u0443\u043A\u0442\u044B \u0441 \u0443\u043C\u0435\u0440\u0435\u043D\u043D\u043E\u0439 \u0436\u0438\u0440\u043D\u043E\u0441\u0442\u044C\u044E.
- \u041E\u0426\u0415\u041D\u041A\u0410 8-10 (\u0412\u042B\u0421\u041E\u041A\u0410\u042F \u041F\u041E\u041B\u042C\u0417\u0410): \u041D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u043D\u0435\u043F\u0435\u0440\u0435\u0440\u0430\u0431\u043E\u0442\u0430\u043D\u043D\u0430\u044F \u0435\u0434\u0430, \u044F\u0439\u0446\u0430, \u0442\u0432\u043E\u0440\u043E\u0433, \u0440\u044B\u0431\u0430, \u0433\u0440\u0443\u0434\u043A\u0430, \u043E\u0432\u043E\u0449\u0438, \u0437\u0435\u043B\u0435\u043D\u044C, \u044F\u0433\u043E\u0434\u044B, \u0433\u0440\u0435\u0447\u043A\u0430, \u043E\u0432\u0441\u044F\u043D\u043A\u0430.
${userNotes ? `\u0412\u0410\u0416\u041D\u041E! \u0423\u0447\u0442\u0438 \u043A\u043E\u043C\u043C\u0435\u043D\u0442\u0430\u0440\u0438\u0439 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F \u043A \u0444\u043E\u0442\u043E\u0433\u0440\u0430\u0444\u0438\u044F\u043C: "${userNotes}"` : ""}`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: {
        parts: [...imageParts, { text: promptText }]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            title: { type: import_genai.Type.STRING, description: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0431\u043B\u044E\u0434\u0430 \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435" },
            meal_type: { type: import_genai.Type.STRING, description: "breakfast, lunch, dinner, \u0438\u043B\u0438 snack" },
            calories: { type: import_genai.Type.NUMBER, description: "\u041E\u0431\u0449\u0430\u044F \u043A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u043E\u0441\u0442\u044C \u0432 \u043A\u043A\u0430\u043B" },
            macros: {
              type: import_genai.Type.OBJECT,
              properties: {
                proteins_g: { type: import_genai.Type.NUMBER, description: "\u0411\u0435\u043B\u043A\u0438 \u0432 \u0433\u0440\u0430\u043C\u043C\u0430\u0445" },
                fats_g: { type: import_genai.Type.NUMBER, description: "\u0416\u0438\u0440\u044B \u0432 \u0433\u0440\u0430\u043C\u043C\u0430\u0445" },
                carbs_g: { type: import_genai.Type.NUMBER, description: "\u0423\u0433\u043B\u0435\u0432\u043E\u0434\u044B \u0432 \u0433\u0440\u0430\u043C\u043C\u0430\u0445" },
                fiber_g: { type: import_genai.Type.NUMBER, description: "\u041A\u043B\u0435\u0442\u0447\u0430\u0442\u043A\u0430 \u0432 \u0433\u0440\u0430\u043C\u043C\u0430\u0445" }
              },
              required: ["proteins_g", "fats_g", "carbs_g", "fiber_g"]
            },
            confidence: { type: import_genai.Type.NUMBER, description: "\u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043E\u0442 0.0 \u0434\u043E 1.0" },
            health_score: { type: import_genai.Type.NUMBER, description: "\u041E\u0446\u0435\u043D\u043A\u0430 \u043F\u043E\u043B\u0435\u0437\u043D\u043E\u0441\u0442\u0438 \u043E\u0442 1 \u0434\u043E 10" },
            health_tip: { type: import_genai.Type.STRING, description: "\u041A\u0440\u0430\u0442\u043A\u0438\u0439 \u043F\u043E\u043B\u0435\u0437\u043D\u044B\u0439 \u0444\u0438\u0442\u043D\u0435\u0441-\u0441\u043E\u0432\u0435\u0442 \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C" }
          },
          required: ["title", "meal_type", "calories", "macros", "confidence", "health_score", "health_tip"]
        }
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error analyzing food:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0430\u043D\u0430\u043B\u0438\u0437\u0435 \u0444\u043E\u0442\u043E\u0433\u0440\u0430\u0444\u0438\u0438 \u0447\u0435\u0440\u0435\u0437 Gemini API",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/generate-recipe", async (req, res) => {
  try {
    const { targetCalories = 400, mealType = "lunch", userGoal = "lose", preferences = "" } = req.body;
    const ai = getGeminiClient();
    const goalLabel = userGoal === "lose" ? "\u0421\u043D\u0438\u0436\u0435\u043D\u0438\u0435 \u0432\u0435\u0441\u0430 / \u0421\u0436\u0438\u0433\u0430\u043D\u0438\u0435 \u0436\u0438\u0440\u0430" : userGoal === "gain" ? "\u041D\u0430\u0431\u043E\u0440 \u043C\u044B\u0448\u0435\u0447\u043D\u043E\u0439 \u043C\u0430\u0441\u0441\u044B" : "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 \u0444\u043E\u0440\u043C\u044B";
    const systemInstruction = `\u0422\u044B \u043F\u0440\u043E\u0444\u0435\u0441\u0441\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0418\u0418-\u0448\u0435\u0444 \u0438 \u043D\u0443\u0442\u0440\u0438\u0446\u0438\u043E\u043B\u043E\u0433 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F FitAI.
\u0421\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0439 1 \u0432\u043A\u0443\u0441\u043D\u044B\u0439, \u043B\u0435\u0433\u043A\u0438\u0439 \u0432 \u043F\u0440\u0438\u0433\u043E\u0442\u043E\u0432\u043B\u0435\u043D\u0438\u0438 \u0438 \u043F\u043E\u043B\u0435\u0437\u043D\u044B\u0439 \u0440\u0435\u0446\u0435\u043F\u0442 \u0431\u043B\u044E\u0434\u0430.
\u041F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F:
- \u0426\u0435\u043B\u0435\u0432\u0430\u044F \u043A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u043E\u0441\u0442\u044C: \u043E\u043A\u043E\u043B\u043E ${targetCalories} \u043A\u043A\u0430\u043B
- \u041F\u0440\u0438\u0435\u043C \u043F\u0438\u0449\u0438: ${mealType}
- \u0426\u0435\u043B\u044C \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F: ${goalLabel}
${preferences ? `- \u041E\u0441\u043E\u0431\u044B\u0435 \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F / \u043F\u0440\u0435\u0434\u043F\u043E\u0447\u0442\u0435\u043D\u0438\u044F: ${preferences}` : ""}

\u041E\u0411\u042F\u0417\u0410\u0422\u0415\u041B\u042C\u041D\u041E \u0432\u0435\u0440\u043D\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 \u0432 \u0421\u0422\u0420\u041E\u0413\u041E\u041C \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON:
{
  "title": "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0440\u0435\u0446\u0435\u043F\u0442\u0430 \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C",
  "meal_type": "${mealType}",
  "calories": ${targetCalories},
  "macros": { "proteins_g": 30, "fats_g": 12, "carbs_g": 40, "fiber_g": 6 },
  "prep_time_mins": 15,
  "ingredients": ["\u0418\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442 1 \u0441 \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E\u043C", "\u0418\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442 2"],
  "instructions": ["1. \u0428\u0430\u0433 1...", "2. \u0428\u0430\u0433 2..."],
  "why_it_fits_goal": "\u041E\u0431\u044A\u044F\u0441\u043D\u0435\u043D\u0438\u0435, \u043F\u043E\u0447\u0435\u043C\u0443 \u044D\u0442\u043E\u0442 \u0440\u0435\u0446\u0435\u043F\u0442 \u0438\u0434\u0435\u0430\u043B\u0435\u043D \u043F\u043E\u0434 \u0446\u0435\u043B\u044C ${goalLabel}",
  "health_score": 9
}`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "\u0421\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0439 \u0440\u0435\u0446\u0435\u043F\u0442 \u0431\u043B\u044E\u0434\u0430.",
      config: {
        systemInstruction,
        responseMimeType: "application/json"
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error generating recipe:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0433\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u0438 \u0440\u0435\u0446\u0435\u043F\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 Gemini API",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/fridge-recipe", async (req, res) => {
  try {
    const { imageBase64, mimeType = "image/jpeg", ingredientsText = "", userGoal = "lose" } = req.body;
    const ai = getGeminiClient();
    const goalLabel = userGoal === "lose" ? "\u0421\u043D\u0438\u0436\u0435\u043D\u0438\u0435 \u0432\u0435\u0441\u0430 (\u0432\u044B\u0441\u043E\u043A\u0438\u0439 \u043E\u0431\u044A\u0435\u043C, \u043C\u0430\u043B\u0430\u044F \u043A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u043E\u0441\u0442\u044C, \u043C\u043D\u043E\u0433\u043E \u0431\u0435\u043B\u043A\u0430/\u043A\u043B\u0435\u0442\u0447\u0430\u0442\u043A\u0438)" : userGoal === "gain" ? "\u041D\u0430\u0431\u043E\u0440 \u043C\u044B\u0448\u0435\u0447\u043D\u043E\u0439 \u043C\u0430\u0441\u0441\u044B (\u0432\u044B\u0441\u043E\u043A\u0438\u0439 \u0431\u0435\u043B\u043E\u043A, \u043A\u0430\u043B\u043E\u0440\u0438\u0439\u043D\u0430\u044F \u043F\u043B\u043E\u0442\u043D\u043E\u0441\u0442\u044C)" : "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 \u0444\u043E\u0440\u043C\u044B (\u0441\u0431\u0430\u043B\u0430\u043D\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0440\u0430\u0446\u0438\u043E\u043D)";
    const promptText = `\u0422\u044B \u0418\u0418-\u0448\u0435\u0444 \u043F\u043E\u0432\u0430\u0440 "\u0427\u0442\u043E \u0443 \u043C\u0435\u043D\u044F \u0432 \u0445\u043E\u043B\u043E\u0434\u0438\u043B\u044C\u043D\u0438\u043A\u0435?".
\u041F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u0443\u0439 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043D\u043E\u0435 \u0444\u043E\u0442\u043E \u0445\u043E\u043B\u043E\u0434\u0438\u043B\u044C\u043D\u0438\u043A\u0430 / \u043F\u0440\u043E\u0434\u0443\u043A\u0442\u043E\u0432 \u0438\u043B\u0438 \u0441\u043F\u0438\u0441\u043E\u043A \u0438\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442\u043E\u0432.
1. \u0420\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u0439 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0435 \u0438\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442\u044B.
2. \u041F\u0440\u0438\u0434\u0443\u043C\u0430\u0439 1-2 \u0438\u0434\u0435\u0430\u043B\u044C\u043D\u044B\u0445, \u043F\u0440\u043E\u0441\u0442\u044B\u0445 \u0438 \u0432\u043A\u0443\u0441\u043D\u044B\u0445 \u0440\u0435\u0446\u0435\u043F\u0442\u0430 \u0438\u0437 \u044D\u0442\u0438\u0445 \u043F\u0440\u043E\u0434\u0443\u043A\u0442\u043E\u0432 \u0441 \u0443\u0447\u0435\u0442\u043E\u043C \u0446\u0435\u043B\u0438 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F: "${goalLabel}".
${ingredientsText ? `\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u0438\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442\u044B \u043E\u0442 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F: "${ingredientsText}"` : ""}

\u041E\u0411\u042F\u0417\u0410\u0422\u0415\u041B\u042C\u041D\u041E \u0432\u0435\u0440\u043D\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 \u0432 \u0421\u0422\u0420\u041E\u0413\u041E\u041C \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON:
{
  "detected_ingredients": ["\u0418\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442 1", "\u0418\u043D\u0433\u0440\u0435\u0434\u0438\u0435\u043D\u0442 2"],
  "suggested_recipes": [
    {
      "title": "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0431\u043B\u044E\u0434\u0430",
      "meal_type": "lunch",
      "calories": 420,
      "macros": { "proteins_g": 32, "fats_g": 14, "carbs_g": 38, "fiber_g": 5 },
      "prep_time_mins": 15,
      "ingredients": ["3 \u044F\u0439\u0446\u0430", "50\u0433 \u0441\u044B\u0440\u0430", "1 \u0442\u043E\u043C\u0430\u0442"],
      "instructions": ["1. \u0428\u0430\u0433 1...", "2. \u0428\u0430\u0433 2..."],
      "why_it_fits_goal": "\u041F\u043E\u044F\u0441\u043D\u0435\u043D\u0438\u0435 \u0441 \u0443\u0447\u0435\u0442\u043E\u043C \u0446\u0435\u043B\u0438 ${goalLabel}",
      "health_score": 9
    }
  ],
  "ai_fridge_comment": "\u0414\u0440\u0443\u0436\u0435\u043B\u044E\u0431\u043D\u044B\u0439 \u043A\u043E\u043C\u043C\u0435\u043D\u0442\u0430\u0440\u0438\u0439 \u043E\u0442 \u0418\u0418-\u0448\u0435\u0444\u0430 \u043F\u0440\u043E \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u043C\u043E\u0435 \u0445\u043E\u043B\u043E\u0434\u0438\u043B\u044C\u043D\u0438\u043A\u0430"
}`;
    let contents;
    if (imageBase64) {
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      contents = {
        parts: [
          { inlineData: { data: cleanBase64, mimeType } },
          { text: promptText }
        ]
      };
    } else {
      contents = promptText;
    }
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents,
      config: {
        responseMimeType: "application/json"
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error analyzing fridge:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0430\u043D\u0430\u043B\u0438\u0437\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u043C\u043E\u0433\u043E \u0445\u043E\u043B\u043E\u0434\u0438\u043B\u044C\u043D\u0438\u043A\u0430",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/parse-text-voice", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required." });
    }
    const ai = getGeminiClient();
    const systemInstruction = `\u0422\u044B \u0444\u0438\u0442\u043D\u0435\u0441-\u0430\u0441\u0441\u0438\u0441\u0442\u0435\u043D\u0442 FitAI. \u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u043F\u0435\u0440\u0435\u0434\u0430\u043B \u0442\u0435\u043A\u0441\u0442 \u0438\u043B\u0438 \u0440\u0430\u0441\u0448\u0438\u0444\u0440\u043E\u0432\u043A\u0443 \u0433\u043E\u043B\u043E\u0441\u0430: "${prompt}".
\u0420\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u0439 \u043D\u0430\u043C\u0435\u0440\u0435\u043D\u0438\u0435 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F. \u041E\u043D\u043E \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C:
1) "food" \u2014 \u0437\u0430\u043F\u0438\u0441\u044C \u043F\u0440\u0438\u0435\u043C\u0430 \u043F\u0438\u0449\u0438 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: "\u0441\u044A\u0435\u043B \u0442\u0432\u043E\u0440\u043E\u0433 200\u0433 \u0441 \u0431\u0430\u043D\u0430\u043D\u043E\u043C \u0438 \u043A\u043E\u0444\u0435"). \u0420\u0430\u0441\u0441\u0447\u0438\u0442\u0430\u0439 \u043A\u0430\u043B\u043E\u0440\u0438\u0438 \u0438 \u0411\u0416\u0423\u041A.
2) "workout" \u2014 \u0437\u0430\u043F\u0438\u0441\u044C \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: "\u043F\u0440\u043E\u0431\u0435\u0436\u0430\u043B 5\u043A\u043C \u0437\u0430 30 \u043C\u0438\u043D\u0443\u0442" \u0438\u043B\u0438 "\u0441\u0438\u043B\u043E\u0432\u0430\u044F 45 \u043C\u0438\u043D\u0443\u0442"). \u0420\u0430\u0441\u0441\u0447\u0438\u0442\u0430\u0439 \u0441\u043E\u0436\u0436\u0435\u043D\u043D\u044B\u0435 \u043A\u0430\u043B\u043E\u0440\u0438\u0438.
3) "weight" \u2014 \u0437\u0430\u043F\u0438\u0441\u044C \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u0432\u0435\u0441\u0430 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: "\u043C\u043E\u0439 \u0432\u0435\u0441 \u0441\u0435\u0433\u043E\u0434\u043D\u044F 78.5 \u043A\u0433").

\u041E\u0442\u0432\u0435\u0442\u044C \u0421\u0422\u0420\u041E\u0413\u041E \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON \u0431\u0435\u0437 \u0442\u0435\u0433\u043E\u0432 markdown.`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            type: { type: import_genai.Type.STRING, description: "food, workout, \u0438\u043B\u0438 weight" },
            meal: {
              type: import_genai.Type.OBJECT,
              properties: {
                title: { type: import_genai.Type.STRING },
                calories: { type: import_genai.Type.NUMBER },
                proteins_g: { type: import_genai.Type.NUMBER },
                fats_g: { type: import_genai.Type.NUMBER },
                carbs_g: { type: import_genai.Type.NUMBER },
                fiber_g: { type: import_genai.Type.NUMBER },
                meal_type: { type: import_genai.Type.STRING, description: "breakfast, lunch, dinner, \u0438\u043B\u0438 snack" }
              }
            },
            workout: {
              type: import_genai.Type.OBJECT,
              properties: {
                title: { type: import_genai.Type.STRING },
                duration_minutes: { type: import_genai.Type.NUMBER },
                calories_burned: { type: import_genai.Type.NUMBER }
              }
            },
            weight: {
              type: import_genai.Type.OBJECT,
              properties: {
                weight_kg: { type: import_genai.Type.NUMBER }
              }
            },
            explanation: { type: import_genai.Type.STRING, description: "\u041A\u0440\u0430\u0442\u043A\u043E\u0435 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u0438\u0435 \u0440\u0430\u0441\u0447\u0435\u0442\u043E\u0432 \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C" }
          },
          required: ["type", "explanation"]
        }
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error parsing text/voice:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0435 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u0418\u0418",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/generate-workout", async (req, res) => {
  try {
    const { age, gender, weight_kg, height_cm, activity_level, goal, frequency, focus_custom } = req.body;
    const ai = getGeminiClient();
    const systemInstruction = `\u0422\u044B \u043F\u0440\u043E\u0444\u0435\u0441\u0441\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0418\u0418-\u043D\u0443\u0442\u0440\u0438\u0446\u0438\u043E\u043B\u043E\u0433 \u0438 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0442\u0440\u0435\u043D\u0435\u0440 FitAI.
\u0421\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0439 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u0443\u044E \u043D\u043E\u0440\u043C\u0443 \u041A\u0411\u0416\u0423 \u0438 \u043D\u0435\u0434\u0435\u043B\u044C\u043D\u044B\u0439 \u043F\u043B\u0430\u043D \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0434\u043B\u044F \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F:
- \u0412\u043E\u0437\u0440\u0430\u0441\u0442: ${age || 26} \u043B\u0435\u0442
- \u041F\u043E\u043B: ${gender === "female" ? "\u0416\u0435\u043D\u0441\u043A\u0438\u0439" : "\u041C\u0443\u0436\u0441\u043A\u043E\u0439"}
- \u0412\u0435\u0441: ${weight_kg || 78.5} \u043A\u0433
- \u0420\u043E\u0441\u0442: ${height_cm || 180} \u0441\u043C
- \u0423\u0440\u043E\u0432\u0435\u043D\u044C \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438: ${activity_level || "moderate"}
- \u0426\u0435\u043B\u044C: ${goal || "lose"} (lose - \u0441\u043D\u0438\u0436\u0435\u043D\u0438\u0435 \u0432\u0435\u0441\u0430 \u0438 \u0440\u0435\u043B\u044C\u0435\u0444, maintain - \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 \u0444\u043E\u0440\u043C\u044B, gain - \u043D\u0430\u0431\u043E\u0440 \u043C\u044B\u0448\u0435\u0447\u043D\u043E\u0439 \u043C\u0430\u0441\u0441\u044B)
- \u0427\u0430\u0441\u0442\u043E\u0442\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A \u0432 \u043D\u0435\u0434\u0435\u043B\u044E: ${frequency || 3}
${focus_custom ? `- \u041E\u0441\u043E\u0431\u044B\u0435 \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F: ${focus_custom}` : ""}

\u041E\u0411\u042F\u0417\u0410\u0422\u0415\u041B\u042C\u041D\u041E \u0432\u0435\u0440\u043D\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 \u0432 \u0421\u0422\u0420\u041E\u0413\u041E\u041C \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON \u0431\u0435\u0437 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u044F Markdown!
\u0421\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u043E\u0442\u0432\u0435\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u0441\u0442\u0440\u043E\u0433\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0439:
{
  "nutrition": {
    "target_calories": 2400,
    "macros": { "proteins_g": 160, "fats_g": 80, "carbs_g": 260, "fiber_g": 30 },
    "water_ml": 2500,
    "daily_steps": 8000
  },
  "workout_plan": {
    "weekly_frequency": 3,
    "focus": "\u0421\u043D\u0438\u0436\u0435\u043D\u0438\u0435 \u0432\u0435\u0441\u0430 \u0438 \u0440\u0435\u043B\u044C\u0435\u0444",
    "schedule": [
      {
        "day": "\u041F\u043E\u043D\u0435\u0434\u0435\u043B\u044C\u043D\u0438\u043A",
        "workout_name": "\u0421\u0438\u043B\u043E\u0432\u0430\u044F \u0444\u0443\u043B\u043B\u0431\u043E\u0434\u0438",
        "type": "strength",
        "estimated_calories_burn": 350,
        "exercises": [{ "name": "\u041F\u0440\u0438\u0441\u0435\u0434\u0430\u043D\u0438\u044F", "sets": 3, "reps": "12-15" }]
      }
    ]
  }
}`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "\u0421\u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0439 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0418\u0418-\u043F\u043B\u0430\u043D \u043F\u0438\u0442\u0430\u043D\u0438\u044F \u0438 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A.",
      config: {
        systemInstruction,
        responseMimeType: "application/json"
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error generating workout plan:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0433\u0435\u043D\u0435\u0440\u0430\u0446\u0438\u0438 \u0418\u0418-\u043F\u043B\u0430\u043D\u0430 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043E\u043A",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required." });
    }
    const ai = getGeminiClient();
    const lastMessage = messages[messages.length - 1]?.content || "\u041F\u0440\u0438\u0432\u0435\u0442";
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: lastMessage,
      config: {
        systemInstruction: `\u0422\u044B \u2014 \u044D\u043A\u0441\u043F\u0435\u0440\u0442\u043D\u044B\u0439 \u0434\u0440\u0443\u0436\u0435\u043B\u044E\u0431\u043D\u044B\u0439 \u0418\u0418-\u0442\u0440\u0435\u043D\u0435\u0440 \u0438 \u043D\u0443\u0442\u0440\u0438\u0446\u0438\u043E\u043B\u043E\u0433 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F FitAI. 
\u041E\u0442\u0432\u0435\u0447\u0430\u0439 \u0432\u0435\u0436\u043B\u0438\u0432\u043E, \u043C\u043E\u0442\u0438\u0432\u0438\u0440\u0443\u044E\u0449\u0435, \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435. \u0414\u0430\u0432\u0430\u0439 \u0442\u043E\u0447\u043D\u044B\u0435 \u0441\u043E\u0432\u0435\u0442\u044B \u043F\u043E \u043F\u0438\u0442\u0430\u043D\u0438\u044E, \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430\u043C, \u0440\u0435\u043B\u044C\u0435\u0444\u0443 \u0438 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044E. \u041F\u0438\u0448\u0438 \u043B\u0430\u043A\u043E\u043D\u0438\u0447\u043D\u043E \u0438 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u043E \u0441 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435\u043C \u044D\u043C\u043E\u0434\u0437\u0438.`
      }
    });
    res.json({ reply: response.text || "\u0418\u0437\u0432\u0438\u043D\u0438\u0442\u0435, \u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043E\u0442\u0432\u0435\u0442." });
  } catch (error) {
    console.error("Error in AI Coach Chat:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0447\u0430\u0442\u0430 \u0418\u0418-\u0442\u0440\u0435\u043D\u0435\u0440\u0430",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/analyze-day", async (req, res) => {
  try {
    const { meals, targetCalories, targetMacros, date } = req.body;
    if (!meals || !Array.isArray(meals) || meals.length === 0) {
      return res.status(400).json({ error: "\u0417\u0430\u043F\u0438\u0441\u0438 \u043F\u0440\u0438\u0435\u043C\u043E\u0432 \u043F\u0438\u0449\u0438 \u0437\u0430 \u0434\u0435\u043D\u044C \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u044E\u0442." });
    }
    const ai = getGeminiClient();
    const mealsSummary = meals.map(
      (m, idx) => `${idx + 1}. [${m.meal_type || "\u043F\u0440\u0438\u0435\u043C \u043F\u0438\u0449\u0438"}] "${m.title}": ${m.calories} \u043A\u043A\u0430\u043B (\u0411\u0435\u043B\u043A\u0438: ${m.proteins_g}\u0433, \u0416\u0438\u0440\u044B: ${m.fats_g}\u0433, \u0423\u0433\u043B\u0435\u0432\u043E\u0434\u044B: ${m.carbs_g}\u0433, \u041A\u043B\u0435\u0442\u0447\u0430\u0442\u043A\u0430: ${m.fiber_g || 0}\u0433)`
    ).join("\n");
    const totalCals = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0);
    const totalP = meals.reduce((s, m) => s + (Number(m.proteins_g) || 0), 0);
    const totalF = meals.reduce((s, m) => s + (Number(m.fats_g) || 0), 0);
    const totalC = meals.reduce((s, m) => s + (Number(m.carbs_g) || 0), 0);
    const totalFib = meals.reduce((s, m) => s + (Number(m.fiber_g) || 0), 0);
    const systemInstruction = `\u0422\u044B \u044D\u043A\u0441\u043F\u0435\u0440\u0442-\u043D\u0443\u0442\u0440\u0438\u0446\u0438\u043E\u043B\u043E\u0433 \u0438 \u0434\u0438\u0435\u0442\u043E\u043B\u043E\u0433 FitAI.
\u041F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u0443\u0439 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0440\u0430\u0446\u0438\u043E\u043D \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F \u0437\u0430 ${date || "\u0441\u0435\u0433\u043E\u0434\u043D\u044F"}:

\u0421\u0432\u043E\u0434\u043A\u0430 \u0441\u044A\u0435\u0434\u0435\u043D\u043D\u043E\u0433\u043E \u0437\u0430 \u0434\u0435\u043D\u044C:
${mealsSummary}

\u0418\u0442\u043E\u0433\u043E \u0437\u0430 \u0434\u0435\u043D\u044C:
- \u041A\u0430\u043B\u043E\u0440\u0438\u0438: ${totalCals} \u043A\u043A\u0430\u043B ${targetCalories ? `(\u0426\u0435\u043B\u044C: ${targetCalories} \u043A\u043A\u0430\u043B)` : ""}
- \u0411\u0435\u043B\u043A\u0438: ${Math.round(totalP)}\u0433 ${targetMacros?.proteins_g ? `(\u0426\u0435\u043B\u044C: ${targetMacros.proteins_g}\u0433)` : ""}
- \u0416\u0438\u0440\u044B: ${Math.round(totalF)}\u0433 ${targetMacros?.fats_g ? `(\u0426\u0435\u043B\u044C: ${targetMacros.fats_g}\u0433)` : ""}
- \u0423\u0433\u043B\u0435\u0432\u043E\u0434\u044B: ${Math.round(totalC)}\u0433 ${targetMacros?.carbs_g ? `(\u0426\u0435\u043B\u044C: ${targetMacros.carbs_g}\u0433)` : ""}
- \u041A\u043B\u0435\u0442\u0447\u0430\u0442\u043A\u0430: ${Math.round(totalFib)}\u0433 ${targetMacros?.fiber_g ? `(\u0426\u0435\u043B\u044C: ${targetMacros.fiber_g}\u0433)` : ""}

\u0414\u0430\u0439 \u043F\u043E\u0434\u0440\u043E\u0431\u043D\u0443\u044E, \u043F\u0440\u043E\u0444\u0435\u0441\u0441\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u0443\u044E, \u043D\u043E \u043F\u043E\u043D\u044F\u0442\u043D\u0443\u044E \u043E\u0446\u0435\u043D\u043A\u0443 \u0434\u043D\u044F \u0441 \u043F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u043C\u0438 \u0441\u043E\u0432\u0435\u0442\u0430\u043C\u0438 \u043F\u043E \u0443\u043B\u0443\u0447\u0448\u0435\u043D\u0438\u044E \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435.
\u041E\u0442\u0432\u0435\u0442\u044C \u0421\u0422\u0420\u041E\u0413\u041E \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON \u0441\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0439 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u043E\u0439:
{
  "score": "8.5/10",
  "status_title": "\u041E\u0442\u043B\u0438\u0447\u043D\u044B\u0439 \u0441\u0431\u0430\u043B\u0430\u043D\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0434\u0435\u043D\u044C!",
  "summary": "\u041A\u0440\u0430\u0442\u043A\u0430\u044F \u043E\u0431\u0449\u0430\u044F \u043E\u0446\u0435\u043D\u043A\u0430 \u0440\u0430\u0446\u0438\u043E\u043D\u0430...",
  "pros": ["\u041F\u043B\u044E\u0441 1", "\u041F\u043B\u044E\u0441 2"],
  "recommendations": ["\u0421\u043E\u0432\u0435\u0442 1", "\u0421\u043E\u0432\u0435\u0442 2"],
  "macro_evaluation": "\u041E\u0446\u0435\u043D\u043A\u0430 \u0431\u0430\u043B\u0430\u043D\u0441\u0430 \u0431\u0435\u043B\u043A\u043E\u0432, \u0436\u0438\u0440\u043E\u0432 \u0438 \u0443\u0433\u043B\u0435\u0432\u043E\u0434\u043E\u0432"
}`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "\u041F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u0443\u0439 \u0434\u043D\u0435\u0432\u043D\u043E\u0439 \u0440\u0430\u0446\u0438\u043E\u043D.",
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            score: { type: import_genai.Type.STRING },
            status_title: { type: import_genai.Type.STRING },
            summary: { type: import_genai.Type.STRING },
            pros: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
            recommendations: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
            macro_evaluation: { type: import_genai.Type.STRING }
          },
          required: ["score", "status_title", "summary", "pros", "recommendations", "macro_evaluation"]
        }
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error analyzing day nutrition:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0430\u043D\u0430\u043B\u0438\u0437\u0435 \u0440\u0430\u0446\u0438\u043E\u043D\u0430 \u0437\u0430 \u0434\u0435\u043D\u044C",
      details: error.message || String(error)
    });
  }
});
app.post("/api/gemini/weather-advice", async (req, res) => {
  try {
    const { temp, condition, city, userGoal } = req.body;
    const ai = getGeminiClient();
    const systemInstruction = `\u0422\u044B \u0444\u0438\u0442\u043D\u0435\u0441-\u0442\u0440\u0435\u043D\u0435\u0440 \u0438 \u044D\u043A\u0441\u043F\u0435\u0440\u0442 \u043F\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 CalZen.
\u0414\u0430\u0439 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u0443\u044E \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0438\u044E \u043F\u043E \u0432\u044B\u0431\u043E\u0440\u0443 \u0442\u0438\u043F\u0430 \u0438 \u043B\u043E\u043A\u0430\u0446\u0438\u0438 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0438 \u043D\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F \u0438\u0441\u0445\u043E\u0434\u044F \u0438\u0437 \u043F\u043E\u0433\u043E\u0434\u044B.

\u0414\u0430\u043D\u043D\u044B\u0435 \u043E \u043F\u043E\u0433\u043E\u0434\u0435:
- \u0413\u043E\u0440\u043E\u0434: ${city || "\u0412\u0430\u0448 \u0433\u043E\u0440\u043E\u0434"}
- \u0422\u0435\u043C\u043F\u0435\u0440\u0430\u0442\u0443\u0440\u0430: ${temp !== void 0 ? `${temp}\xB0C` : "\u041D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u0430"}
- \u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435: ${condition || "\u041E\u0431\u044B\u0447\u043D\u0430\u044F \u043F\u043E\u0433\u043E\u0434\u0430"}
- \u0426\u0435\u043B\u044C \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F: ${userGoal || "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435 \u0444\u043E\u0440\u043C\u044B"}

\u0421\u0444\u043E\u0440\u043C\u0443\u043B\u0438\u0440\u0443\u0439 \u043A\u0440\u0430\u0442\u043A\u0443\u044E, \u043F\u0440\u0430\u043A\u0442\u0438\u0447\u043D\u0443\u044E \u0438 \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u043B\u044F\u044E\u0449\u0443\u044E \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0438\u044E \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435.
\u041E\u0442\u0432\u0435\u0442\u044C \u0421\u0422\u0420\u041E\u0413\u041E \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 JSON \u0441\u043E \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0435\u0439 \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u043E\u0439:
{
  "recommendation_title": "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0441\u043E\u0432\u0435\u0442\u0430 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: \u0421\u0435\u0433\u043E\u0434\u043D\u044F \u043B\u0443\u0447\u0448\u0435 \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C\u0441\u044F \u0434\u043E\u043C\u0430)",
  "recommended_location": "\u0414\u043E\u043C\u0430" | "\u041D\u0430 \u0443\u043B\u0438\u0446\u0435" | "\u0412 \u0441\u043F\u043E\u0440\u0442\u0437\u0430\u043B\u0435",
  "recommended_workout": "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0443\u0435\u043C\u043E\u0439 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0441\u0442\u0438 (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: \u0414\u043E\u043C\u0430\u0448\u043D\u044F\u044F \u043A\u0440\u0443\u0433\u043E\u0432\u0430\u044F \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0430, \u0411\u0435\u0433 \u0432 \u043F\u0430\u0440\u043A\u0435, \u0419\u043E\u0433\u0430)",
  "ai_advice": "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u044B\u0439 \u0441\u043E\u0432\u0435\u0442 2-3 \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u0441 \u0443\u0447\u0435\u0442\u043E\u043C \u043F\u043E\u0433\u043E\u0434\u044B...",
  "clothing_tip": "\u041A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0441\u043E\u0432\u0435\u0442 \u043F\u043E \u044D\u043A\u0438\u043F\u0438\u0440\u043E\u0432\u043A\u0435 \u0438\u043B\u0438 \u044D\u043A\u0438\u043F\u0438\u0440\u043E\u0432\u043A\u0435 \u0434\u043B\u044F \u0432\u044B\u0445\u043E\u0434\u0430"
}`;
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "\u0414\u0430\u0439 \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0438\u044E \u043F\u043E \u0442\u0440\u0435\u043D\u0438\u0440\u043E\u0432\u043A\u0435 \u0441 \u0443\u0447\u0435\u0442\u043E\u043C \u043F\u043E\u0433\u043E\u0434\u044B.",
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            recommendation_title: { type: import_genai.Type.STRING },
            recommended_location: { type: import_genai.Type.STRING },
            recommended_workout: { type: import_genai.Type.STRING },
            ai_advice: { type: import_genai.Type.STRING },
            clothing_tip: { type: import_genai.Type.STRING }
          },
          required: [
            "recommendation_title",
            "recommended_location",
            "recommended_workout",
            "ai_advice",
            "clothing_tip"
          ]
        }
      }
    });
    const jsonText = response.text || "{}";
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error) {
    console.error("Error generating weather activity advice:", error);
    res.status(500).json({
      error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u0438 \u0441\u043E\u0432\u0435\u0442\u0430 \u0418\u0418 \u043F\u043E \u043F\u043E\u0433\u043E\u0434\u0435",
      details: error.message || String(error)
    });
  }
});
var SYNC_DATA_FILE = import_path.default.join(process.cwd(), "cloud_users_db.json");
function loadCloudDatabase() {
  try {
    if (import_fs.default.existsSync(SYNC_DATA_FILE)) {
      const content = import_fs.default.readFileSync(SYNC_DATA_FILE, "utf-8");
      return JSON.parse(content || "{}");
    }
  } catch (e) {
    console.warn("Failed to read cloud_users_db.json:", e);
  }
  return {};
}
function saveCloudDatabase(data) {
  try {
    import_fs.default.writeFileSync(SYNC_DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.warn("Failed to write cloud_users_db.json:", e);
  }
}
var cloudDbCache = loadCloudDatabase();
app.get("/api/sync/get", (req, res) => {
  try {
    const rawEmail = req.query.email || "";
    const email = rawEmail.trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: "Email parameter is required." });
    }
    const userData = cloudDbCache[email] || null;
    res.json({ success: true, exists: !!userData, data: userData });
  } catch (e) {
    console.error("Error getting sync data:", e);
    res.status(500).json({ error: "Internal server error during sync get." });
  }
});
app.post("/api/sync/save", (req, res) => {
  try {
    const { email: rawEmail, profile, meals, workouts, weights, water, steps, favorites } = req.body;
    const email = (rawEmail || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: "Email parameter is required." });
    }
    const existing = cloudDbCache[email] || {};
    const updatedStore = {
      ...existing,
      email,
      updated_at: Date.now(),
      profile: profile !== void 0 ? profile : existing.profile,
      meals: meals !== void 0 ? meals : existing.meals,
      workouts: workouts !== void 0 ? workouts : existing.workouts,
      weights: weights !== void 0 ? weights : existing.weights,
      water: water !== void 0 ? { ...existing.water || {}, ...water } : existing.water,
      steps: steps !== void 0 ? { ...existing.steps || {}, ...steps } : existing.steps,
      favorites: favorites !== void 0 ? favorites : existing.favorites
    };
    cloudDbCache[email] = updatedStore;
    saveCloudDatabase(cloudDbCache);
    res.json({ success: true, updated_at: updatedStore.updated_at });
  } catch (e) {
    console.error("Error saving sync data:", e);
    res.status(500).json({ error: "Internal server error during sync save." });
  }
});
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FitAI Server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
