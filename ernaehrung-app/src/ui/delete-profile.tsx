import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { useProfile } from '@/state/profile-context';

import { Body, Button, Notice, Strong } from './components';

/** Löschen mit Rückfrage. Danach leitet der jeweilige Screen von selbst zum Start um. */
export function DeleteProfile() {
  const { erase } = useProfile();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      await erase();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  if (!asking) return <Button variant="quiet" label={t('home.delete')} onPress={() => setAsking(true)} />;
  return (
    <View style={styles.box}>
      <Strong>{t('home.delete.title')}</Strong>
      <Body small>{t('home.delete.text')}</Body>
      {failed && <Notice announce>{t('error.delete')}</Notice>}
      <Button label={t('home.delete.cancel')} onPress={() => setAsking(false)} />
      <Button variant="quiet" busy={busy} label={t('home.delete.confirm')} onPress={() => void confirm()} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: 10 } });
