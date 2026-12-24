import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { CustomAlert } from '../components/CustomAlert';
import { Note, Screen, Section } from '../components/Screen';
import { Key } from '../components/device/Key';
import { dataToJSON, exportData, importData, jsonToData } from '../utils/backup';

export default function BackupSettingsScreen() {
  const { t } = useTranslation();
  const [importAlertVisible, setImportAlertVisible] = useState(false);
  const [successAlertVisible, setSuccessAlertVisible] = useState(false);
  const [errorAlertVisible, setErrorAlertVisible] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<any>(null);

  // Export data to JSON file
  const handleExport = async () => {
    try {
      const data = exportData();
      const jsonString = dataToJSON(data);

      // Create a temporary file
      const fileName = `focustabs-backup-${new Date().toISOString().split("T")[0]}.json`;
      const filePath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, jsonString);

      // Share the file
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: "application/json",
          dialogTitle: t("backup.exportTitle"),
          UTI: "public.json",
        });
      } else {
        Alert.alert(
          t("backup.error"),
          t("backup.sharingNotAvailable")
        );
      }
    } catch (error) {
      console.error("Export error:", error);
      Alert.alert(
        t("backup.error"),
        t("backup.exportError")
      );
    }
  };

  // Import data from JSON file
  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      const content = await FileSystem.readAsStringAsync(file.uri);
      const data = jsonToData(content);

      if (!data) {
        Alert.alert(
          t("backup.error"),
          t("backup.invalidFile")
        );
        return;
      }

      // Show Custom Alert instead of standard Alert
      setPendingImportData(data);
      setImportAlertVisible(true);
    } catch (error) {
      console.error("Import error:", error);
      Alert.alert(
        t("backup.error"),
        t("backup.importError")
      );
    }
  };

  const confirmImport = () => {
    setImportAlertVisible(false);
    if (!pendingImportData) return;

    const success = importData(pendingImportData);
    if (success) {
      setSuccessAlertVisible(true);
    } else {
      setErrorAlertVisible(true);
    }
    setPendingImportData(null);
  };

  return (
    <>
      <Screen back title={t('backup.title')}>
        <Section title={t('backup.export')}>
          <Note>{t('backup.exportDescription')}</Note>
          <Key accent label={t('backup.exportKey')} onPress={handleExport} style={{ marginTop: 12 }} />
        </Section>
        <Section title={t('backup.import')}>
          <Note>{t('backup.importDescription')}</Note>
          <Key label={t('backup.importKey')} onPress={handleImport} style={{ marginTop: 12 }} />
        </Section>
      </Screen>

      <CustomAlert
        visible={importAlertVisible}
        title={t("backup.confirmImport")}
        message={t("backup.importWarning")}
        type="danger"
        confirmText={t("backup.import")}
        cancelText={t("common.cancel")}
        onConfirm={confirmImport}
        onCancel={() => setImportAlertVisible(false)}
      />

      <CustomAlert
        visible={successAlertVisible}
        title={t("backup.success")}
        message={t("backup.importSuccess")}
        type="success"
        confirmText={t("common.ok")}
        onConfirm={() => setSuccessAlertVisible(false)}
        onCancel={() => setSuccessAlertVisible(false)}
      />

      <CustomAlert
        visible={errorAlertVisible}
        title={t("backup.error")}
        message={t("backup.importError")}
        type="danger"
        confirmText={t("common.ok")}
        onConfirm={() => setErrorAlertVisible(false)}
        onCancel={() => setErrorAlertVisible(false)}
      />
    </>
  );
}
