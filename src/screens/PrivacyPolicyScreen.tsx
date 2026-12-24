import React from 'react';
import { useTranslation } from 'react-i18next';
import { Note, Row, Screen, Section } from '../components/Screen';

export const PrivacyPolicyScreen: React.FC = () => {
  const { t } = useTranslation();
  return (
    <Screen back title={t('privacy.title')}>
      <Section title={t('privacy.ourPrivacyCommitmentTitle')}>
        <Note>{t('privacy.ourPrivacyCommitment')}</Note>
      </Section>
      <Section title={t('privacy.dataCollectionTitle')}>
        <Row label={t('privacy.zeroDataCollectionTitle')} desc={t('privacy.zeroDataCollectionDesc')} />
        <Row label={t('privacy.localStorageOnlyTitle')} desc={t('privacy.localStorageOnlyDesc')} />
        <Row label={t('privacy.noThirdPartyAnalyticsTitle')} desc={t('privacy.noThirdPartyAnalyticsDesc')} />
      </Section>
      <Section title={t('privacy.aiTitle')}>
        <Note>{t('privacy.aiIntro')}</Note>
        <Row label={t('privacy.aiSentTitle')} desc={t('privacy.aiSentDesc')} />
        <Row label={t('privacy.aiWhoTitle')} desc={t('privacy.aiWhoDesc')} />
        <Row label={t('privacy.aiImagesTitle')} desc={t('privacy.aiImagesDesc')} />
        <Row label={t('privacy.aiStopTitle')} desc={t('privacy.aiStopDesc')} />
      </Section>
      <Section title={t('privacy.otherTitle')}>
        <Row label={t('privacy.updatesTitle')} desc={t('privacy.updatesDesc')} />
        <Row label={t('privacy.backupTitle')} desc={t('privacy.backupDesc')} />
      </Section>
      <Section title={t('privacy.dataSecurityTitle')}>
        <Note>{t('privacy.dataSecurity')}</Note>
      </Section>
      <Section title={t('privacy.yourRightsTitle')}>
        <Note>{t('privacy.yourRights')}</Note>
      </Section>
      <Section title={t('privacy.policyUpdatesTitle')}>
        <Note>{t('privacy.policyUpdates')}</Note>
        <Note>{t('privacy.lastUpdated')}</Note>
        <Note>{t('privacy.copyright')}</Note>
      </Section>
    </Screen>
  );
};
