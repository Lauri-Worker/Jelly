import { router } from 'expo-router';

import { t } from '@/i18n';
import { Body, Button, Screen, Title } from '@/ui/components';

export default function AdultsOnly() {
  return (
    <Screen footer={<Button label={t('adults.back')} onPress={() => router.replace('/')} />}>
      <Title>{t('adults.title')}</Title>
      <Body>{t('adults.text')}</Body>
      <Body>{t('adults.deleted')}</Body>
    </Screen>
  );
}
