import React from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { font, radius, space, type, useDesign } from '../constants/design';
import { soundService } from '../services/SoundService';
import { KeyboardSpace } from './KeyboardSpace';
import { Key } from './device/Key';

interface ScreenHeaderProps {
  title: string;
  /** Shows the back arrow of screens that are opened on top of the tabs. */
  back?: boolean;
  right?: React.ReactNode;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({ title, back = false, right }) => {
  const d = useDesign();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <View style={[styles.header, { paddingTop: insets.top + space.s }]}>
      <StatusBar barStyle={d.isDarkMode ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />
      {back && (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel={t('bank.back')}
          style={styles.back}
        >
          <ChevronLeft size={26} color={d.ink} />
        </Pressable>
      )}
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: d.ink }]}>{title}</Text>
      {right}
    </View>
  );
};

export const Screen: React.FC<ScreenHeaderProps & { children: React.ReactNode }> = ({ children, ...header }) => {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardSpace style={[styles.screen, { backgroundColor: d.body }]}>
      <ScreenHeader {...header} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ marginBottom: header.back ? insets.bottom : 0 }}
        contentContainerStyle={[styles.content, { paddingBottom: space.xl }]}
      >
        {children}
      </ScrollView>
    </KeyboardSpace>
  );
};

export const Section: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => {
  const d = useDesign();
  return (
    <View style={styles.section}>
      {title && <Text accessibilityRole="header" style={[styles.heading, { color: d.ink }]}>{title}</Text>}
      {children}
    </View>
  );
};

export const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const d = useDesign();
  return <Text style={[styles.note, { color: d.sub }]}>{children}</Text>;
};

interface RowProps {
  label: string;
  /** No line below. */
  last?: boolean;
  desc?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: React.ReactNode;
  /** Makes the line one choice of a list. */
  selected?: boolean;
}

/** One line of a list. With onPress the whole line is the button. */
export const Row: React.FC<RowProps> = ({ label, desc, onPress, danger, right, selected, last }) => {
  const d = useDesign();
  const content = (
    <>
      <View style={styles.flex}>
        <Text style={[styles.label, { color: danger ? d.danger : d.ink }]}>{label}</Text>
        {desc && <Text style={[styles.desc, { color: d.sub }]}>{desc}</Text>}
      </View>
      {selected !== undefined ? selected && <Check size={22} strokeWidth={3} color={d.ink} /> : right ?? (onPress && !danger ? <ChevronRight size={20} color={d.sub} /> : null)}
    </>
  );
  const style = [styles.row, { borderColor: d.line }, last && { borderBottomWidth: 0 }];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={() => {
        soundService.playClick();
        onPress();
      }}
      style={({ pressed }) => [...style, pressed && { opacity: 0.6 }]}
    >
      {content}
    </Pressable>
  );
};

interface ChoiceProps<T extends string> {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

/** Interlocked keys in one slot: exactly one of them is down. */
export const Choice = <T extends string>({ options, value, onChange }: ChoiceProps<T>) => {
  const d = useDesign();
  return (
    <View accessibilityRole="radiogroup" style={[styles.choice, { backgroundColor: d.well }]}>
      {options.map(({ id, label }) => (
        <Key
          key={id}
          role="radio"
          label={label}
          latched={id === value}
          onPress={() => {
            if (id === value) return;
            soundService.playClick();
            onChange(id);
          }}
          height={54}
          tight
          style={styles.flex}
        />
      ))}
    </View>
  );
};

export const Field: React.FC<TextInputProps & { label: string }> = ({ label, style, ...props }) => {
  const d = useDesign();
  return (
    <View style={styles.field}>
      <Text style={[styles.desc, { color: d.sub }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={d.sub}
        selectionColor={d.accent}
        autoCorrect={false}
        style={[styles.input, { color: d.ink, backgroundColor: d.panel, borderColor: d.line }, props.multiline && styles.area, style]}
        {...props}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: space.l, paddingBottom: space.s },
  back: { width: 48, height: 48, marginLeft: -14, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.bold, fontSize: type.title, lineHeight: 48 },
  content: { paddingHorizontal: space.l },
  section: { marginBottom: space.xl },
  heading: { fontFamily: font.bold, fontSize: type.body, marginBottom: space.s },
  note: { fontFamily: font.regular, fontSize: type.label, lineHeight: 20, marginTop: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingVertical: space.m, borderBottomWidth: 1 },
  label: { fontFamily: font.bold, fontSize: type.body, lineHeight: 23 },
  desc: { fontFamily: font.regular, fontSize: type.label, lineHeight: 20 },
  choice: { flexDirection: 'row', gap: space.s, padding: space.s, borderRadius: radius },
  field: { gap: space.xs, marginBottom: space.m },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius, paddingHorizontal: space.m, fontFamily: font.regular, fontSize: type.body },
  area: { minHeight: 120, paddingVertical: space.m, textAlignVertical: 'top' },
});
