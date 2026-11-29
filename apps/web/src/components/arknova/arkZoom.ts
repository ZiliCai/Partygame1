import { createContext, useContext } from 'react';

/** Opens the enlarged card view. Provided by the game view; card faces read it. */
export const ArkZoomContext = createContext<((cardId: string) => void) | null>(null);

export function useArkZoom() {
  return useContext(ArkZoomContext);
}
