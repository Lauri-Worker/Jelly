import { Redirect, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { isDay, type Day } from '@/domain/day';
import { MEALS, type Meal } from '@/domain/diary';
import { firstOpenStep } from '@/domain/profile';
import { useProfile } from '@/state/profile-context';

/** Lässt nur mit fertigem Profil und gültigem Tag weiter und reicht Tag und Mahlzeit durch. */
export function DiaryGate({ children }: { children: (target: { day: Day; meal: Meal }) => ReactNode }) {
  const { day, meal } = useLocalSearchParams<{ day?: string; meal?: string }>();
  const { profile } = useProfile();
  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;
  if (!isDay(day)) return <Redirect href="/home" />;
  return children({ day, meal: MEALS.includes(meal as Meal) ? (meal as Meal) : 'snack' });
}
