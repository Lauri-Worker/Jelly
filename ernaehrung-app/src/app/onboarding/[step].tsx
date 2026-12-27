import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { STEPS, checkAge, firstOpenStep, type ProfileDraft, type Step } from '@/domain/profile';
import { t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Notice, Progress, Screen, Title } from '@/ui/components';
import { stepForms } from '@/ui/onboarding-steps';

export default function OnboardingStep() {
  const { step } = useLocalSearchParams<{ step: string }>();
  const { profile } = useProfile();
  // Bleibt gesetzt, während nach einer Altersangabe unter 18 gelöscht und gewechselt wird.
  const [leaving, setLeaving] = useState(false);

  const index = STEPS.indexOf(step as Step);
  if (index < 0) return <Redirect href="/" />;
  const open = firstOpenStep(profile);
  if (!leaving && open && STEPS.indexOf(open) < index) return <Redirect href={`/onboarding/${open}`} />;
  return <StepScreen key={step} step={STEPS[index]} index={index} setLeaving={setLeaving} />;
}

function StepScreen({ step, index, setLeaving }: {
  step: Step; index: number; setLeaving: (leaving: boolean) => void;
}) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { profile, update, erase } = useProfile();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const useStepForm = stepForms[step];
  const form = useStepForm(profile, () => setMessage(undefined));

  const save = async (changes: Partial<ProfileDraft>) => {
    if (checkAge(changes.age) === 'underage') {
      setLeaving(true);
      try {
        await erase();
      } catch {
        setLeaving(false);
        throw new Error('Löschen fehlgeschlagen');
      }
      // Ein einziger Schritt: Zwei Wechsel direkt nacheinander können sich überholen.
      router.dismissTo('/adults-only');
      return;
    }
    const open = firstOpenStep(await update(changes));
    if (!edit && !open && profile.completedAt) {
      // Nur eine erneuerte Einwilligung hat gefehlt.
      router.dismissTo('/home');
    } else if (!edit) {
      const next = STEPS[index + 1];
      router.push(next ? `/onboarding/${next}` : '/onboarding/summary');
    } else if (open) {
      router.push(`/onboarding/${open}?edit=1`);
    } else {
      router.dismissTo('/onboarding/summary');
    }
  };

  const submit = async () => {
    const result = form.submit();
    if ('message' in result) return setMessage(result.message);
    setBusy(true);
    setMessage(undefined);
    try {
      await save(result.changes);
    } catch {
      setMessage(t(checkAge(result.changes.age) === 'underage' ? 'error.delete' : 'error.save'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <>
          <BackButton fallback={edit ? '/onboarding/summary' : index ? `/onboarding/${STEPS[index - 1]}` : '/'} />
          {!edit && <Progress current={index + 1} total={STEPS.length} />}
        </>
      }
      footer={
        <>
          {message && <Notice announce>{message}</Notice>}
          <Button label={t(edit ? 'common.save' : 'common.next')} busy={busy} onPress={() => void submit()} />
        </>
      }>
      <Title>{t(`${step}.title`)}</Title>
      <Body>{t(`${step}.text`)}</Body>
      {step === 'consent' && profile.completedAt && <Notice>{t('consent.changed')}</Notice>}
      {form.content(() => void submit())}
    </Screen>
  );
}
