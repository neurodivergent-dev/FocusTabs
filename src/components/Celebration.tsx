import React, { useEffect, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { font, space, type, useDesign } from '../constants/design';
import { aiService } from '../services/aiService';
import { soundService } from '../services/SoundService';
import { isCoachReady, useAIStore } from '../store/aiStore';
import { dayKey } from '../utils/goals';
import { SplitFlap } from './device/SplitFlap';

interface CelebrationProps {
  visible: boolean;
  goals?: string[];
}

/** The counter turns to 3/3 in full size. Stays until it is touched. */
const Finished: React.FC<{ goals: string[]; onClose: () => void }> = ({ goals, onClose }) => {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const [count, setCount] = useState('2/3');
  const [message, setMessage] = useState(t('home.celebration.subtitle'));

  useEffect(() => {
    soundService.playFanfare();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const turn = setTimeout(() => setCount('3/3'), 450);

    let mounted = true;
    const { lastCelebrationDate, lastCelebrationMessage, setCelebrationCache } = useAIStore.getState();
    const hasCoach = isCoachReady(useAIStore.getState());
    if (hasCoach && lastCelebrationMessage && lastCelebrationDate === dayKey()) {
      setMessage(lastCelebrationMessage);
    } else if (hasCoach) {
      aiService
        .getCelebrationMessage(goals, i18n.language)
        .then((text) => {
          if (!text) return;
          setCelebrationCache(text);
          if (mounted) setMessage(text);
        })
        .catch((error) => console.log('AI celebration error:', error));
    }
    return () => {
      mounted = false;
      clearTimeout(turn);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={[StyleSheet.absoluteFill, { backgroundColor: d.accent }]}>
      <StatusBar barStyle="light-content" />
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityHint={t('common.close')} style={styles.content}>
        <SplitFlap color={d.onAccent} value={count} height={150} cellWidth={104} label="3/3" />
        <Text style={[styles.title, { color: d.onAccent }]}>{t('home.celebration.title')}</Text>
        <Text style={[styles.message, { color: d.onAccent }]}>{message}</Text>
      </Pressable>
    </Animated.View>
  );
};

export const Celebration: React.FC<CelebrationProps> = ({ visible, goals = [] }) => {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!visible) setClosed(false);
  }, [visible]);
  return visible && !closed ? <Finished goals={goals} onClose={() => setClosed(true)} /> : null;
};

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl },
  title: { fontFamily: font.bold, fontSize: type.display, marginTop: space.xl },
  message: { fontFamily: font.regular, fontSize: type.body, lineHeight: 25, marginTop: space.s },
});
