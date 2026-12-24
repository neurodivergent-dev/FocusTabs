import React from 'react';
import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Key } from '../components/device/Key';
import { SplitFlap } from '../components/device/SplitFlap';
import { Screen, Section } from '../components/Screen';
import { font, radius, space, type, useDesign } from '../constants/design';
import { soundService } from '../services/SoundService';

const SPECS = ['goals', 'look', 'data', 'account', 'coach'] as const;

export const AboutScreen: React.FC = () => {
  const { t } = useTranslation();
  const d = useDesign();
  // Nine leaves and the gap between the two words fill the width of the page
  const leaf = (Math.min(useWindowDimensions().width, 520) - 2 * space.l - 28) / 9;
  const specs = [
    [t('about.version'), Constants.expoConfig?.version || '1.0.0'],
    ...SPECS.map((id) => [t(`about.specs.${id}.label`), t(`about.specs.${id}.value`)]),
  ];
  const links = [
    ['Google Play', 'https://play.google.com/store/apps/dev?id=5145471264212833611&hl=en'],
    ['GitHub', 'https://github.com/metaframe-labs'],
    [t('about.website'), 'https://www.metaframelabs.space'],
    [t('about.contact'), 'mailto:metaframe.labs@proton.me'],
  ];
  return (
    <Screen back title={t('about.title')}>
      <View style={styles.name}>
        <SplitFlap value="FOCUS TABS" label="FocusTabs" height={Math.round(leaf * 1.45)} cellWidth={leaf} />
      </View>
      <Text style={[styles.description, { color: d.ink }]}>{t('about.description')}</Text>

      <View style={[styles.plate, { backgroundColor: d.panel, borderColor: d.line }]}>
        {specs.map(([label, value], index) => (
          <View key={label} accessible style={[styles.spec, index > 0 && { borderTopWidth: 1, borderColor: d.line }]}>
            <Text style={[styles.specLabel, { color: d.sub }]}>{label}</Text>
            <Text style={[styles.specValue, { color: d.ink }]}>{value}</Text>
          </View>
        ))}
      </View>

      <Section title={t('about.connectTitle')}>
        <View style={[styles.keys, { backgroundColor: d.well }]}>
          {[links.slice(0, 2), links.slice(2)].map((pair) => (
            <View key={pair[0][0]} style={styles.pair}>
              {pair.map(([label, url]) => (
                <Key
                  key={label}
                  label={label}
                  height={54}
                  tight
                  style={styles.key}
                  onPress={() => {
                    soundService.playClick();
                    Linking.openURL(url).catch(() => {});
                  }}
                />
              ))}
            </View>
          ))}
        </View>
      </Section>
      <View accessible style={styles.maker}>
        <Text style={[styles.makerName, { color: d.ink }]}>MetaFrame Labs</Text>
        <Text style={[styles.makerYear, { color: d.sub }]}>© 2026</Text>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  name: { marginTop: space.s },
  description: { fontFamily: font.regular, fontSize: type.body, lineHeight: 25, marginTop: space.l, marginBottom: space.l },
  plate: { borderWidth: 1, borderRadius: radius, paddingHorizontal: space.m, marginBottom: space.xl },
  spec: { flexDirection: 'row', gap: space.m, paddingVertical: space.m },
  specLabel: { width: '30%', fontFamily: font.regular, fontSize: type.label, lineHeight: 20 },
  specValue: { flex: 1, fontFamily: font.bold, fontSize: type.label, lineHeight: 20 },
  keys: { gap: space.s, padding: space.s, borderRadius: radius },
  pair: { flexDirection: 'row', gap: space.s },
  key: { flex: 1 },
  maker: { alignItems: 'center', gap: space.xs, paddingVertical: space.m },
  makerName: { fontFamily: font.bold, fontSize: type.body, lineHeight: 24, textAlign: 'center' },
  makerYear: { fontFamily: font.regular, fontSize: type.label, lineHeight: 20, textAlign: 'center' },
});
