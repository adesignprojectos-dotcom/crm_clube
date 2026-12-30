import { useEffect, useState } from 'react';

/**
 * Breakpoint único da app: alinhado com o breakpoint `lg` do Tailwind e com
 * os `matchMedia('(min-width: 1024px)')` já existentes no Sidebar/App.
 */
const DESKTOP_QUERY = '(min-width: 1024px)';

/** Escuta um media query de forma reactiva (SSR-safe no estado inicial). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const onChange = () => setMatches(mediaQuery.matches);
    onChange();
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** true em ecrãs ≥ 1024px (desktop/tablet landscape). */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY);
}

/** true em ecrãs < 1024px — telemóvel e tablet portrait. */
export function useIsMobile(): boolean {
  return !useMediaQuery(DESKTOP_QUERY);
}
