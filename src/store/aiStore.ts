import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getProvider, ProviderId, PROVIDERS } from '../constants/providers';
import type { LLMSettings } from '../services/llm';

export interface ChatMessage {
  id: string;
  text: string;
  role: 'user' | 'model';
  timestamp: number;
}

interface AIState {
  /** Gemini key. The keys of the other providers are in `providerKeys`. */
  apiKey: string | null;
  providerKeys: Partial<Record<ProviderId, string>>;
  /** Models the user chose instead of the default ones. */
  models: Partial<Record<ProviderId, string>>;
  /** Addresses of servers on the user's own network. */
  addresses: Partial<Record<ProviderId, string>>;
  activeProvider: ProviderId;
  isAIEnabled: boolean;
  lastCelebrationMessage: string | null;
  lastCelebrationDate: string | null;
  chatMessages: ChatMessage[];
  customSystemPrompt: string | null;
  pollinationsApiKey: string | null;
  chatSoundsEnabled: boolean;
  chatSoundType: 'pop' | 'digital' | 'minimal';
  setApiKey: (key: string | null) => Promise<void>;
  /** Stores what the user entered for a provider and starts using it when it is complete. */
  saveProvider: (id: ProviderId, settings: LLMSettings) => Promise<void>;
  setPollinationsApiKey: (key: string | null) => Promise<void>;
  setActiveProvider: (provider: ProviderId) => void;
  loadApiKey: () => Promise<void>;
  toggleAI: (enabled: boolean) => Promise<void>;
  setCelebrationCache: (message: string) => void;
  addChatMessage: (message: ChatMessage) => void;
  clearChatMessages: () => void;
  deleteChatMessage: (id: string) => void;
  deleteChatMessages: (ids: string[]) => void;
  setCustomSystemPrompt: (prompt: string | null) => void;
  setChatSoundsEnabled: (enabled: boolean) => void;
  setChatSoundType: (type: 'pop' | 'digital' | 'minimal') => void;
}

const API_KEY_STORAGE_KEY = 'gemini_api_key';
const POLLINATIONS_API_KEY_STORAGE_KEY = 'pollinations_api_key';
const AI_ENABLED_STORAGE_KEY = 'ai_enabled_status';

const keyName = (id: ProviderId) => `${id.replace('-', '_')}_api_key`;

export const providerSettings = (state: AIState, id: ProviderId): LLMSettings => ({
  key: id === 'gemini' ? state.apiKey : state.providerKeys?.[id],
  model: state.models?.[id],
  address: state.addresses?.[id],
});

export const isConnected = (state: AIState, id: ProviderId): boolean => {
  const { key, address } = providerSettings(state, id);
  return Boolean(getProvider(id).url ? key : address);
};

/** The coach is switched on and its provider is connected. */
export const isCoachReady = (state: AIState): boolean => state.isAIEnabled && isConnected(state, state.activeProvider);

/** Version 0 knew Gemini and Groq only. Groq has shut down the model that was the default. */
export const migrateAIState = (persisted: unknown) => {
  const { groqModel, ...kept } = { ...(persisted as { groqModel?: string } | null) };
  return { ...kept, models: groqModel && groqModel !== 'llama-3.1-8b-instant' ? { groq: groqModel } : {} };
};

export const useAIStore = create<AIState>()(
  persist(
    (set, get) => ({
      apiKey: null,
      providerKeys: {},
      models: {},
      addresses: {},
      activeProvider: 'gemini',
      isAIEnabled: false,
      lastCelebrationMessage: null,
      lastCelebrationDate: null,
      chatMessages: [],
      customSystemPrompt: null,
      pollinationsApiKey: null,
      chatSoundsEnabled: true,
      chatSoundType: 'pop',

      setApiKey: async (key: string | null) => {
        if (key) {
          await SecureStore.setItemAsync(API_KEY_STORAGE_KEY, key);
          await SecureStore.setItemAsync(AI_ENABLED_STORAGE_KEY, 'true');
          set({ apiKey: key, isAIEnabled: true });
        } else {
          await SecureStore.deleteItemAsync(API_KEY_STORAGE_KEY);
          await SecureStore.setItemAsync(AI_ENABLED_STORAGE_KEY, 'false');
          set({ apiKey: null, isAIEnabled: false });
        }
      },

      saveProvider: async (id, { key, model, address }) => {
        const provider = getProvider(id);
        if (id === 'gemini') {
          await get().setApiKey(key || null);
        } else if (provider.url) {
          if (key) await SecureStore.setItemAsync(keyName(id), key);
          else await SecureStore.deleteItemAsync(keyName(id));
          set((state) => ({ providerKeys: { ...state.providerKeys, [id]: key || undefined } }));
        }
        set((state) => ({
          models: { ...state.models, [id]: model && model !== provider.model ? model : undefined },
          addresses: { ...state.addresses, [id]: address || undefined },
        }));
        if (isConnected(get(), id)) {
          set({ activeProvider: id });
          await get().toggleAI(true);
        }
      },

      setPollinationsApiKey: async (key: string | null) => {
        if (key) {
          await SecureStore.setItemAsync(POLLINATIONS_API_KEY_STORAGE_KEY, key);
          set({ pollinationsApiKey: key });
        } else {
          await SecureStore.deleteItemAsync(POLLINATIONS_API_KEY_STORAGE_KEY);
          set({ pollinationsApiKey: null });
        }
      },

      setActiveProvider: (provider) => set({ activeProvider: provider }),

      loadApiKey: async () => {
        try {
          const key = await SecureStore.getItemAsync(API_KEY_STORAGE_KEY);
          const providerKeys: AIState['providerKeys'] = {};
          await Promise.all(PROVIDERS.filter(({ id, url }) => url && id !== 'gemini').map(async ({ id }) => {
            const stored = await SecureStore.getItemAsync(keyName(id));
            if (stored) providerKeys[id] = stored;
          }));
          const pKey = await SecureStore.getItemAsync(POLLINATIONS_API_KEY_STORAGE_KEY);
          const enabledStatus = await SecureStore.getItemAsync(AI_ENABLED_STORAGE_KEY);
          // isCoachReady checks the provider as well, so a missing key needs no special case
          const hasKey = Boolean(key) || Object.keys(providerKeys).length > 0;
          const isEnabled = enabledStatus === null ? hasKey : enabledStatus === 'true';
          set({ apiKey: key, providerKeys, pollinationsApiKey: pKey, isAIEnabled: isEnabled });
        } catch (e) {
          console.error('AI ayarları yüklenemedi:', e);
        }
      },

      toggleAI: async (enabled: boolean) => {
        await SecureStore.setItemAsync(AI_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
        set({ isAIEnabled: enabled });
      },

      setCelebrationCache: (message: string) => {
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        set({ lastCelebrationMessage: message, lastCelebrationDate: today });
      },

      addChatMessage: (message: ChatMessage) => {
        set((state) => ({
          chatMessages: [...state.chatMessages, message].slice(-50), // Son 50 mesajı tut
        }));
      },

      clearChatMessages: () => {
        set({ chatMessages: [] });
      },

      deleteChatMessage: (id: string) => {
        set((state) => ({
          chatMessages: state.chatMessages.filter((msg) => msg.id !== id),
        }));
      },

      deleteChatMessages: (ids: string[]) => {
        set((state) => ({
          chatMessages: state.chatMessages.filter((msg) => !ids.includes(msg.id)),
        }));
      },

      setCustomSystemPrompt: (prompt: string | null) => {
        set({ customSystemPrompt: prompt });
      },
      setChatSoundsEnabled: (enabled: boolean) => set({ chatSoundsEnabled: enabled }),
      setChatSoundType: (type: 'pop' | 'digital' | 'minimal') => set({ chatSoundType: type }),
    }),
    {
      name: 'ai-storage',
      version: 1,
      migrate: (persisted) => migrateAIState(persisted) as unknown as AIState,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ 
        isAIEnabled: state.isAIEnabled,
        activeProvider: state.activeProvider,
        models: state.models,
        addresses: state.addresses,
        lastCelebrationMessage: state.lastCelebrationMessage,
        lastCelebrationDate: state.lastCelebrationDate,
        chatMessages: state.chatMessages,
        customSystemPrompt: state.customSystemPrompt,
        chatSoundsEnabled: state.chatSoundsEnabled,
        chatSoundType: state.chatSoundType,
      }),
    }
  )
);
