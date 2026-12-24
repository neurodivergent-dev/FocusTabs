import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { font, radius, space, type, useDesign } from '../constants/design';
import { CATEGORIES } from '../constants/categories';
import { Goal, GoalCategory } from '../types/goal';
import { aiService } from '../services/aiService';
import { soundService } from '../services/SoundService';
import { isCoachReady, useAIStore } from '../store/aiStore';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { Key } from './device/Key';
import { StepList } from './StepList';

interface GoalSheetProps {
  /** Without a goal the sheet writes a new one. */
  goal?: Goal;
  /** Day of a new goal, today when left out. */
  date?: string;
  existingGoals: string[];
  onClose: () => void;
  onDelete: (id: string) => void;
}

/** Mounted while open, so its fields always start from the current goal. */
export const GoalSheet: React.FC<GoalSheetProps> = ({ goal, date, existingGoals, onClose, onDelete }) => {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const hasCoach = useAIStore(isCoachReady);
  const { addGoal, updateGoal, decomposeGoal } = useDailyGoalsStore();
  const [text, setText] = useState(goal?.text ?? '');
  const [category, setCategory] = useState<GoalCategory>(goal?.category ?? 'other');
  const [busy, setBusy] = useState<'text' | 'steps' | null>(null);
  const [aiFailed, setAiFailed] = useState(false);
  const canSave = text.trim() !== '';

  const save = async () => {
    soundService.playClick();
    if (goal) await updateGoal(goal.id, { text: text.trim(), category });
    else await addGoal({ text: text.trim(), category, date });
    onClose();
  };

  const askAI = async (kind: 'text' | 'steps', work: () => Promise<boolean>) => {
    setBusy(kind);
    setAiFailed(false);
    try {
      setAiFailed(!(await work()));
    } catch (error) {
      console.error('AI goal error:', error);
      setAiFailed(true);
    } finally {
      setBusy(null);
    }
  };
  const refine = () => askAI('text', async () => {
    const refined = await aiService.refineGoal(text, i18n.language);
    if (refined) setText(refined);
    return Boolean(refined);
  });
  const suggest = () => askAI('text', async () => {
    const suggestion = await aiService.suggestGoal(existingGoals, i18n.language);
    if (!suggestion.text) return false;
    setText(suggestion.text);
    setCategory(suggestion.category);
    return true;
  });
  const split = () => goal && askAI('steps', () => decomposeGoal(goal.id, i18n.language));

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheet, { backgroundColor: d.body, paddingTop: insets.top + space.s }]}
      >
        <View style={styles.header}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
            <X size={24} color={d.ink} />
          </Pressable>
          <Key accent label={t('common.save')} onPress={save} disabled={!canSave} height={50} style={styles.save} />
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('home.addGoalInputPlaceholder')}
            placeholderTextColor={d.sub}
            accessibilityLabel={t('home.addGoalInputPlaceholder')}
            multiline
            maxLength={100}
            autoFocus={!goal}
            selectionColor={d.accent}
            style={[styles.input, { color: d.ink, backgroundColor: d.panel, borderColor: d.line }]}
          />

          {hasCoach && (
            <Key
              label={t(text.trim().length > 2 ? 'home.aiRefine' : 'home.aiSuggestion')}
              onPress={text.trim().length > 2 ? refine : suggest}
              busy={busy === 'text'}
              height={50}
              style={styles.start}
            />
          )}

          <Text style={[styles.heading, { color: d.sub }]}>{t('home.selectCategory')}</Text>
          <View accessibilityRole="radiogroup" style={styles.categories}>
            {CATEGORIES.map(({ id, nameKey }) => {
              const selected = id === category;
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setCategory(id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.category,
                    { backgroundColor: selected ? d.ink : d.panel, borderColor: selected ? d.ink : d.line },
                  ]}
                >
                  <Text style={[styles.categoryText, { color: selected ? d.body : d.ink }]}>{t(nameKey)}</Text>
                </Pressable>
              );
            })}
          </View>

          {goal && (goal.subTasks?.length ? (
            <>
              <Text style={[styles.heading, { color: d.sub }]}>{t('bank.stepsTitle')}</Text>
              <StepList goal={goal} editable />
            </>
          ) : hasCoach && !goal.completed && (
            <Key label={t('bank.split')} onPress={split} busy={busy === 'steps'} height={50} style={styles.start} />
          ))}

          {aiFailed && <Text style={[styles.error, { color: d.danger }]}>{t('home.aiDecomposeError')}</Text>}

          {goal && (
            <Key danger label={t('bank.delete')} onPress={() => onDelete(goal.id)} height={50} style={styles.delete} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.l, paddingBottom: space.m },
  close: { width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  save: { minWidth: 120 },
  content: { paddingHorizontal: space.l },
  input: {
    fontFamily: font.bold, fontSize: type.title, lineHeight: 30, minHeight: 128, padding: space.l - 4,
    borderWidth: 1, borderRadius: radius, textAlignVertical: 'top',
  },
  start: { alignSelf: 'flex-start', minWidth: 160, marginTop: space.m },
  heading: { fontFamily: font.regular, fontSize: type.label, marginTop: space.xl - 4, marginBottom: space.s },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  category: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderRadius: radius },
  categoryText: { fontFamily: font.bold, fontSize: type.label },
  error: { fontFamily: font.regular, fontSize: type.label, marginTop: space.m },
  delete: { marginTop: space.xl },
});
