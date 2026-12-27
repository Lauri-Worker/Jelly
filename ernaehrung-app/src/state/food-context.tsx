import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { isOwn, pruneLibrary, type Food, type Library, type LibraryItem } from '@/domain/food';

import { changeLibrary, deleteLibrary, loadLibrary } from './storage';

type FoodContextValue = {
  status: 'loading' | 'ready' | 'error';
  library: Library;
  /** Aus dem Vorrat oder aus den Suchtreffern dieser Sitzung. */
  find: (id: string) => Food | undefined;
  findByBarcode: (barcode: string) => Food | undefined;
  /** Merkt Suchtreffer für den nächsten Screen, ohne sie zu speichern. */
  see: (foods: Food[]) => void;
  /** Nach dem Eintragen: für „zuletzt verwendet“ und die nächste Menge. */
  remember: (food: Food, amount: number) => Promise<void>;
  setFavorite: (food: Food, favorite: boolean) => Promise<void>;
  saveOwn: (food: Food) => Promise<void>;
  removeOwn: (id: string) => Promise<void>;
  reset: () => Promise<void>;
  /** Leert nur den Arbeitsspeicher, nachdem alles gelöscht wurde. */
  forget: () => void;
};

const FoodContext = createContext<FoodContextValue | null>(null);

export function FoodProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<FoodContextValue['status']>('loading');
  const [library, setLibrary] = useState<Library>({});
  const [seen, setSeen] = useState<Record<string, Food>>({});

  useEffect(() => {
    loadLibrary().then(
      (stored) => {
        setLibrary(stored);
        setStatus('ready');
      },
      () => setStatus('error'),
    );
  }, []);

  const value = useMemo<FoodContextValue>(() => {
    const change = async (fn: (old: Library) => Library) => setLibrary(await changeLibrary((old) => pruneLibrary(fn(old))));
    const put = (food: Food, fields: Partial<LibraryItem>) =>
      change((old) => ({ ...old, [food.id]: { ...old[food.id], food: old[food.id]?.food ?? food, ...fields } }));
    return {
      status,
      library,
      find: (id) => library[id]?.food ?? seen[id],
      findByBarcode: (barcode) => {
        const matches = Object.values(library).map((i) => i.food).filter((f) => f.barcode === barcode);
        // Eigene Angaben gehen vor: Die Person hat sie bewusst angelegt.
        return matches.find(isOwn) ?? matches[0];
      },
      see: (foods) => setSeen((old) => ({ ...old, ...Object.fromEntries(foods.map((f) => [f.id, f])) })),
      remember: (food, amount) => put(food, { lastUsed: new Date().toISOString(), lastAmount: amount }),
      setFavorite: (food, favorite) => put(food, { favorite }),
      saveOwn: (food) => put(food, { food }),
      removeOwn: (id) => change(({ [id]: _removed, ...rest }) => rest),
      reset: async () => {
        await deleteLibrary();
        setLibrary({});
        setStatus('ready');
      },
      forget: () => {
        setLibrary({});
        setSeen({});
        setStatus('ready');
      },
    };
  }, [status, library, seen]);

  return <FoodContext value={value}>{children}</FoodContext>;
}

export function useFoods(): FoodContextValue {
  const value = use(FoodContext);
  if (!value) throw new Error('FoodProvider fehlt');
  return value;
}
