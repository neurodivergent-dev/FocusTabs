export type ProviderId =
  | 'gemini' | 'claude' | 'openai' | 'xai' | 'groq' | 'deepseek'
  | 'openrouter' | 'ollama-cloud' | 'ollama-local' | 'lmstudio';

export interface Provider {
  id: ProviderId;
  name: string;
  /** Shape of the request and the answer. */
  api: 'gemini' | 'claude' | 'openai' | 'ollama';
  /** Used until the user enters another model. */
  model: string;
  /** Address of the service. Missing for servers on the user's own network. */
  url?: string;
  keyHint?: string;
  /** Page where a key is created, or where the server is downloaded. */
  site: string;
  /** Example address of a server on the user's own network. */
  addressHint?: string;
}

export const PROVIDERS: Provider[] = [
  { id: 'gemini', name: 'Gemini', api: 'gemini', model: 'gemini-3.5-flash-lite', url: 'https://generativelanguage.googleapis.com/v1beta/models', keyHint: 'AIza...', site: 'https://aistudio.google.com/app/apikey' },
  { id: 'claude', name: 'Claude', api: 'claude', model: 'claude-sonnet-5-6', url: 'https://api.anthropic.com/v1/messages', keyHint: 'sk-ant-...', site: 'https://platform.claude.com/settings/keys' },
  { id: 'openai', name: 'OpenAI', api: 'openai', model: 'gpt-5.4-mini', url: 'https://api.openai.com/v1/chat/completions', keyHint: 'sk-...', site: 'https://platform.openai.com/api-keys' },
  { id: 'xai', name: 'xAI / Grok', api: 'openai', model: 'grok-4.7', url: 'https://api.x.ai/v1/chat/completions', keyHint: 'xai-...', site: 'https://console.x.ai' },
  { id: 'groq', name: 'Groq', api: 'openai', model: 'openai/gpt-oss-20b', url: 'https://api.groq.com/openai/v1/chat/completions', keyHint: 'gsk_...', site: 'https://console.groq.com/keys' },
  { id: 'deepseek', name: 'DeepSeek', api: 'openai', model: 'deepseek-flash', url: 'https://api.deepseek.com/chat/completions', keyHint: 'sk-...', site: 'https://platform.deepseek.com/api_keys' },
  { id: 'openrouter', name: 'OpenRouter', api: 'openai', model: 'openai/gpt-5.4-mini', url: 'https://openrouter.ai/api/v1/chat/completions', keyHint: 'sk-or-...', site: 'https://openrouter.ai/keys' },
  { id: 'ollama-cloud', name: 'Ollama Cloud', api: 'ollama', model: 'gpt-oss:20b', url: 'https://ollama.com/api/chat', site: 'https://ollama.com/settings/keys' },
  { id: 'ollama-local', name: 'Ollama', api: 'ollama', model: 'llama3', addressHint: 'http://192.168.1.20:11434', site: 'https://ollama.com/download' },
  { id: 'lmstudio', name: 'LM Studio', api: 'openai', model: 'local-model', addressHint: 'http://192.168.1.20:1234', site: 'https://lmstudio.ai' },
];

export const getProvider = (id: ProviderId | undefined): Provider => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
