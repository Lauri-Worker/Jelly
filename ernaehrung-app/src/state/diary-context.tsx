import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';

import type { Day } from '@/domain/day';
import type { DiaryEntry, EntryInput } from '@/domain/diary';

import { changeDay, deleteDay, loadDay } from './storage';

type DayState = { status: 'ready'; entries: DiaryEntry[] } | { status: 'error' };

type DiaryContextValue = {
  /** Fehlt ein Tag, wurde er noch nicht geladen. */
  days: Record<Day, DayState | undefined>;
  removed?: { day: Day; entry: DiaryEntry };
  load: (day: Day) => Promise<void>;
  /** Legt an oder ändert, wenn `id` gesetzt ist. Wirft, wenn das Speichern scheitert. */
  save: (day: Day, input: EntryInput, id?: string) => Promise<void>;
  remove: (day: Day, entry: DiaryEntry) => Promise<void>;
  undoRemove: () => Promise<void>;
  resetDay: (day: Day) => Promise<void>;
  /** Leert nur den Arbeitsspeicher, nachdem alles gelöscht wurde. */
  forget: () => void;
};

const DiaryContext = createContext<DiaryContextValue | null>(null);

/** Muss nur auf diesem Gerät und später im Konto eindeutig sein, ist kein Geheimnis. */
const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [days, setDays] = useState<DiaryContextValue['days']>({});
  const [removed, setRemoved] = useState<DiaryContextValue['removed']>();

  const show = useCallback((day: Day, state: DayState) => setDays((old) => ({ ...old, [day]: state })), []);

  const load = useCallback(
    (day: Day) =>
      loadDay(day).then(
        (entries) => show(day, { status: 'ready', entries }),
        () => show(day, { status: 'error' }),
      ),
    [show],
  );

  const value = useMemo<DiaryContextValue>(() => {
    const change = async (day: Day, fn: (entries: DiaryEntry[]) => DiaryEntry[]) =>
      show(day, { status: 'ready', entries: await changeDay(day, fn) });
    return {
      days,
      removed,
      load,
      save: async (day, input, id) => {
        const now = new Date().toISOString();
        await change(day, (entries) => {
          const old = entries.find((e) => e.id === id);
          const next: DiaryEntry = { ...input, id: old?.id ?? newId(), createdAt: old?.createdAt ?? now, updatedAt: now };
          return old ? entries.map((e) => (e === old ? next : e)) : [...entries, next];
        });
        setRemoved(undefined);
      },
      remove: async (day, entry) => {
        await change(day, (entries) => entries.filter((e) => e.id !== entry.id));
        setRemoved({ day, entry });
      },
      undoRemove: async () => {
        if (!removed) return;
        const { day, entry } = removed;
        await change(day, (entries) =>
          entries.some((e) => e.id === entry.id)
            ? entries
            : [...entries, entry].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
        setRemoved(undefined);
      },
      resetDay: async (day) => {
        await deleteDay(day);
        show(day, { status: 'ready', entries: [] });
      },
      forget: () => {
        setDays({});
        setRemoved(undefined);
      },
    };
  }, [days, removed, load, show]);

  return <DiaryContext value={value}>{children}</DiaryContext>;
}

export function useDiary(): DiaryContextValue {
  const value = use(DiaryContext);
  if (!value) throw new Error('DiaryProvider fehlt');
  return value;
}
