import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DiaryEntry } from '@/domain/diary';

import { changeDay, changeLibrary, deleteEverything, loadDay, loadProfile, saveProfile } from './storage';

// jest.mock wird vor die Importe gezogen, deshalb require statt import.
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const consent = { version: 1, givenAt: '2026-01-01T00:00:00.000Z' };
const entry = (id: string): DiaryEntry => ({
  id, meal: 'lunch', name: 'Suppe', kcal: 250, createdAt: '', updatedAt: '',
});
beforeEach(() => AsyncStorage.clear());

describe('Profil', () => {
  test('ohne gespeichertes Profil beginnt die App leer', async () => {
    expect(await loadProfile()).toEqual({});
  });
  test('ohne Einwilligung wird nichts gespeichert', async () => {
    await expect(saveProfile({ age: 30 })).rejects.toThrow();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
  test('Speichern und Laden', async () => {
    await saveProfile({ consent, age: 30 });
    expect(await loadProfile()).toEqual({ consent, age: 30 });
  });
  test('beschädigte Daten melden einen Fehler', async () => {
    await AsyncStorage.setItem('tellerruh.profile.v1', '{kaputt');
    await expect(loadProfile()).rejects.toThrow();
  });
});

describe('Tagebuch', () => {
  test('gleichzeitige Einträge überschreiben sich nicht', async () => {
    await Promise.all(['a', 'b', 'c'].map((id) => changeDay('2026-05-01', (old) => [...old, entry(id)])));
    expect((await loadDay('2026-05-01')).map((e) => e.id)).toEqual(['a', 'b', 'c']);
    expect(await loadDay('2026-05-02')).toEqual([]);
  });
  test('ein leerer Tag hinterlässt keine Spur', async () => {
    await changeDay('2026-05-01', () => [entry('a')]);
    await changeDay('2026-05-01', () => []);
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
  test('ein beschädigter Tag wird nicht überschrieben', async () => {
    await AsyncStorage.setItem('tellerruh.diary.v1.2026-05-01', '[{"id":1}]');
    await expect(changeDay('2026-05-01', (old) => [...old, entry('a')])).rejects.toThrow();
    expect(await AsyncStorage.getItem('tellerruh.diary.v1.2026-05-01')).toBe('[{"id":1}]');
  });
});

test('Löschen entfernt alles von der App und nichts anderes', async () => {
  await AsyncStorage.setItem('fremd', 'bleibt');
  const saving = [saveProfile({ consent, age: 30 }), changeDay('2026-05-01', () => [entry('a')]), changeLibrary(() => ({}))];
  await Promise.all([...saving, deleteEverything()]);
  expect(await AsyncStorage.getAllKeys()).toEqual(['fremd']);
});
