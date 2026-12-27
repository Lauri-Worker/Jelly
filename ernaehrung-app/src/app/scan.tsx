import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { prepareBarcodeReader } from '@/data/barcode-reader';
import { LookupError, fetchProduct, type LookupProblem } from '@/data/open-food-facts';
import type { Day } from '@/domain/day';
import type { Meal } from '@/domain/diary';
import { normalizeBarcode, type Food } from '@/domain/food';
import { t } from '@/i18n';
import { useFoods } from '@/state/food-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Notice, Screen, Title } from '@/ui/components';
import { DiaryGate } from '@/ui/diary-gate';
import { usePalette } from '@/ui/theme';

export default function Scan() {
  return <DiaryGate>{({ day, meal }) => <Scanner day={day} meal={meal} />}</DiaryGate>;
}

type State =
  | { step: 'scan' }
  | { step: 'lookup'; barcode: string }
  | { step: 'unknown'; barcode: string; name: string }
  | { step: 'failed'; barcode: string; problem: LookupProblem }
  | { step: 'noCamera' };

function Scanner({ day, meal }: { day: Day; meal: Meal }) {
  const c = usePalette();
  const focused = useIsFocused();
  const { findByBarcode, see } = useFoods();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ step: 'scan' });
  // Die Kamera meldet denselben Code mehrmals pro Sekunde.
  const busy = useRef(false);
  const running = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    prepareBarcodeReader();
    return () => running.current?.abort();
  }, []);

  const open = (food: Food) => {
    see([food]);
    router.replace({ pathname: '/portion', params: { day, meal, food: food.id } });
  };

  const lookup = async (barcode: string) => {
    busy.current = true;
    const known = findByBarcode(barcode);
    if (known) return open(known);
    const controller = new AbortController();
    running.current = controller;
    setState({ step: 'lookup', barcode });
    try {
      const product = await fetchProduct(barcode, controller.signal);
      if (controller.signal.aborted) return;
      if (product?.food) open(product.food);
      else setState({ step: 'unknown', barcode, name: product?.name ?? '' });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({ step: 'failed', barcode, problem: error instanceof LookupError ? error.problem : 'unreachable' });
    }
  };

  const allow = async () => {
    // Fehlt eine Kamera oder wird sie abgelehnt, geht es mit der Nummer weiter.
    const answer = await requestPermission().catch(() => undefined);
    if (!answer?.granted) setState({ step: 'noCamera' });
  };

  const again = () => {
    busy.current = false;
    setState({ step: 'scan' });
  };
  const type = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/add', params: { day, meal } }));

  let content;
  let footer;
  if (state.step === 'unknown' || state.step === 'failed') {
    const { barcode } = state;
    const name = state.step === 'unknown' ? state.name : '';
    content = (
      <>
        <Notice announce>
          {state.step === 'failed' ? t(`add.online.${state.problem}`) : t(name ? 'add.barcode.incomplete' : 'add.barcode.unknown')}
        </Notice>
        <Body small>{t('own.barcode', { barcode })}</Body>
      </>
    );
    footer = (
      <>
        {state.step === 'failed' && <Button label={t('common.retry')} onPress={() => void lookup(barcode)} />}
        <Button variant={state.step === 'failed' ? 'quiet' : 'primary'} label={t('add.createOwn')}
          onPress={() => router.replace({ pathname: '/own', params: { day, meal, barcode, name } })} />
        <Button variant="quiet" label={t('scan.again')} onPress={again} />
      </>
    );
  } else if (state.step === 'noCamera' || (permission && !permission.granted && !permission.canAskAgain)) {
    content = <Notice announce>{t('scan.noCamera')}</Notice>;
    footer = <Button label={t('scan.type')} onPress={type} />;
  } else if (permission && !permission.granted) {
    content = <Body>{t('scan.permission')}</Body>;
    footer = (
      <>
        <Button label={t('scan.allow')} onPress={() => void allow()} />
        <Button variant="quiet" label={t('scan.type')} onPress={type} />
      </>
    );
  } else {
    content = (
      <>
        <View style={[styles.camera, { backgroundColor: c.selected }]}>
          {permission && focused && state.step === 'scan' && (
            <CameraView style={StyleSheet.absoluteFill} facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
              onMountError={() => setState({ step: 'noCamera' })}
              onBarcodeScanned={({ data }) => {
                const barcode = normalizeBarcode(data);
                if (barcode && !busy.current) void lookup(barcode);
              }} />
          )}
          {(!permission || state.step === 'lookup') && (
            <ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('add.online.loading')} />
          )}
        </View>
        <Body>{t(state.step === 'lookup' ? 'add.online.loading' : 'scan.hint')}</Body>
      </>
    );
    footer = <Button variant="quiet" label={t('scan.type')} onPress={type} />;
  }

  return (
    <Screen header={<BackButton fallback="/home" />} footer={footer}>
      <Title>{t('scan.title')}</Title>
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
