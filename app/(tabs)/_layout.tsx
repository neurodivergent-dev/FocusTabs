import React from "react";
import { View } from "react-native";
import { Tabs } from "expo-router";
import { BarChart2, Calendar, ListChecks, MessageSquare, SlidersHorizontal } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { ZenClock } from "../../src/components/ZenClock";
import { TabBar } from "../../src/components/device/TabBar";
import { isCoachReady, useAIStore } from "../../src/store/aiStore";
import { useThemeStore } from "../../src/store/themeStore";

export default function TabLayout() {
  const { t } = useTranslation();
  const { isZenMode, setIsZenMode } = useThemeStore();
  const hasCoach = useAIStore(isCoachReady);

  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} hidden={hasCoach ? [] : ["ai-chat"]} />}>
        <Tabs.Screen name="index" options={{ title: t("tabs.goals"), tabBarIcon: ({ color, size }) => <ListChecks size={size} color={color} /> }} />
        <Tabs.Screen name="calendar" options={{ title: t("tabs.calendar"), tabBarIcon: ({ color, size }) => <Calendar size={size} color={color} /> }} />
        <Tabs.Screen name="stats" options={{ title: t("tabs.stats"), tabBarIcon: ({ color, size }) => <BarChart2 size={size} color={color} /> }} />
        <Tabs.Screen
          name="ai-chat"
          options={{
            title: t("tabs.ai"),
            tabBarIcon: ({ color, size }) => <MessageSquare size={size} color={color} />,
            href: hasCoach ? "/ai-chat" : null,
          }}
        />
        <Tabs.Screen name="settings" options={{ title: t("tabs.settings"), tabBarIcon: ({ color, size }) => <SlidersHorizontal size={size} color={color} /> }} />
      </Tabs>
      {isZenMode && (
        <ZenClock
          onExit={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setIsZenMode(false);
          }}
        />
      )}
    </View>
  );
}
