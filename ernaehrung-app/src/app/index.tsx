import { Redirect, router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { firstOpenStep } from '@/domain/profile';
import { t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { Body, Button, Screen, Strong, Title } from '@/ui/components';
import { Logo } from '@/ui/logo';
import { PlateIllustration } from '@/ui/plate-illustration';

export default function Welcome() {
  const { profile } = useProfile();
  const { width, height } = useWindowDimensions();
  const open = firstOpenStep(profile);

  if (profile.completedAt && !open) return <Redirect href="/home" />;

  return (
    <Screen
      header={<><Logo size={36} /><Strong>{t('app.name')}</Strong></>}
      footer={
        <>
          <Button label={t(profile.consent ? 'welcome.resume' : 'welcome.start')}
            onPress={() => router.push(open ? `/onboarding/${open}` : '/onboarding/summary')} />
          <Body small>{t('app.disclaimer')}</Body>
        </>
      }>
      <View style={styles.picture}>
        <PlateIllustration size={height < 650 ? 120 : Math.min(width - 80, height * 0.38, 320)} />
      </View>
      <Title>{t('welcome.title')}</Title>
      <Body>{t('welcome.text')}</Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ picture: { alignItems: 'center', paddingVertical: 8 } });
