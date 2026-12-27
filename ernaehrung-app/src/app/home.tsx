import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { firstOpenStep } from '@/domain/profile';
import { t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { Body, Button, Notice, Screen, Strong, Title } from '@/ui/components';

/** Vorläufiger Startbildschirm. Schritt 2 (Tagesziel) ersetzt ihn. */
export default function Home() {
  const { profile, erase } = useProfile();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;

  // Nach dem Löschen führt der Redirect oben zurück zum Start.
  const confirmDelete = async () => {
    setBusy(true);
    try {
      await erase();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Screen footer={
      asking ? (
        <>
          <Strong>{t('home.delete.title')}</Strong>
          <Body small>{t('home.delete.text')}</Body>
          {failed && <Notice announce>{t('error.delete')}</Notice>}
          <Button label={t('home.delete.cancel')} onPress={() => setAsking(false)} />
          <Button variant="quiet" busy={busy} label={t('home.delete.confirm')} onPress={() => void confirmDelete()} />
        </>
      ) : (
        <>
          <Button label={t('home.review')} onPress={() => router.push('/onboarding/summary')} />
          <Button variant="quiet" label={t('home.delete')} onPress={() => setAsking(true)} />
        </>
      )
    }>
      <Title>{t('home.title')}</Title>
      <Body>{t('home.text')}</Body>
      <Body small>{t('app.disclaimer')}</Body>
    </Screen>
  );
}
