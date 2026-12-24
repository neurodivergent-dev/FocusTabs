import React, { useEffect, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import { Check, ChevronDown, ChevronUp, Image as ImageIcon } from "lucide-react-native";
import { Field, Note, Row, Screen, Section } from "../src/components/Screen";
import { ProviderIcon } from "../src/components/ProviderIcon";
import { Key } from "../src/components/device/Key";
import { SplitFlap } from "../src/components/device/SplitFlap";
import { font, radius, space, type, useDesign } from "../src/constants/design";
import { getProvider, Provider, ProviderId, PROVIDERS } from "../src/constants/providers";
import { askProvider } from "../src/services/llm";
import { soundService } from "../src/services/SoundService";
import { isConnected, providerSettings, useAIStore } from "../src/store/aiStore";

/** Saves, then shows "Saved" on the key for a moment. */
const useSave = (save: () => Promise<void>) => {
  const [state, setState] = useState<"idle" | "saved" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = async () => {
    clearTimeout(timer.current);
    try {
      await save();
      setState("saved");
      soundService.playComplete();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      timer.current = setTimeout(() => setState("idle"), 3000);
    } catch {
      setState("failed");
    }
  };
  return { state, run };
};

const ProviderForm: React.FC<{ provider: Provider }> = ({ provider }) => {
  const { t } = useTranslation();
  const [stored] = useState(() => providerSettings(useAIStore.getState(), provider.id));
  const [key, setKey] = useState(stored.key ?? "");
  const [model, setModel] = useState(stored.model ?? "");
  const [address, setAddress] = useState(stored.address ?? "");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const entered = { key: key.trim(), model: model.trim(), address: address.trim() };
  const complete = Boolean(provider.url ? entered.key : entered.address);
  const { state, run } = useSave(() => useAIStore.getState().saveProvider(provider.id, entered));

  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      await askProvider(provider, entered, "Reply with one word.", [{ role: "user", content: "Say OK." }]);
      setResult(t("settings.ai.providers.testOk"));
    } catch (error) {
      setResult(t("settings.ai.providers.testFailed", { message: (error instanceof Error ? error.message : String(error)).slice(0, 200) }));
    }
    setTesting(false);
  };

  const change = (set: (text: string) => void) => (text: string) => {
    set(text);
    setResult(null);
  };

  return (
    <View style={styles.form}>
      {provider.url ? (
        <Field label={t("settings.ai.apiKey")} placeholder={provider.keyHint} value={key} onChangeText={change(setKey)} secureTextEntry autoCapitalize="none" />
      ) : (
        <>
          <Field label={t("settings.ai.providers.address")} placeholder={provider.addressHint} value={address} onChangeText={change(setAddress)} keyboardType="url" autoCapitalize="none" />
          <View style={styles.hint}><Note>{t("settings.ai.providers.addressHint")}</Note></View>
        </>
      )}
      <Field label={t("settings.ai.model")} placeholder={provider.model} value={model} onChangeText={change(setModel)} autoCapitalize="none" />
      <View style={styles.actions}>
        <Key label={t("settings.ai.providers.test")} disabled={!complete} busy={testing} onPress={test} style={styles.action} />
        <Key accent label={t(state === "saved" ? "settings.ai.saved" : "common.save")} onPress={run} style={styles.action} />
      </View>
      {(result || state === "failed") && (
        <View accessibilityLiveRegion="polite"><Note>{state === "failed" ? t("settings.ai.invalidKey") : result}</Note></View>
      )}
      <Row
        last
        label={t(provider.url ? "settings.ai.howToGet" : "settings.ai.providers.download")}
        desc={provider.site.split("/")[2]}
        onPress={() => Linking.openURL(provider.site).catch(() => {})}
      />
    </View>
  );
};

const ImageForm: React.FC = () => {
  const { t } = useTranslation();
  const [key, setKey] = useState(useAIStore.getState().pollinationsApiKey ?? "");
  const { state, run } = useSave(() => useAIStore.getState().setPollinationsApiKey(key.trim() || null));
  return (
    <View style={styles.form}>
      <Field label={t("settings.ai.apiKey")} placeholder="pk_..." value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" />
      <Key accent label={t(state === "saved" ? "settings.ai.saved" : "common.save")} onPress={run} />
      <Note>{t(state === "failed" ? "settings.ai.invalidKey" : "settings.ai.providers.pollinationsHint")}</Note>
      <Row last label={t("settings.ai.howToGet")} desc="enter.pollinations.ai" onPress={() => Linking.openURL("https://enter.pollinations.ai").catch(() => {})} />
    </View>
  );
};

interface CardProps {
  name: string;
  detail: string;
  icon: (color: string) => React.ReactNode;
  connected: boolean;
  /** The one the coach uses now. */
  active?: boolean;
  open: boolean;
  first?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ name, detail, icon, connected, active = false, open, first, onPress, children }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const status = t(active ? "settings.ai.providers.inUse" : connected ? "settings.ai.providers.connected" : "settings.ai.providers.notConnected");
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View style={!first && { borderTopWidth: 1, borderColor: d.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${detail}, ${status}`}
        accessibilityState={{ expanded: open, selected: active }}
        onPress={() => {
          soundService.playClick();
          onPress();
        }}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.6 }]}
      >
        <View style={[styles.icon, { backgroundColor: active ? d.accent : d.body, borderColor: active ? d.accent : d.line }]}>
          {icon(active ? d.onAccent : d.ink)}
        </View>
        <View style={styles.text}>
          <Text numberOfLines={1} style={[styles.name, { color: d.ink }]}>{name}</Text>
          <Text numberOfLines={1} style={[styles.detail, { color: d.sub }]}>{detail}</Text>
        </View>
        {active ? (
          <Check size={22} strokeWidth={3} color={d.ink} />
        ) : (
          <Text maxFontSizeMultiplier={1.1} style={[styles.status, connected ? { color: d.ink, fontFamily: font.bold } : { color: d.sub }]}>{status}</Text>
        )}
        <Chevron size={20} color={d.sub} />
      </Pressable>
      {open && children}
    </View>
  );
};

export default function ProvidersScreen() {
  const d = useDesign();
  const { t } = useTranslation();
  const ai = useAIStore();
  const [open, setOpen] = useState<ProviderId | "image" | null>(null);
  const toggle = (id: ProviderId | "image") => setOpen((now) => (now === id ? null : id));

  const count = PROVIDERS.filter(({ id }) => isConnected(ai, id)).length;
  const activeReady = isConnected(ai, ai.activeProvider);
  const total = PROVIDERS.length;

  return (
    <Screen back title={t("settings.ai.providers.title")}>
      <View style={styles.summary}>
        <View>
          <SplitFlap value={`${String(count).padStart(2, "0")}/${total}`} label={`${count}/${total}`} height={52} />
          <Text style={[styles.detail, styles.caption, { color: d.sub }]}>{t("settings.ai.providers.connectedCount")}</Text>
        </View>
        <View style={styles.using}>
          <View style={styles.usingName}>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.big, { color: d.ink }]}>
              {activeReady ? getProvider(ai.activeProvider).name : t("settings.ai.providers.none")}
            </Text>
          </View>
          <Text style={[styles.detail, styles.caption, { color: d.sub }]}>{t("settings.ai.providers.inUse")}</Text>
        </View>
      </View>

      <View style={[styles.panel, { backgroundColor: d.panel, borderColor: d.line }]}>
        {PROVIDERS.map((provider, index) => {
          const connected = isConnected(ai, provider.id);
          return (
            <Card
              key={provider.id}
              first={index === 0}
              name={provider.name}
              detail={ai.models[provider.id] || provider.model}
              icon={(color) => <ProviderIcon id={provider.id} color={color} />}
              connected={connected}
              active={connected && ai.activeProvider === provider.id}
              open={open === provider.id}
              onPress={() => {
                // A connected provider is used from the first tap; others once they are saved
                if (connected && ai.activeProvider !== provider.id) {
                  ai.setActiveProvider(provider.id);
                  setOpen(provider.id);
                } else toggle(provider.id);
              }}
            >
              <ProviderForm provider={provider} />
            </Card>
          );
        })}
      </View>
      <View style={styles.after}><Note>{t("settings.ai.dataSent")}</Note><Note>{t("settings.ai.keyStorage")}</Note></View>

      <Section title={t("settings.ai.images")}>
        <View style={[styles.panel, { backgroundColor: d.panel, borderColor: d.line }]}>
          <Card
            first
            name="Pollinations"
            detail="Flux"
            icon={(color) => <ImageIcon size={20} color={color} />}
            connected={Boolean(ai.pollinationsApiKey)}
            open={open === "image"}
            onPress={() => toggle("image")}
          >
            <ImageForm />
          </Card>
        </View>
        <Note>{t("settings.ai.pollinationsKeyDesc")}</Note>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", gap: space.l, marginTop: space.s, marginBottom: space.l },
  using: { flex: 1 },
  usingName: { height: 52, justifyContent: "center" },
  big: { fontFamily: font.bold, fontSize: type.title },
  caption: { marginTop: space.xs },
  panel: { borderWidth: 1, borderRadius: radius, overflow: "hidden" },
  after: { marginBottom: space.xl },
  card: { flexDirection: "row", alignItems: "center", gap: space.m, padding: space.m, minHeight: 64 },
  icon: { width: 40, height: 40, borderRadius: radius, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  text: { flex: 1 },
  name: { fontFamily: font.bold, fontSize: type.body, lineHeight: 23 },
  detail: { fontFamily: font.regular, fontSize: type.label, lineHeight: 20 },
  status: { fontFamily: font.regular, fontSize: type.label },
  form: { paddingHorizontal: space.m, paddingTop: space.xs },
  hint: { marginTop: -space.m, marginBottom: space.m },
  actions: { flexDirection: "row", gap: space.s },
  action: { flex: 1 },
});
