import React from "react";
import { useTranslation } from "react-i18next";
import { AmbientPicker } from "../src/components/AmbientPicker";
import { Screen, Section } from "../src/components/Screen";
import { ThemePicker } from "../src/components/ThemePicker";

export default function ThemeSettingsScreen() {
  const { t } = useTranslation();
  return (
    <Screen back title={t("themeSettings.title")}>
      <Section title={t("themeSettings.themes")}>
        <ThemePicker />
      </Section>
      <Section title={t("themeSettings.ambientSounds")}>
        <AmbientPicker />
      </Section>
    </Screen>
  );
}
