import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../constants/design';
import { SplitFlap } from './device/SplitFlap';

const now = () => {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

/** Zen mode: nothing but the time. */
export const ZenClock: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const [time, setTime] = useState(now);
  useEffect(() => {
    const interval = setInterval(() => setTime(now()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Pressable
      onPress={onExit}
      accessibilityRole="button"
      accessibilityLabel={`${time}. ${t('bank.zenReturn')}`}
      style={[StyleSheet.absoluteFill, styles.zen, { backgroundColor: d.body }]}
    >
      <SplitFlap value={time} height={116} cellWidth={70} />
      <Text style={[styles.hint, { color: d.sub }]}>{t('bank.zenReturn')}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  zen: { alignItems: 'center', justifyContent: 'center', gap: space.xl },
  hint: { fontFamily: font.regular, fontSize: type.label },
});
