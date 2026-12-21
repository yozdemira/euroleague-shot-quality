import { type RawShotRow } from '../core/shots';
import { type RowStore } from './api';

const CACHE_NAME = 'yozdemir-euroleague-games-v1';

export const browserStore: RowStore = {
  async read(key) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const response = await cache.match(key);
      return response ? ((await response.json()) as RawShotRow[]) : undefined;
    } catch {
      return undefined;
    }
  },

  async write(key, rows) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, new Response(JSON.stringify(rows)));
    } catch {
      return;
    }
  },
};
