import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Day } from '@/domain/day';
import { isEntry, type DiaryEntry } from '@/domain/diary';
import { isLibrary, type Library } from '@/domain/food';
import type { ProfileDraft } from '@/domain/profile';

/** Alles, was die App speichert, beginnt mit diesem Präfix. Löschen entfernt genau das. */
const PREFIX = 'tellerruh.';
const PROFILE_KEY = `${PREFIX}profile.v1`;
const LIBRARY_KEY = `${PREFIX}foods.v1`;
const dayKey = (day: Day) => `${PREFIX}diary.v1.${day}`;

/** Zugriffe laufen nacheinander, damit ein spätes Speichern kein Löschen überholt. */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export async function loadProfile(): Promise<ProfileDraft> {
  const raw = await AsyncStorage.getItem(PROFILE_KEY);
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
  return enqueue(() => AsyncStorage.setItem(PROFILE_KEY, raw));
}

async function readDay(day: Day): Promise<DiaryEntry[]> {
  const raw = await AsyncStorage.getItem(dayKey(day));
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  // Lieber einen Fehler melden als Einträge still zu verlieren.
  if (!Array.isArray(value) || !value.every(isEntry)) throw new Error('Unlesbarer Tag');
  return value;
}

export const loadDay = (day: Day): Promise<DiaryEntry[]> => enqueue(() => readDay(day));

/** Liest den Tag frisch und schreibt ihn geändert zurück. So gehen auch bei zwei Tabs keine Einträge verloren. */
export function changeDay(day: Day, change: (entries: DiaryEntry[]) => DiaryEntry[]): Promise<DiaryEntry[]> {
  return enqueue(async () => {
    const entries = change(await readDay(day));
    if (entries.length) await AsyncStorage.setItem(dayKey(day), JSON.stringify(entries));
    else await AsyncStorage.removeItem(dayKey(day));
    return entries;
  });
}

export const deleteDay = (day: Day): Promise<void> => enqueue(() => AsyncStorage.removeItem(dayKey(day)));

async function readLibrary(): Promise<Library> {
  const raw = await AsyncStorage.getItem(LIBRARY_KEY);
  if (raw === null) return {};
  const value: unknown = JSON.parse(raw);
  if (!isLibrary(value)) throw new Error('Unlesbarer Vorrat');
  return value;
}

export const loadLibrary = (): Promise<Library> => enqueue(readLibrary);

export function changeLibrary(change: (library: Library) => Library): Promise<Library> {
  return enqueue(async () => {
    const library = change(await readLibrary());
    await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    return library;
  });
}

export const deleteLibrary = (): Promise<void> => enqueue(() => AsyncStorage.removeItem(LIBRARY_KEY));

/** Löscht Profil, Einwilligung, Tagebuch und Lebensmittel. */
export const deleteEverything = (): Promise<void> =>
  enqueue(async () => {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(PREFIX)));
  });
