import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useDesign } from '../../constants/design';

/** The check is always visible, so an open box reads as something to tick off. */
export const Tick: React.FC<{ on: boolean; size?: number }> = ({ on, size = 32 }) => {
  const d = useDesign();
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderColor: on ? d.ink : d.sub, backgroundColor: on ? d.ink : 'transparent' },
      ]}
    >
      <Check size={size * 0.62} strokeWidth={3} color={on ? d.body : d.sub} opacity={on ? 1 : 0.55} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
