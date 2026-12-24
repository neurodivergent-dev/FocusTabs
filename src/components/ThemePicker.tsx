import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { font, radius, space, type, useDesign } from '../constants/design';
import { THEMES } from '../constants/themes';
import { soundService } from '../services/SoundService';
import { useThemeStore } from '../store/themeStore';
import { Key } from './device/Key';

/** Five keys, one per switch colour, with the name under each. The chosen one is down. */
export const ThemePicker: React.FC = () => {
  const d = useDesign();
  const { t } = useTranslation();
  const themeId = useThemeStore((state) => state.themeId);
  const setThemeId = useThemeStore((state) => state.setThemeId);
  return (
    <View accessibilityRole="radiogroup" style={[styles.slot, { backgroundColor: d.well }]}>
      {THEMES.map((theme) => {
        const selected = theme.id === themeId;
        const name = t(`themeNames.${theme.id}`);
        return (
          <View key={theme.id} style={styles.column}>
            <Key
              role="radio"
              label={name}
              latched={selected}
              color={theme.colors.primary}
              height={54}
              tight
              onPress={() => {
                if (selected) return;
                soundService.playClick();
                setThemeId(theme.id);
              }}
            >
              {selected ? <Check size={22} strokeWidth={3} color={d.onAccent} /> : <View />}
            </Key>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              importantForAccessibility="no"
              accessibilityElementsHidden
              style={[styles.name, selected ? { fontFamily: font.bold, color: d.ink } : { color: d.sub }]}
            >
              {name}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  slot: { flexDirection: 'row', gap: space.s, padding: space.s, borderRadius: radius },
  column: { flex: 1, gap: space.xs },
  name: { fontFamily: font.regular, fontSize: type.label, textAlign: 'center', marginHorizontal: -4 },
});
