import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { t } from '@/i18n';
import { DiaryProvider } from '@/state/diary-context';
import { FoodProvider } from '@/state/food-context';
import { ProfileProvider, useProfile } from '@/state/profile-context';
import { Body, Button, Notice, Screen, Title } from '@/ui/components';
import { usePalette } from '@/ui/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    HankenGrotesk_400Regular, HankenGrotesk_600SemiBold, HankenGrotesk_700Bold,
  });
  return (
    <DiaryProvider>
      <FoodProvider>
        <ProfileProvider>
          <StatusBar style="auto" />
          <Content fontsReady={fontsLoaded || fontError !== null} />
        </ProfileProvider>
      </FoodProvider>
    </DiaryProvider>
  );
}

function Content({ fontsReady }: { fontsReady: boolean }) {
  const { status } = useProfile();
  const c = usePalette();
  if (status === 'error') return <LoadError />;
  if (status === 'loading' || !fontsReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('common.loading')} />
      </View>
    );
  }
  return (
    <Stack screenOptions={{
      headerShown: false, title: t('app.name'), contentStyle: { backgroundColor: c.background },
    }} />
  );
}

function LoadError() {
  const { reload, erase } = useProfile();
  const [failed, setFailed] = useState(false);
  return (
    <Screen footer={
      <>
        {failed && <Notice announce>{t('error.delete')}</Notice>}
        <Button label={t('common.retry')} onPress={reload} />
        <Button variant="quiet" label={t('error.load.reset')}
          onPress={() => void erase().catch(() => setFailed(true))} />
      </>
    }>
      <Title>{t('error.load.title')}</Title>
      <Body>{t('error.load.text')}</Body>
    </Screen>
  );
}
