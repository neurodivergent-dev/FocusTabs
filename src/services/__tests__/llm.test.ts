import { getProvider, ProviderId } from '../../constants/providers';
import { askProvider, LLMSettings } from '../llm';

const reply = (data: unknown, status = 200) => {
  global.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => data }) as unknown as typeof fetch;
};
const ask = (id: ProviderId, settings: LLMSettings) =>
  askProvider(getProvider(id), settings, 'Rules', [{ role: 'assistant', content: 'Welcome' }, { role: 'user', content: 'Hi' }]);
const sent = () => {
  const [url, options] = jest.mocked(global.fetch).mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
  return { url, headers: options.headers, body: JSON.parse(options.body) };
};

it.each(['openai', 'xai', 'groq', 'deepseek', 'openrouter'] as const)('asks %s in the OpenAI format', async (id) => {
  reply({ choices: [{ message: { content: ' Hello ' } }] });
  expect(await ask(id, { key: 'k' })).toBe('Hello');
  expect(sent().url).toBe(getProvider(id).url);
  expect(sent().headers.Authorization).toBe('Bearer k');
  expect(sent().body.model).toBe(getProvider(id).model);
  expect(sent().body.messages[0]).toEqual({ role: 'system', content: 'Rules' });
});

it('asks Claude, starting with the user, and skips blocks without text', async () => {
  reply({ content: [{ type: 'thinking', thinking: '...' }, { type: 'text', text: 'Hello' }] });
  expect(await ask('claude', { key: 'k', model: 'my-model' })).toBe('Hello');
  expect(sent().headers['x-api-key']).toBe('k');
  expect(sent().body).toMatchObject({ model: 'my-model', system: 'Rules', messages: [{ role: 'user', content: 'Hi' }] });
});

it('keeps the Gemini key out of the address', async () => {
  reply({ candidates: [{ content: { parts: [{ text: 'Hello' }] } }] });
  expect(await ask('gemini', { key: 'secret' })).toBe('Hello');
  expect(sent().url).not.toContain('secret');
  expect(sent().headers['x-goog-api-key']).toBe('secret');
});

it.each([
  ['ollama-local', '192.168.1.5:11434', 'http://192.168.1.5:11434/api/chat'],
  ['ollama-local', 'http://pc:11434/api/', 'http://pc:11434/api/chat'],
  ['lmstudio', 'http://pc:1234/v1', 'http://pc:1234/v1/chat/completions'],
] as const)('finds the %s server at %s', async (id, address, url) => {
  reply({ message: { content: 'Hello' }, choices: [{ message: { content: 'Hello' } }] });
  expect(await ask(id, { address })).toBe('Hello');
  expect(sent().url).toBe(url);
  expect(sent().headers.Authorization).toBeUndefined();
});

it('passes on what the provider says when it refuses', async () => {
  reply({ error: { message: 'Invalid key' } }, 401);
  await expect(ask('openai', { key: 'x' })).rejects.toThrow('Invalid key');
  reply({ error: 'model not found' }, 404);
  await expect(ask('ollama-local', { address: 'pc' })).rejects.toThrow('model not found');
  reply(null, 502);
  await expect(ask('groq', { key: 'x' })).rejects.toThrow('HTTP 502');
});
