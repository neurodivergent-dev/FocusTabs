import * as SecureStore from 'expo-secure-store';
import { isCoachReady, isConnected, migrateAIState, useAIStore } from '../aiStore';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

const state = () => useAIStore.getState();

beforeEach(() => useAIStore.setState({ apiKey: null, providerKeys: {}, models: {}, addresses: {}, activeProvider: 'gemini', isAIEnabled: false }));

it('uses a provider once its key is saved, and stores the key securely', async () => {
  await state().saveProvider('ollama-cloud', { key: 'k', model: '' });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('ollama_cloud_api_key', 'k');
  expect(state().activeProvider).toBe('ollama-cloud');
  expect(isCoachReady(state())).toBe(true);
  const { partialize } = useAIStore.persist.getOptions();
  expect(JSON.stringify(partialize?.(state()))).not.toContain('"k"');
});

it('keeps the current provider when another one is saved without a key', async () => {
  await state().saveProvider('claude', { key: 'c' });
  await state().saveProvider('openai', { key: '', model: 'other' });
  expect(state().activeProvider).toBe('claude');
  await state().saveProvider('claude', { key: '' });
  expect(isCoachReady(state())).toBe(false);
});

it('needs an address, not a key, for a server on the network', async () => {
  expect(isConnected(state(), 'lmstudio')).toBe(false);
  await state().saveProvider('lmstudio', { address: 'pc:1234' });
  expect(isCoachReady(state())).toBe(true);
});

it('reads the keys of earlier versions', async () => {
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (name) => (name === 'groq_api_key' ? 'g' : null));
  useAIStore.setState({ activeProvider: 'groq' });
  await state().loadApiKey();
  expect(isCoachReady(state())).toBe(true);
});

it('drops the Groq model that was shut down and keeps a chosen one', () => {
  expect(migrateAIState({ activeProvider: 'groq', groqModel: 'llama-3.1-8b-instant' })).toEqual({ activeProvider: 'groq', models: {} });
  expect(migrateAIState({ groqModel: 'mine' })).toEqual({ models: { groq: 'mine' } });
});
