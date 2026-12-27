import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ProfileDraft } from '@/domain/profile';

const KEY = 'tellerruh.profile.v1';

/** Schreibzugriffe laufen nacheinander, damit ein spätes Speichern kein Löschen überholt. */
let queue: Promise<unknown> = Promise.resolve();
function enqueue(task: () => Promise<void>): Promise<void> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export async function loadProfile(): Promise<ProfileDraft> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw === null) return {};
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Unlesbares Profil');
  }
  return value as ProfileDraft;
}

export function saveProfile(profile: ProfileDraft): Promise<void> {
  // Ohne Einwilligung wird nichts auf das Gerät geschrieben.
  if (!profile.consent) return Promise.reject(new Error('Einwilligung fehlt'));
  const raw = JSON.stringify(profile);
  return enqueue(() => AsyncStorage.setItem(KEY, raw));
}

export const deleteProfile = (): Promise<void> => enqueue(() => AsyncStorage.removeItem(KEY));
