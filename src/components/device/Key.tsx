import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { font, radius, type, useDesign } from '../../constants/design';

const TRAVEL = 6;

interface KeyProps {
  onPress: () => void;
  /** Always read by screen readers; shown when there are no children. */
  label: string;
  children?: React.ReactNode;
  /** Stays down, as a latched switch does. */
  latched?: boolean;
  accent?: boolean;
  /** A cap of this colour, up or down. */
  color?: string;
  danger?: boolean;
  disabled?: boolean;
  busy?: boolean;
  height?: number;
  role?: 'button' | 'switch' | 'radio' | 'tab';
  haptic?: boolean;
  /** For narrow keys: almost no side padding, smaller label. */
  tight?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A key cap that sinks into its slot. */
export const Key: React.FC<KeyProps> = ({
  onPress, label, children, latched = false, accent = false, color, danger = false, disabled = false, busy = false,
  height = 56, role = 'button', haptic = true, tight = false, style,
}) => {
  const d = useDesign();
  const depth = useSharedValue(latched ? 1 : 0);
  const settle = (to: number) => {
    depth.value = withSpring(to, { damping: 18, stiffness: 420, mass: 0.6, overshootClamping: to === 1 });
  };

  // A short tap reports its release after onPress, when the key may already be latched
  const latchedRef = useRef(latched);
  latchedRef.current = latched;
  useEffect(() => {
    settle(latched ? 1 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latched]);

  const cap = useAnimatedStyle(() => ({ transform: [{ translateY: depth.value * (TRAVEL - 1) }] }));
  const lit = accent || latched;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        settle(1);
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }}
      onPressOut={() => settle(latchedRef.current ? 1 : 0)}
      disabled={disabled || busy}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy, ...(role === 'button' ? {} : role === 'tab' ? { selected: latched } : { checked: latched }) }}
      style={[{ height, opacity: disabled ? 0.45 : 1 }, style]}
    >
      <View style={[styles.slot, { backgroundColor: d.keyEdge }]} />
      <Animated.View
        style={[
          styles.cap,
          tight && styles.tight,
          { backgroundColor: color ?? (lit ? d.accent : d.key), borderColor: color ?? (lit ? d.accent : d.line) },
          cap,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={lit ? d.onAccent : d.ink} />
        ) : (
          children ?? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.4}
              style={[styles.label, tight && styles.tightLabel, { color: lit ? d.onAccent : danger ? d.danger : d.ink }]}
            >
              {label}
            </Text>
          )
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  slot: { position: 'absolute', top: TRAVEL, left: 0, right: 0, bottom: 0, borderRadius: radius },
  cap: {
    flex: 1,
    marginBottom: TRAVEL,
    borderRadius: radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  tight: { paddingHorizontal: 3 },
  tightLabel: { fontSize: type.label },
  label: { fontFamily: font.bold, fontSize: type.body },
});
