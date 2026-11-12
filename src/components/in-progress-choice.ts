import { router } from "expo-router";

import { attempt, showConfirm, showDialog } from "@/components/dialog";
import { completeSession, deleteSession } from "@/services/tracking";
import type { InProgressSession } from "@/services/types";
import { sessionRoute } from "@/utils/routes";

/** Run a service action and report `onChanged` once it succeeds. */
function act(action: () => void, onChanged: () => void) {
  if (attempt("Something went wrong", action)) onChanged();
}

/**
 * The single in-progress session choice: resume, complete, or discard.
 * Presented when the Resume card is held and whenever a plan card is tapped
 * while a session is in progress; no new session is started then. With
 * `edit` (the Resume card only, R-HOME-7) it also offers Edit, which opens the
 * session's detail screen: the only way to it while it is in progress.
 * `onChanged` runs after the session is completed or discarded, so the host
 * screen can refetch.
 */
export function showInProgressChoice(
  session: InProgressSession,
  onChanged: () => void,
  options?: { edit?: boolean },
) {
  showDialog(
    `In progress: ${session.planTitle}`,
    options?.edit
      ? "A workout session is still in progress. Resume it, edit it, complete it, or discard it."
      : "A workout session is still in progress. Resume it, complete it, or discard it.",
    [
      { text: "Resume", onPress: () => router.push(`/workouts/tracking/${session.planId}`) },
      ...(options?.edit
        ? [{ text: "Edit", onPress: () => router.push(sessionRoute(session, { fromResume: true })) }]
        : []),
      { text: "Complete", onPress: () => act(() => completeSession(session.id), onChanged) },
      {
        text: "Discard",
        style: "destructive",
        onPress: () =>
          showConfirm(
            "Discard this session?",
            "Its recorded data will be removed.",
            "Discard",
            () => act(() => deleteSession(session.id), onChanged),
            true,
          ),
      },
      { text: "Cancel", style: "cancel" },
    ],
  );
}
