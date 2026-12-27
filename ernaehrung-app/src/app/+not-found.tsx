import { router } from 'expo-router';

import { t } from '@/i18n';
import { Button, Screen, Title } from '@/ui/components';

export default function NotFound() {
  return (
    <Screen footer={<Button label={t('adults.back')} onPress={() => router.replace('/')} />}>
      <Title>{t('notFound.title')}</Title>
    </Screen>
  );
}
