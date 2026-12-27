import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteProfile, loadProfile, saveProfile } from './storage';

// jest.mock wird vor die Importe gezogen, deshalb require statt import.
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const consent = { version: 1, givenAt: '2026-01-01T00:00:00.000Z' };
beforeEach(() => AsyncStorage.clear());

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
test('Löschen direkt nach dem Speichern gewinnt', async () => {
  const saving = saveProfile({ consent, age: 30 });
  await Promise.all([saving, deleteProfile()]);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
test('beschädigte Daten melden einen Fehler', async () => {
  await AsyncStorage.setItem('tellerruh.profile.v1', '{kaputt');
  await expect(loadProfile()).rejects.toThrow();
});
