import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react-native';
import { font, space, type, useDesign } from '../constants/design';
import { Goal, SubTask } from '../types/goal';
import { soundService } from '../services/SoundService';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';

const StepField = ({ step, onSave }: { step: SubTask; onSave: (text: string) => void }) => {
  const d = useDesign();
  const [text, setText] = useState(step.text);
  return (
    <TextInput
      value={text}
      onChangeText={setText}
      multiline
      submitBehavior="blurAndSubmit"
      onBlur={() => {
        const next = text.trim();
        if (!next) setText(step.text);
        else if (next !== step.text) onSave(next);
      }}
      style={[styles.text, styles.field, { color: step.completed ? d.sub : d.ink }, step.completed && styles.done]}
    />
  );
};

export const StepList: React.FC<{ goal: Goal; editable?: boolean }> = ({ goal, editable = false }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const { toggleSubTask, deleteSubTask, updateSubTask } = useDailyGoalsStore();

  return (
    <View>
      {(goal.subTasks ?? []).map((step) => {
        const toggle = () => {
          soundService.playClick();
          toggleSubTask(goal.id, step.id);
        };
        return (
          <View key={step.id} style={[styles.row, { borderColor: d.line }]}>
            <Pressable
              onPress={toggle}
              accessibilityRole="checkbox"
              accessibilityLabel={step.text}
              accessibilityState={{ checked: step.completed }}
              style={styles.target}
            >
              <View style={[styles.box, { borderColor: step.completed ? d.ink : d.sub, backgroundColor: step.completed ? d.ink : 'transparent' }]}>
                {step.completed && <Check size={14} strokeWidth={3} color={d.body} />}
              </View>
            </Pressable>
            {editable ? (
              <>
                <StepField step={step} onSave={(text) => updateSubTask(goal.id, step.id, text)} />
                <Pressable
                  onPress={() => {
                    soundService.playDelete();
                    deleteSubTask(goal.id, step.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('bank.deleteStep', { step: step.text })}
                  style={styles.target}
                >
                  <X size={18} color={d.sub} />
                </Pressable>
              </>
            ) : (
              <Pressable onPress={toggle} accessible={false} importantForAccessibility="no" style={styles.textTarget}>
                <Text style={[styles.text, { color: step.completed ? d.sub : d.ink }, step.completed && styles.done]}>{step.text}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1 },
  target: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  textTarget: { flex: 1, paddingVertical: space.m },
  box: { width: 22, height: 22, borderWidth: 2, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: font.regular, fontSize: type.body, lineHeight: 23 },
  field: { flex: 1, paddingVertical: space.m },
  done: { textDecorationLine: 'line-through' },
});
