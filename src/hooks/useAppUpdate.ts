import { useCallback, useEffect, useRef, useState } from 'react';

const POLL_INTERVAL_MS = 30_000;
const FOCUS_THROTTLE_MS = 10_000;
const SNOOZE_MS = 5 * 60_000;
const PROMPT_SUPPRESSED_KEY = 'sci_update_prompt_suppressed';

interface VersionResponse {
  version?: string;
}

export function useAppUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const baselineRef = useRef<string | null>(null);
  const latestVersionRef = useRef<string | null>(null);
  const snoozedRef = useRef<{ version: string; until: number } | null>(null);
  const promptSuppressedRef = useRef(false);
  const promptPreferenceLoadedRef = useRef(false);
  const lastCheckRef = useRef(0);

  if (!promptPreferenceLoadedRef.current) {
    try {
      promptSuppressedRef.current = window.localStorage.getItem(PROMPT_SUPPRESSED_KEY) === 'true';
    } catch {
      promptSuppressedRef.current = false;
    }
    promptPreferenceLoadedRef.current = true;
  }

  const checkVersion = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastCheckRef.current < FOCUS_THROTTLE_MS) return;
    lastCheckRef.current = now;
    try {
      const res = await fetch('/api/version', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as VersionResponse;
      const version = typeof data.version === 'string' ? data.version : null;
      if (!version) return;
      if (baselineRef.current === null) {
        baselineRef.current = version;
        return;
      }
      if (version === baselineRef.current) return;
      latestVersionRef.current = version;
      setUpdateAvailable(true);

      if (promptSuppressedRef.current) return;
      const snooze = snoozedRef.current;
      if (snooze && snooze.version === version && snooze.until > now) return;
      setPromptOpen(true);
    } catch {
      // Sem ligação ao servidor: manter estado actual.
    }
  }, []);

  useEffect(() => {
    void checkVersion(true);
    const interval = window.setInterval(() => void checkVersion(), POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [checkVersion]);

  const snooze = useCallback(() => {
    if (latestVersionRef.current) {
      snoozedRef.current = { version: latestVersionRef.current, until: Date.now() + SNOOZE_MS };
    }
    setPromptOpen(false);
  }, []);

  const silence = useCallback(() => {
    promptSuppressedRef.current = true;
    try {
      window.localStorage.setItem(PROMPT_SUPPRESSED_KEY, 'true');
    } catch {
      // Mantém a preferência na sessão se o armazenamento do browser estiver indisponível.
    }
    setPromptOpen(false);
  }, []);

  const applyUpdate = useCallback(() => {
    window.location.reload();
  }, []);

  return { updateAvailable, promptOpen, snooze, silence, applyUpdate, closePrompt: () => setPromptOpen(false) };
}
