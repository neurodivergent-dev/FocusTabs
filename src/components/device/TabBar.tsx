import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, space, type, useDesign } from '../../constants/design';
import { soundService } from '../../services/SoundService';
import { Key } from './Key';

/** The tabs are switches of the same bank: the open one is down. */
export const TabBar: React.FC<BottomTabBarProps & { hidden: string[] }> = ({ state, descriptors, navigation, hidden }) => {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: d.well, paddingBottom: insets.bottom + space.s }]}>
      {state.routes.map((route, index) => {
        if (hidden.includes(route.name)) return null;
        const { title = route.name, tabBarIcon } = descriptors[route.key].options;
        const focused = index === state.index;
        const color = focused ? d.onAccent : d.ink;
        return (
          <Key
            key={route.key}
            role="tab"
            tight
            label={title}
            latched={focused}
            height={62}
            style={styles.key}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              soundService.playClick();
              navigation.navigate(route.name, route.params);
            }}
          >
            {tabBarIcon?.({ focused, color, size: 20 })}
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} style={[styles.label, { color }]}>{title}</Text>
          </Key>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 5, paddingHorizontal: space.s, paddingTop: space.s },
  key: { flex: 1 },
  label: { fontFamily: font.bold, fontSize: type.small, marginTop: 2 },
});
