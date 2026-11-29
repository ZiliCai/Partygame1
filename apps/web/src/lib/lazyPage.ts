import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'partygame_chunk_reload';

/**
 * React.lazy for a named export. After an update, pages opened earlier ask for files that no longer
 * exist: reload once to get the new version (once, so a real outage does not become a reload loop).
 */
export function lazyPage<K extends string, M extends { [key in K]: ComponentType<any> }>(load: () => Promise<M>, name: K) {
  return lazy<M[K]>(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_KEY);
      return { default: mod[name] };
    } catch (err) {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw err;
    }
  });
}
