import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toDay, type Day } from '@/domain/day';

/** Der heutige Tag. Springt um Mitternacht weiter, auch wenn die App offen bleibt. */
export function useToday(): Day {
  const [today, setToday] = useState(() => toDay(new Date()));
  useEffect(() => {
    const check = () => setToday(toDay(new Date()));
    const timer = setInterval(check, 30_000);
    const subscription = AppState.addEventListener('change', check);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return today;
}
