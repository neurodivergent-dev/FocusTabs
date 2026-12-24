import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { font, radius, space, type as size, useDesign } from '../constants/design';
import { Key } from './device/Key';

export type AlertType = 'warning' | 'info' | 'success' | 'danger';

interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: AlertType;
  confirmText: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const CustomAlert: React.FC<CustomAlertProps> = ({
  visible, title, message, type = 'info', confirmText, cancelText, onConfirm, onCancel,
}) => {
  const d = useDesign();
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessible={false} />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: d.body, borderColor: d.line }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: d.ink }]}>{title}</Text>
          <Text style={[styles.message, { color: d.sub }]}>{message}</Text>
          <View style={styles.keys}>
            {cancelText && <Key label={cancelText} onPress={onCancel} style={styles.key} />}
            <Key label={confirmText} accent={type !== 'danger'} danger={type === 'danger'} onPress={onConfirm} style={styles.key} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: space.l, backgroundColor: 'rgba(0,0,0,0.55)' },
  panel: { padding: space.l, borderRadius: radius, borderWidth: 1 },
  title: { fontFamily: font.bold, fontSize: size.title, lineHeight: 29 },
  message: { fontFamily: font.regular, fontSize: size.body, lineHeight: 25, marginTop: space.s, marginBottom: space.l },
  keys: { flexDirection: 'row', gap: space.m },
  key: { flex: 1 },
});
