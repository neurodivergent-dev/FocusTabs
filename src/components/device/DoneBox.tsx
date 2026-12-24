import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Tick } from './Tick';

interface DoneBoxProps {
  on: boolean;
  onToggle: () => void;
  label: string;
}

/** Marks a goal as done. */
export const DoneBox: React.FC<DoneBoxProps> = ({ on, onToggle, label }) => (
  <Pressable
    onPress={() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onToggle();
    }}
    accessibilityRole="checkbox"
    accessibilityLabel={label}
    accessibilityState={{ checked: on }}
    style={({ pressed }) => [styles.target, pressed && { opacity: 0.6 }]}
  >
    <Tick on={on} />
  </Pressable>
);

const styles = StyleSheet.create({
  target: { width: 48, minHeight: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
