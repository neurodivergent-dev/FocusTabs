import React, { useRef, useState } from "react";
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemePicker } from "../src/components/ThemePicker";
import { Wordmark } from "../src/components/Wordmark";
import { Key } from "../src/components/device/Key";
import { SplitFlap } from "../src/components/device/SplitFlap";
import { SwitchBank } from "../src/components/device/SwitchBank";
import { font, space, type, useDesign } from "../src/constants/design";
import { soundService } from "../src/services/SoundService";
import { useOnboardingStore } from "../src/store/onboardingStore";
import { Goal } from "../src/types/goal";
import { dayKey } from "../src/utils/goals";

const PAGES = ["welcome", "dailyGoals", "tracking", "themes"] as const;

/** The real switch bank with sample goals. Nothing is saved. */
const TryBank = () => {
  const { t } = useTranslation();
  const [active, setActive] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const goals: Goal[] = (["a", "b", "c"] as const).map((id, index) => ({
    id,
    text: t(`onboarding.sample.${id}`),
    completed: done.includes(id),
    category: "other",
    date: dayKey(),
    focusTime: 0,
    createdAt: new Date(index),
    updatedAt: new Date(index),
  }));
  const toggle = (goal: Goal) => {
    if (goal.id === active) setActive(null);
    setDone((ids) => (ids.includes(goal.id) ? ids.filter((id) => id !== goal.id) : [...ids, goal.id]));
  };
  const press = (goal: Goal) => setActive((id) => (id === goal.id ? null : goal.id));
  return (
    <SwitchBank
      goals={goals}
      slots={3}
      height={84}
      activeId={active}
      onSwitch={press}
      onOpen={press}
      onToggleComplete={toggle}
      onAdd={() => {}}
    />
  );
};

/** Goals done on each day of a sample week, Monday first. */
const SAMPLE_WEEK = [3, 2, 3, 3, 1, 3, 3];

/** The day counter above a week as the calendar shows it. */
const SampleWeek = () => {
  const d = useDesign();
  const { i18n } = useTranslation();
  return (
    <View style={styles.sample} accessible={false} importantForAccessibility="no-hide-descendants">
      <SplitFlap value="3/3" height={120} cellWidth={78} />
      <View style={styles.week}>
        {SAMPLE_WEEK.map((done, index) => (
          <View key={index} style={styles.day}>
            <Text maxFontSizeMultiplier={1.2} style={[styles.weekday, index === 6 ? { color: d.ink, fontFamily: font.bold } : { color: d.sub }]}>
              {/* 5 January 1970 was a Monday. Noon, because at midnight old time zone rules can give the day before. */}
              {new Date(1970, 0, 5 + index, 12).toLocaleDateString(i18n.language, { weekday: "short" })}
            </Text>
            <View style={styles.marks}>
              {[0, 1, 2].map((mark) => (
                <View key={mark} style={[styles.mark, { backgroundColor: d.ink, opacity: mark < done ? 1 : 0.2 }]} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const PARTS = {
  welcome: <Wordmark height={72} />,
  dailyGoals: <TryBank />,
  tracking: <SampleWeek />,
  themes: <ThemePicker />,
};

export default function OnboardingScreen() {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const setOnboardingComplete = useOnboardingStore((state) => state.setOnboardingComplete);
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const isLast = page === PAGES.length - 1;

  const finish = () => {
    setOnboardingComplete(true);
    router.replace("/(tabs)");
  };
  const next = () => {
    soundService.playClick();
    if (isLast) finish();
    else pager.current?.scrollTo({ x: width * (page + 1), animated: true });
  };

  return (
    <View style={[styles.flex, { backgroundColor: d.body, paddingTop: insets.top }]}>
      <StatusBar barStyle={d.isDarkMode ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />
      <View style={styles.top}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 1, max: PAGES.length, now: page + 1, text: `${page + 1}/${PAGES.length}` }}
          style={styles.steps}
        >
          {PAGES.map((id, index) => (
            <View key={id} style={[styles.step, { backgroundColor: index <= page ? d.ink : d.line }]} />
          ))}
        </View>
        {!isLast && (
          <Pressable onPress={finish} accessibilityRole="button" style={styles.skip}>
            <Text style={[styles.skipText, { color: d.sub }]}>{t("onboarding.skip")}</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => setPage(Math.max(0, Math.min(PAGES.length - 1, Math.round(nativeEvent.contentOffset.x / width))))}
      >
        {PAGES.map((id) => (
          <ScrollView key={id} style={{ width }} contentContainerStyle={styles.page}>
            <View style={styles.part}>{PARTS[id]}</View>
            <Text accessibilityRole="header" style={[styles.title, { color: d.ink }]}>{t(`onboarding.${id}.title`)}</Text>
            <Text style={[styles.text, { color: d.sub }]}>{t(`onboarding.${id}.description`)}</Text>
          </ScrollView>
        ))}
      </ScrollView>
      <Key
        accent
        label={t(isLast ? "onboarding.getStarted" : "onboarding.next")}
        onPress={next}
        height={62}
        style={{ marginHorizontal: space.l, marginBottom: insets.bottom + space.l }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 64, paddingHorizontal: space.l },
  steps: { flexDirection: "row", gap: 6 },
  step: { width: 28, height: 6, borderRadius: 2 },
  skip: { position: "absolute", right: 0, minHeight: 48, justifyContent: "center", paddingHorizontal: space.l },
  skipText: { fontFamily: font.bold, fontSize: type.label },
  page: { flexGrow: 1, paddingHorizontal: space.l, paddingBottom: space.l },
  part: { flex: 1, minHeight: 290, justifyContent: "center" },
  title: { fontFamily: font.bold, fontSize: type.display, lineHeight: 41, textAlign: "center" },
  text: { fontFamily: font.regular, fontSize: type.body, lineHeight: 26, marginTop: space.m, textAlign: "center" },
  sample: { alignItems: "center", gap: space.xl },
  week: { flexDirection: "row", alignSelf: "stretch" },
  day: { flex: 1, alignItems: "center", gap: space.s },
  weekday: { fontFamily: font.regular, fontSize: type.label },
  marks: { gap: 3 },
  mark: { width: 22, height: 6, borderRadius: 1 },
});
