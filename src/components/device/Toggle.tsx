import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useDesign } from '../../constants/design';

interface ToggleProps {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  disabled?: boolean;
}

/** Two-position slide switch for settings. */
export const Toggle: React.FC<ToggleProps> = ({ on, onChange, label, disabled = false }) => {
  const d = useDesign();
  const position = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    position.value = withSpring(on ? 1 : 0, { damping: 18, stiffness: 340, mass: 0.5 });
  }, [on, position]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * 26 }] }));

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onChange(!on);
      }}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on, disabled }}
      style={[styles.target, disabled && styles.disabled]}
    >
      <View style={[styles.track, { backgroundColor: on ? d.accent : d.well }]}>
        <Animated.View style={[styles.knob, { backgroundColor: on ? d.key : d.knob, borderColor: d.keyEdge }, knob]} />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  target: { minHeight: 40, justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  track: { width: 58, height: 32, borderRadius: 6, padding: 3 },
  knob: { width: 26, height: 26, borderRadius: 4, borderWidth: 1 },
});
