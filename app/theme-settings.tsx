import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Row, Screen, Section } from "../src/components/Screen";
import { ThemePicker } from "../src/components/ThemePicker";
import { useThemeStore } from "../src/store/themeStore";

const SOUNDS = [
  ["none", "soundNone"],
  ["river", "soundRiver"],
  ["forest", "soundForest"],
  ["rain", "soundRain"],
  ["lofi", "soundLofi"],
  ["zen", "soundZen"],
] as const;

export default function ThemeSettingsScreen() {
  const { t } = useTranslation();
  const ambientSound = useThemeStore((state) => state.ambientSound);
  const setAmbientSound = useThemeStore((state) => state.setAmbientSound);

  return (
    <Screen back title={t("themeSettings.title")}>
      <Section title={t("themeSettings.themes")}>
        <ThemePicker />
      </Section>
      <Section title={t("themeSettings.ambientSounds")}>
        <View accessibilityRole="radiogroup">
          {SOUNDS.map(([id, name]) => (
            <Row key={id} label={t(`themeSettings.${name}`)} selected={ambientSound === id} onPress={() => setAmbientSound(id)} />
          ))}
        </View>
      </Section>
    </Screen>
  );
}
