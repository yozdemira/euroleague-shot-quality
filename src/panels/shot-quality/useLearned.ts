import { useEffect, useState } from 'react';
import { type MapShot } from '../shot-map/types';
import { learn, type Learned } from './learn';

interface Result {
  history: MapShot[];
  watchedKey: string;
  learned?: Learned;
}

export function useLearned(history: MapShot[], watchedKey: string): { learned?: Learned; busy: boolean } {
  const [result, setResult] = useState<Result>();
  const current = result?.history === history && result.watchedKey === watchedKey ? result : undefined;

  useEffect(() => {
    const timer = setTimeout(
      () => setResult({ history, watchedKey, learned: learn(history, new Set(watchedKey.split(','))) }),
      50
    );
    return () => clearTimeout(timer);
  }, [history, watchedKey]);

  return { learned: current?.learned, busy: !current };
}
