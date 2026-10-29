import { useFocusEffect } from "expo-router";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { attempt } from "@/components/dialog";
import { sessionInProgress } from "@/services/tracking";
import type { InProgressSession } from "@/services/types";

interface InProgressSessionValue {
  /** The session in progress, or null. */
  inProgress: InProgressSession | null;
  /** Reload the session after it was completed or discarded; bumps `version`. */
  refresh: () => void;
  /** Change counter bumped by `refresh`, so screens can refetch their own data. */
  version: number;
}

const InProgressSessionContext = createContext<InProgressSessionValue | null>(null);

/**
 * Owns the in-progress session shared by the tab screens and the Resume card
 * above the tab bar. Mounted in the tabs layout, so it refetches every time
 * the tabs regain focus (returning from tracking must show current state).
 */
export function InProgressSessionProvider({ children }: { children: ReactNode }) {
  const [inProgress, setInProgress] = useState<InProgressSession | null>(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => {
    attempt("Could not load the session in progress", () => setInProgress(sessionInProgress()));
  }, []);
  useFocusEffect(load);
  const refresh = useCallback(() => {
    load();
    setVersion((v) => v + 1);
  }, [load]);
  const value = useMemo(() => ({ inProgress, refresh, version }), [inProgress, refresh, version]);
  return <InProgressSessionContext value={value}>{children}</InProgressSessionContext>;
}

/**
 * The session in progress, or null, and `refresh`, which hosts call after
 * completing or discarding it. Must be used under `InProgressSessionProvider`.
 */
export function useInProgressSession() {
  const value = use(InProgressSessionContext);
  if (!value) throw new Error("useInProgressSession must be used inside InProgressSessionProvider");
  return value;
}

/**
 * Run `onChange` after the session is completed or discarded through
 * `refresh` (e.g. from the Resume card's hold dialog), so a screen can
 * refetch data that depends on it. Not run on mount.
 */
export function useInProgressSessionChange(onChange: () => void) {
  const { version } = useInProgressSession();
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    onChange();
  }, [version, onChange]);
}
