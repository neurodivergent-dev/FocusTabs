import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsState {
  isUnlimitedGoalsEnabled: boolean;
  setUnlimitedGoalsEnabled: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      isUnlimitedGoalsEnabled: false,
      setUnlimitedGoalsEnabled: (enabled: boolean) => set({ isUnlimitedGoalsEnabled: enabled }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // Earlier versions also stored a name and a photo, which are no longer used
      migrate: (stored) => ({
        isUnlimitedGoalsEnabled: Boolean((stored as Partial<SettingsState> | undefined)?.isUnlimitedGoalsEnabled),
      }) as SettingsState,
    }
  )
);
