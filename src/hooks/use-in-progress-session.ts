import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { attempt } from "@/components/dialog";
import { sessionInProgress } from "@/services/tracking";
import type { InProgressSession } from "@/services/types";

/**
 * The session in progress, or null. Refetched every time the host screen
 * gains focus (returning from tracking must show current state) and on
 * `refresh`, which hosts call after completing or discarding it.
 */
export function useInProgressSession() {
  const [inProgress, setInProgress] = useState<InProgressSession | null>(null);
  const refresh = useCallback(() => {
    attempt("Could not load the session in progress", () => setInProgress(sessionInProgress()));
  }, []);
  useFocusEffect(refresh);
  return { inProgress, refresh };
}
