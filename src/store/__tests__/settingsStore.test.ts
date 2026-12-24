import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSettingsStore } from '../settingsStore';

it('keeps the goal limit setting of earlier versions and drops the name and photo', async () => {
  await AsyncStorage.setItem('settings-storage', JSON.stringify({
    state: { isUnlimitedGoalsEnabled: true, userName: 'Test', userImage: 'file:///a.jpg' }, version: 0,
  }));
  await useSettingsStore.persist.rehydrate();
  expect(useSettingsStore.getState().isUnlimitedGoalsEnabled).toBe(true);
  expect(useSettingsStore.getState()).not.toHaveProperty('userName');
  expect(useSettingsStore.getState()).not.toHaveProperty('userImage');
  const saved = JSON.parse((await AsyncStorage.getItem('settings-storage')) as string);
  expect(saved.state).toEqual({ isUnlimitedGoalsEnabled: true });
});
