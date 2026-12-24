import React, { useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { CustomAlert } from "../src/components/CustomAlert";
import { Choice, Field, Row, Screen, Section } from "../src/components/Screen";
import { Key } from "../src/components/device/Key";
import { Toggle } from "../src/components/device/Toggle";
import { soundService } from "../src/services/SoundService";
import { getProvider } from "../src/constants/providers";
import { isConnected, useAIStore } from "../src/store/aiStore";

export default function AISettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const ai = useAIStore();
  const {
    activeProvider, isAIEnabled, toggleAI, customSystemPrompt, setCustomSystemPrompt,
    chatSoundsEnabled, setChatSoundsEnabled, chatSoundType, setChatSoundType,
  } = ai;
  const [inputPrompt, setInputPrompt] = useState(customSystemPrompt || "");
  const [isPromptSaved, setIsPromptSaved] = useState(false);
  const [resetAlertVisible, setResetAlertVisible] = useState(false);

  const handleSavePrompt = () => {
    setCustomSystemPrompt(inputPrompt.trim() || null);
    setIsPromptSaved(true);
    soundService.playComplete();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => setIsPromptSaved(false), 3000);
  };

  const resetPrompt = () => {
    soundService.playClick();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setResetAlertVisible(true);
  };

  const confirmResetPrompt = () => {
    setResetAlertVisible(false);
    setInputPrompt("");
    setCustomSystemPrompt(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    soundService.playComplete();
  };

  const provider = getProvider(activeProvider);
  const hasKey = isConnected(ai, activeProvider);
  const saveLabel = (saved: boolean) => t(saved ? "settings.ai.saved" : "common.save");

  return (
    <>
      <Screen back title={t("settings.ai.title")}>
        <Section>
          <Row
            label={t("settings.ai.enableAI")}
            desc={t(hasKey ? "settings.ai.enableAIDesc" : "settings.ai.needsKey")}
            right={<Toggle on={isAIEnabled && hasKey} disabled={!hasKey} onChange={toggleAI} label={t("settings.ai.enableAI")} />}
          />
          <Row
            label={t("settings.ai.provider")}
            desc={hasKey ? `${provider.name} · ${ai.models[provider.id] || provider.model}` : t("settings.ai.providers.notConnected")}
            onPress={() => router.push("/providers")}
          />
        </Section>

        <Section title={t("settings.ai.customPersona")}>
          <Field label={t("settings.ai.customPersonaDesc")} value={inputPrompt} onChangeText={setInputPrompt} multiline />
          <Key label={saveLabel(isPromptSaved)} onPress={handleSavePrompt} />
          <Row danger label={t("settings.ai.resetPromptTitle")} onPress={resetPrompt} />
        </Section>

        <Section title={t("settings.ai.chatSounds")}>
          <Row
            label={t("settings.ai.chatSoundsDesc")}
            right={<Toggle on={chatSoundsEnabled} onChange={setChatSoundsEnabled} label={t("settings.ai.chatSoundsDesc")} />}
          />
          {chatSoundsEnabled && (
            <View style={{ marginTop: 16 }}>
              <Choice
                value={chatSoundType}
                onChange={(id) => {
                  setChatSoundType(id);
                  if (id === "pop") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  else if (id === "digital") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  else Haptics.selectionAsync();
                }}
                options={(["pop", "digital", "minimal"] as const).map((id) => ({ id, label: t(`settings.ai.${id}`) }))}
              />
            </View>
          )}
        </Section>
      </Screen>

      <CustomAlert
        visible={resetAlertVisible}
        title={t("settings.ai.resetPromptTitle")}
        message={t("settings.ai.resetPromptConfirm")}
        type="danger"
        confirmText={t("settings.ai.reset")}
        cancelText={t("common.cancel")}
        onConfirm={confirmResetPrompt}
        onCancel={() => setResetAlertVisible(false)}
      />
    </>
  );
}
