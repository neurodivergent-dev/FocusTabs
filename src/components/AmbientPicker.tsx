import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AMBIENT_SOUNDS } from '../constants/ambientSounds';
import { font, radius, space, type, useDesign } from '../constants/design';
import { soundService } from '../services/SoundService';
import { useThemeStore } from '../store/themeStore';
import { Key } from './device/Key';

/** One key per ambient sound, in two rows. The one that plays is down. */
export const AmbientPicker: React.FC = () => {
  const d = useDesign();
  const { t } = useTranslation();
  const current = useThemeStore((state) => state.ambientSound);
  const setAmbientSound = useThemeStore((state) => state.setAmbientSound);
  return (
    <View accessibilityRole="radiogroup" style={[styles.slot, { backgroundColor: d.well }]}>
      {[AMBIENT_SOUNDS.slice(0, 3), AMBIENT_SOUNDS.slice(3)].map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map(({ id, name, Icon }) => {
            const selected = id === current;
            const color = selected ? d.onAccent : d.ink;
            return (
              <Key
                key={id}
                role="radio"
                label={t(`themeSettings.${name}`)}
                latched={selected}
                height={88}
                tight
                style={styles.key}
                onPress={() => {
                  if (selected) return;
                  soundService.playClick();
                  setAmbientSound(id);
                }}
              >
                <Icon size={24} color={color} />
                <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.name, { color }]}>
                  {t(`themeSettings.${name}`)}
                </Text>
              </Key>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  slot: { gap: space.s, padding: space.s, borderRadius: radius },
  row: { flexDirection: 'row', gap: space.s },
  key: { flex: 1 },
  name: { fontFamily: font.bold, fontSize: type.label, marginTop: 6 },
});
