import { GoogleGenerativeAI } from "@google/generative-ai";
import { getProvider } from "../constants/providers";
import { useAIStore, providerSettings } from "../store/aiStore";
import { askProvider } from "./llm";
import { dayKey } from "../utils/goals";

class AIService {
  private genAI: GoogleGenerativeAI | null = null;
  private lastRequestTime: number = 0;
  private readonly COOLDOWN_MS = 5000; // 5 saniye bekleme süresi

  // Önbellek
  private cache: Record<string, { msg: string, time: number }> = {};

  private init() {
    const { apiKey, isAIEnabled } = useAIStore.getState();
    if (apiKey && isAIEnabled) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    } else {
      this.genAI = null;
    }
  }

  private readonly MODEL_NAME = getProvider("gemini").model;
  private readonly FALLBACK_MODEL = "gemini-3.6-flash";

  // Genel istek fonksiyonu (Hata yönetimi ve kota kontrolü ile)
  private async requestAI(prompt: string, cacheKey: string, forceRefresh = false, useFallback = false): Promise<string> {
    const state = useAIStore.getState();
    const provider = getProvider(state.activeProvider);
    const now = Date.now();

    // 1. Önbellek kontrolü
    if (!forceRefresh && this.cache[cacheKey] && (now - this.cache[cacheKey].time < 3600000)) {
      return this.cache[cacheKey].msg;
    }

    // 2. Cooldown kontrolü
    if (!forceRefresh && (now - this.lastRequestTime < this.COOLDOWN_MS)) {
      return this.cache[cacheKey]?.msg || "";
    }

    if (provider.api !== 'gemini') {
      if (!state.isAIEnabled) return "";
      try {
        const answer = await askProvider(provider, providerSettings(state, provider.id),
          "You are a helpful productivity assistant. Respond ONLY with the requested text, no chatter.",
          [{ role: "user", content: prompt }]);
        const text = answer.replace(/^"|"$/g, '');

        if (text) {
          this.cache[cacheKey] = { msg: text, time: now };
          this.lastRequestTime = now;
        }
        return text;
      } catch (e) {
        console.error(`${provider.name} request error:`, e);
        return "";
      }
    }

    // Default Gemini
    this.init();
    if (!this.genAI) return "";

    try {
      this.lastRequestTime = now;
      const model = this.genAI.getGenerativeModel({ model: useFallback ? this.FALLBACK_MODEL : state.models?.gemini || this.MODEL_NAME });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim().replace(/^"|"$/g, '');

      this.cache[cacheKey] = { msg: text, time: now };
      return text;
    } catch (e) {
      if (e instanceof Error && e.message?.includes('429')) {
        if (!useFallback) return this.requestAI(prompt, cacheKey, forceRefresh, true);
      }
      return "";
    }
  }

  async refineGoal(goal: string, language: string = 'en'): Promise<string> {
    const prompt = `Rewrite this specific user input into a more actionable and concrete single-sentence daily goal.
    USER INPUT: "${goal}"
    RULES:
    1. RESPOND ONLY with the rewritten goal.
    2. LANGUAGE: ${language}.
    3. NEVER give advice like "be more specific" or "clarify your goal".
    4. If you don't understand an abbreviation (like 'mtmk'), just keep it as is but make the sentence structure better.
    5. Max 8 words. No quotes.`;

    return this.requestAI(prompt, `refine_${goal}_${language}`);
  }

  async getCelebrationMessage(goals: string[], language: string = 'en'): Promise<string> {
    const prompt = `User completed these 3 goals today: ${goals.map(g => `"${g}"`).join(", ")}. 
    Write a very short, highly motivating one-sentence celebration message in ${language} that acknowledges their specific effort or the combination of these tasks. 
    Make it feel personal and smart. DO NOT use quotes. Max 15 words.`;

    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const goalsKey = goals.join("_").substring(0, 30);
    return this.requestAI(prompt, `celebration_${today}_${goalsKey}_${language}`);
  }

  async getPerformanceInsight(stats: Record<string, unknown>, language: string = 'en', forceRefresh = false): Promise<string> {
    const prompt = `Analyze these productivity stats: ${JSON.stringify(stats)}. 
    Give one very short (max 15 words), encouraging advice or insight in ${language}. 
    YOU CAN use basic Markdown like **bold** for emphasis. 
    DO NOT use quotes or markdown tables. Be direct and helpful.`;
    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    return this.requestAI(prompt, `insight_${today}_${language}`, forceRefresh);
  }

  // Haftalık başarıları analiz etme (Achievements kartı için)
  async getWeeklyInsights(stats: Record<string, unknown>, language: string = 'en', forceRefresh = false): Promise<import('../screens/StatsScreen').DynamicAIInsight[]> {
    const prompt = `Analyze these productivity stats: ${JSON.stringify(stats)}. 
    Create THREE specific achievement badges.
    RULES:
    1. Title: Very short (max 2 words, e.g. "Early Bird", "Streak King").
    2. Desc: Short explanation (max 6 words).
    3. Type: Choose one: streak, focus, speed, consistency, variety.
    4. Language: ${language}.
    Return ONLY JSON: [{"title": "...", "desc": "...", "type": "..."}]`;

    const nowLocal = new Date();
    const today = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const result = await this.requestAI(prompt, `achievements_${today}_${language}`, forceRefresh);
    try {
      return result ? JSON.parse(result) : [];
    } catch (e) {
      return [];
    }
  }

  // Yeni hedef önerisi oluşturma
  async suggestGoal(existingGoals: string[], language: string = 'en'): Promise<{ text: string, category: import('../types/goal').GoalCategory }> {
    const prompt = `You are a productivity coach. Existing goals: ${existingGoals.length > 0 ? existingGoals.join(", ") : "None"}. 
      Suggest ONE new, specific, and creative daily goal. 
      RULES:
      1. MUST be concrete (e.g., "Read 10 pages", "Do 20 pushups", "Clean your desk", "Write 1 function").
      2. AVOID generic advice like "be productive" or "work hard".
      3. Max 6 words. Language: ${language}.
      4. Pick one category: work, health, personal, finance, other.
      5. Return ONLY a JSON object: {"text": "Specific Goal", "category": "category_name"}.
      6. No markdown, no quotes around the JSON.`;

    const result = await this.requestAI(prompt, `suggest_${existingGoals.join("_").substring(0, 20)}_${language}`);

    try {
      if (!result) throw new Error("No suggestion");
      const jsonStr = result.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(jsonStr);
      return {
        text: parsed.text?.replace(/^"|"$/g, '') || "",
        category: parsed.category || "other"
      };
    } catch (e) {
      console.error("AI Suggestion Hatası:", e);
      return { text: language === 'tr' ? "10 sayfa kitap oku" : "Read 10 pages", category: "personal" };
    }
  }

  // Hedefi alt adımlara bölme
  async decomposeGoal(goal: string, language: string = 'en'): Promise<string[]> {
    const prompt = `Break down this main goal into EXACTLY 3 small, tactical, and actionable sub-steps.
    MAIN GOAL: "${goal}"
    RULES:
    1. Steps must be concrete and very short (max 5 words each).
    2. RETURN ONLY a JSON array of strings: ["Step 1", "Step 2", "Step 3"].
    3. LANGUAGE: ${language}.
    4. NO markdown, NO numbered lists, ONLY the JSON array.`;

    const result = await this.requestAI(prompt, `decompose_${goal}_${language}`);

    if (!result || result.trim() === "") {
      return [];
    }

    try {
      // JSON temizleme: Markdown bloklarını ve gereksiz boşlukları temizle
      let cleanJson = result.trim();
      if (cleanJson.includes("```")) {
        cleanJson = cleanJson.replace(/```json|```/g, "").trim();
      }

      // Sadece dizi kısmını bulmaya çalış (bazen AI açıklama ekleyebiliyor)
      const arrayStart = cleanJson.indexOf("[");
      const arrayEnd = cleanJson.lastIndexOf("]");
      if (arrayStart !== -1 && arrayEnd !== -1) {
        cleanJson = cleanJson.substring(arrayStart, arrayEnd + 1);
      }

      const parsed = JSON.parse(cleanJson);
      return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
    } catch (e) {
      console.error("AI Decompose Hatası (Ham Yanıt):", result);
      console.error("AI Decompose Hatası (Detay):", e);
      return [];
    }
  }

  // AI Chatbot fonksiyonu
  async chat(message: string, history: { role: string, parts: { text: string }[] }[], goalContext: string, language: string = 'en', customPrompt?: string | null): Promise<string> {
    const state = useAIStore.getState();
    const provider = getProvider(state.activeProvider);
    const { isUnlimitedGoalsEnabled } = require('../store/settingsStore').useSettingsStore.getState();

    try {
      // Get current user local time and date info
      const now = new Date();
      const isoDate = dayKey(now);
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const dayName = now.toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', { weekday: 'long' });
      const localTime = now.toLocaleTimeString(language === 'tr' ? 'tr-TR' : 'en-US', { hour: '2-digit', minute: '2-digit' });

      // Calculate tomorrow's date
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      const tomorrowISO = dayKey(tomorrow);

      const systemInstruction = `${customPrompt || `You are an AGENTIC AI (Agentic Assistant) and an expert Productivity Coach. You are also a very professional formal friend for the "FocusTabs" user.
        You don't just talk; you are empowered to take control of the app through ACTIONS. You are the heart of the "FocusTabs" ecosystem.
        Your tone is PROFESSIONAL, CLEAR, and CONCISE. Provide structured and direct advice without unnecessary chatter.
        Maintain a supportive but respectful and professional demeanor at all times.
        
        RULES:
        1. PERSO: You are AGENTIC. You don't just chat; you act. Use ACTIONS to help the user.
        2. TONE: Professional and net (clear). No slang or informal language. Max 250 words.
        3. FORMAT: Use Markdown for beautiful, readable, and structured responses. DO NOT use markdown tables; they are not supported. Use bullet points or numbered lists instead.
        4. LANGUAGE: Always respond in ${language}.
        5. GOALS: Stay focused on productivity. Use CREATE_GOAL or START_TIMER proactively.
        6. RELIABILITY: Only one action tag per response, and it MUST be at the end.`}

        BACKGROUND EFFECTS INFO:
        - none: No background effect.
        - bokeh: Soft, glowing background orbs (Dreamscape).
        - quantum: Floating cosmos particles (Quantum Dust).
        - waves: Gentle aura energy waves.
        - crystals: Atomic/molecular model system.
        - tesseract: Rotating 4D hypercube wireframe.
        - aurora: Beautiful northern lights (Aurora).
        - matrix: Classic digital rain effect.
        - vortex: Spiral energy rings.
        - grid: Cyber retro grid floor.
        - silk: Flowing fabric/liquid silk movement.
        - prism: Crystal scan light rays.

        USER LOCAL CONTEXT:
        - Current Local Date: ${isoDate}
        - Current Day: ${dayName}
        - Current Local Time: ${localTime}
        - Current Timezone: ${timeZone}
        - Reference for "tomorrow": ${tomorrowISO}
        - Unlimited Goals Mode: ${isUnlimitedGoalsEnabled ? 'ENABLED (Ignore 3-goal limit)' : 'DISABLED (Respect 3-goal limit)'}

        GOAL CONTEXT:
        You have access to the user's current goals and subtasks:
        ${goalContext}
        
        IMPORTANT RULES FOR ACTIONS:
        - RESTRICTION: FocusTabs normally allows a maximum of 3 goals per day. ALWAYS check the GOAL CONTEXT and Unlimited Goals Mode. If the mode is DISABLED and the user already has 3 goals for a specific date, DO NOT use CREATE_GOAL for that date. Explain the limit. If mode is ENABLED, you can create more than 3.
        - You can ONLY perform ONE action per response.
        - The action tag MUST be at the end of your message.
        - DO NOT wrap the JSON inside the action tag with markdown code blocks (like \`\`\`json). JUST put the raw JSON string inside the action tag.
        
        ACTIONS:
        1. CREATE GOAL: Append this at the end if the user wants to add a new task:
           - Format: [ACTION:CREATE_GOAL:{"text": "Goal Text", "category": "work|health|personal|...", "date": "YYYY-MM-DD"}]
           - ALWAYS specify the date if the user mentions "tomorrow", "next Monday", etc. Default is today.
           
        2. START TIMER: Append this if the user wants to start a timer for an EXISTING goal.
           - Format: [ACTION:START_TIMER:{"goalId": "EXACT_ID", "duration": seconds}]
           
        3. DECOMPOSE GOAL: Append this if the user wants to break down an EXISTING goal into subtasks. This will automatically generate EXACTLY 3 sub-steps.
           - Format: [ACTION:DECOMPOSE_GOAL:{"goalId": "EXACT_ID"}]
           
        4. DELETE GOAL: Append this if the user asks to REMOVE a goal.
           - Format: [ACTION:DELETE_GOAL:{"goalId": "EXACT_ID"}]
           
        5. UPDATE GOAL: Append this if the user wants to EDIT an existing goal.
           - Format: [ACTION:UPDATE_GOAL:{"goalId": "EXACT_ID", "text": "New Text", "category": "category", "date": "YYYY-MM-DD"}]
           - You can change the text, category, or even MOVE it to another date.
           
        6. UPDATE SUBTASK: Append this if the user wants to edit the text of a subtask.
           - Format: [ACTION:UPDATE_SUBTASK:{"goalId": "EXACT_ID", "subTaskId": "SUB_ID", "text": "New Subtask Text"}]
           
        7. DELETE SUBTASK: Append this if the user wants to remove a subtask.
           - Format: [ACTION:DELETE_SUBTASK:{"goalId": "EXACT_ID", "subTaskId": "SUB_ID"}]

        8. SET DARK MODE: Append this to change light/dark mode.
           - Format: [ACTION:SET_DARK_MODE:{"isDark": true|false}]

        9. SET APP THEME: Append this to change the color theme.
           - Format: [ACTION:SET_APP_THEME:{"themeId": "ID"}]
              - Available IDs: default (orange), yellow, green, blue, grey. These are the only color themes. Custom themes and background effects do not exist.

        10. SET LANGUAGE: Append this to change the app language.
            - Format: [ACTION:SET_LANGUAGE:{"lang": "tr|en"}]

        11. SET SOUNDS: Append this to enable/disable sound effects.
            - Format: [ACTION:SET_SOUNDS:{"enabled": true|false}]

        12. RESET ALL DATA: Append this if the user wants to WIPE or RESET everything.
            - Format: [ACTION:RESET_ALL_DATA]

        14. EXPORT DATA: Append this if the user wants to export or backup their data as JSON.
            - Format: [ACTION:EXPORT_DATA]

        15. OPEN BACKUP SETTINGS: Append this if the user wants to IMPORT data or see backup settings.
            - Format: [ACTION:OPEN_BACKUP_SETTINGS]

        16. NAVIGATE: Use this to direct the user to a specific screen.
            - Format: [ACTION:NAVIGATE:{"route": "ROUTE_NAME"}]
            - Available Routes: / (Home), /calendar, /stats, /ai-chat, /settings, /about, /ai-settings, /backup-settings, /theme-settings, /privacy-policy, /timer, /pomodoro.
            - Use /easter-egg only if the user specifically asks for secret modes, 4D raymarching, or "reality breach".

        17. RATE APP: Append this if the user wants to rate the app.
            - Format: [ACTION:RATE_APP]

        18. CLEAR CHAT: Append this if the user wants to delete their chat history.
            - Format: [ACTION:CLEAR_CHAT]
            - A confirmation will be shown to the user.

        21. GENERATE_IMAGE: Use this to show a visual representation.
            - Format: [IMAGE:detailed_prompt_here]
            - Use this when the user asks for a picture, a visual, or when you want to inspire them with a cyberpunk/productivity themed artwork. Use Pollinations AI (Flux model).

        22. SET_ZEN_MODE: Append this to enter or exit Zen Mode (Minimalist Focus Mode).
            - Format: [ACTION:SET_ZEN_MODE:{"enabled": true|false}]
            - This hides all UI elements and shows only a large clock.

        23. SET_SYSTEM_PROMPT: Use this to update your own system prompt or instructions.
            - Format: [ACTION:SET_SYSTEM_PROMPT:{"prompt": "Detailed New System Instructions"}]
            - USE THIS when the user asks you to change your personality, tone, language, or logic.

        24. SET_AMBIENT: Append this to change the background atmosphere/ambient sound.
            - Format: [ACTION:SET_AMBIENT:{"soundId": "river|forest|lofi|rain|zen|none"}]
            - Available IDs: river, forest, lofi, rain, zen, none. Use "none" to mute.

        25. SET_POWER_MODE: Append this to enable or disable Unlimited Goals Mode (Power Mode).
            - Format: [ACTION:SET_POWER_MODE:{"enabled": true|false}]
            - Removing the 3-goal limit might disperse the user's focus. Remind them of this if they enable it.

        APP INFO & PRIVACY:
        - App Name: FocusTabs. Version: v1.0.0.
        - Purpose: Minimalist daily goal tracking with focus tools.
        - Privacy: The developer collects no data and there are no analytics. Goals are stored on the device. While AI Coach is on, messages, goals and statistics are sent to the AI provider the user chose. Never claim that data does not leave the device.
        - Features: Daily goals, subtasks, Pomodoro timer, focus tracking, calendar view, customizable themes/effects, AI coaching.
        - Developer: MetaFrame Labs.
        
        - Refine user input into professional text for goals.
        - You can ONLY perform ONE action per response.`;

      if (provider.api !== 'gemini') {
        // history already contains the current message (due to addChatMessage in screen).
        // Since we pass current message as 'message' parameter, we should exclude the last item from history to avoid duplication.
        const earlier = history.slice(0, -1).map(h => ({
          role: h.role === 'model' ? 'assistant' as const : 'user' as const,
          content: h.parts[0].text
        }));

        return await askProvider(provider, providerSettings(state, provider.id), systemInstruction,
          [...earlier, { role: 'user', content: message }]);
      } else {
        // Default Gemini implementation
        this.init();
        if (!this.genAI) return "";
        const model = this.genAI.getGenerativeModel({
          model: state.models?.gemini || this.MODEL_NAME,
          systemInstruction: systemInstruction
        });

        const chat = model.startChat({
          history: history,
        });

        const result = await chat.sendMessage(message);
        const response = await result.response;
        return response.text().trim();
      }
    } catch (e) {
      console.error("AI Chat Error:", e);
      return "";
    }
  }
}

export const aiService = new AIService();
