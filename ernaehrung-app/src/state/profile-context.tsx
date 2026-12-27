import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';

import type { ProfileDraft } from '@/domain/profile';

import { useDiary } from './diary-context';
import { deleteEverything, loadProfile, saveProfile } from './storage';

type ProfileContextValue = {
  status: 'loading' | 'ready' | 'error';
  profile: ProfileDraft;
  /** Speichert und liefert das neue Profil. Wirft, wenn das Gerät nicht speichern kann. */
  update: (changes: Partial<ProfileDraft>) => Promise<ProfileDraft>;
  /** Löscht Profil, Einwilligung und Tagebuch. */
  erase: () => Promise<void>;
  reload: () => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { forget } = useDiary();
  const [status, setStatus] = useState<ProfileContextValue['status']>('loading');
  const [profile, setProfile] = useState<ProfileDraft>({});

  const read = useCallback(
    () =>
      loadProfile().then(
        (stored) => {
          setProfile(stored);
          setStatus('ready');
        },
        () => setStatus('error'),
      ),
    [],
  );

  useEffect(() => {
    void read();
  }, [read]);

  const value: ProfileContextValue = {
    status,
    profile,
    update: async (changes) => {
      const next = { ...profile, ...changes };
      await saveProfile(next);
      setProfile(next);
      return next;
    },
    erase: async () => {
      await deleteEverything();
      forget();
      setProfile({});
      setStatus('ready');
    },
    reload: () => {
      setStatus('loading');
      void read();
    },
  };

  return <ProfileContext value={value}>{children}</ProfileContext>;
}

export function useProfile(): ProfileContextValue {
  const value = use(ProfileContext);
  if (!value) throw new Error('ProfileProvider fehlt');
  return value;
}
