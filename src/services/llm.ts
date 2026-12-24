import { Provider } from '../constants/providers';

export interface LLMMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LLMSettings {
  key?: string | null;
  model?: string;
  /** Address of a server on the user's own network. */
  address?: string;
}

const TIMEOUT_MS = 90000;

const endpoint = (provider: Provider, model: string, address = ''): string => {
  if (provider.api === 'gemini') return `${provider.url}/${encodeURIComponent(model)}:generateContent`;
  if (provider.url) return provider.url;
  const typed = address.trim();
  const base = (/^https?:\/\//i.test(typed) ? typed : `http://${typed}`).replace(/\/+$/, '').replace(/\/(api|v1)$/, '');
  return base + (provider.api === 'ollama' ? '/api/chat' : '/v1/chat/completions');
};

const authorization = (provider: Provider, key?: string | null): Record<string, string> => {
  if (!key) return {};
  if (provider.api === 'gemini') return { 'x-goog-api-key': key };
  if (provider.api === 'claude') return { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  return { Authorization: `Bearer ${key}` };
};

const body = (provider: Provider, model: string, system: string, messages: LLMMessage[]) => {
  switch (provider.api) {
    case 'gemini':
      return {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(({ role, content }) => ({ role: role === 'user' ? 'user' : 'model', parts: [{ text: content }] })),
      };
    case 'claude': {
      // The conversation has to begin with the user
      const first = messages.findIndex(({ role }) => role === 'user');
      return { model, max_tokens: 4096, system, messages: messages.slice(Math.max(0, first)) };
    }
    default:
      return { model, stream: false, messages: [{ role: 'system', content: system }, ...messages] };
  }
};

const joinText = (parts?: { text?: string }[]) => (parts ?? []).map(({ text }) => text ?? '').join('');

/** Sends one conversation to the provider. Throws the provider's own message when it refuses. */
export const askProvider = async (
  provider: Provider,
  { key, model, address }: LLMSettings,
  system: string,
  messages: LLMMessage[],
): Promise<string> => {
  const modelName = model || provider.model;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(endpoint(provider, modelName, address), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authorization(provider, key) },
      body: JSON.stringify(body(provider, modelName, system, messages)),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.error) {
      const error = data?.error;
      throw new Error((typeof error === 'string' ? error : error?.message) || `HTTP ${response.status}`);
    }
    if (provider.api === 'gemini') return joinText(data.candidates?.[0]?.content?.parts).trim();
    if (provider.api === 'claude') return joinText(data.content).trim();
    return ((provider.api === 'ollama' ? data.message?.content : data.choices?.[0]?.message?.content) ?? '').trim();
  } finally {
    clearTimeout(timer);
  }
};
